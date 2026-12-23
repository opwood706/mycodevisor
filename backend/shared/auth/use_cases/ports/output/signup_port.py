from abc import ABC, abstractmethod


class SignupPort(ABC):
    @abstractmethod
    def send_code(self, email: str) -> None:
        """Email a one-time code, creating the account if there is none."""

    @abstractmethod
    def verify_code(self, email: str, code: str) -> str | None:
        """Return an access token for the email's owner, or None if the code is wrong or expired."""

    @abstractmethod
    def set_password(self, access_token: str, password: str) -> None:
        """Save the password of the token's user."""
