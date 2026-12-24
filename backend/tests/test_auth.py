"""로그인, 가입, 로그아웃, 세션의 현재 동작을 고정한다."""

import uuid
from urllib.parse import parse_qs, urlparse

import pytest

from backend.tests.conftest import ADMIN, CALLS, CODE, FRONTEND, MEMBER, OTHER_TEAM, PASSWORD, UNKNOWN, token_for


def cookie_header(response, name: str) -> str:
    return next(value for value in response.headers.get_list("set-cookie") if value.startswith(f"{name}="))


class TestEmailLogin:
    @pytest.mark.parametrize(("email", "is_admin"), [(MEMBER, False), (ADMIN, True)])
    def test_allowed_account(self, client, email, is_admin):
        response = client.post("/login", json={"email": email, "password": PASSWORD})
        assert response.status_code == 200
        assert response.json() == {"authenticated": True, "user": {"id": f"id-{email}", "email": email}, "is_admin": is_admin}

    def test_session_cookie_attributes(self, client):
        cookie = cookie_header(client.post("/login", json={"email": MEMBER, "password": PASSWORD}), "access_token")
        assert {"HttpOnly", "Secure", "SameSite=lax", "Path=/", "Max-Age=3600"} <= set(cookie.split("; "))

    @pytest.mark.parametrize("email", [OTHER_TEAM, UNKNOWN])
    def test_other_team_is_rejected_without_cookie(self, client, email):
        response = client.post("/login", json={"email": email, "password": PASSWORD})
        assert response.status_code == 403
        assert "set-cookie" not in response.headers

    def test_wrong_password(self, client):
        response = client.post("/login", json={"email": MEMBER, "password": "wrong"})
        assert response.status_code == 401
        assert "set-cookie" not in response.headers

    def test_empty_password(self, client):
        assert client.post("/login", json={"email": MEMBER, "password": ""}).status_code == 400


class TestGoogleLogin:
    def test_start_returns_google_url_and_state(self, client):
        body = client.post("/login/google/start", headers={"Origin": FRONTEND}).json()
        url = urlparse(body["authorization_url"])
        assert url.netloc == "accounts.google.com"
        assert parse_qs(url.query)["state"] == [body["state"]]
        assert body["state"].endswith(FRONTEND)

    def test_start_rejects_other_origin(self, client):
        assert client.post("/login/google/start", headers={"Origin": "https://evil.example"}).status_code == 403

    def test_callback_returns_to_frontend(self, client):
        response = client.get("/auth/google/callback", params={"state": f"abc.{FRONTEND}", "code": "c"}, follow_redirects=False)
        assert response.status_code == 303
        assert response.headers["location"].startswith(f"{FRONTEND}/login/google?")

    def test_callback_rejects_other_site(self, client):
        response = client.get("/auth/google/callback", params={"state": "abc.https://evil.example", "code": "c"}, follow_redirects=False)
        assert response.status_code == 400

    @pytest.mark.parametrize(("email", "is_admin"), [(MEMBER, False), (ADMIN, True)])
    def test_finish(self, client, email, is_admin):
        response = client.post("/login/google", json={"code": f"ok:{email}"})
        assert response.status_code == 200
        assert response.json()["is_admin"] is is_admin
        assert client.get("/session").status_code == 200

    @pytest.mark.parametrize(
        ("code", "status"), [(f"ok:{OTHER_TEAM}", 403), (f"unverified:{MEMBER}", 403), ("bad", 401), (" ", 400)]
    )
    def test_finish_rejects(self, client, code, status):
        response = client.post("/login/google", json={"code": code})
        assert response.status_code == status
        assert "set-cookie" not in response.headers


class TestSignup:
    @staticmethod
    def new_address() -> str:
        # 같은 이메일은 1분에 한 번만 요청할 수 있어 테스트마다 다른 주소를 쓴다.
        return f"{uuid.uuid4().hex}@example.com"

    def test_full_flow(self, client):
        assert client.post("/signup/code", json={"email": MEMBER}).status_code == 200
        assert ("POST", "/auth/v1/otp") in CALLS
        verified = client.post("/signup/verify", json={"email": MEMBER, "code": CODE})
        assert verified.status_code == 200
        assert "Path=/signup" in cookie_header(verified, "signup_token")
        assert client.get("/session").status_code == 401  # 가입 토큰은 로그인으로 쓰이지 않는다.
        assert client.post("/signup/password", json={"password": "new-password"}).status_code == 200
        assert client.post("/login", json={"email": MEMBER, "password": PASSWORD}).status_code == 401
        assert client.post("/login", json={"email": MEMBER, "password": "new-password"}).status_code == 200

    def test_unregistered_email_gets_same_answer_but_no_mail(self, client):
        response = client.post("/signup/code", json={"email": self.new_address()})
        assert response.status_code == 200
        assert ("POST", "/auth/v1/otp") not in CALLS

    def test_repeated_code_request(self, client):
        email = self.new_address()
        assert client.post("/signup/code", json={"email": email}).status_code == 200
        assert client.post("/signup/code", json={"email": email}).status_code == 429

    def test_wrong_code(self, client):
        client.post("/signup/code", json={"email": self.new_address()})
        assert client.post("/signup/verify", json={"email": MEMBER, "code": "000000"}).status_code == 400

    def test_password_needs_verified_email(self, client):
        assert client.post("/signup/password", json={"password": "new-password"}).status_code == 401

    def test_short_password(self, client):
        client.post("/signup/verify", json={"email": MEMBER, "code": CODE})
        assert client.post("/signup/password", json={"password": "short"}).status_code == 422


class TestSessionAndLogout:
    @pytest.mark.parametrize(("email", "is_admin"), [(MEMBER, False), (ADMIN, True)])
    def test_session(self, login, email, is_admin):
        assert login(email).get("/session").json()["is_admin"] is is_admin

    def test_without_login(self, client):
        assert client.get("/session").status_code == 401

    def test_invalid_token(self, client):
        client.cookies.set("access_token", "forged")
        assert client.get("/session").status_code == 401

    def test_other_team_token_is_rejected(self, client):
        client.cookies.set("access_token", token_for(OTHER_TEAM))
        assert client.get("/session").status_code == 403

    def test_logout_clears_session(self, login):
        client = login(MEMBER)
        assert client.post("/logout").status_code == 200
        assert client.get("/session").status_code == 401
