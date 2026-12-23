import os

import httpx

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

STAFF_FIELDS = "agent_id,name,role,sprite,seat_index,is_removed"


class SupabaseOfficeRepository(OfficeRepositoryPort):
    """Reads and writes the Supabase office_agents table with the user's own token (see data/office_admins.sql)."""

    def __init__(self, access_token: str | None):
        self.access_token = access_token

    def list_rows(self) -> list[dict]:
        return self._request("GET", params={"select": STAFF_FIELDS, "order": "created_at.asc"}) or []

    def insert_row(self, values: dict) -> bool:
        return self._request("POST", params={"select": STAFF_FIELDS}, json=values) is not None

    def delete_row(self, agent_id: str) -> bool:
        return bool(self._request("DELETE", params={"agent_id": f"eq.{agent_id}", "select": STAFF_FIELDS}))

    def _request(self, method: str, **options) -> list[dict] | None:
        """Return the affected rows, or None if a row with the same key already exists (409)."""
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = (os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
        if not supabase_url or not supabase_key:
            raise OfficeStaffError(500, "Supabase 환경 변수가 설정되지 않았습니다.")
        try:
            # 사용자 토큰으로 요청해 Supabase가 관리자의 직원 목록만 보여 주고, 변경은 관리자만 하게 한다.
            response = httpx.request(
                method,
                f"{supabase_url}/rest/v1/office_agents",
                headers={
                    "apikey": supabase_key,
                    "Authorization": f"Bearer {self.access_token}",
                    "Prefer": "return=representation",
                },
                timeout=10,
                **options,
            )
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            raise OfficeStaffError(502, "Supabase에 연결할 수 없습니다.") from None
        if response.status_code == 401:
            raise OfficeStaffError(401, "로그인이 만료되었습니다. 다시 로그인해 주세요.")
        if response.status_code == 403:
            raise OfficeStaffError(500, "Supabase에 office_agents 테이블 권한이 설정되지 않았습니다.")
        if response.status_code == 404:
            raise OfficeStaffError(500, "Supabase에 office_agents 테이블이 없습니다. office_agents.sql을 먼저 실행해 주세요.")
        if response.status_code == 409:
            return None
        if not response.is_success or not isinstance(payload, list):
            print(f"[OFFICE] supabase_status={response.status_code}, response={payload}", flush=True)
            raise OfficeStaffError(502, "Supabase에서 직원 정보를 처리하지 못했습니다.")
        return payload
