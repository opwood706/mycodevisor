import os
from urllib.parse import urlsplit
from uuid import UUID

import httpx

SHORTCUT_FIELDS = "id,name,url"


class ShortcutError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class ShortcutService:
    def __init__(self, access_token: str | None):
        if not access_token:
            raise ShortcutError(401, "로그인이 필요합니다.")
        self.access_token = access_token

    def list_shortcuts(self) -> dict:
        """Return the signed-in user's shortcuts, oldest first."""
        rows = self._request("GET", params={"select": SHORTCUT_FIELDS, "order": "created_at.asc"})
        return {"shortcuts": [self._to_shortcut(row) for row in rows]}

    def create_shortcut(self, name: str, url: str | None) -> dict:
        """Save one shortcut. Without a URL it points to an empty page."""
        rows = self._request(
            "POST",
            params={"select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
            json={"name": name, "url": self._normalize_url(url)},
        )
        if not rows:
            raise ShortcutError(502, "바로가기가 저장되었는지 확인하지 못했습니다.")
        return self._to_shortcut(rows[0])

    def update_shortcut(self, shortcut_id: UUID, name: str, url: str | None) -> dict:
        """Change the name and URL of one of the user's shortcuts."""
        rows = self._request(
            "PATCH",
            params={"id": f"eq.{shortcut_id}", "select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
            json={"name": name, "url": self._normalize_url(url)},
        )
        return self._only_shortcut(rows)

    def delete_shortcut(self, shortcut_id: UUID) -> dict:
        """Delete one of the user's shortcuts and return it."""
        rows = self._request(
            "DELETE",
            params={"id": f"eq.{shortcut_id}", "select": SHORTCUT_FIELDS},
            headers={"Prefer": "return=representation"},
        )
        return self._only_shortcut(rows)

    def _only_shortcut(self, rows: list[dict]) -> dict:
        if not rows: # 이미 지워졌거나 다른 사용자의 바로가기이면 바뀐 행이 없다.
            raise ShortcutError(404, "바로가기를 찾을 수 없습니다.")
        return self._to_shortcut(rows[0])

    @staticmethod
    def _to_shortcut(row: dict) -> dict:
        return {"id": row["id"], "name": row["name"], "url": row["url"]}

    @staticmethod
    def _normalize_url(url: str | None) -> str | None:
        if not url:
            return None
        full_url = url if "://" in url else f"https://{url}" # example.com처럼 입력해도 열리게 한다.
        try:
            parts = urlsplit(full_url)
            host = parts.hostname or ""
            parts.port # 포트가 숫자가 아니면 ValueError가 난다.
        except ValueError:
            host = ""
        # javascript: 같은 주소가 링크로 저장되지 않도록 http와 https만 허용한다.
        if (
            not host
            or parts.scheme not in ("http", "https")
            or parts.username is not None
            or ("." not in host and host != "localhost")
            or any(char.isspace() for char in full_url)
        ):
            raise ShortcutError(400, "URL 주소가 올바르지 않습니다. 예: https://example.com")
        return full_url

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
