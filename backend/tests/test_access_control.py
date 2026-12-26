"""누가 어떤 API를 쓸 수 있는지 고정한다."""

import pytest

from backend.tests.conftest import ADMIN, MEMBER, OTHER_TEAM, token_for

STAFF = {"name": "이름", "role": "역할", "sprite": "male_staff"}
MAIL = {"to": "to@example.com", "subject": "제목", "message": "내용"}
AGENT = "mail"

MEMBER_APIS = [
    ("GET", "/office/agents", None),
    ("GET", "/office/members", None),
    ("PUT", "/office/members/me", {"agent_id": AGENT}),
    ("DELETE", "/office/members/me", None),
    ("GET", "/office/members/me/agent", None),
    ("POST", "/office/members/me/agent", STAFF),
    ("DELETE", "/office/members/me/agent", None),
    ("POST", "/office/presence", None),
    ("DELETE", "/office/presence", None),
    ("POST", "/office/meeting", None),
    ("DELETE", "/office/meeting", None),
    ("PUT", "/office/meeting/seat", {"meeting_seat_id": "head"}),
    ("DELETE", "/office/meeting/seat", None),
    ("GET", "/office/rooms/agent_room/positions", None),
    ("PUT", "/office/rooms/agent_room/positions/me", {"x": 1, "y": 2}),
    ("GET", "/office/rooms/agent_room/messages", None),
    ("POST", "/office/rooms/agent_room/messages", {"content": "안녕하세요"}),
    ("GET", "/office/staff", None),
    ("GET", "/office/events", None),
]
ADMIN_APIS = [
    ("POST", "/office/staff", STAFF),
    ("DELETE", f"/office/staff/{AGENT}", None),
    ("POST", f"/office/staff/{AGENT}/restore", None),
    ("PUT", f"/office/staff/{AGENT}/name", {"name": "새 이름"}),
    ("PUT", f"/office/staff/{AGENT}/room", {"room_id": "office_1f"}),
    ("GET", "/office/meeting/approvals", None),
    ("PUT", f"/office/meeting/approvals/{AGENT}", {"is_approved": True}),
    ("POST", "/send-email", MAIL),
    ("GET", "/address-book", None),
]
LOGIN_APIS = [("GET", "/session", None), ("GET", "/shortcuts", None), ("POST", "/shortcuts", {"name": "이름", "url": None})]


@pytest.mark.parametrize(("method", "path", "body"), MEMBER_APIS + ADMIN_APIS + LOGIN_APIS)
def test_without_login_is_401(client, method, path, body):
    assert client.request(method, path, json=body).status_code == 401


@pytest.mark.parametrize(("method", "path", "body"), MEMBER_APIS + ADMIN_APIS)
def test_other_team_is_403(client, method, path, body):
    client.cookies.set("access_token", token_for(OTHER_TEAM))
    assert client.request(method, path, json=body).status_code == 403


@pytest.mark.parametrize(("method", "path", "body"), ADMIN_APIS)
def test_member_cannot_use_admin_api(login, method, path, body):
    assert login(MEMBER).request(method, path, json=body).status_code == 403


@pytest.mark.parametrize("email", [MEMBER, ADMIN])
@pytest.mark.parametrize("path", ["/office/agents", "/office/members", "/office/staff"])
def test_member_and_admin_can_read_office(login, email, path):
    assert login(email).get(path).status_code == 200


def test_admin_can_send_mail(login, sent_mails):
    assert login(ADMIN).post("/send-email", json=MAIL).json() == {"sent": True, "email_id": "test-mail"}
    assert sent_mails[0]["to"] == [MAIL["to"]]


def test_admin_can_read_address_book(login):
    assert login(ADMIN).get("/address-book").status_code == 200


@pytest.mark.parametrize("path", ["/titanic/train", "/titanic/features", "/seoul/charts"])
def test_public_api_stays_public(client, path):
    assert client.get(path).status_code == 200


def test_api_paths_are_unchanged(client):
    """화면이 쓰는 API 주소가 사라지지 않았는지 확인한다."""
    paths = client.get("/openapi.json").json()["paths"]
    assert len(paths) == 50
    assert {
        "/login", "/logout", "/session", "/login/google/start", "/login/google", "/auth/google/callback",
        "/signup/code", "/signup/verify", "/signup/password", "/shortcuts", "/shortcuts/{shortcut_id}",
        "/contact", "/send-email", "/address-book", "/predict", "/seoul/allocation",
        "/features/files", "/features/files/xls", "/features/files/xlsx", "/features/files/preview",
    } <= set(paths)
