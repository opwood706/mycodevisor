from pydantic import BaseModel


class LoginModel:
    def __init__(self):
        pass


# 구글 로그인 화면 주소 (프론트 GoogleLoginStart 타입과 같아야 함)
class GoogleLoginStart(BaseModel):
    authorization_url: str
    state: str


# 구글이 로그인 후 프론트로 돌려준 일회용 코드
class GoogleLoginRequest(BaseModel):
    code: str


class GoogleLoginUser(BaseModel):
    id: str
    email: str


# 로그인 승인 결과 (프론트 GoogleLoginResult 타입과 같아야 함)
class GoogleLoginResult(BaseModel):
    authenticated: bool
    access_token: str
    user: GoogleLoginUser
