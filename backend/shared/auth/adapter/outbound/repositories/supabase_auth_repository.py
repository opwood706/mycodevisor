import json
import os
import urllib.error
import urllib.request
from collections.abc import Callable

from backend.shared.auth.adapter.outbound.repositories.env_reader import EnvReader
from backend.shared.auth.adapter.outbound.repositories.google_oauth_repository import post_json
from backend.shared.auth.domain.constants.auth_constants import LOGIN_ERROR_MESSAGES
from backend.shared.auth.domain.entities.auth_entity import AuthEntity, AuthUser
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class SupabaseAuthRepository(SupabaseAuthPort):
    def __init__(self, reload_env: Callable[[], None]):
        self.reload_env = reload_env  # main.py가 .env를 다시 읽는 함수를 넘겨준다.

    def config(self) -> tuple[str, str]:
        self.reload_env()
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = (os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
        if not supabase_url or not supabase_key:
            raise AuthError(500, "Supabase 환경 변수(SUPABASE_URL, SUPABASE_ANON_KEY)가 설정되지 않았습니다.")
        return supabase_url, supabase_key

    def sign_in_with_password(self, email: str, password: str) -> AuthEntity:
        """Verify email and password against Supabase Auth."""
        supabase_url, supabase_key = self.config()
        request = urllib.request.Request(
            f"{supabase_url}/auth/v1/token?grant_type=password",
            data=json.dumps({"email": email, "password": password}).encode("utf-8"),
            method="POST",
            headers={"apikey": supabase_key, "Authorization": f"Bearer {supabase_key}", "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            error_detail = "이메일 또는 비밀번호가 올바르지 않거나 승인되지 않은 계정입니다."
            try:
                err_body = json.loads(exc.read().decode("utf-8"))
                error_code = err_body.get("error_code")
                error_detail = LOGIN_ERROR_MESSAGES.get(error_code, error_detail)
                supabase_msg = err_body.get("msg") or err_body.get("message")
                print(f"[LOGIN] supabase_status={exc.code}, error_code={error_code}, message={supabase_msg}", flush=True)
            except Exception:
                pass
            raise AuthError(401, error_detail)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            raise AuthError(502, "Supabase 인증 서버에 연결할 수 없습니다.")

        access_token = payload.get("access_token")
        user = payload.get("user")
        if not isinstance(access_token, str) or not access_token or not isinstance(user, dict):
            raise AuthError(401, "Supabase 로그인 승인이 완료되지 않았습니다.")
        return AuthEntity(
            access_token=access_token,
            expires_in=int(payload.get("expires_in") or 3600),
            user=AuthUser(id=user.get("id"), email=user.get("email")),
        )

    def get_user(self, access_token: str) -> AuthUser:
        """Verify an access token against Supabase Auth and return the user."""
        supabase_url, supabase_key = self.config()
        request = urllib.request.Request(
            f"{supabase_url}/auth/v1/user",
            headers={"apikey": supabase_key, "Authorization": f"Bearer {access_token}"},
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                user = json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code in (401, 403):
                raise AuthError(401, "로그인이 만료되었습니다. 다시 로그인해 주세요.")
            raise AuthError(502, "Supabase에서 로그인 상태를 확인하지 못했습니다.")
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            raise AuthError(502, "Supabase 인증 서버에 연결할 수 없습니다.")
        return AuthUser(id=user.get("id"), email=user.get("email"))

    def sign_in_with_google(self, id_token: str, access_token: str) -> AuthEntity:
        supabase_url = EnvReader.require("SUPABASE_URL").rstrip("/")
        supabase_key = os.getenv("SUPABASE_ANON_KEY", "").strip() or EnvReader.require("SUPABASE_KEY")
        status_code, payload = post_json(
            f"{supabase_url}/auth/v1/token?grant_type=id_token",
            "Supabase 인증 서버에 연결할 수 없습니다.",
            headers={"apikey": supabase_key, "Authorization": f"Bearer {supabase_key}"},
            json={"provider": "google", "id_token": id_token, "access_token": access_token},
        )
        if status_code != 200:
            reason = payload.get("error_description") or payload.get("msg") or "승인되지 않은 계정입니다."
            raise AuthError(401, f"Supabase 로그인에 실패했습니다: {reason}")
        user = payload.get("user") or {}
        if not payload.get("access_token") or not user.get("id") or not user.get("email"):
            raise AuthError(401, "Supabase 로그인 승인이 완료되지 않았습니다.")
        return AuthEntity(
            access_token=payload["access_token"],
            expires_in=int(payload.get("expires_in") or 3600),
            user=AuthUser(id=user["id"], email=user["email"]),
        )
