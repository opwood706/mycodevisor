from backend.shared.auth.domain.entities.auth_entity import AuthUser
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class SessionInteractors:
    def __init__(self, supabase: SupabaseAuthPort):
        self.supabase = supabase

    def current_user(self, access_token: str | None) -> AuthUser:
        if not access_token:
            raise AuthError(401, "로그인이 필요합니다.")
        return self.supabase.get_user(access_token)
