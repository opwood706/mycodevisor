from datetime import datetime

from backend.shared.auth.domain.entities.auth_entity import AuthEntity
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class EmailLoginInteractors:
    def __init__(self, supabase: SupabaseAuthPort):
        self.supabase = supabase

    def login(self, email: str, password: str) -> AuthEntity:
        email = email.strip()
        # 프런트에서 넘어온 이메일과 진입 시간을 남기는 로그
        entered_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"[LOGIN] email={email}, entered_at={entered_at}", flush=True)
        if not email or not password:
            raise AuthError(400, "이메일과 비밀번호를 입력해 주세요.")
        return self.supabase.sign_in_with_password(email, password)
