from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

# 추가한 직원이 앉을 빈자리 수. 프론트엔드 lib/office-layout.ts의 SPARE_SEATS 개수, office_agents.sql의 seat_index 범위와 같아야 한다.
SPARE_SEAT_COUNT = 7


class OfficeStaffInteractors:
    """Adds and removes office staff. Every method returns the full, updated staff changes."""

    def __init__(self, repository: OfficeRepositoryPort):
        self.repository = repository

    def list_staff(self) -> dict:
        rows = self.repository.list_rows()
        return {
            "added_agents": [
                {key: row[key] for key in ("agent_id", "name", "role", "sprite", "seat_index")}
                for row in rows
                if not row["is_removed"]
            ],
            "removed_agent_ids": [row["agent_id"] for row in rows if row["is_removed"]],
        }

    def add_agent(self, name: str, role: str, sprite: str) -> dict:
        """Seat a new staff member at the first empty desk."""
        taken = {agent["seat_index"] for agent in self.list_staff()["added_agents"]}
        seat_index = next((seat for seat in range(SPARE_SEAT_COUNT) if seat not in taken), None)
        if seat_index is None:
            raise OfficeStaffError(409, f"빈자리가 없습니다. 직원은 {SPARE_SEAT_COUNT}명까지 추가할 수 있습니다.")
        if not self.repository.insert_row({"name": name, "role": role, "sprite": sprite, "seat_index": seat_index}):
            raise OfficeStaffError(409, "다른 화면에서 같은 자리에 직원을 추가했습니다. 다시 시도해 주세요.")
        return self.list_staff()

    def remove_agent(self, agent_id: str) -> dict:
        """Hide a built-in staff member (can be restored) or delete an added one for good."""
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
