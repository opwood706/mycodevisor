import os
from collections.abc import Callable

import httpx

from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.member_team_port import MemberTeamPort


class SupabaseMemberTeamRepository(MemberTeamPort):
    """Reads the user's own row in public.users with their own token (see data/users_team_policy.sql)."""

    def __init__(self, reload_env: Callable[[], None]):
        self.reload_env = reload_env  # main.py가 .env를 다시 읽는 함수를 넘겨준다.

    def team_of(self, email: str, access_token: str) -> str | None:
        self.reload_env()
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = (os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
        if not supabase_url or not supabase_key:
            raise AuthError(500, "Supabase 환경 변수(SUPABASE_URL, SUPABASE_ANON_KEY)가 설정되지 않았습니다.")
        try:
            response = httpx.get(
                f"{supabase_url}/rest/v1/users",
                params={"select": "team", "email": f"eq.{email.strip().lower()}", "limit": "1"},
                headers={"apikey": supabase_key, "Authorization": f"Bearer {access_token}"},
                timeout=10,
            )
            rows = response.json()
        except (httpx.HTTPError, ValueError):
            raise AuthError(502, "Supabase에 연결할 수 없습니다.") from None
        if not response.is_success or not isinstance(rows, list):
            print(f"[LOGIN] team lookup failed: supabase_status={response.status_code}", flush=True)
            raise AuthError(502, "Supabase에서 팀 정보를 확인하지 못했습니다.")
        return rows[0].get("team") if rows else None
