from abc import ABC, abstractmethod


class SignupMemberPort(ABC):
    @abstractmethod
    def team_of(self, email: str) -> str | None:
        """Return the team registered for this lower-case email, or None if it is not registered."""
