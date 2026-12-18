from datetime import datetime
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request

from fastapi import Cookie, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from launcher.contact.controller.contact_controller import router as contact_router
from launcher.feature.controller.feature_controller import router as feature_router
from launcher.login.controller.login_controller import SESSION_COOKIE, SESSION_COOKIE_OPTIONS, set_session_cookie
from launcher.login.controller.login_controller import callback_router as google_callback_router, router as login_router
from launcher.shortcut.controller.shortcut_controller import router as shortcut_router
from seoul.controller.seoul_controller import router as seoul_router
from titanic.controller.titanic_controller import router as titanic_router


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

PLANET = {
    "수성": 1,
    "금성": 2,
    "지구": 3,
    "화성": 4,
    "목성": 5,
    "토성": 6,
    "천왕성": 7,
    "해왕성": 8
}

# '지구는 몇번째 행성이야?'와 같은 짧은 질문 형식만 받습니다.

CAPITALS = {
    "한국": "서울",
    "대한민국": "서울",
    "미국": "워싱턴 D.C.",
    "일본": "도쿄",
    "중국": "베이징",
}

PLANET_QUESTION = re.compile(
    r"^\s*"
    r"(수성|금성|지구|화성|목성|토성|천왕성|해왕성)"
    r"(?:\s*(?:는|은))?\s*"
    r"몇\s*번째"
    r"(?:\s*행성)?\s*"
    r"(?:이야|예요|인가요|입니까|인지(?:\s*알려\s*줘)?|알려\s*줘)?"
    r"\s*[?？]?\s*$"
)

CAPITAL_QUESTION = re.compile(
    r"(대한민국|한국|미국|일본|중국)(?:\s*의)?\s*수도"
    r"(?:\s*[는가])?\s*(?:어디(?:야|예요|인가요|입니까|인지\s*알려\s*줘)?|"
    r"뭐(?:야|예요|죠)?|알려\s*줘)?\s*[?!.]*"
)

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

@app.post("/chat")
def chat(data: Question):
    text = data.question.strip()

    # 1) 행성 질문
    match = PLANET_QUESTION.fullmatch(text)
    if match:
        planet = match.group(1)
        return {"answer": f"{PLANET[planet]}번째 행성입니다."}

    # 2) 수도 질문
    match = CAPITAL_QUESTION.fullmatch(text)
    if match:
        country = match.group(1)
        return {"answer": f"{CAPITALS[country]}입니다."}

    return {"answer": "해당 정보가 없습니다."}