from fastapi import APIRouter

from backend.spokes.guest.persona.adapter.inbound.api.v1.schema.persona_schema import PersonaSchema
from backend.spokes.guest.persona.use_cases.interactors.persona_interactors import PersonaInteractors

router = APIRouter(prefix="/persona")


@router.get("", response_model=PersonaSchema)
def get_persona():
    return PersonaInteractors().get_persona()


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m adapter.inbound.api.v1.router.persona_router)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router)
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
