from collections.abc import Callable

from fastapi import APIRouter, Cookie, Depends, HTTPException

from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE
from backend.spokes.workspace.office.adapter.inbound.api.v1.schema.office_schema import (
    MeetingSeatInput,
    OfficeChatRoomId,
    OfficeMemberInput,
    OfficeMembersSchema,
    OfficeMessageInput,
    OfficeMessagesSchema,
    OfficePersonalAgentSchema,
    OfficePositionInput,
    OfficePositionsSchema,
    OfficeRoomId,
    OfficeStaffInput,
)
from backend.spokes.workspace.office.adapter.outbound.repositories.supabase_office_repository import SupabaseOfficeRepository
from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_member_interactors import OfficeMemberInteractors


def create_office_member_router(require_member: Callable[..., dict]) -> APIRouter:
    """main.py passes the member check in, because these APIs need to know who is signed in."""
    router = APIRouter(prefix="/office")

    def member_interactors(
        user: dict = Depends(require_member), access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)
    ) -> OfficeMemberInteractors:
        return OfficeMemberInteractors(SupabaseOfficeRepository(access_token), user["id"], user["email"], user["is_admin"])

    @router.get("/members", response_model=OfficeMembersSchema)  # 누가 어떤 직원을 골랐는지
    def list_members(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.list_members()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.put("/members/me", response_model=OfficeMembersSchema)  # 내 직원을 고르거나 바꿈
    def select_agent(data: OfficeMemberInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.select_agent(data.agent_id)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/members/me", response_model=OfficeMembersSchema)  # 내 직원 선택을 풂
    def clear_agent(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.clear_agent()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.get("/members/me/agent", response_model=OfficePersonalAgentSchema)  # 내가 만든 직원과 전체 직원·선택 현황
    def get_personal_agent(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.get_personal_agent()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.post("/members/me/agent", response_model=OfficePersonalAgentSchema, status_code=201)  # 내 직원을 만듦(계정당 한 명)
    def create_personal_agent(data: OfficeStaffInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.create_personal_agent(data.name, data.role, data.sprite)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/members/me/agent", response_model=OfficePersonalAgentSchema)  # 내가 만든 직원을 삭제함
    def delete_personal_agent(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.delete_personal_agent()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.post("/presence", response_model=OfficePersonalAgentSchema)  # 사무실을 이용 중이라고 알리고 최신 직원·선택 현황을 받음
    def enter_office(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.enter_office()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/presence", status_code=204)  # 사무실 화면에서 나감
    def leave_office(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            members.leave_office()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.post("/meeting", response_model=OfficeMembersSchema)  # 회의실에 들어오거나 머무름. 지금 회의실에 있는 사람을 돌려줌
    def enter_meeting(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.enter_meeting()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.put("/meeting/seat", response_model=OfficeMembersSchema)  # 의자에 앉거나 다른 의자로 옮김
    def take_seat(data: MeetingSeatInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.take_seat(data.meeting_seat_id)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/meeting/seat", response_model=OfficeMembersSchema)  # 의자에서 일어남
    def leave_seat(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.leave_seat()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/meeting", status_code=204)  # 회의실에서 나감
    def leave_meeting(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            members.leave_meeting()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.get("/rooms/{room_id}/positions", response_model=OfficePositionsSchema)  # 이 공간을 보고 있는 계정과 그 직원의 위치
    def list_positions(room_id: OfficeRoomId, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.list_positions(room_id)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.put("/rooms/{room_id}/positions/me", response_model=OfficePositionsSchema)  # 공간에 들어오거나(위치 없음) 내 직원을 걸어가게 함
    def save_position(room_id: OfficeRoomId, data: OfficePositionInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.save_position(room_id, data.x, data.y, data.is_seated)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.get("/rooms/{room_id}/messages", response_model=OfficeMessagesSchema)  # 회의실의 최근 채팅
    def list_messages(room_id: OfficeChatRoomId, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.list_messages(room_id)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.post("/rooms/{room_id}/messages", response_model=OfficeMessagesSchema, status_code=201)  # 회의실에 채팅을 보냄
    def send_message(room_id: OfficeChatRoomId, data: OfficeMessageInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.send_message(room_id, data.content)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    return router
