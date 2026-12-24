import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from adapter.inbound.api.v1.router.persona_router import router as persona_router
from adapter.inbound.api.v1.router.saju_fortune_router import router as saju_fortune_router

# 허용할 프론트엔드 주소. 배포 환경(Vercel)에서는 CORS_ORIGINS(쉼표로 구분)로 지정한다.
CORS_ORIGINS = [
    origin.strip()
    for origin in (
        os.getenv("CORS_ORIGINS") or "http://127.0.0.1:5173,http://localhost:5173,https://www.najomdowa.com,https://najomdowa.com"
    ).split(",")
    if origin.strip()
]

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(persona_router)
app.include_router(saju_fortune_router)

