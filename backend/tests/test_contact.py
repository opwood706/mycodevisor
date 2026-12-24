"""공개 문의 양식은 같은 곳에서 반복해 보낼 수 없다."""

import base64
import time

import pytest

from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE
from backend.spokes.admin.mail.domain.constants.mail_constants import CONTACT_LIMIT, CONTACT_LIMIT_SECONDS, RECIPIENT
from backend.tests.conftest import ADMIN, token_for

CONTACT = {"reply_email": "guest@example.com", "message": "문의합니다"}
_next_ip = iter(range(1, 250))


@pytest.fixture
def ip() -> str:
    """제한 기록은 서버가 켜져 있는 동안 남으므로 테스트마다 다른 주소를 쓴다."""
    return f"203.0.113.{next(_next_ip)}"


def send(client, ip, **changes):
    return client.post("/contact", json=CONTACT | changes, headers={"X-Forwarded-For": ip})


def test_normal_contact_is_sent(client, ip, sent_mails):
    attachment = {"file_name": "a.txt", "content_type": "text/plain", "data_base64": base64.b64encode(b"hi").decode()}
    response = send(client, ip, attachments=[attachment])
    assert (response.status_code, response.json()) == (200, {"sent": True})
    assert sent_mails[0]["to"] == [RECIPIENT]
    assert sent_mails[0]["reply_to"] == CONTACT["reply_email"]


def test_repeated_contact_is_429_and_not_sent(client, ip, sent_mails):
    assert [send(client, ip).status_code for _ in range(CONTACT_LIMIT + 2)] == [200] * CONTACT_LIMIT + [429] * 2
    assert len(sent_mails) == CONTACT_LIMIT


def test_changing_reply_email_does_not_bypass(client, ip):
    for index in range(CONTACT_LIMIT):
        assert send(client, ip, reply_email=f"guest{index}@example.com").status_code == 200
    assert send(client, ip, reply_email="another@example.com").status_code == 429


def test_other_visitors_are_not_blocked(client, ip):
    for _ in range(CONTACT_LIMIT + 1):
        send(client, ip)
    assert send(client, "198.51.100.7").status_code == 200


def test_allowed_again_after_the_window(client, ip, monkeypatch):
    for _ in range(CONTACT_LIMIT):
        send(client, ip)
    assert send(client, ip).status_code == 429
    later = time.monotonic() + CONTACT_LIMIT_SECONDS
    monkeypatch.setattr(time, "monotonic", lambda: later)
    assert send(client, ip).status_code == 200


def test_rejected_attachment_does_not_use_up_the_limit(client, ip):
    bad = {"file_name": "a.exe", "data_base64": "aGk="}
    for _ in range(CONTACT_LIMIT + 1):
        assert send(client, ip, attachments=[bad]).status_code == 422
    assert send(client, ip).status_code == 200


def test_admin_mail_is_not_limited(client):
    client.cookies.set(SESSION_COOKIE, token_for(ADMIN))
    mail = {"to": "to@example.com", "subject": "제목", "message": "내용"}
    assert {client.post("/send-email", json=mail).status_code for _ in range(CONTACT_LIMIT + 2)} == {200}
