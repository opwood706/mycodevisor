"""사주팔자 시뮬레이션 API (FastAPI).

생년월일과 태어난 시간을 받아 사주 네 기둥(연주·월주·일주·시주)과
오행 분포, 간단한 풀이를 돌려준다. 재미로 보는 시뮬레이션이며,
절기 날짜는 해마다 하루 정도 차이 날 수 있어 평균 날짜를 사용한다.
계산은 domain/, 입력 처리는 use_cases/, API는 adapter/에 있다.
"""

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from adapter.inbound.api.v1.router.saju_router import router as saju_router

# 허용할 프론트엔드 주소. 배포 환경에서는 CORS_ORIGINS(쉼표로 구분)로 지정한다.
CORS_ORIGINS = [
    origin.strip()
    for origin in (
        os.getenv("CORS_ORIGINS") or "http://127.0.0.1:5173,http://localhost:5173,https://www.najomdowa.com,https://najomdowa.com"
    ).split(",")
    if origin.strip()
]

app = FastAPI(title="Najomdowa 사주 API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(saju_router)
