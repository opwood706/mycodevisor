from abc import ABC, abstractmethod
from datetime import datetime


class OfficeRepositoryPort(ABC):
    """Stores the admin's staff changes, shared by the whole office (added staff and removed built-in staff),
    and which staff member each account chose."""

    @abstractmethod
    def list_rows(self) -> list[dict]:
        """All of the admin's staff changes, oldest first."""

    @abstractmethod
    def insert_row(self, values: dict) -> bool:
        """Insert one row. False if the same agent or seat is already saved."""

    @abstractmethod
    def delete_row(self, agent_id: str) -> bool:
        """Delete one row. False if it does not exist."""

    @abstractmethod
    def update_row(self, agent_id: str, values: dict) -> bool:
        """Update one added staff member's row. False if it does not exist."""

    @abstractmethod
    def list_names(self) -> list[dict]:
        """Built-in staff the admin renamed: agent_id, name."""

    @abstractmethod
    def save_name(self, values: dict) -> None:
        """Save a built-in staff member's name, replacing their previous one."""

    @abstractmethod
    def list_member_agents(self) -> list[dict]:
        """Staff that members made for themselves, oldest first: user_id, agent_id, name, role, sprite, room_id, seat_index."""

    @abstractmethod
    def insert_member_agent(self, values: dict) -> bool:
        """Insert one. False if the account already has one or the desk is taken."""

    @abstractmethod
    def delete_member_agent(self, agent_id: str) -> bool:
        """False if there is no such staff member."""

    @abstractmethod
    def update_member_agent(self, agent_id: str, values: dict) -> bool:
        """False if there is no such staff member."""

    @abstractmethod
    def list_rooms(self) -> list[dict]:
        """Staff placed outside their own desk: agent_id, room_id, seat_index."""

    @abstractmethod
    def save_room(self, values: dict) -> bool:
        """Save where the staff member is, replacing their previous room. False if the seat is already taken."""

    @abstractmethod
    def delete_room(self, agent_id: str) -> None:
        """Send the staff member back to their own desk, if they were elsewhere."""

    @abstractmethod
    def list_members(self, in_meeting_since: datetime | None = None) -> list[dict]:
        """Every account's choice: user_id, agent_id, display_name. With in_meeting_since, only accounts
        seen in the meeting room at or after that time, plus their meeting_seat_id (None: standing)."""

    @abstractmethod
    def update_meeting(self, user_id: str, values: dict) -> dict | None:
        """Update when the account was last in the meeting room (meeting_seen_at, None: it left) and/or its seat
        (meeting_seat_id, None: standing). Returns its choice, or None if it has none."""

    @abstractmethod
    def list_online_ids(self, since: datetime) -> set[str]:
        """user_id of every account seen in the office at or after this time."""

    @abstractmethod
    def save_presence(self, user_id: str, seen_at: datetime) -> None:
        """Save when the account was last seen in the office."""

    @abstractmethod
    def delete_presence(self, user_id: str) -> None:
        """The account left the office."""

    @abstractmethod
    def list_positions(self, room_id: str) -> list[dict]:
        """Accounts whose last opened room is this one: user_id, x, y (None: the default spot)."""

    @abstractmethod
    def save_position(self, values: dict) -> None:
        """Save the account's room and spot (user_id, room_id, x, y), replacing its previous one."""

    @abstractmethod
    def list_messages(self, room_id: str, limit: int) -> list[dict]:
        """The room's latest chat messages, newest first: message_id, user_id, display_name, content, created_at."""

    @abstractmethod
    def insert_message(self, values: dict) -> None:
        """Save one chat message: room_id, user_id, display_name, content."""

    @abstractmethod
    def save_member(self, values: dict) -> bool:
        """Save the account's choice, replacing its previous one. False if another account has that staff member."""

    @abstractmethod
    def delete_member(self, user_id: str) -> None:
        """Delete the account's choice, if any."""

    @abstractmethod
    def list_approved_ids(self) -> set[str]:
        """user_ids approved for 제1회의실 that the signed-in account may see: all for the admin, only its own for others."""

    @abstractmethod
    def approve_member(self, user_id: str) -> None:
        """Allow the account into 제1회의실. Does nothing if it is already approved."""

    @abstractmethod
    def revoke_member(self, user_id: str) -> None:
        """Take the approval back, if any."""

    @abstractmethod
    def find_user(self, email: str) -> dict | None:
        """The signed-in user's own name in public.users, or None if they are not registered there."""
