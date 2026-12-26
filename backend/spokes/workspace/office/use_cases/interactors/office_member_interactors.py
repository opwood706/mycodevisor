from datetime import datetime, timedelta, timezone

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

ADMIN_DISPLAY_NAME = "관리자"
DISPLAY_NAME_MAX_LENGTH = 50  # office_members.sql의 display_name 길이와 같아야 한다.
# 이 시간 안에 입장 신호를 보낸 계정만 회의실에 있다고 본다. 프론트엔드 meeting-room.tsx는 5초마다 보낸다.
MEETING_TIMEOUT = timedelta(seconds=15)
# 이 시간 안에 신호를 보낸 계정만 사무실을 이용 중이라고 본다. 프론트엔드 admin-office.tsx는 10초마다 보낸다.
ONLINE_TIMEOUT = timedelta(seconds=25)
NOT_APPROVED = "제1회의실은 관리자가 인증한 팀원만 들어갈 수 있습니다. 관리자에게 인증을 요청해 주세요."
CHAT_MESSAGE_LIMIT = 50 # 채팅창에 보여 주는 최근 메시지 수
SAME_SPOT = 0.01 # 두 좌표가 같은 의자인지 볼 때 허용하는 차이
SEAT_TAKEN = "다른 사람이 이미 앉은 자리입니다."


class OfficeMemberInteractors:
    """Lets each account pick one staff member and enter the meeting room as them.

    The staff methods return the full, updated member list, the meeting methods return who is in the meeting room and where they sit.
    """

    def __init__(self, repository: OfficeRepositoryPort, user_id: str, email: str, is_admin: bool):
        self.repository = repository
        self.user_id = user_id
        self.email = email
        self.is_admin = is_admin

    def list_members(self) -> dict:
        return self._members(self.repository.list_members(), self._agent_ids(), self._online_ids())

    def select_agent(self, agent_id: str) -> dict:
        """Make this staff member the account's own, replacing its previous choice. Only admins may pick built-in staff."""
        if agent_id not in self._agent_ids():
            raise OfficeStaffError(404, "사무실에 없는 직원입니다. 목록을 다시 확인해 주세요.")
        if not self.is_admin and agent_id in AGENT_SCRIPTS:
            raise OfficeStaffError(403, "기본 직원은 관리자만 선택할 수 있습니다. 추가된 직원 중에서 골라 주세요.")
        if any(row["agent_id"] == agent_id and row["user_id"] != self.user_id for row in self.repository.list_member_agents()):
            raise OfficeStaffError(403, "다른 팀원이 만든 직원은 선택할 수 없습니다.")
        if not self.repository.save_member({"user_id": self.user_id, "agent_id": agent_id, "display_name": self._display_name()}):
            raise OfficeStaffError(409, "다른 사람이 이미 선택한 직원입니다.")
        return self.list_members()

    def clear_agent(self) -> dict:
        self.repository.delete_member(self.user_id) # 이미 선택을 풀었으면 지울 행이 없다.
        return self.list_members()

    def get_personal_agent(self) -> dict:
        """The staff member this account made, with the staff and member lists."""
        personal_agent_id = self._personal_agent_id()
        staff = OfficeStaffInteractors(self.repository).list_staff()
        members = self._members(self.repository.list_members(), self._ids_of(staff), self._online_ids())
        return {"personal_agent_id": personal_agent_id, "staff": staff, **members}

    def enter_office(self) -> dict:
        """Show this account as using the office. Must be called again within ONLINE_TIMEOUT to stay online.
        Returns the latest staff and members, so open offices follow each other's changes."""
        self.repository.save_presence(self.user_id, datetime.now(timezone.utc))
        return self.get_personal_agent()

    def leave_office(self) -> None:
        self.repository.delete_presence(self.user_id)

    def create_personal_agent(self, name: str, role: str, sprite: str) -> dict:
        """Make this account's one staff member and choose it as the account's own."""
        self.select_agent(OfficeStaffInteractors(self.repository).add_personal_agent(self.user_id, name, role, sprite))
        return self.get_personal_agent()

    def delete_personal_agent(self) -> dict:
        agent_id = self._personal_agent_id()
        if agent_id is None:
            raise OfficeStaffError(404, "만든 직원이 없습니다. 화면을 새로고침해 주세요.")
        self.repository.delete_room(agent_id) # 권한이 만든 직원에 달려 있어 직원보다 먼저 지운다.
        self.repository.delete_member_agent(agent_id)
        if any(row["user_id"] == self.user_id and row["agent_id"] == agent_id for row in self.repository.list_members()):
            self.repository.delete_member(self.user_id)
        return self.get_personal_agent()

    def enter_meeting(self) -> dict:
        """Enter the meeting room, or stay in it. Must be called again within MEETING_TIMEOUT to stay visible."""
        self._require_approval()
        rows, agent_ids, _ = self._update_meeting({})
        return self._members(rows, agent_ids)

    def take_seat(self, meeting_seat_id: str) -> dict:
        """Sit on this chair, leaving the previous one."""
        self._require_approval()
        # 먼저 확인해야 거절당했을 때 원래 앉아 있던 자리를 잃지 않는다. 동시에 앉는 경우는 저장한 뒤 다시 걸러 낸다.
        rows = self.repository.list_members(in_meeting_since=datetime.now(timezone.utc) - MEETING_TIMEOUT)
        if self._is_taken(meeting_seat_id, rows, self._agent_ids()):
            raise OfficeStaffError(409, SEAT_TAKEN)
        rows, agent_ids, lost_seat = self._update_meeting({"meeting_seat_id": meeting_seat_id})
        if lost_seat:
            raise OfficeStaffError(409, SEAT_TAKEN)
        return self._members(rows, agent_ids)

    def leave_seat(self) -> dict:
        self._require_approval()
        rows, agent_ids, _ = self._update_meeting({"meeting_seat_id": None})
        return self._members(rows, agent_ids)

    def leave_meeting(self) -> None:
        self.repository.update_meeting(self.user_id, {"meeting_seen_at": None, "meeting_seat_id": None})

    def list_positions(self, room_id: str) -> dict:
        """Everyone looking at this room right now, and where they walked their staff member to."""
        self._require_room(room_id)
        return self._positions(room_id)

    def save_position(self, room_id: str, x: float | None, y: float | None, is_seated: bool = False) -> dict:
        """Walk my staff member to this spot. None sends them back to their default spot, which entering a room also does.
        is_seated: the spot is a chair, so it is refused while someone else is on it."""
        self._require_room(room_id)
        if is_seated and any(self._is_same_spot(row, x, y) for row in self._positions(room_id)["positions"] if not row["is_me"]):
            raise OfficeStaffError(409, SEAT_TAKEN)
        self.repository.save_position({"user_id": self.user_id, "room_id": room_id, "x": x, "y": y})
        return self._positions(room_id)

    def list_messages(self, room_id: str) -> dict:
        self._require_room(room_id)
        return self._messages(room_id)

    def send_message(self, room_id: str, content: str) -> dict:
        self._require_room(room_id)
        self.repository.insert_message({"room_id": room_id, "user_id": self.user_id, "display_name": self._display_name(), "content": content})
        return self._messages(room_id)

    def _require_room(self, room_id: str) -> None:
        if room_id == "meeting_room":
            self._require_approval()

    def _is_same_spot(self, row: dict, x: float | None, y: float | None) -> bool:
        if None in (row["x"], row["y"], x, y):
            return False
        return abs(row["x"] - x) < SAME_SPOT and abs(row["y"] - y) < SAME_SPOT

    def _positions(self, room_id: str) -> dict:
        rows = self.repository.list_positions(room_id)
        if not rows:
            return {"positions": []}
        agent_ids = {row["user_id"]: row["agent_id"] for row in self.repository.list_members()}
        online_ids = self._online_ids() | {self.user_id}
        return {
            "positions": [
                {"agent_id": agent_ids[row["user_id"]], "is_me": row["user_id"] == self.user_id, "x": row["x"], "y": row["y"]}
                for row in rows
                if row["user_id"] in agent_ids and row["user_id"] in online_ids
            ]
        }

    def _messages(self, room_id: str) -> dict:
        """The latest messages, oldest first."""
        return {
            "messages": [
                {
                    "message_id": row["message_id"],
                    "display_name": row["display_name"],
                    "is_me": row["user_id"] == self.user_id,
                    "content": row["content"],
                    "created_at": row["created_at"],
                }
                for row in reversed(self.repository.list_messages(room_id, CHAT_MESSAGE_LIMIT))
            ]
        }

    def _require_approval(self) -> None:
        """Only admins and the members an admin approved may use 제1회의실."""
        if not self.is_admin and self.user_id not in self.repository.list_approved_ids():
            raise OfficeStaffError(403, NOT_APPROVED)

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

    def _members(self, rows: list[dict], agent_ids: set[str], online_ids: set[str] | None = None) -> dict:
        """online_ids: None when every row is in the meeting room, which means they are all online."""
        return {
            "members": [
                {
                    "agent_id": row["agent_id"],
                    "display_name": row["display_name"],
                    "is_me": row["user_id"] == self.user_id,
                    "is_online": online_ids is None or row["user_id"] in online_ids,
                    "meeting_seat_id": row.get("meeting_seat_id"), # 회의실 밖 목록(/members)에는 없다.
                }
                for row in rows
                if row["agent_id"] in agent_ids # 관리자가 뺀 직원을 고른 계정은 선택하지 않은 것으로 본다.
            ]
        }

    def _personal_agent_id(self) -> str | None:
        return next((row["agent_id"] for row in self.repository.list_member_agents() if row["user_id"] == self.user_id), None)

    def _agent_ids(self) -> set[str]:
        return self._ids_of(OfficeStaffInteractors(self.repository).list_staff())

    def _online_ids(self) -> set[str]:
        return self.repository.list_online_ids(datetime.now(timezone.utc) - ONLINE_TIMEOUT)

    def _ids_of(self, staff: dict) -> set[str]:
        return (set(AGENT_SCRIPTS) - set(staff["removed_agent_ids"])) | {agent["agent_id"] for agent in staff["added_agents"]}

    def _display_name(self) -> str:
        user = self.repository.find_user(self.email.strip().lower())
        if user is None: # 회원 표에 없어도 들어올 수 있는 계정은 관리자뿐이다.
            return ADMIN_DISPLAY_NAME
        return ((user["name"] or "").strip() or self.email.partition("@")[0])[:DISPLAY_NAME_MAX_LENGTH]
