from fastapi import APIRouter

from cctv.model.cctv_model import CctvResponse
from cctv.service.cctv_service import CctvService

router = APIRouter(prefix="/cctv")


@router.get("", response_model=CctvResponse)
def get_cctv():
    return CctvService().get_cctv()


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m cctv.controller.cctv_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
