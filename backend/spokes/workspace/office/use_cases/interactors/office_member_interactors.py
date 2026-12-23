from datetime import datetime, timedelta, timezone

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

ADMIN_DISPLAY_NAME = "관리자"
DISPLAY_NAME_MAX_LENGTH = 50  # office_members.sql의 display_name 길이와 같아야 한다.
# 이 시간 안에 입장 신호를 보낸 계정만 회의실에 있다고 본다. 프론트엔드 meeting-room.tsx는 5초마다 보낸다.
MEETING_TIMEOUT = timedelta(seconds=15)
SEAT_TAKEN = "다른 사람이 이미 앉은 자리입니다."


class OfficeMemberInteractors:
    """Lets each account pick one staff member and enter the meeting room as them.

    The staff methods return the full, updated member list, the meeting methods return who is in the meeting room and where they sit.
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
        rows, agent_ids, _ = self._update_meeting({})
        return self._members(rows, agent_ids)

    def take_seat(self, meeting_seat_id: str) -> dict:
        """Sit on this chair, leaving the previous one."""
        # 먼저 확인해야 거절당했을 때 원래 앉아 있던 자리를 잃지 않는다. 동시에 앉는 경우는 저장한 뒤 다시 걸러 낸다.
        rows = self.repository.list_members(in_meeting_since=datetime.now(timezone.utc) - MEETING_TIMEOUT)
        if self._is_taken(meeting_seat_id, rows, self._agent_ids()):
            raise OfficeStaffError(409, SEAT_TAKEN)
        rows, agent_ids, lost_seat = self._update_meeting({"meeting_seat_id": meeting_seat_id})
        if lost_seat:
            raise OfficeStaffError(409, SEAT_TAKEN)
        return self._members(rows, agent_ids)

    def leave_seat(self) -> dict:
        rows, agent_ids, _ = self._update_meeting({"meeting_seat_id": None})
        return self._members(rows, agent_ids)

    def leave_meeting(self) -> None:
        self.repository.update_meeting(self.user_id, {"meeting_seen_at": None, "meeting_seat_id": None})

    def _update_meeting(self, values: dict) -> tuple[list[dict], set[str], bool]:
        """Save my presence and the given values. Returns the rows in the meeting room, the office's agent ids,
        and whether I had to give up my seat because someone else is on it.

        Saving first and checking after means two accounts taking one chair at the same time can never both keep it.
        It also covers coming back after MEETING_TIMEOUT to a chair someone else took meanwhile.
        """
        now = datetime.now(timezone.utc)
        agent_ids = self._agent_ids()
        mine = self.repository.update_meeting(self.user_id, {"meeting_seen_at": now, **values})
        if mine is None or mine["agent_id"] not in agent_ids:
            raise OfficeStaffError(409, "먼저 직원 선택에서 내 직원을 골라 주세요.")
        rows = self.repository.list_members(in_meeting_since=now - MEETING_TIMEOUT)
        lost_seat = mine["meeting_seat_id"] is not None and self._is_taken(mine["meeting_seat_id"], rows, agent_ids)
        if lost_seat:
            self.repository.update_meeting(self.user_id, {"meeting_seat_id": None})
            rows = [{**row, "meeting_seat_id": None} if row["user_id"] == self.user_id else row for row in rows]
        return rows, agent_ids, lost_seat

    def _is_taken(self, meeting_seat_id: str, rows: list[dict], agent_ids: set[str]) -> bool:
        """Whether someone else in the meeting room is on this chair."""
        return any(row["meeting_seat_id"] == meeting_seat_id and row["user_id"] != self.user_id and row["agent_id"] in agent_ids for row in rows)

    def _members(self, rows: list[dict], agent_ids: set[str]) -> dict:
        return {
            "members": [
                {
                    "agent_id": row["agent_id"],
                    "display_name": row["display_name"],
                    "is_me": row["user_id"] == self.user_id,
                    "meeting_seat_id": row.get("meeting_seat_id"), # 회의실 밖 목록(/members)에는 없다.
                }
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
