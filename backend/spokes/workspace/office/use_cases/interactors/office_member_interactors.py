from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

ADMIN_DISPLAY_NAME = "관리자"
DISPLAY_NAME_MAX_LENGTH = 50  # office_members.sql의 display_name 길이와 같아야 한다.


class OfficeMemberInteractors:
    """Lets each account pick one staff member. Every method returns the full, updated member list."""

    def __init__(self, repository: OfficeRepositoryPort, user_id: str, email: str):
        self.repository = repository
        self.user_id = user_id
        self.email = email

    def list_members(self) -> dict:
        agent_ids = self._agent_ids()
        return {
            "members": [
                {"agent_id": row["agent_id"], "display_name": row["display_name"], "is_me": row["user_id"] == self.user_id}
                for row in self.repository.list_members()
                if row["agent_id"] in agent_ids # 관리자가 뺀 직원을 고른 계정은 선택하지 않은 것으로 본다.
            ]
        }

    def select_agent(self, agent_id: str) -> dict:
        """Make this staff member the account's own, replacing its previous choice."""
        if agent_id not in self._agent_ids():
            raise OfficeStaffError(404, "사무실에 없는 직원입니다. 목록을 다시 확인해 주세요.")
        if not self.repository.save_member({"user_id": self.user_id, "agent_id": agent_id, "display_name": self._display_name()}):
            raise OfficeStaffError(409, "다른 사람이 이미 선택한 직원입니다.")
        return self.list_members()

    def clear_agent(self) -> dict:
        self.repository.delete_member(self.user_id) # 이미 선택을 풀었으면 지울 행이 없다.
        return self.list_members()

    def _agent_ids(self) -> set[str]:
        staff = OfficeStaffInteractors(self.repository).list_staff()
        return (set(AGENT_SCRIPTS) - set(staff["removed_agent_ids"])) | {agent["agent_id"] for agent in staff["added_agents"]}

    def _display_name(self) -> str:
        user = self.repository.find_user(self.email.strip().lower())
        if user is None: # 회원 표에 없어도 들어올 수 있는 계정은 관리자뿐이다.
            return ADMIN_DISPLAY_NAME
        return ((user["name"] or "").strip() or self.email.partition("@")[0])[:DISPLAY_NAME_MAX_LENGTH]
