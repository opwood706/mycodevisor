import secrets
from urllib.parse import urlencode

from backend.shared.auth.domain.constants.auth_constants import FRONTEND_CALLBACK_PATH, GOOGLE_ACCOUNT_NOT_ALLOWED_MESSAGE
from backend.shared.auth.domain.entities.auth_entity import AuthEntity
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.admin_account_port import AdminAccountPort
from backend.shared.auth.use_cases.ports.output.google_oauth_port import GoogleOauthPort
from backend.shared.auth.use_cases.ports.output.supabase_auth_port import SupabaseAuthPort


class GoogleLoginInteractors:
    def __init__(self, google: GoogleOauthPort, supabase: SupabaseAuthPort, admins: AdminAccountPort):
        self.google = google
        self.supabase = supabase
        self.admins = admins

    def start(self, origin: str | None, allowed_origins: list[str]) -> dict:
        """Return the Google sign-in URL and the state the frontend must check on return."""
        if origin not in allowed_origins:
            raise AuthError(403, "허용되지 않은 주소에서 보낸 로그인 요청입니다.")
        state = f"{secrets.token_urlsafe(32)}.{origin}"  # 구글에서 돌아온 뒤 어느 프론트로 보낼지 함께 담는다.
        return {"authorization_url": self.google.authorization_url(state), "state": state}

    def frontend_callback_url(self, state: str, code: str | None, allowed_origins: list[str]) -> str:
        """Return the frontend page that receives the code Google sent to the backend."""
        origin = state.partition(".")[2]
        if origin not in allowed_origins:  # 임의의 사이트로 코드를 넘기지 않는다.
            raise AuthError(400, "로그인 요청을 확인할 수 없습니다.")
        params = {"state": state}
        if code:  # 사용자가 취소하면 구글이 code 없이 돌려보낸다.
            params["code"] = code
        return f"{origin}{FRONTEND_CALLBACK_PATH}?{urlencode(params)}"

    def finish(self, code: str) -> AuthEntity:
        """Verify the code with Google, then sign in to Supabase with the Google ID token."""
        if not code.strip():
            raise AuthError(400, "구글 인증 코드가 없습니다.")
        google_tokens = self.google.exchange_code(code)
        # 등록된 내 계정이 아니면 Supabase에 로그인(계정 생성)하기 전에 거부한다.
        if self.google.verified_email(google_tokens) not in self.admins.emails():
            raise AuthError(403, GOOGLE_ACCOUNT_NOT_ALLOWED_MESSAGE)
        return self.supabase.sign_in_with_google(google_tokens["id_token"], google_tokens["access_token"])
