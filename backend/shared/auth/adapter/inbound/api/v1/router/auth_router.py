from collections.abc import Callable
from dataclasses import asdict

from fastapi import APIRouter, Cookie, HTTPException, Request, Response
from fastapi.responses import RedirectResponse

from backend.shared.auth.adapter.inbound.api.v1.schema.google_login_schema import GoogleLoginResult, GoogleLoginSchema, GoogleLoginStart
from backend.shared.auth.adapter.inbound.api.v1.schema.login_schema import LoginSchema
from backend.shared.auth.adapter.inbound.api.v1.schema.session_schema import SessionSchema
from backend.shared.auth.adapter.inbound.api.v1.schema.signup_schema import (
    SignupCodeRequest,
    SignupPasswordRequest,
    SignupSchema,
    SignupVerifyRequest,
)
from backend.shared.auth.adapter.outbound.repositories.admin_account_repository import AdminAccountRepository
from backend.shared.auth.adapter.outbound.repositories.google_oauth_repository import GoogleOauthRepository
from backend.shared.auth.adapter.outbound.repositories.supabase_auth_repository import SupabaseAuthRepository
from backend.shared.auth.adapter.outbound.repositories.supabase_member_team_repository import SupabaseMemberTeamRepository
from backend.shared.auth.adapter.outbound.repositories.supabase_signup_member_repository import SupabaseSignupMemberRepository
from backend.shared.auth.adapter.outbound.repositories.supabase_signup_repository import SupabaseSignupRepository
from backend.shared.auth.domain.constants.auth_constants import (
    SESSION_COOKIE,
    SESSION_COOKIE_OPTIONS,
    SIGNUP_CODE_SECONDS,
    SIGNUP_CODE_SENT_COOKIE,
    SIGNUP_COOKIE,
    SIGNUP_COOKIE_OPTIONS,
    SIGNUP_COOKIE_SECONDS,
)
from backend.shared.auth.domain.entities.auth_entity import AuthEntity
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.interactors.email_login_interactors import EmailLoginInteractors
from backend.shared.auth.use_cases.interactors.google_login_interactors import GoogleLoginInteractors
from backend.shared.auth.use_cases.interactors.session_interactors import SessionInteractors
from backend.shared.auth.use_cases.interactors.signup_interactors import SignupInteractors


def set_session_cookie(response: Response, auth: AuthEntity) -> None:
    response.set_cookie(SESSION_COOKIE, auth.access_token, max_age=auth.expires_in, **SESSION_COOKIE_OPTIONS)


def http_error(error: AuthError) -> HTTPException:
    return HTTPException(status_code=error.status_code, detail=error.detail)


def create_session_interactors(reload_env: Callable[[], None]) -> SessionInteractors:
    return SessionInteractors(
        SupabaseAuthRepository(reload_env), AdminAccountRepository(reload_env), SupabaseMemberTeamRepository(reload_env)
    )


def create_member_guard(reload_env: Callable[[], None]) -> Callable[..., dict]:
    """The check the office API uses. 401 if not logged in, 403 if neither in the allowed team nor an admin."""
    session = create_session_interactors(reload_env)

    def require_member(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)) -> dict:
        try:
            user = session.require_member(access_token)
            return {**asdict(user), "is_admin": session.is_admin(user)}
        except AuthError as error:
            raise http_error(error)

    return require_member


def create_admin_guard(reload_env: Callable[[], None]) -> Callable[..., dict]:
    """The one admin check every admin API uses. 401 if not logged in, 403 if not an admin.

    Use it as a FastAPI dependency (Depends(require_admin)) or call it with the session token.
    """
    session = create_session_interactors(reload_env)

    def require_admin(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)) -> dict:
        try:
            return asdict(session.require_admin(access_token))
        except AuthError as error:
            raise http_error(error)

    return require_admin


def create_auth_routers(reload_env: Callable[[], None]) -> list[APIRouter]:
    """Every login, logout and sign-up endpoint. main.py passes in the function that re-reads .env."""
    supabase = SupabaseAuthRepository(reload_env)
    google = GoogleOauthRepository()
    session_interactors = create_session_interactors(reload_env)
    signup_interactors = SignupInteractors(
        SupabaseSignupRepository(reload_env), SupabaseSignupMemberRepository(reload_env), AdminAccountRepository(reload_env)
    )

    login_router = APIRouter(prefix="/login")
    callback_router = APIRouter(prefix="/auth/google")  # Google Cloud Console에 등록된 주소
    session_router = APIRouter()
    signup_router = APIRouter(prefix="/signup")

    @login_router.get("/login")
    def login_point():
        return {"message": "Login engineering point"}

    @login_router.post("/google/start", response_model=GoogleLoginStart)  # 구글 로그인 화면 주소를 돌려줌
    def start_google_login(request: Request):
        try:
            return GoogleLoginInteractors(google, supabase).start(request.headers.get("origin"), request.app.state.cors_origins)
        except AuthError as error:
            raise http_error(error)

    @login_router.post("/google", response_model=GoogleLoginResult)  # 구글이 돌려준 코드를 검증하고 로그인시킴
    def finish_google_login(data: GoogleLoginSchema, response: Response):
        try:
            auth = GoogleLoginInteractors(google, supabase).finish(data.code)
            session_interactors.require_allowed(auth.user, auth.access_token)
        except AuthError as error:
            raise http_error(error)
        set_session_cookie(response, auth)
        return {"authenticated": True, "user": asdict(auth.user), "is_admin": session_interactors.is_admin(auth.user)}

    @callback_router.get("/callback")  # 구글이 로그인 후 호출함. 코드를 프론트 페이지로 넘겨줌
    def google_callback(request: Request, state: str = "", code: str | None = None):
        try:
            url = GoogleLoginInteractors(google, supabase).frontend_callback_url(state, code, request.app.state.cors_origins)
        except AuthError as error:
            raise http_error(error)
        return RedirectResponse(url, status_code=303)

    @session_router.get("/session", response_model=SessionSchema)
    def session(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            user = session_interactors.require_member(access_token)
        except AuthError as error:
            raise http_error(error)
        return {"authenticated": True, "user": asdict(user), "is_admin": session_interactors.is_admin(user)}

    @session_router.post("/logout", response_model=SessionSchema)
    def logout(response: Response):
        response.delete_cookie(SESSION_COOKIE, **SESSION_COOKIE_OPTIONS)
        return {"authenticated": False, "user": None, "is_admin": False}

    @session_router.post("/login", response_model=SessionSchema)
    def login(data: LoginSchema, response: Response):
        try:
            auth = EmailLoginInteractors(supabase).login(data.email, data.password)
            session_interactors.require_allowed(auth.user, auth.access_token)
        except AuthError as error:
            raise http_error(error)
        set_session_cookie(response, auth)
        return {"authenticated": True, "user": asdict(auth.user), "is_admin": session_interactors.is_admin(auth.user)}

    @signup_router.post("/code", response_model=SignupSchema)  # 등록된 이메일에만 인증번호를 보냄. 미등록이어도 응답은 같다
    def send_signup_code(data: SignupCodeRequest, response: Response):
        try:
            message = signup_interactors.send_code(data.email)
        except AuthError as error:
            raise http_error(error)
        response.set_cookie(SIGNUP_CODE_SENT_COOKIE, "1", max_age=SIGNUP_CODE_SECONDS, **SIGNUP_COOKIE_OPTIONS)
        return {"message": message}

    @signup_router.post("/verify", response_model=SignupSchema)  # 인증번호를 확인하고 비밀번호 설정용 쿠키를 줌
    def verify_signup_code(
        data: SignupVerifyRequest,
        response: Response,
        code_sent: str | None = Cookie(default=None, alias=SIGNUP_CODE_SENT_COOKIE),
    ):
        try:
            signup_token = signup_interactors.verify_code(data.email, data.code, code_sent is not None)
        except AuthError as error:
            raise http_error(error)
        response.set_cookie(SIGNUP_COOKIE, signup_token, max_age=SIGNUP_COOKIE_SECONDS, **SIGNUP_COOKIE_OPTIONS)
        response.delete_cookie(SIGNUP_CODE_SENT_COOKIE, **SIGNUP_COOKIE_OPTIONS)
        return {"message": "이메일을 확인했습니다. 비밀번호를 정해 주세요."}

    @signup_router.post("/password", response_model=SignupSchema)  # 비밀번호를 저장함. 이후 로그인은 POST /login
    def set_signup_password(
        data: SignupPasswordRequest,
        response: Response,
        signup_token: str | None = Cookie(default=None, alias=SIGNUP_COOKIE),
    ):
        try:
            signup_interactors.set_password(signup_token, data.password)
        except AuthError as error:
            raise http_error(error)
        response.delete_cookie(SIGNUP_COOKIE, **SIGNUP_COOKIE_OPTIONS)
        return {"message": "비밀번호를 저장했습니다. 로그인해 주세요."}

    return [login_router, callback_router, session_router, signup_router]
