from fastapi import APIRouter

from backend.hub.auth.model.auth_model import AuthResponse
from backend.hub.auth.service.auth_service import AuthService

router = APIRouter(prefix="/auth")


@router.get("", response_model=AuthResponse)
def get_auth():
    return AuthService().get_auth()


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m auth.controller.auth_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
