from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, StringConstraints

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


class OfficeAddedAgent(BaseModel):
    """One staff member the admin added. seat_index is the empty desk they sit at."""

    agent_id: str
    name: str
    role: str
    sprite: OfficeSprite
    seat_index: int


class OfficeStaffSchema(BaseModel):
    """Response of every /office/staff API: added staff and removed built-in staff."""

    added_agents: list[OfficeAddedAgent]
    removed_agent_ids: list[str]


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
    meeting_seat_id is the chair they sit on in the meeting room (only set by the /office/meeting APIs)."""

    agent_id: str
    display_name: str
    is_me: bool
    meeting_seat_id: Optional[str] = None


class OfficeMembersSchema(BaseModel):
    """Response of every /office/members API, and of the /office/meeting APIs (only members in the meeting room)."""

    members: list[OfficeMember]
