from abc import ABC, abstractmethod
from uuid import UUID


class ShortcutRepositoryPort(ABC):
    """Stores the signed-in user's shortcuts. Each method returns the affected rows (id, name, url)."""

    @abstractmethod
    def list_rows(self) -> list[dict]:
        """All of the user's shortcuts, oldest first."""

    @abstractmethod
    def insert_row(self, values: dict) -> list[dict]:
        """Insert one shortcut and return the saved row."""

    @abstractmethod
    def update_row(self, shortcut_id: UUID, values: dict) -> list[dict]:
        """Update one of the user's shortcuts. Empty if it does not exist or belongs to someone else."""

    @abstractmethod
    def delete_row(self, shortcut_id: UUID) -> list[dict]:
        """Delete one of the user's shortcuts. Empty if it does not exist or belongs to someone else."""
