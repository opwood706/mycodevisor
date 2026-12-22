from abc import ABC, abstractmethod


class AdminAccountPort(ABC):
    @abstractmethod
    def emails(self) -> set[str]:
        """Return the registered admin emails in lower case. Empty means nobody is an admin."""

