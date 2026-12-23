from pydantic import BaseModel


# 이메일·번호·비밀번호의 규칙은 SignupInteractors가 확인하고 한국어 문구로 알린다.
class SignupCodeRequest(BaseModel):
    email: str


class SignupVerifyRequest(BaseModel):
    email: str
    code: str


class SignupPasswordRequest(BaseModel):
    password: str


class SignupSchema(BaseModel):
    """/signup/code, /signup/verify, /signup/password 응답."""

    message: str
