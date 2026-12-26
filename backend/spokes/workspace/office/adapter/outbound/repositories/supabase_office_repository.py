import os
from datetime import datetime

import httpx

from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort

STAFF_FIELDS = "agent_id,name,role,sprite,seat_index,is_removed"
ROOM_FIELDS = "agent_id,room_id,seat_index"
NAME_FIELDS = "agent_id,name"
MEMBER_AGENT_FIELDS = "user_id,agent_id,name,role,sprite,room_id,seat_index"
MEMBER_FIELDS = "user_id,agent_id,display_name"
MEETING_FIELDS = f"{MEMBER_FIELDS},meeting_seat_id"
POSITION_FIELDS = "user_id,x,y"
MESSAGE_FIELDS = "message_id,user_id,display_name,content,created_at"
CHECK_VIOLATION_CODE = "23514" # 표의 check 조건이 허용하지 않는 값일 때의 오류 코드
MISSING_COLUMN_CODES = ("42703", "PGRST204") # 조회·저장할 컬럼이 표에 없을 때의 오류 코드


class SupabaseOfficeRepository(OfficeRepositoryPort):
    """Reads and writes the Supabase office tables with the user's own token (see data/office_admins.sql, office_members.sql)."""

    def __init__(self, access_token: str | None):
        self.access_token = access_token

    def list_rows(self) -> list[dict]:
        return self._request("GET", "office_agents", params={"select": STAFF_FIELDS, "order": "created_at.asc"}) or []

    def insert_row(self, values: dict) -> bool:
        return self._request("POST", "office_agents", params={"select": STAFF_FIELDS}, json=values) is not None

    def delete_row(self, agent_id: str) -> bool:
        return bool(self._request("DELETE", "office_agents", params={"agent_id": f"eq.{agent_id}", "select": STAFF_FIELDS}))

    def update_row(self, agent_id: str, values: dict) -> bool:
        return bool(self._request("PATCH", "office_agents", params={"agent_id": f"eq.{agent_id}", "select": STAFF_FIELDS}, json=values))

    def list_names(self) -> list[dict]:
        return self._request("GET", "office_agent_names", params={"select": NAME_FIELDS}) or []

    def save_name(self, values: dict) -> None:
        params = {"select": NAME_FIELDS, "on_conflict": "user_id,agent_id"} # 이미 바꾼 이름이 있으면 그 행을 바꾼다.
        self._request("POST", "office_agent_names", prefer="resolution=merge-duplicates", params=params, json=values)

    def list_member_agents(self) -> list[dict]:
        # office_member_agents.sql을 실행하기 전에도 나머지 직원은 보이게, 표가 없으면 아무도 만들지 않은 것으로 본다. 만들 때는 오류로 알린다.
        params = {"select": MEMBER_AGENT_FIELDS, "order": "created_at.asc"}
        return self._request("GET", "office_member_agents", is_optional=True, params=params) or []

    def insert_member_agent(self, values: dict) -> bool:
        return self._request("POST", "office_member_agents", params={"select": MEMBER_AGENT_FIELDS}, json=values) is not None

    def delete_member_agent(self, agent_id: str) -> bool:
        return bool(self._request("DELETE", "office_member_agents", params={"agent_id": f"eq.{agent_id}", "select": MEMBER_AGENT_FIELDS}))

    def update_member_agent(self, agent_id: str, values: dict) -> bool:
        params = {"agent_id": f"eq.{agent_id}", "select": MEMBER_AGENT_FIELDS}
        return bool(self._request("PATCH", "office_member_agents", params=params, json=values))

    def list_rooms(self) -> list[dict]:
        return self._request("GET", "office_agent_rooms", params={"select": ROOM_FIELDS}) or []

    def save_room(self, values: dict) -> bool:
        params = {"select": ROOM_FIELDS, "on_conflict": "user_id,agent_id"} # 이미 다른 공간에 있던 직원이면 그 행을 바꾼다.
        return self._request("POST", "office_agent_rooms", prefer="resolution=merge-duplicates", params=params, json=values) is not None

    def delete_room(self, agent_id: str) -> None:
        self._request("DELETE", "office_agent_rooms", params={"agent_id": f"eq.{agent_id}", "select": ROOM_FIELDS})

    def list_members(self, in_meeting_since: datetime | None = None) -> list[dict]:
        params = {"select": MEMBER_FIELDS}
        if in_meeting_since:
            params["select"] = MEETING_FIELDS
            params["meeting_seen_at"] = f"gte.{in_meeting_since.isoformat()}"
        return self._request("GET", "office_members", params=params) or []

    def update_meeting(self, user_id: str, values: dict) -> dict | None:
        params = {"user_id": f"eq.{user_id}", "select": MEETING_FIELDS}
        values = {key: value.isoformat() if isinstance(value, datetime) else value for key, value in values.items()}
        rows = self._request("PATCH", "office_members", params=params, json=values)
        return rows[0] if rows else None

    def list_online_ids(self, since: datetime) -> set[str]:
        # office_presence.sql을 실행하기 전에도 직원 선택은 되게, 표가 없으면 아무도 이용하지 않는 것으로 본다. 저장할 때는 오류로 알린다.
        params = {"select": "user_id", "seen_at": f"gte.{since.isoformat()}"}
        return {row["user_id"] for row in self._request("GET", "office_presence", is_optional=True, params=params) or []}

    def save_presence(self, user_id: str, seen_at: datetime) -> None:
        params = {"select": "user_id", "on_conflict": "user_id"} # 이미 있던 계정이면 시각만 바꾼다.
        self._request("POST", "office_presence", prefer="resolution=merge-duplicates", params=params, json={"user_id": user_id, "seen_at": seen_at.isoformat()})

    def delete_presence(self, user_id: str) -> None:
        self._request("DELETE", "office_presence", params={"user_id": f"eq.{user_id}", "select": "user_id"})

    def list_positions(self, room_id: str) -> list[dict]:
        # office_positions.sql을 실행하기 전에도 화면은 열리게, 표가 없으면 아무도 움직이지 않은 것으로 본다. 저장할 때는 오류로 알린다.
        params = {"select": POSITION_FIELDS, "room_id": f"eq.{room_id}"}
        return self._request("GET", "office_positions", is_optional=True, params=params) or []

    def save_position(self, values: dict) -> None:
        params = {"select": POSITION_FIELDS, "on_conflict": "user_id"} # 계정마다 한 행만 둔다.
        self._request("POST", "office_positions", prefer="resolution=merge-duplicates", params=params, json=values)

    def list_messages(self, room_id: str, limit: int) -> list[dict]:
        params = {"select": MESSAGE_FIELDS, "room_id": f"eq.{room_id}", "order": "message_id.desc", "limit": str(limit)}
        return self._request("GET", "office_messages", params=params) or []

    def insert_message(self, values: dict) -> None:
        self._request("POST", "office_messages", params={"select": MESSAGE_FIELDS}, json=values)

    def save_member(self, values: dict) -> bool:
        params = {"select": MEMBER_FIELDS, "on_conflict": "user_id"} # 이미 고른 계정이면 그 행을 바꾼다.
        return self._request("POST", "office_members", prefer="resolution=merge-duplicates", params=params, json=values) is not None

    def delete_member(self, user_id: str) -> None:
        self._request("DELETE", "office_members", params={"user_id": f"eq.{user_id}", "select": MEMBER_FIELDS})

    def list_approved_ids(self) -> set[str]:
        return {row["member_id"] for row in self._request("GET", "office_meeting_approvals", params={"select": "member_id"}) or []}

    def approve_member(self, user_id: str) -> None:
        self._request("POST", "office_meeting_approvals", params={"select": "member_id"}, json={"member_id": user_id}) # 이미 인증했으면 그대로 둔다.

    def revoke_member(self, user_id: str) -> None:
        self._request("DELETE", "office_meeting_approvals", params={"member_id": f"eq.{user_id}", "select": "member_id"})

    def find_user(self, email: str) -> dict | None:
        rows = self._request("GET", "users", params={"select": "name", "email": f"eq.{email}", "limit": "1"})
        return rows[0] if rows else None

    def _request(self, method: str, table: str, prefer: str = "", is_optional: bool = False, **options) -> list[dict] | None:
        """Return the affected rows, or None if a row with the same key already exists (409) or an optional table is missing."""
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = (os.getenv("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
        if not supabase_url or not supabase_key:
            raise OfficeStaffError(500, "Supabase 환경 변수가 설정되지 않았습니다.")
        try:
            # 사용자 토큰으로 요청해 Supabase가 관리자의 직원 목록만 보여 주고, 변경은 관리자만 하게 한다.
            response = httpx.request(
                method,
                f"{supabase_url}/rest/v1/{table}",
                headers={
                    "apikey": supabase_key,
                    "Authorization": f"Bearer {self.access_token}",
                    "Prefer": ",".join(filter(None, ["return=representation", prefer])),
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
            raise OfficeStaffError(500, f"Supabase에 {table} 테이블 권한이 설정되지 않았습니다.")
        if response.status_code == 404:
            if is_optional:
                return None
            raise OfficeStaffError(500, f"Supabase에 {table} 테이블이 없습니다. {table}.sql을 먼저 실행해 주세요.")
        if response.status_code == 409:
            return None
        if isinstance(payload, dict) and payload.get("code") in MISSING_COLUMN_CODES:
            raise OfficeStaffError(500, f"Supabase의 {table} 테이블에 새 컬럼이 없습니다. {table}.sql을 다시 실행해 주세요.")
        if table == "office_agent_rooms" and isinstance(payload, dict) and payload.get("code") == CHECK_VIOLATION_CODE:
            raise OfficeStaffError(500, "Supabase에서 층 이동이 아직 준비되지 않았습니다. office_agent_floors.sql을 먼저 실행해 주세요.")
        if not response.is_success or not isinstance(payload, list):
            print(f"[OFFICE] supabase_status={response.status_code}, response={payload}", flush=True)
            raise OfficeStaffError(502, "Supabase에서 직원 정보를 처리하지 못했습니다.")
        return payload
