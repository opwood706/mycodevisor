from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field, StringConstraints, model_validator

# 관리자 사무실 에이전트 상태. 프론트엔드 lib/office.ts의 OfficeAgentStatus와 같아야 한다.
OfficeAgentStatus = Literal["idle", "working", "mail", "training", "connected"]


class OfficeAgentState(BaseModel):
    """One agent's current status. target_agent_id is set when status is connected (data pipeline)."""

    agent_id: str
    status: OfficeAgentStatus
    task: str
    target_agent_id: Optional[str] = None
    updated_at: datetime


class OfficeEvent(OfficeAgentState):
    """One status change sent on GET /office/events (Server-Sent Events)."""

    event_id: int


class OfficeSchema(BaseModel):
    """GET /office/agents response: current status of every agent."""

    agents: list[OfficeAgentState]


# 직원 캐릭터. 프론트엔드 lib/office-sprites.ts의 SpriteRole과 같아야 한다.
OfficeSprite = Literal["secretary", "marketing", "eng_qa", "hr"]
OfficeStaffText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]


class OfficeStaffInput(BaseModel):
    """POST /office/staff request: a new staff member."""

    name: OfficeStaffText
    role: OfficeStaffText
    sprite: OfficeSprite


# 직원이 있는 공간. 프론트엔드 lib/office.ts의 OfficeRoomId와 같아야 한다.
OfficeRoomId = Literal["office_1f", "office_2f", "agent_room", "meeting_room"]


class OfficeAddedAgent(BaseModel):
    """One staff member the admin added, or one a member made for themselves (is_personal).
    room_id and seat_index are the floor and the desk that are their own."""

    agent_id: str
    name: str
    role: str
    sprite: OfficeSprite
    room_id: OfficeRoomId
    seat_index: int
    is_personal: bool


class OfficeAgentRoom(BaseModel):
    """A staff member placed outside their own desk. seat_index is their seat in that room (None in the meeting room)."""

    agent_id: str
    room_id: OfficeRoomId
    seat_index: Optional[int] = None


class OfficeRoomInput(BaseModel):
    """PUT /office/staff/{agent_id}/room request: the room to move the staff member to."""

    room_id: OfficeRoomId


class OfficeStaffNameInput(BaseModel):
    """PUT /office/staff/{agent_id}/name request: the staff member's new name."""

    name: OfficeStaffText


class OfficeRenamedAgent(BaseModel):
    """A built-in staff member the admin renamed. The name replaces their role as the title."""

    agent_id: str
    name: str


class OfficeStaffSchema(BaseModel):
    """Response of every /office/staff API: added staff, removed built-in staff, and staff placed in other rooms
    (staff not listed in agent_rooms are at their own desk)."""

    added_agents: list[OfficeAddedAgent]
    removed_agent_ids: list[str]
    agent_rooms: list[OfficeAgentRoom]
    renamed_agents: list[OfficeRenamedAgent]


class OfficeMemberInput(BaseModel):
    """PUT /office/members/me request: the staff member this account wants."""

    agent_id: Annotated[str, StringConstraints(min_length=1, max_length=64)]


# 회의실 의자. 프론트엔드 lib/meeting-layout.ts의 SEATS와 같아야 한다.
MeetingSeatId = Literal["back-1", "back-2", "back-3", "head", "front-1", "front-2", "front-3"]


class MeetingSeatInput(BaseModel):
    """PUT /office/meeting/seat request: the chair this account wants."""

    meeting_seat_id: MeetingSeatId


class OfficeMember(BaseModel):
    """One account's chosen staff member. is_me marks the signed-in account.
    is_online: the account is signed in and has the office open right now.
    meeting_seat_id is the chair they sit on in the meeting room (only set by the /office/meeting APIs)."""

    agent_id: str
    display_name: str
    is_me: bool
    is_online: bool
    meeting_seat_id: Optional[str] = None


class OfficeMembersSchema(BaseModel):
    """Response of every /office/members API, and of the /office/meeting APIs (only members in the meeting room)."""

    members: list[OfficeMember]


# 사무실 바닥은 16칸이다(회의실은 더 작다). 프론트엔드 lib/office-layout.ts의 FLOOR_SIZE와 같아야 한다.
OfficeCoordinate = Annotated[float, Field(ge=0, le=16)]


class OfficePositionInput(BaseModel):
    """PUT /office/rooms/{room_id}/positions/me request: where to walk. Both None: back to the default spot.
    is_seated: the spot is a chair, which only one account may take."""

    x: Optional[OfficeCoordinate] = None
    y: Optional[OfficeCoordinate] = None
    is_seated: bool = False

    @model_validator(mode="after")
    def check_both(self):
        if (self.x is None) != (self.y is None):
            raise ValueError("x와 y는 함께 보내야 합니다.")
        return self


class OfficePosition(BaseModel):
    """One account looking at this room, and where their staff member stands (None: the default spot)."""

    agent_id: str
    is_me: bool
    x: Optional[float] = None
    y: Optional[float] = None


class OfficePositionsSchema(BaseModel):
    """Response of the /office/rooms/{room_id}/positions APIs."""

    positions: list[OfficePosition]


# 채팅이 있는 공간. 프론트엔드 lib/office.ts의 OfficeChatRoomId와 같아야 한다.
OfficeChatRoomId = Literal["agent_room", "meeting_room"]


class OfficeMessageInput(BaseModel):
    """POST /office/rooms/{room_id}/messages request."""

    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class OfficeMessage(BaseModel):
    """One chat message."""

    message_id: int
    display_name: str
    is_me: bool
    content: str
    created_at: datetime


class OfficeMessagesSchema(BaseModel):
    """Response of the /office/rooms/{room_id}/messages APIs: the latest messages, oldest first."""

    messages: list[OfficeMessage]


class OfficePersonalAgentSchema(BaseModel):
    """Response of every /office/members/me/agent API and POST /office/presence: the staff member this account made (None: not yet),
    with the updated staff and member lists."""

    personal_agent_id: Optional[str]
    staff: OfficeStaffSchema
    members: list[OfficeMember]


class MeetingApprovalInput(BaseModel):
    """PUT /office/meeting/approvals/{agent_id} request: whether this account may enter 제1회의실."""

    is_approved: bool


class MeetingApproval(BaseModel):
    """One account that chose a staff member, and whether it may enter 제1회의실."""

    agent_id: str
    display_name: str
    is_approved: bool


class MeetingApprovalsSchema(BaseModel):
    """Response of the /office/meeting/approvals APIs."""

    members: list[MeetingApproval]
