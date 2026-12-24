"""로그인·권한 테스트 공용 준비.

운영 Supabase, 구글, Resend에는 절대 연결하지 않는다. 내 PC에서만 도는 가짜 서버를 쓰고,
backend의 .env가 있어도 읽히지 않도록 앱을 불러오기 전에 모든 환경 변수를 시험용 값으로 채운다.
(load_env_file은 이미 값이 있는 환경 변수를 덮어쓰지 않는다.)
"""

import base64
import json
import os
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlparse

import pytest

FRONTEND = "https://www.najomdowa.com"
ADMIN = "admin@example.com"
MEMBER = "member@example.com"
OTHER_TEAM = "other@example.com"
UNKNOWN = "unknown@example.com"
PASSWORD = "correct-password"
TEAMS = {MEMBER: "3팀", OTHER_TEAM: "1팀"}
CODE = "123456"
CHANGED_PASSWORDS: dict[str, str] = {}
CALLS: list[tuple[str, str]] = []  # 가짜 서버가 받은 (메서드, 경로)


def token_for(email: str) -> str:
    return f"token-{email}"


def google_id_token(email: str, verified: bool = True) -> str:
    claims = base64.urlsafe_b64encode(json.dumps({"email": email, "email_verified": verified}).encode()).decode().rstrip("=")
    return f"header.{claims}.signature"


class FakeServices(BaseHTTPRequestHandler):
    """Supabase Auth·REST와 구글 토큰 서버 흉내."""

    def log_message(self, *args) -> None:
        pass

    def reply(self, status: int, payload: dict | list) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def session(self, email: str) -> dict:
        return {"access_token": token_for(email), "expires_in": 3600, "user": {"id": f"id-{email}", "email": email}}

    def handle_request(self) -> None:
        url = urlparse(self.path)
        query = parse_qs(url.query)
        raw = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        bearer = (self.headers.get("Authorization") or "").removeprefix("Bearer ")
        user = next((email for email in (ADMIN, MEMBER, OTHER_TEAM, UNKNOWN) if bearer == token_for(email)), None)
        CALLS.append((self.command, url.path))

        if url.path == "/google/token":
            code = parse_qs(raw).get("code", [""])[0]
            kind, _, email = code.partition(":")
            if kind not in ("ok", "unverified"):
                return self.reply(400, {"error": "invalid_grant"})
            return self.reply(200, {"id_token": google_id_token(email, kind == "ok"), "access_token": "google-access"})

        body = json.loads(raw) if raw else {}
        if url.path == "/auth/v1/token":
            if query["grant_type"] == ["id_token"]:
                claims = body["id_token"].split(".")[1]
                return self.reply(200, self.session(json.loads(base64.urlsafe_b64decode(claims + "=" * (-len(claims) % 4)))["email"]))
            if body["password"] != CHANGED_PASSWORDS.get(body["email"], PASSWORD):
                return self.reply(400, {"error_code": "invalid_credentials", "msg": "Invalid login credentials"})
            return self.reply(200, self.session(body["email"]))
        if url.path == "/auth/v1/otp":
            return self.reply(200, {})
        if url.path == "/auth/v1/verify":
            if body["token"] != CODE:
                return self.reply(403, {"error_code": "otp_expired", "msg": "Token has expired or is invalid"})
            return self.reply(200, self.session(body["email"]))
        if url.path == "/auth/v1/user":
            if user is None:
                return self.reply(401, {"msg": "invalid JWT"})
            if self.command == "PUT":
                CHANGED_PASSWORDS[user] = body["password"]
            return self.reply(200, {"id": f"id-{user}", "email": user})
        if url.path == "/rest/v1/users":
            if "email" not in query:  # 관리자 주소록
                return self.reply(200, [{"email": email} for email in TEAMS])
            email = query["email"][0].removeprefix("eq.")
            return self.reply(200, [{"team": TEAMS[email]}] if email in TEAMS else [])
        if url.path.startswith("/rest/v1/"):
            return self.reply(200, [])
        return self.reply(404, {})

    do_GET = do_POST = do_PUT = do_DELETE = do_PATCH = handle_request


server = ThreadingHTTPServer(("127.0.0.1", 0), FakeServices)
Thread(target=server.serve_forever, daemon=True).start()
FAKE_URL = f"http://127.0.0.1:{server.server_port}"

os.environ.update({
    "SUPABASE_URL": FAKE_URL,
    "SUPABASE_ANON_KEY": "test-anon",
    "SUPABASE_KEY": "test-anon",
    "SUPABASE_SECRET_KEY": "test-secret",
    "SUPABASE_SERVICE_ROLE_KEY": "test-secret",
    "GOOGLE_CLIENT_ID": "test-client",
    "GOOGLE_CLIENT_SECRET": "test-client-secret",
    "GOOGLE_REDIRECT_URI": "https://api.example.com/auth/google/callback",
    "GOOGLE_MAPS_API_KEY": "test-maps",
    "ADMIN_EMAILS": ADMIN,
    "CORS_ORIGINS": FRONTEND,
    "RESEND_API_KEY": "test-resend",
    "RESEND_FROM": "test@example.com",
    "NO_PROXY": "127.0.0.1",
    "no_proxy": "127.0.0.1",
})

import resend  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.main import app  # noqa: E402
from backend.shared.auth.adapter.outbound.repositories import google_oauth_repository  # noqa: E402


@pytest.fixture(autouse=True)
def sent_mails(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    """모든 테스트에서 구글과 메일 발송을 가짜로 바꾼다. 보낸 메일은 목록에만 쌓인다."""
    assert os.environ["SUPABASE_URL"] == FAKE_URL
    mails: list[dict] = []

    def send(payload: dict) -> dict:
        mails.append(payload)
        return {"id": "test-mail"}

    monkeypatch.setattr(resend.Emails, "send", send)
    monkeypatch.setattr(google_oauth_repository, "GOOGLE_TOKEN_URL", f"{FAKE_URL}/google/token")
    CALLS.clear()
    CHANGED_PASSWORDS.clear()
    return mails


@pytest.fixture
def client() -> Iterator[TestClient]:
    # 쿠키가 Secure라서 https 주소로 요청한다.
    with TestClient(app, base_url="https://api.najomdowa.com") as test_client:
        yield test_client


@pytest.fixture
def login(client: TestClient):
    """실제 /login을 거쳐 쿠키를 받는다. 권한 검사를 건너뛰지 않는다."""

    def do_login(email: str) -> TestClient:
        response = client.post("/login", json={"email": email, "password": PASSWORD})
        assert response.status_code == 200, response.text
        return client

    return do_login
