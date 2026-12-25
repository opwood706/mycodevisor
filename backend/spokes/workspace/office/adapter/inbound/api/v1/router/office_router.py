from fastapi import APIRouter, Cookie, HTTPException
from fastapi.responses import StreamingResponse

from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE
from backend.spokes.workspace.office.adapter.inbound.api.v1.schema.office_schema import (
    MeetingApprovalInput,
    MeetingApprovalsSchema,
    OfficeAgentState,
    OfficeRoomInput,
    OfficeSchema,
    OfficeStaffInput,
    OfficeStaffNameInput,
    OfficeStaffSchema,
)
from backend.spokes.workspace.office.adapter.outbound.repositories.supabase_office_repository import SupabaseOfficeRepository
from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import OfficeInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_meeting_approval_interactors import OfficeMeetingApprovalInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors

router = APIRouter(prefix="/office")
staff_admin_router = APIRouter(prefix="/office") # 직원을 바꾸는 API. main.py가 관리자 확인을 붙인다


@router.get("/agents", response_model=OfficeSchema) # 관리자 사무실 에이전트 현재 상태
def get_agents():
    snapshot = OfficeInteractors().get_agents()
    return OfficeSchema(agents=[OfficeAgentState(**agent.__dict__) for agent in snapshot.agents])


@router.get("/events") # 에이전트 상태 변경 mock 스트림 (Server-Sent Events)
def stream_events():
    return StreamingResponse(
        OfficeInteractors().stream_events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/staff", response_model=OfficeStaffSchema) # 관리자가 추가한 직원과 뺀 기본 직원 목록
def list_staff(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).list_staff()
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.post("/staff", response_model=OfficeStaffSchema, status_code=201) # 이름과 역할을 정해 직원을 추가함
def add_staff(data: OfficeStaffInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).add_agent(data.name, data.role, data.sprite)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.delete("/staff/{agent_id}", response_model=OfficeStaffSchema) # 추가한 직원은 삭제하고 기본 직원은 사무실에서 뺌
def remove_staff(agent_id: str, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).remove_agent(agent_id)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.post("/staff/{agent_id}/restore", response_model=OfficeStaffSchema) # 뺀 기본 직원을 다시 불러옴
def restore_staff(agent_id: str, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).restore_agent(agent_id)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.put("/staff/{agent_id}/name", response_model=OfficeStaffSchema) # 직원 이름을 바꿈(기본 직원은 역할 대신 이 이름이 보임)
def rename_staff(agent_id: str, data: OfficeStaffNameInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).rename_agent(agent_id, data.name)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.put("/staff/{agent_id}/room", response_model=OfficeStaffSchema) # 직원을 제1사무실·제2사무실·제2회의실·제1회의실 중 한 곳으로 옮김
def move_staff(agent_id: str, data: OfficeRoomInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeStaffInteractors(SupabaseOfficeRepository(access_token)).move_agent(agent_id, data.room_id)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.get("/meeting/approvals", response_model=MeetingApprovalsSchema) # 직원을 고른 계정마다 제1회의실 인증 여부
def list_meeting_approvals(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeMeetingApprovalInteractors(SupabaseOfficeRepository(access_token)).list_approvals()
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


@staff_admin_router.put("/meeting/approvals/{agent_id}", response_model=MeetingApprovalsSchema) # 이 직원을 쓰는 계정을 제1회의실에 인증하거나 해제함
def set_meeting_approval(agent_id: str, data: MeetingApprovalInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    try:
        return OfficeMeetingApprovalInteractors(SupabaseOfficeRepository(access_token)).set_approval(agent_id, data.is_approved)
    except OfficeStaffError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m backend.spokes.workspace.office.adapter.inbound.api.v1.router.office_router)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    app.include_router(staff_admin_router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
