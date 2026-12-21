from datetime import datetime
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request
import resend

from fastapi import Cookie, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.spokes.launcher.contact.controller.contact_controller import router as contact_router
from backend.spokes.launcher.feature.controller.feature_controller import router as feature_router
from backend.spokes.launcher.login.controller.login_controller import SESSION_COOKIE, SESSION_COOKIE_OPTIONS, set_session_cookie
from backend.spokes.launcher.login.controller.login_controller import callback_router as google_callback_router, router as login_router
from backend.spokes.launcher.shortcut.controller.shortcut_controller import router as shortcut_router
from backend.spokes.office.controller.office_controller import router as office_router
from backend.spokes.seoul.controller.seoul_controller import router as seoul_router
from backend.spokes.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router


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


ENV_PATH = Path(__file__).with_name(".env")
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
    allow_methods=["POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(titanic_router)
app.include_router(feature_router)
app.include_router(login_router)
app.include_router(google_callback_router)
app.include_router(shortcut_router)
app.include_router(seoul_router)
app.include_router(contact_router)
app.include_router(office_router)



class Question(BaseModel):
    question: str


class LoginRequest(BaseModel):
    email: str
    password: str


class SessionUser(BaseModel):
    id: str
    email: str | None


class SessionResponse(BaseModel):
    authenticated: bool
    user: SessionUser | None


LOGIN_ERROR_MESSAGES = {
    "invalid_credentials": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "email_not_confirmed": "이메일 인증이 완료되지 않은 계정입니다.",
    "over_request_rate_limit": "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.",
}


def get_supabase_config() -> tuple[str, str]:
    load_env_file(ENV_PATH)
    supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    supabase_key = (
        os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or ""
    ).strip()

    if not supabase_url or not supabase_key:
        raise HTTPException(
            status_code=500,
            detail="Supabase 환경 변수(SUPABASE_URL, SUPABASE_ANON_KEY)가 설정되지 않았습니다.",
        )

    return supabase_url, supabase_key


def verify_supabase_login(email: str, password: str) -> dict:
    """Verify email and password against Supabase Auth and return user session data."""
    supabase_url, supabase_key = get_supabase_config()
    endpoint = f"{supabase_url}/auth/v1/token?grant_type=password"
    body = json.dumps({"email": email, "password": password}).encode("utf-8")
    request = urllib.request.Request(
        endpoint,
        data=body,
        method="POST",
        headers={
            "apikey": supabase_key,
            "Authorization": f"Bearer {supabase_key}",
            "Content-Type": "application/json",
        },
    )

    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        error_detail = "이메일 또는 비밀번호가 올바르지 않거나 승인되지 않은 계정입니다."
        try:
            err_body = json.loads(exc.read().decode("utf-8"))
            error_code = err_body.get("error_code")
            error_detail = LOGIN_ERROR_MESSAGES.get(error_code, error_detail)
            supabase_msg = err_body.get("msg") or err_body.get("message")
            print(f"[LOGIN] supabase_status={exc.code}, error_code={error_code}, message={supabase_msg}", flush=True)
        except Exception:
            pass
        raise HTTPException(status_code=401, detail=error_detail)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        raise HTTPException(
            status_code=502,
            detail="Supabase 인증 서버에 연결할 수 없습니다.",
        )

    access_token = payload.get("access_token")
    user = payload.get("user")
    if not isinstance(access_token, str) or not access_token or not isinstance(user, dict):
        raise HTTPException(
            status_code=401,
            detail="Supabase 로그인 승인이 완료되지 않았습니다.",
        )

    return {
        "access_token": access_token,
        "expires_in": int(payload.get("expires_in") or 3600),
        "user": {
            "id": user.get("id"),
            "email": user.get("email"),
        },
    }


def verify_supabase_session(access_token: str) -> dict:
    """Verify an access token against Supabase Auth and return the user."""
    supabase_url, supabase_key = get_supabase_config()
    request = urllib.request.Request(
        f"{supabase_url}/auth/v1/user",
        headers={
            "apikey": supabase_key,
            "Authorization": f"Bearer {access_token}",
        },
    )

    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            user = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise HTTPException(
                status_code=401,
                detail="로그인이 만료되었습니다. 다시 로그인해 주세요.",
            )
        raise HTTPException(status_code=502, detail="Supabase에서 로그인 상태를 확인하지 못했습니다.")
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        raise HTTPException(
            status_code=502,
            detail="Supabase 인증 서버에 연결할 수 없습니다.",
        )

    return {"id": user.get("id"), "email": user.get("email")}


@app.get("/session", response_model=SessionResponse)
def session(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    if not access_token:
        raise HTTPException(status_code=401, detail="로그인이 필요합니다.")
    return {"authenticated": True, "user": verify_supabase_session(access_token)}


@app.post("/logout", response_model=SessionResponse)
def logout(response: Response):
    response.delete_cookie(SESSION_COOKIE, **SESSION_COOKIE_OPTIONS)
    return {"authenticated": False, "user": None}


@app.post("/login", response_model=SessionResponse)
def login(data: LoginRequest, response: Response):
    email = data.email.strip()
    #프런트에서 넘어온 이메일을 과 진입시간을 작성하는 로그
    entered_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[LOGIN] email={email}, entered_at={entered_at}", flush=True)
    if not email or not data.password:
        raise HTTPException(
            status_code=400,
            detail="이메일과 비밀번호를 입력해 주세요.",
        )
    login_result = verify_supabase_login(email, data.password)
    set_session_cookie(response, login_result["access_token"], login_result["expires_in"])
    return {"authenticated": True, "user": login_result["user"]}

resend.api_key = os.getenv("RESEND_API_KEY")

# 받는 사람 주소에 줄바꿈 등이 들어가 메일 헤더를 바꾸지 못하도록 단순한 형식만 허용한다.
EMAIL_ADDRESS_PATTERN = r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$"


class SendEmailRequest(BaseModel):
    """메일관리 페이지에서 작성한 메일. 필드명은 프론트 SendEmailRequest 타입과 같다."""

    to: str = Field(max_length=254, pattern=EMAIL_ADDRESS_PATTERN)
    subject: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=10000)


class SendEmailResponse(BaseModel):
    sent: bool
    email_id: str | None


@app.post("/send-email", response_model=SendEmailResponse) # 메일관리 페이지의 메일을 Resend로 보냄
def send_email(data: SendEmailRequest, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
    # 우리 도메인 주소로 아무에게나 메일을 보낼 수 있으므로 로그인한 사용자만 허용한다.
    if not access_token:
        raise HTTPException(status_code=401, detail="로그인이 필요합니다.")
    verify_supabase_session(access_token)

    api_key = os.getenv("RESEND_API_KEY", "").strip()
    sender = os.getenv("RESEND_FROM", "").strip()
    if not api_key or not sender:
        raise HTTPException(status_code=503, detail="메일 발송 설정(RESEND_API_KEY, RESEND_FROM)이 없습니다.")
    resend.api_key = api_key

    try:
        # html 대신 text로 보내 입력한 내용이 HTML로 해석되지 않게 한다.
        result = resend.Emails.send({"from": sender, "to": [data.to], "subject": data.subject, "text": data.message})
    except Exception:
        raise HTTPException(status_code=502, detail="메일을 보내지 못했습니다.")
    return {"sent": True, "email_id": result.get("id") if isinstance(result, dict) else None}
