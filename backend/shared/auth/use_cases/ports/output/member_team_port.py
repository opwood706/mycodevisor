from abc import ABC, abstractmethod


class MemberTeamPort(ABC):
    @abstractmethod
    def team_of(self, email: str, access_token: str) -> str | None:
        """Return the team registered for this email in public.users, or None if it is not registered."""
