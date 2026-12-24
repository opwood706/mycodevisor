import uuid

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

# 추가한 직원이 앉을 빈자리 수. 프론트엔드 lib/office-layout.ts의 SPARE_SEATS 개수, office_agents.sql의 seat_index 범위와 같아야 한다.
SPARE_SEAT_COUNT = 7
# 에이전트실 자리 수. 프론트엔드 lib/agent-room-layout.ts의 AGENT_ROOM_SEATS 개수, office_agent_rooms.sql의 seat_index 범위와 같아야 한다.
AGENT_ROOM_SEAT_COUNT = 12


class OfficeStaffInteractors:
    """Adds, removes and moves office staff. Every method returns the full, updated staff changes."""

    def __init__(self, repository: OfficeRepositoryPort):
        self.repository = repository

    def list_staff(self) -> dict:
        rows = self.repository.list_rows()
        added_agents = [
            {key: row[key] for key in ("agent_id", "name", "role", "sprite", "seat_index")}
            for row in rows
            if not row["is_removed"]
        ]
        removed_agent_ids = [row["agent_id"] for row in rows if row["is_removed"]]
        present = {agent["agent_id"] for agent in added_agents} | (set(AGENT_SCRIPTS) - set(removed_agent_ids))
        return {
            "added_agents": added_agents,
            "removed_agent_ids": removed_agent_ids,
            "agent_rooms": [
                {key: row[key] for key in ("agent_id", "room_id", "seat_index")}
                for row in self.repository.list_rooms()
                if row["agent_id"] in present
            ],
            "renamed_agents": [
                {"agent_id": row["agent_id"], "name": row["name"]} for row in self.repository.list_names() if row["agent_id"] in AGENT_SCRIPTS
            ],
        }

    def add_agent(self, name: str, role: str, sprite: str) -> dict:
        """Reserve an empty desk in 제1 사무실 for a new staff member and seat them in the agent room."""
        staff = self.list_staff()
        taken = {agent["seat_index"] for agent in staff["added_agents"]}
        seat_index = next((seat for seat in range(SPARE_SEAT_COUNT) if seat not in taken), None)
        if seat_index is None:
            raise OfficeStaffError(409, f"빈자리가 없습니다. 직원은 {SPARE_SEAT_COUNT}명까지 추가할 수 있습니다.")
        agent_id = str(uuid.uuid4())
        if not self.repository.insert_row({"agent_id": agent_id, "name": name, "role": role, "sprite": sprite, "seat_index": seat_index}):
            raise OfficeStaffError(409, "다른 화면에서 같은 자리에 직원을 추가했습니다. 다시 시도해 주세요.")
        agent_seat = self._free_agent_room_seat(staff)
        if agent_seat is not None: # 에이전트실이 꽉 찼으면 제1 사무실의 예약한 자리에 앉는다.
            self.repository.save_room({"agent_id": agent_id, "room_id": "agent_room", "seat_index": agent_seat})
        return self.list_staff()

    def remove_agent(self, agent_id: str) -> dict:
        """Hide a built-in staff member (can be restored, back at their own desk) or delete an added one for good."""
        self.repository.delete_room(agent_id)
        if agent_id in AGENT_SCRIPTS:
            self.repository.insert_row({"agent_id": agent_id, "is_removed": True}) # 이미 뺀 직원이면 그대로 둔다.
        elif not self.repository.delete_row(agent_id):
            raise OfficeStaffError(404, "직원을 찾을 수 없습니다.")
        return self.list_staff()

    def restore_agent(self, agent_id: str) -> dict:
        """Bring a removed built-in staff member back."""
        if agent_id not in AGENT_SCRIPTS:
            raise OfficeStaffError(404, "복원할 수 있는 직원이 아닙니다.")
        self.repository.delete_row(agent_id) # 이미 복원된 직원이면 지울 행이 없다.
        return self.list_staff()

    def rename_agent(self, agent_id: str, name: str) -> dict:
        """Rename a staff member. A built-in staff member's name is kept even while they are removed."""
        if agent_id in AGENT_SCRIPTS:
            self.repository.save_name({"agent_id": agent_id, "name": name})
        elif not self.repository.update_row(agent_id, {"name": name}):
            raise OfficeStaffError(404, "직원을 찾을 수 없습니다.")
        return self.list_staff()

    def move_agent(self, agent_id: str, room_id: str) -> dict:
        """Move a staff member to another room. 제1 사무실 means their own desk; the agent room gives the first empty desk."""
        staff = self.list_staff()
        present = {agent["agent_id"] for agent in staff["added_agents"]} | (set(AGENT_SCRIPTS) - set(staff["removed_agent_ids"]))
        if agent_id not in present:
            raise OfficeStaffError(404, "직원을 찾을 수 없습니다.")
        current = next((room for room in staff["agent_rooms"] if room["agent_id"] == agent_id), None)
        if (current["room_id"] if current else "office") == room_id:
            return staff
        if room_id == "office":
            self.repository.delete_room(agent_id)
            return self.list_staff()
        seat_index = None
        if room_id == "agent_room":
            seat_index = self._free_agent_room_seat(staff)
            if seat_index is None:
                raise OfficeStaffError(409, f"에이전트실에 빈자리가 없습니다. 에이전트실에는 {AGENT_ROOM_SEAT_COUNT}명까지 앉을 수 있습니다.")
        if not self.repository.save_room({"agent_id": agent_id, "room_id": room_id, "seat_index": seat_index}):
            raise OfficeStaffError(409, "다른 화면에서 같은 자리에 직원을 옮겼습니다. 다시 시도해 주세요.")
        return self.list_staff()

    def _free_agent_room_seat(self, staff: dict) -> int | None:
        taken = {room["seat_index"] for room in staff["agent_rooms"] if room["room_id"] == "agent_room"}
        return next((seat for seat in range(AGENT_ROOM_SEAT_COUNT) if seat not in taken), None)
