from backend.shared.auth.domain.constants.auth_constants import ADMIN_ONLY_MESSAGE
from backend.shared.auth.domain.entities.auth_entity import AuthUser
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.admin_account_port import AdminAccountPort
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class SessionInteractors:
    def __init__(self, supabase: SupabaseAuthPort, admins: AdminAccountPort):
        self.supabase = supabase
        self.admins = admins

    def current_user(self, access_token: str | None) -> AuthUser:
        if not access_token:
            raise AuthError(401, "로그인이 필요합니다.")
        return self.supabase.get_user(access_token)

    def is_admin(self, user: AuthUser) -> bool:
        return user.is_admin(self.admins.emails())

    def require_admin(self, access_token: str | None) -> AuthUser:
        """Logged-in admin only: 401 if not logged in or the session is invalid, 403 if not an admin."""
        user = self.current_user(access_token)
        if not self.is_admin(user):
            raise AuthError(403, ADMIN_ONLY_MESSAGE)
        return user
