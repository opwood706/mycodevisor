import uuid

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

# 추가한 직원이 앉을 빈자리 수. 프론트엔드 lib/office-layout.ts의 SPARE_SEATS 개수, office_agents.sql의 seat_index 범위와 같아야 한다.
SPARE_SEAT_COUNT = 7
# 다른 층에서 온 직원이 앉는 자리 수. 프론트엔드 lib/office-layout.ts의 FLOOR_SEATS 개수와 같아야 한다. 1층은 앞의 7자리를 추가한 직원과 함께 쓴다.
FLOOR_SEAT_COUNTS = {"office_1f": 10, "office_2f": 11}
# 자기 자리가 2층에 있는 기본 직원과 모든 층에 있는 기본 직원. 나머지는 1층이다. 프론트엔드 lib/office-layout.ts의 AGENTS와 같아야 한다.
SECOND_FLOOR_AGENT_IDS = {"claude_code", "claude_duet", "codex", "gemini", "muse", "pickle_adotall", "titanic_manager", "persona_manager"}
ALL_FLOORS_AGENT_IDS = {"manager"}
ROOM_NAMES = {"office_1f": "제1사무실", "office_2f": "제2사무실", "agent_room": "제2회의실"}
# 제2회의실(agent_room) 자리 수. 프론트엔드 lib/agent-room-layout.ts의 AGENT_ROOM_SEATS 개수, office_agent_rooms.sql의 seat_index 범위와 같아야 한다.
AGENT_ROOM_SEAT_COUNT = 12
# 캐릭터가 네 가지이던 때 저장된 값. 지금의 남직원·여직원으로 바꿔 보여 준다.
LEGACY_SPRITES = {"secretary": "female_staff", "marketing": "female_staff", "eng_qa": "male_staff", "hr": "male_staff"}


class OfficeStaffInteractors:
    """Adds, removes and moves office staff. Every method returns the full, updated staff changes."""

    def __init__(self, repository: OfficeRepositoryPort):
        self.repository = repository

    def list_staff(self) -> dict:
        rows = self.repository.list_rows()
        added_agents = [
            {**{key: row[key] for key in ("agent_id", "name", "role", "seat_index")}, "sprite": LEGACY_SPRITES.get(row["sprite"], row["sprite"]), "room_id": "office_1f", "is_personal": False}
            for row in rows
            if not row["is_removed"]
        ] + [
            {**{key: row[key] for key in ("agent_id", "name", "role", "seat_index", "room_id")}, "sprite": LEGACY_SPRITES.get(row["sprite"], row["sprite"]), "is_personal": True}
            for row in self.repository.list_member_agents()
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
        """Seat a new staff member at an empty desk in 제1사무실."""
        taken = self._taken_seats(self.list_staff(), "office_1f")
        seat_index = next((seat for seat in range(SPARE_SEAT_COUNT) if seat not in taken), None)
        if seat_index is None:
            raise OfficeStaffError(409, f"제1사무실에 빈자리가 없습니다. 직원은 {SPARE_SEAT_COUNT}명까지 추가할 수 있고, 2층에서 온 직원이나 팀원이 만든 직원이 앉은 자리는 쓸 수 없습니다.")
        agent_id = str(uuid.uuid4())
        if not self.repository.insert_row({"agent_id": agent_id, "name": name, "role": role, "sprite": sprite, "seat_index": seat_index}):
            raise OfficeStaffError(409, "다른 화면에서 같은 자리에 직원을 추가했습니다. 다시 시도해 주세요.")
        return self.list_staff()

    def add_personal_agent(self, user_id: str, name: str, role: str, sprite: str) -> str:
        """Seat the one staff member this account may make, on the first floor with an empty desk. Returns its agent_id."""
        if any(row["user_id"] == user_id for row in self.repository.list_member_agents()):
            raise OfficeStaffError(409, "내 직원은 한 명만 만들 수 있습니다. 새로 만들려면 지금 직원을 먼저 삭제해 주세요.")
        staff = self.list_staff()
        desk = next(((room_id, seat) for room_id in FLOOR_SEAT_COUNTS if (seat := self._free_seat(staff, room_id)) is not None), None)
        if desk is None:
            raise OfficeStaffError(409, "사무실에 빈자리가 없습니다. 관리자에게 문의해 주세요.")
        agent_id = str(uuid.uuid4())
        values = {"user_id": user_id, "agent_id": agent_id, "name": name, "role": role, "sprite": sprite, "room_id": desk[0], "seat_index": desk[1]}
        if not self.repository.insert_member_agent(values):
            raise OfficeStaffError(409, "다른 화면에서 이미 직원을 만들었거나 같은 자리를 썼습니다. 다시 시도해 주세요.")
        return agent_id

    def remove_agent(self, agent_id: str) -> dict:
        """Hide a built-in staff member (can be restored, back at their own desk) or delete an added one for good."""
        self.repository.delete_room(agent_id)
        if agent_id in AGENT_SCRIPTS:
            self.repository.insert_row({"agent_id": agent_id, "is_removed": True}) # 이미 뺀 직원이면 그대로 둔다.
        elif not self.repository.delete_row(agent_id) and not self.repository.delete_member_agent(agent_id):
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
        elif not self.repository.update_row(agent_id, {"name": name}) and not self.repository.update_member_agent(agent_id, {"name": name}):
            raise OfficeStaffError(404, "직원을 찾을 수 없습니다.")
        return self.list_staff()

    def move_agent(self, agent_id: str, room_id: str) -> dict:
        """Move a staff member to another room. Their own floor means their own desk; other rooms give the first empty seat."""
        staff = self.list_staff()
        present = {agent["agent_id"] for agent in staff["added_agents"]} | (set(AGENT_SCRIPTS) - set(staff["removed_agent_ids"]))
        if agent_id not in present:
            raise OfficeStaffError(404, "직원을 찾을 수 없습니다.")
        current = next((room for room in staff["agent_rooms"] if room["agent_id"] == agent_id), None)
        if current and current["room_id"] == room_id:
            return staff
        if self._is_own_floor(staff, agent_id, room_id):
            self.repository.delete_room(agent_id) # 이미 자기 자리에 있으면 지울 행이 없다.
            return self.list_staff()
        seat_index = None
        if room_id != "meeting_room":
            seat_index = self._free_seat(staff, room_id)
            if seat_index is None:
                raise OfficeStaffError(409, f"{ROOM_NAMES[room_id]}에 빈자리가 없습니다. 다른 직원을 먼저 옮겨 주세요.")
        if not self.repository.save_room({"agent_id": agent_id, "room_id": room_id, "seat_index": seat_index}):
            raise OfficeStaffError(409, "다른 화면에서 같은 자리에 직원을 옮겼습니다. 다시 시도해 주세요.")
        return self.list_staff()

    def _is_own_floor(self, staff: dict, agent_id: str, room_id: str) -> bool:
        added = next((agent for agent in staff["added_agents"] if agent["agent_id"] == agent_id), None)
        if added:
            return room_id == added["room_id"]
        if agent_id in ALL_FLOORS_AGENT_IDS:
            return room_id in FLOOR_SEAT_COUNTS
        return room_id == ("office_2f" if agent_id in SECOND_FLOOR_AGENT_IDS else "office_1f")

    def _taken_seats(self, staff: dict, room_id: str) -> set[int]:
        """Seats in use in this room. An added staff member's desk stays theirs while they are elsewhere."""
        taken = {room["seat_index"] for room in staff["agent_rooms"] if room["room_id"] == room_id}
        return taken | {agent["seat_index"] for agent in staff["added_agents"] if agent["room_id"] == room_id}

    def _free_seat(self, staff: dict, room_id: str) -> int | None:
        seats = list(range(FLOOR_SEAT_COUNTS.get(room_id, AGENT_ROOM_SEAT_COUNT)))
        if room_id == "office_1f":
            seats = seats[SPARE_SEAT_COUNT:] + seats[:SPARE_SEAT_COUNT] # 추가할 직원의 자리는 되도록 남겨 둔다.
        taken = self._taken_seats(staff, room_id)
        return next((seat for seat in seats if seat not in taken), None)
