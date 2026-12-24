import os
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.shared.auth.adapter.inbound.api.v1.router.auth_router import create_admin_guard, create_auth_routers, create_member_guard
from backend.spokes.admin.mail.adapter.inbound.api.v1.router.mail_router import create_mail_router
from backend.spokes.launcher.feature.controller.feature_controller import file_save_router
from backend.spokes.launcher.feature.controller.feature_controller import router as feature_router
from backend.spokes.launcher.shortcut.adapter.inbound.api.v1.router.shortcut_router import create_shortcut_router
from backend.spokes.launcher.shortcut.adapter.outbound.repositories.supabase_shortcut_repository import SupabaseShortcutRepository
from backend.spokes.launcher.shortcut.use_cases.interactors.shortcut_interactors import ShortcutInteractors
from backend.spokes.workspace.office.adapter.inbound.api.v1.router.office_member_router import create_office_member_router
from backend.spokes.workspace.office.adapter.inbound.api.v1.router.office_router import router as office_router
from backend.spokes.workspace.office.adapter.inbound.api.v1.router.office_router import staff_admin_router
from backend.spokes.workspace.seoul.adapter.inbound.api.v1.router.seoul_router import router as seoul_router
from backend.spokes.workspace.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router


def load_env_file(env_path: Path) -> None:
    """Load non-empty KEY=VALUE pairs from .env without overriding non-empty env vars."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and value and not os.environ.get(key, "").strip():
            os.environ[key] = value


ENV_PATH = Path(__file__).resolve().parent / ".env"  # backend/spokes/admin/.env
load_env_file(ENV_PATH)

# 허용할 프론트엔드 주소. 배포 환경에서는 CORS_ORIGINS(쉼표로 구분)로 지정한다.
CORS_ORIGINS = [
    origin.strip()
    for origin in (
        os.getenv("CORS_ORIGINS") or "http://127.0.0.1:5173,http://localhost:5173,https://www.najomdowa.com,https://najomdowa.com"
    ).split(",")
    if origin.strip()
]

app = FastAPI()
app.state.cors_origins = CORS_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(titanic_router)
app.include_router(feature_router)
# 로그인·로그아웃·세션은 모두 shared/auth가 처리한다. .env를 다시 읽는 함수를 넘겨준다.
for auth_router in create_auth_routers(lambda: load_env_file(ENV_PATH)):
    app.include_router(auth_router)
app.include_router(
    create_shortcut_router(
        lambda access_token: ShortcutInteractors(access_token, SupabaseShortcutRepository(access_token))
    )
)
app.include_router(seoul_router)
# 관리자 전용 API는 모두 같은 관리자 확인 함수를 쓴다. 로그인 안 함 401, 관리자 아님 403.
require_admin = create_admin_guard(lambda: load_env_file(ENV_PATH))
# 사무실은 3팀과 관리자가 함께 쓴다. 직원 추가·삭제·복원은 관리자만 할 수 있다.
require_member = create_member_guard(lambda: load_env_file(ENV_PATH))
app.include_router(office_router, dependencies=[Depends(require_member)])
# 피처작업 파일 저장도 로그인한 회원만 할 수 있다. 저장하지 않는 미리보기는 공개다.
app.include_router(file_save_router, dependencies=[Depends(require_member)])
app.include_router(create_office_member_router(require_member))
app.include_router(staff_admin_router, dependencies=[Depends(require_admin)])



class Question(BaseModel):
    question: str


# 메일(문의 양식 /contact는 공개, 메일관리 /send-email은 관리자 전용). 관리자 확인 함수를 넘겨 순환 import를 피한다.
app.include_router(create_mail_router(require_admin))
