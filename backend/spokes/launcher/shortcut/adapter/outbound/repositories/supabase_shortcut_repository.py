import os
from uuid import UUID

import httpx

from backend.spokes.launcher.shortcut.domain.entities.shortcut_error import ShortcutError
from backend.spokes.launcher.shortcut.use_cases.ports.output.shortcut_repository_port import ShortcutRepositoryPort

SHORTCUT_FIELDS = "id,name,url"


class SupabaseShortcutRepository(ShortcutRepositoryPort):
    """Reads and writes the Supabase shortcuts table with the user's own token."""

    def __init__(self, access_token: str | None):
        self.access_token = access_token

    def list_rows(self) -> list[dict]:
        return self._request("GET", params={"select": SHORTCUT_FIELDS, "order": "created_at.asc"})

    def insert_row(self, values: dict) -> list[dict]:
        return self._request(
            "POST",
            params={"select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
            json=values,
        )

    def update_row(self, shortcut_id: UUID, values: dict) -> list[dict]:
        return self._request(
            "PATCH",
            params={"id": f"eq.{shortcut_id}", "select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
            json=values,
        )

    def delete_row(self, shortcut_id: UUID) -> list[dict]:
        return self._request(
            "DELETE",
            params={"id": f"eq.{shortcut_id}", "select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
        )

    def _request(self, method: str, headers: dict | None = None, **options) -> list[dict]:
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = (os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
        if not supabase_url or not supabase_key:
            raise ShortcutError(500, "Supabase 환경 변수가 설정되지 않았습니다.")
        try:
            # 사용자 토큰으로 요청해 Supabase가 본인 데이터만 다루게 한다.
            response = httpx.request(
                method,
                f"{supabase_url}/rest/v1/shortcuts",
                headers={"apikey": supabase_key, "Authorization": f"Bearer {self.access_token}", **(headers or {})},
                timeout=10,
                **options,
            )
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            raise ShortcutError(502, "Supabase에 연결할 수 없습니다.") from None
        if response.status_code == 401:
            raise ShortcutError(401, "로그인이 만료되었습니다. 다시 로그인해 주세요.")
        if response.status_code == 403:
            raise ShortcutError(500, "Supabase에 shortcuts 테이블 권한이 설정되지 않았습니다.")
        if response.status_code == 404:
            raise ShortcutError(500, "Supabase에 shortcuts 테이블이 없습니다.")
        if not response.is_success or not isinstance(payload, list):
            print(f"[SHORTCUT] supabase_status={response.status_code}, response={payload}", flush=True)
            raise ShortcutError(502, "Supabase에서 바로가기를 처리하지 못했습니다.")
        return payload
