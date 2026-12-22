from pydantic import BaseModel


class LoginSchema(BaseModel):
    """이메일 로그인 요청 (프론트 login-form)."""

    email: str
    password: str
