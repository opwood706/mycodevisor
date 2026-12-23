from collections.abc import Callable

from fastapi import APIRouter, Cookie, Depends, HTTPException

from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE
from backend.spokes.workspace.office.adapter.inbound.api.v1.schema.office_schema import OfficeMemberInput, OfficeMembersSchema
from backend.spokes.workspace.office.adapter.outbound.repositories.supabase_office_repository import SupabaseOfficeRepository
from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_member_interactors import OfficeMemberInteractors


def create_office_member_router(require_member: Callable[..., dict]) -> APIRouter:
    """main.py passes the member check in, because these APIs need to know who is signed in."""
    router = APIRouter(prefix="/office/members")

    def member_interactors(
        user: dict = Depends(require_member), access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)
    ) -> OfficeMemberInteractors:
        return OfficeMemberInteractors(SupabaseOfficeRepository(access_token), user["id"], user["email"])

    @router.get("", response_model=OfficeMembersSchema)  # 누가 어떤 직원을 골랐는지
    def list_members(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.list_members()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.put("/me", response_model=OfficeMembersSchema)  # 내 직원을 고르거나 바꿈
    def select_agent(data: OfficeMemberInput, members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.select_agent(data.agent_id)
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/me", response_model=OfficeMembersSchema)  # 내 직원 선택을 풂
    def clear_agent(members: OfficeMemberInteractors = Depends(member_interactors)):
        try:
            return members.clear_agent()
        except OfficeStaffError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    return router
