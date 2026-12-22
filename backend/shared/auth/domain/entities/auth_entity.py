from dataclasses import dataclass


@dataclass(frozen=True)
class AuthUser:
    id: str | None
    email: str | None

    def is_admin(self, admin_emails: set[str]) -> bool:
        return bool(self.email) and self.email.strip().lower() in admin_emails


@dataclass(frozen=True)
class AuthEntity:
    """A signed-in session: the token stored in the cookie and the user it belongs to."""

    access_token: str
    expires_in: int
    user: AuthUser
