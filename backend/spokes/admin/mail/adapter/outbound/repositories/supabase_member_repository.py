import json
import os
import urllib.error
import urllib.request

from backend.spokes.admin.mail.domain.entities.address_book_error import AddressBookError
from backend.spokes.admin.mail.domain.entities.member_entity import MemberEntity
from backend.spokes.admin.mail.use_cases.ports.output.member_directory_port import MemberDirectoryPort

PER_PAGE = 1000


class SupabaseMemberRepository(MemberDirectoryPort):
    """Reads Supabase Auth users (auth.users) with the Admin API. Needs a secret key, never sent to the frontend."""

    def list_members(self) -> list[MemberEntity]:
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        secret_key = (os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
        if not supabase_url or not secret_key:
            raise AddressBookError(503, "주소록 설정(SUPABASE_URL, SUPABASE_SECRET_KEY)이 없습니다.")
        headers = {"apikey": secret_key}
        if secret_key.startswith("eyJ"):  # 예전 service_role JWT 키는 Authorization 헤더도 필요하다.
            headers["Authorization"] = f"Bearer {secret_key}"

        members: list[MemberEntity] = []
        page = 1
        while True:
            request = urllib.request.Request(f"{supabase_url}/auth/v1/admin/users?page={page}&per_page={PER_PAGE}", headers=headers)
            try:
                with urllib.request.urlopen(request, timeout=15) as response:
                    payload = json.loads(response.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                if exc.code in (401, 403):
                    raise AddressBookError(503, "SUPABASE_SECRET_KEY가 올바르지 않아 주소록을 불러오지 못했습니다.")
                raise AddressBookError(502, "Supabase에서 회원 목록을 불러오지 못했습니다.")
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                raise AddressBookError(502, "Supabase 인증 서버에 연결할 수 없습니다.")
            users = payload.get("users") if isinstance(payload, dict) else None
            if not isinstance(users, list):
                raise AddressBookError(502, "Supabase에서 회원 목록을 불러오지 못했습니다.")
            members += [MemberEntity(email=user["email"]) for user in users if isinstance(user, dict) and isinstance(user.get("email"), str)]
            if len(users) < PER_PAGE:
                return members
            page += 1
