from fastapi import APIRouter

from model.persona_model import PersonaResponse
from service.persona_service import PersonaService

router = APIRouter(prefix="/persona")


@router.get("", response_model=PersonaResponse)
def get_persona():
    return PersonaService().get_persona()


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m persona.controller.persona_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
