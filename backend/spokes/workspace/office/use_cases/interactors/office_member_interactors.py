from datetime import datetime, timedelta, timezone

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

ADMIN_DISPLAY_NAME = "관리자"
DISPLAY_NAME_MAX_LENGTH = 50  # office_members.sql의 display_name 길이와 같아야 한다.
# 이 시간 안에 입장 신호를 보낸 계정만 회의실에 있다고 본다. 프론트엔드 meeting-room.tsx는 5초마다 보낸다.
MEETING_TIMEOUT = timedelta(seconds=15)


class OfficeMemberInteractors:
    """Lets each account pick one staff member and enter the meeting room as them.

    The staff methods return the full, updated member list, enter_meeting returns who is in the meeting room.
    """

    def __init__(self, repository: OfficeRepositoryPort, user_id: str, email: str):
        self.repository = repository
        self.user_id = user_id
        self.email = email

    def list_members(self) -> dict:
        return self._members(self.repository.list_members(), self._agent_ids())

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

    def enter_meeting(self) -> dict:
        """Enter the meeting room, or stay in it. Must be called again within MEETING_TIMEOUT to stay visible."""
        now = datetime.now(timezone.utc)
        agent_ids = self._agent_ids()
        mine = self.repository.set_meeting_seen_at(self.user_id, now)
        if mine is None or mine["agent_id"] not in agent_ids:
            raise OfficeStaffError(409, "먼저 직원 선택에서 내 직원을 골라 주세요.")
        return self._members(self.repository.list_members(in_meeting_since=now - MEETING_TIMEOUT), agent_ids)

    def leave_meeting(self) -> None:
        self.repository.set_meeting_seen_at(self.user_id, None)

    def _members(self, rows: list[dict], agent_ids: set[str]) -> dict:
        return {
            "members": [
                {"agent_id": row["agent_id"], "display_name": row["display_name"], "is_me": row["user_id"] == self.user_id}
                for row in rows
                if row["agent_id"] in agent_ids # 관리자가 뺀 직원을 고른 계정은 선택하지 않은 것으로 본다.
            ]
        }

    def _agent_ids(self) -> set[str]:
        staff = OfficeStaffInteractors(self.repository).list_staff()
        return (set(AGENT_SCRIPTS) - set(staff["removed_agent_ids"])) | {agent["agent_id"] for agent in staff["added_agents"]}

    def _display_name(self) -> str:
        user = self.repository.find_user(self.email.strip().lower())
        if user is None: # 회원 표에 없어도 들어올 수 있는 계정은 관리자뿐이다.
            return ADMIN_DISPLAY_NAME
        return ((user["name"] or "").strip() or self.email.partition("@")[0])[:DISPLAY_NAME_MAX_LENGTH]
