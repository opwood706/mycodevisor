"""2층 직원, 새 직원의 자리, 제1회의실 인증을 고정한다. 저장소는 메모리로 흉내 낸다."""

import json
import re
from pathlib import Path

import pytest

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS, OfficeInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_meeting_approval_interactors import OfficeMeetingApprovalInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_member_interactors import ONLINE_TIMEOUT, OfficeMemberInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import (
    ALL_FLOORS_AGENT_IDS,
    FLOOR_SEAT_COUNTS,
    SECOND_FLOOR_AGENT_IDS,
    OfficeStaffInteractors,
)
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort
from backend.tests.conftest import MEMBER

SECOND_FLOOR = ["claude_code", "claude_duet", "codex", "gemini", "muse", "pickle_adotall", "titanic_manager", "persona_manager"]


class FakeOfficeRepository(OfficeRepositoryPort):
    def __init__(self):
        self.rows, self.rooms, self.members, self.approved, self.member_agents, self.presence = [], [], {}, set(), [], {}
        self.positions, self.messages = {}, []

    def list_rows(self):
        return self.rows

    def insert_row(self, values):
        self.rows.append({"name": None, "role": None, "sprite": None, "seat_index": None, "is_removed": False, **values})
        return True

    def delete_row(self, agent_id):
        before = len(self.rows)
        self.rows = [row for row in self.rows if row["agent_id"] != agent_id]
        return len(self.rows) < before

    def update_row(self, agent_id, values):
        return False

    def list_names(self):
        return []

    def save_name(self, values):
        pass

    def list_member_agents(self):
        return self.member_agents

    def insert_member_agent(self, values):
        self.member_agents.append(values)
        return True

    def delete_member_agent(self, agent_id):
        before = len(self.member_agents)
        self.member_agents = [row for row in self.member_agents if row["agent_id"] != agent_id]
        return len(self.member_agents) < before

    def update_member_agent(self, agent_id, values):
        return any(row["agent_id"] == agent_id and (row.update(values) or True) for row in self.member_agents)

    def list_rooms(self):
        return self.rooms

    def save_room(self, values):
        self.delete_room(values["agent_id"])
        self.rooms.append(values)
        return True

    def delete_room(self, agent_id):
        self.rooms = [room for room in self.rooms if room["agent_id"] != agent_id]

    def list_members(self, in_meeting_since=None):
        rows = self.members.values()
        return [row for row in rows if not in_meeting_since or (row["meeting_seen_at"] and row["meeting_seen_at"] >= in_meeting_since)]

    def update_meeting(self, user_id, values):
        if user_id not in self.members:
            return None
        self.members[user_id].update(values)
        return self.members[user_id]

    def list_online_ids(self, since):
        return {user_id for user_id, seen_at in self.presence.items() if seen_at >= since}

    def save_presence(self, user_id, seen_at):
        self.presence[user_id] = seen_at

    def delete_presence(self, user_id):
        self.presence.pop(user_id, None)

    def list_positions(self, room_id):
        return [row for row in self.positions.values() if row["room_id"] == room_id]

    def save_position(self, values):
        self.positions[values["user_id"]] = values

    def list_messages(self, room_id, limit):
        return [row for row in reversed(self.messages) if row["room_id"] == room_id][:limit]

    def insert_message(self, values):
        self.messages.append({"message_id": len(self.messages) + 1, "created_at": "2026-12-26T00:00:00+00:00", **values})

    def save_member(self, values):
        self.members[values["user_id"]] = {"meeting_seen_at": None, "meeting_seat_id": None, **values}
        return True

    def delete_member(self, user_id):
        self.members.pop(user_id, None)

    def list_approved_ids(self):
        return self.approved

    def approve_member(self, user_id):
        self.approved.add(user_id)

    def revoke_member(self, user_id):
        self.approved.discard(user_id)

    def find_user(self, email):
        return {"name": "팀원"}


@pytest.fixture
def repository():
    return FakeOfficeRepository()


def member(repository, is_admin=False):
    OfficeMemberInteractors(repository, "user-1", MEMBER, True).select_agent("codex") # 기본 직원은 관리자만 고를 수 있다.
    return OfficeMemberInteractors(repository, "user-1", MEMBER, is_admin)


def test_only_admins_pick_built_in_staff(repository):
    me = OfficeMemberInteractors(repository, "user-1", MEMBER, False)
    with pytest.raises(OfficeStaffError) as error:
        me.select_agent("codex")
    assert error.value.status_code == 403 and repository.members == {}
    added = OfficeStaffInteractors(repository).add_agent("고객 A", "고객", "male_staff")["added_agents"][0]
    assert me.select_agent(added["agent_id"])["members"][0]["agent_id"] == added["agent_id"]


def test_staff_saved_with_an_old_character_show_the_new_one(repository):
    for seat_index, sprite in enumerate(("secretary", "marketing", "eng_qa", "hr", "male_staff", "female_staff")):
        repository.insert_row({"agent_id": sprite, "name": "이름", "role": "역할", "sprite": sprite, "seat_index": seat_index})
    shown = [agent["sprite"] for agent in OfficeStaffInteractors(repository).list_staff()["added_agents"]]
    assert shown == ["female_staff", "female_staff", "male_staff", "male_staff", "male_staff", "female_staff"]


def test_each_account_makes_one_staff_member(repository):
    me, other = (OfficeMemberInteractors(repository, user_id, MEMBER, False) for user_id in ("user-1", "user-2"))
    made = me.create_personal_agent("나비", "디자인", "male_staff")
    agent_id = made["personal_agent_id"]
    assert made["members"][0]["agent_id"] == agent_id and made["members"][0]["is_me"]
    assert [agent["is_personal"] for agent in made["staff"]["added_agents"]] == [True] and "user-1" not in json.dumps(made)
    assert other.get_personal_agent()["personal_agent_id"] is None
    for action, status in ((lambda: me.create_personal_agent("둘째", "개발", "male_staff"), 409), (lambda: other.select_agent(agent_id), 403), (other.delete_personal_agent, 404)):
        with pytest.raises(OfficeStaffError) as error:
            action()
        assert error.value.status_code == status
    OfficeStaffInteractors(repository).move_agent(agent_id, "agent_room")
    after = me.delete_personal_agent()
    assert after["personal_agent_id"] is None and after["members"] == [] and repository.rooms == repository.member_agents == []


def test_online_only_while_in_the_office_with_a_choice(repository):
    me, other = (OfficeMemberInteractors(repository, user_id, MEMBER, False) for user_id in ("user-1", "user-2"))
    agent_id = me.create_personal_agent("나비", "디자인", "male_staff")["personal_agent_id"]
    online = lambda: [row["is_online"] for row in other.list_members()["members"]]
    assert online() == [False]
    me.enter_office()
    assert online() == [True]
    repository.presence["user-1"] -= ONLINE_TIMEOUT # 신호 없이 꺼진 경우
    assert online() == [False]
    me.enter_office()
    me.leave_office()
    assert online() == [False]
    me.enter_office()
    me.clear_agent() # 선택을 풀면 이용 표시도 없고, 만든 직원은 그대로 남는다.
    assert online() == [] and [agent["agent_id"] for agent in other.enter_office()["staff"]["added_agents"]] == [agent_id]
    me.delete_personal_agent()
    assert other.enter_office()["staff"]["added_agents"] == []


def test_personal_staff_fill_both_floors_without_sharing_a_desk(repository):
    staff = OfficeStaffInteractors(repository)
    staff.add_agent("고객 A", "고객", "male_staff")
    staff.move_agent("mail", "office_2f")
    total = sum(FLOOR_SEAT_COUNTS.values()) - 2
    for number in range(total):
        staff.add_personal_agent(f"user-{number}", "이름", "역할", "male_staff")
    after = staff.list_staff()
    desks = [(item["room_id"], item["seat_index"]) for item in after["added_agents"] + after["agent_rooms"]]
    assert len(desks) == len(set(desks)) == total + 2
    with pytest.raises(OfficeStaffError) as error:
        staff.add_personal_agent("user-last", "이름", "역할", "male_staff")
    assert error.value.status_code == 409


def test_admin_renames_and_removes_personal_staff(repository):
    staff = OfficeStaffInteractors(repository)
    agent_id = staff.add_personal_agent("user-1", "나비", "디자인", "male_staff")
    assert staff.rename_agent(agent_id, "호랑이")["added_agents"][0]["name"] == "호랑이"
    assert staff.remove_agent(agent_id)["added_agents"] == []


def test_built_in_agents_match_the_frontend():
    layout = (Path(__file__).parents[2] / "frontend/lib/office-layout.ts").read_text(encoding="utf-8")
    agents = layout[layout.index("export const AGENTS") : layout.index("export const SPARE_SEATS")]
    assert re.findall(r'\{ id: "(\w+)"', agents) and set(re.findall(r'\{ id: "(\w+)"', agents)) == set(AGENT_SCRIPTS)


def test_every_script_target_exists():
    assert {target for script in AGENT_SCRIPTS.values() for _, _, target in script if target} <= set(AGENT_SCRIPTS)


def test_second_floor_agents_have_a_status():
    assert set(SECOND_FLOOR) <= {agent.agent_id for agent in OfficeInteractors().get_agents().agents}


@pytest.mark.parametrize("agent_id", SECOND_FLOOR)
def test_second_floor_agent_can_be_removed_and_restored(repository, agent_id):
    staff = OfficeStaffInteractors(repository)
    assert staff.remove_agent(agent_id)["removed_agent_ids"] == [agent_id]
    assert staff.restore_agent(agent_id)["removed_agent_ids"] == []


def test_new_staff_sits_in_the_office(repository):
    staff = OfficeStaffInteractors(repository).add_agent("고객 A", "고객", "male_staff")
    assert [agent["seat_index"] for agent in staff["added_agents"]] == [0]
    assert staff["agent_rooms"] == []


def test_floors_match_the_frontend():
    layout = (Path(__file__).parents[2] / "frontend/lib/office-layout.ts").read_text(encoding="utf-8")
    agents = layout[layout.index("export const AGENTS") : layout.index("export const SPARE_SEATS")]
    assert set(re.findall(r'\{ id: "(\w+)"[^\n]*floor: "2f"', agents)) == SECOND_FLOOR_AGENT_IDS
    assert set(re.findall(r'\{ id: "(\w+)"[^\n]*seats: ', agents)) == ALL_FLOORS_AGENT_IDS
    spare, first, second = (
        layout[layout.index(start) : layout.index(end)].count(" seat(") + layout[layout.index(start) : layout.index(end)].count("[seat(")
        for start, end in (("export const SPARE_SEATS", "export const FLOOR_SEATS"), ('"1f": [...SPARE_SEATS', '"2f": ['), ('"2f": [', "const FLOOR_ROOMS"))
    )
    assert FLOOR_SEAT_COUNTS == {"office_1f": spare + first, "office_2f": second}


def test_moving_between_floors_and_back(repository):
    staff = OfficeStaffInteractors(repository)
    assert staff.move_agent("mail", "office_2f")["agent_rooms"] == [{"agent_id": "mail", "room_id": "office_2f", "seat_index": 0}]
    assert staff.move_agent("codex", "office_1f")["agent_rooms"][1] == {"agent_id": "codex", "room_id": "office_1f", "seat_index": 7}
    staff.move_agent("mail", "office_1f")
    assert staff.move_agent("codex", "office_2f")["agent_rooms"] == []


def test_the_manager_is_on_every_floor(repository):
    staff = OfficeStaffInteractors(repository)
    staff.move_agent("manager", "agent_room")
    assert staff.move_agent("manager", "office_2f")["agent_rooms"] == []


def test_visitors_and_added_staff_never_share_a_desk(repository):
    staff = OfficeStaffInteractors(repository)
    added = staff.add_agent("고객 A", "고객", "male_staff")["added_agents"][0]
    staff.move_agent(added["agent_id"], "office_2f") # 자리를 비워도 자기 책상은 남는다.
    for agent_id in sorted(SECOND_FLOOR_AGENT_IDS):
        staff.move_agent(agent_id, "office_1f")
    after = staff.add_agent("고객 B", "고객", "male_staff")
    desks = [agent["seat_index"] for agent in after["added_agents"]] + [room["seat_index"] for room in after["agent_rooms"] if room["room_id"] == "office_1f"]
    assert sorted(desks) == list(range(10))
    with pytest.raises(OfficeStaffError) as error:
        staff.add_agent("고객 C", "고객", "male_staff")
    assert error.value.status_code == 409


@pytest.mark.parametrize("action", [lambda m: m.enter_meeting(), lambda m: m.take_seat("head"), lambda m: m.leave_seat()])
def test_unapproved_member_cannot_use_the_first_meeting_room(repository, action):
    with pytest.raises(OfficeStaffError) as error:
        action(member(repository))
    assert error.value.status_code == 403
    assert repository.members["user-1"]["meeting_seen_at"] is None


def test_admin_enters_without_approval(repository):
    assert member(repository, is_admin=True).enter_meeting()["members"][0]["is_me"]


def test_approval_opens_and_closes_the_room(repository):
    approvals = OfficeMeetingApprovalInteractors(repository)
    me = member(repository)
    listed = approvals.set_approval("codex", True)
    assert listed == {"members": [{"agent_id": "codex", "display_name": "팀원", "is_approved": True}]}
    assert "user-1" not in json.dumps(listed)
    assert me.take_seat("head")["members"][0]["meeting_seat_id"] == "head"
    approvals.set_approval("codex", False)
    with pytest.raises(OfficeStaffError):
        me.enter_meeting()


def test_approving_an_unused_agent_is_404(repository):
    with pytest.raises(OfficeStaffError) as error:
        OfficeMeetingApprovalInteractors(repository).set_approval("muse", True)
    assert error.value.status_code == 404


def test_member_without_approval_gets_403_from_the_api(login):
    assert login(MEMBER).post("/office/meeting").status_code == 403


def test_position_is_shared_and_reset_on_entering(repository):
    me, other = (OfficeMemberInteractors(repository, user_id, MEMBER, False) for user_id in ("user-1", "user-2"))
    agent_id = me.create_personal_agent("나비", "디자인", "male_staff")["personal_agent_id"]
    me.enter_office()
    moved = me.save_position("agent_room", 3.5, 4.5)
    assert moved == {"positions": [{"agent_id": agent_id, "is_me": True, "x": 3.5, "y": 4.5}]}
    assert other.list_positions("agent_room") == {"positions": [{"agent_id": agent_id, "is_me": False, "x": 3.5, "y": 4.5}]}
    assert me.save_position("agent_room", None, None)["positions"][0]["x"] is None # 다시 들어오면 원래 자리다.
    me.save_position("office_1f", None, None)
    assert other.list_positions("agent_room") == {"positions": []}
    me.leave_office()
    assert other.list_positions("office_1f") == {"positions": []}


def test_chat_is_separate_for_each_room(repository):
    approvals = OfficeMeetingApprovalInteractors(repository)
    me = member(repository)
    other = OfficeMemberInteractors(repository, "user-2", MEMBER, False)
    approvals.set_approval("codex", True)
    me.send_message("meeting_room", "비밀 회의")
    me.send_message("agent_room", "첫째")
    listed = other.send_message("agent_room", "둘째")
    assert [(row["content"], row["is_me"]) for row in listed["messages"]] == [("첫째", False), ("둘째", True)]
    assert "user-1" not in json.dumps(listed)


@pytest.mark.parametrize("action", [
    lambda m: m.list_positions("meeting_room"),
    lambda m: m.save_position("meeting_room", 1, 1),
    lambda m: m.list_messages("meeting_room"),
    lambda m: m.send_message("meeting_room", "안녕"),
])
def test_unapproved_member_cannot_move_or_chat_in_the_first_meeting_room(repository, action):
    with pytest.raises(OfficeStaffError) as error:
        action(member(repository))
    assert error.value.status_code == 403 and repository.positions == {} and repository.messages == []


@pytest.mark.parametrize(("method", "path", "body"), [
    ("PUT", "/office/rooms/agent_room/positions/me", {"x": 1}),
    ("PUT", "/office/rooms/agent_room/positions/me", {"x": 17, "y": 1}),
    ("PUT", "/office/rooms/lobby/positions/me", {"x": 1, "y": 1}),
    ("POST", "/office/rooms/agent_room/messages", {"content": "   "}),
    ("POST", "/office/rooms/agent_room/messages", {"content": "가" * 501}),
    ("POST", "/office/rooms/office_1f/messages", {"content": "안녕"}),
])
def test_invalid_moves_and_messages_are_422(login, method, path, body):
    assert login(MEMBER).request(method, path, json=body).status_code == 422


def test_a_chair_is_for_one_account_until_they_stand_up(repository):
    me, other = (OfficeMemberInteractors(repository, user_id, MEMBER, False) for user_id in ("user-1", "user-2"))
    for account in (me, other):
        account.create_personal_agent("나비", "디자인", "male_staff")
        account.enter_office()
    me.save_position("office_1f", 4.95, 12.98, True)
    me.save_position("office_1f", 4.95, 12.98, True) # 이미 내가 앉은 의자는 다시 눌러도 된다.
    with pytest.raises(OfficeStaffError) as error:
        other.save_position("office_1f", 4.95, 12.98, True)
    assert error.value.status_code == 409 and "user-2" not in repository.positions
    me.save_position("office_1f", 3.125, 8.125) # 일어나 이동하면 빈 의자다.
    assert len(other.save_position("office_1f", 4.95, 12.98, True)["positions"]) == 2
