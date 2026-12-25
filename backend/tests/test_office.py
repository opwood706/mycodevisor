"""2층 직원, 새 직원의 자리, 제1회의실 인증을 고정한다. 저장소는 메모리로 흉내 낸다."""

import json
import re
from pathlib import Path

import pytest

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.interactors.office_interactors import AGENT_SCRIPTS, OfficeInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_meeting_approval_interactors import OfficeMeetingApprovalInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_member_interactors import OfficeMemberInteractors
from backend.spokes.workspace.office.use_cases.interactors.office_staff_interactors import OfficeStaffInteractors
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort
from backend.tests.conftest import MEMBER

SECOND_FLOOR = ["claude_code", "claude_duet", "codex", "gemini", "muse", "pickle_adotall", "titanic_manager", "persona_manager"]


class FakeOfficeRepository(OfficeRepositoryPort):
    def __init__(self):
        self.rows, self.rooms, self.members, self.approved = [], [], {}, set()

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

    def list_rooms(self):
        return self.rooms

    def save_room(self, values):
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
    interactors = OfficeMemberInteractors(repository, "user-1", MEMBER, is_admin)
    interactors.select_agent("codex")
    return interactors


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
    staff = OfficeStaffInteractors(repository).add_agent("고객 A", "고객", "hr")
    assert [agent["seat_index"] for agent in staff["added_agents"]] == [0]
    assert staff["agent_rooms"] == []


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
