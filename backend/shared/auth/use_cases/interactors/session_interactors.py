from backend.shared.auth.domain.constants.auth_constants import ADMIN_ONLY_MESSAGE, ALLOWED_TEAM, TEAM_ONLY_MESSAGE
from backend.shared.auth.domain.entities.auth_entity import AuthUser
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.admin_account_port import AdminAccountPort
from backend.shared.auth.use_cases.ports.output.member_team_port import MemberTeamPort
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class SessionInteractors:
    def __init__(self, supabase: SupabaseAuthPort, admins: AdminAccountPort, teams: MemberTeamPort):
        self.supabase = supabase
        self.admins = admins
        self.teams = teams

    def current_user(self, access_token: str | None) -> AuthUser:
        if not access_token:
            raise AuthError(401, "로그인이 필요합니다.")
        return self.supabase.get_user(access_token)

    def is_admin(self, user: AuthUser) -> bool:
        return user.is_admin(self.admins.emails())

    def require_allowed(self, user: AuthUser, access_token: str) -> None:
        """403 unless the user is an admin or registered in the allowed team."""
        if self.is_admin(user):
            return
        if not user.email or self.teams.team_of(user.email, access_token) != ALLOWED_TEAM:
            raise AuthError(403, TEAM_ONLY_MESSAGE)

    def require_member(self, access_token: str | None) -> AuthUser:
        """Logged-in allowed user only: 401 if not logged in or the session is invalid, 403 if not allowed."""
        user = self.current_user(access_token)
        self.require_allowed(user, access_token)
        return user

    def require_admin(self, access_token: str | None) -> AuthUser:
        """Logged-in admin only: 401 if not logged in or the session is invalid, 403 if not an admin."""
        user = self.current_user(access_token)
        if not self.is_admin(user):
            raise AuthError(403, ADMIN_ONLY_MESSAGE)
        return user
