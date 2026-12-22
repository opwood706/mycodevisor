from dataclasses import dataclass


@dataclass(frozen=True)
class AuthUser:
    id: str | None
    email: str | None


@dataclass(frozen=True)
class AuthEntity:
    """A signed-in session: the token stored in the cookie and the user it belongs to."""

    access_token: str
    expires_in: int
    user: AuthUser
