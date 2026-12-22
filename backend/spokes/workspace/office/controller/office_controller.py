from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from backend.spokes.workspace.office.model.office_model import OfficeModel
from backend.spokes.workspace.office.service.office_service import OfficeService

router = APIRouter(prefix="/office")


@router.get("/agents", response_model=OfficeModel) # 관리자 사무실 에이전트 현재 상태
def get_agents():
    return OfficeService().get_agents()


@router.get("/events") # 에이전트 상태 변경 mock 스트림 (Server-Sent Events)
def stream_events():
    return StreamingResponse(
        OfficeService().stream_events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m office.controller.office_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
