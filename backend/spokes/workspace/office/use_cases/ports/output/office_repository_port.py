from abc import ABC, abstractmethod


class OfficeRepositoryPort(ABC):
    """Stores the admin's staff changes, shared by the whole office (added staff and removed built-in staff)."""

    @abstractmethod
    def list_rows(self) -> list[dict]:
        """All of the admin's staff changes, oldest first."""

    @abstractmethod
    def insert_row(self, values: dict) -> bool:
        """Insert one row. False if the same agent or seat is already saved."""

    @abstractmethod
    def delete_row(self, agent_id: str) -> bool:
        """Delete one row. False if it does not exist."""
