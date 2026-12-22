from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from backend.spokes.workspace.office.adapter.inbound.api.v1.schema.office_schema import OfficeAgentState, OfficeSchema
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import OfficeInteractors

router = APIRouter(prefix="/office")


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


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m backend.spokes.workspace.office.adapter.inbound.api.v1.router.office_router)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
