from abc import ABC, abstractmethod


class GoogleOauthPort(ABC):
    @abstractmethod
    def authorization_url(self, state: str) -> str:
        """Return the Google sign-in page URL for this state."""

    @abstractmethod
    def exchange_code(self, code: str) -> dict:
        """Trade the one-time code for Google tokens (id_token, access_token)."""

    @abstractmethod
    def verified_email(self, tokens: dict) -> str | None:
        """Return the Google account email from exchange_code's tokens, or None if Google has not verified it."""
