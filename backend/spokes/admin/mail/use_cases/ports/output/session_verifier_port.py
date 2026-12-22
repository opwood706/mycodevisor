from abc import ABC, abstractmethod


class SessionVerifierPort(ABC):
    @abstractmethod
    def verify(self, access_token: str) -> dict:
        """Return the logged-in user, or raise when the token is not valid."""
