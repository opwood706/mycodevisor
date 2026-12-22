from pydantic import BaseModel


class SessionUser(BaseModel):
    id: str
    email: str | None


class SessionSchema(BaseModel):
    """/login, /session, /logout 응답."""

    authenticated: bool
    user: SessionUser | None
    is_admin: bool
