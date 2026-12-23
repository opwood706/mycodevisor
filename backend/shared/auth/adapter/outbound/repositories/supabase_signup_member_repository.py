from collections.abc import Callable

import httpx

from backend.shared.auth.adapter.outbound.repositories.env_reader import EnvReader
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.signup_member_port import SignupMemberPort


class SupabaseSignupMemberRepository(SignupMemberPort):
    """Reads public.users with the secret key, because the user has no session yet. Backend only."""

    def __init__(self, reload_env: Callable[[], None]):
        self.reload_env = reload_env  # main.py가 .env를 다시 읽는 함수를 넘겨준다.

    def team_of(self, email: str) -> str | None:
        self.reload_env()
        supabase_url = EnvReader.require("SUPABASE_URL").rstrip("/")
        secret_key = EnvReader.require("SUPABASE_SECRET_KEY")
        headers = {"apikey": secret_key}
        if secret_key.startswith("eyJ"):  # 예전 service_role JWT 키는 Authorization 헤더도 필요하다.
            headers["Authorization"] = f"Bearer {secret_key}"
        try:
            response = httpx.get(
                f"{supabase_url}/rest/v1/users",
                params={"select": "team", "email": f"eq.{email}", "limit": "1"},
                headers=headers,
                timeout=10,
            )
            rows = response.json()
        except (httpx.HTTPError, ValueError):
            raise AuthError(502, "Supabase에 연결할 수 없습니다.") from None
        if not response.is_success or not isinstance(rows, list):
            print(f"[SIGNUP] member lookup failed: supabase_status={response.status_code}", flush=True)
            raise AuthError(502, "Supabase에서 회원 정보를 확인하지 못했습니다.")
        return rows[0].get("team") if rows else None
