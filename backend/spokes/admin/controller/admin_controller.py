from fastapi import APIRouter

from admin.model.admin_model import AdminResponse
from admin.service.admin_service import AdminService

router = APIRouter(prefix="/admin")


@router.get("", response_model=AdminResponse)
def get_admin():
    return AdminService().get_admin()


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m admin.controller.admin_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
