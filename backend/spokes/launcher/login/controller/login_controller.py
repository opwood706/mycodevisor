from fastapi import APIRouter, HTTPException, Request, Response #컨트롤러에 살고있는 애들을 라우터
from fastapi.responses import RedirectResponse
from backend.spokes.launcher.login.model.login_model import GoogleLoginRequest, GoogleLoginResult, GoogleLoginStart
from backend.spokes.launcher.login.service.login_service import LoginError, LoginService


router = APIRouter(prefix="/login") # 라우터 객체 생성 
callback_router = APIRouter(prefix="/auth/google") # Google Cloud Console에 등록된 주소

SESSION_COOKIE = "access_token"
# HttpOnly라서 화면 코드는 토큰을 읽을 수 없다. 설정과 삭제에 같은 속성을 써야 한다.
SESSION_COOKIE_OPTIONS = {"httponly": True, "secure": True, "samesite": "lax", "path": "/"}

def set_session_cookie(response: Response, access_token: str, expires_in: int) -> None:
    response.set_cookie(SESSION_COOKIE, access_token, max_age=expires_in, **SESSION_COOKIE_OPTIONS)

@router.get("/login") # get 요청이 들어오면 이 함수가 실행됨
def login():
    return {"message": "Login engineering point"}

@router.post("/google/start", response_model=GoogleLoginStart) # 구글 로그인 화면 주소를 돌려줌
def start_google_login(request: Request):
    try:
        return LoginService().start_google_login(request.headers.get("origin"), request.app.state.cors_origins)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)

@router.post("/google", response_model=GoogleLoginResult) # 구글이 돌려준 코드를 검증하고 로그인시킴
def finish_google_login(data: GoogleLoginRequest, response: Response):
    try:
        login_result = LoginService().finish_google_login(data.code)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)
    set_session_cookie(response, login_result["access_token"], login_result["expires_in"])
    return {"authenticated": True, "user": login_result["user"]}

@callback_router.get("/callback") # 구글이 로그인 후 호출함. 코드를 프론트 페이지로 넘겨줌
def google_callback(request: Request, state: str = "", code: str | None = None):
    try:
        return RedirectResponse(LoginService().frontend_callback_url(state, code, request.app.state.cors_origins), status_code=303)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)
