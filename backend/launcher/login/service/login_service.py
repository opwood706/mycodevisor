import os
import secrets
from urllib.parse import urlencode

import httpx

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
FRONTEND_CALLBACK_PATH = "/login/google" # 로그인 결과를 처리하는 프론트 페이지


class LoginError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class LoginService:
    def __init__(self):
        pass

    def start_google_login(self, origin: str | None, allowed_origins: list[str]) -> dict:
        """Return the Google sign-in URL and the state the frontend must check on return."""
        if origin not in allowed_origins:
            raise LoginError(403, "허용되지 않은 주소에서 보낸 로그인 요청입니다.")
        client_id = self._env("GOOGLE_CLIENT_ID")
        self._env("GOOGLE_CLIENT_SECRET") # 시크릿이 없으면 구글 화면으로 보내기 전에 실패시킨다.
        state = f"{secrets.token_urlsafe(32)}.{origin}" # 구글에서 돌아온 뒤 어느 프론트로 보낼지 함께 담는다.
        query = urlencode({
            "client_id": client_id,
            "redirect_uri": self._env("GOOGLE_REDIRECT_URI"),
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "prompt": "select_account",
        })
        return {"authorization_url": f"{GOOGLE_AUTH_URL}?{query}", "state": state}

    def frontend_callback_url(self, state: str, code: str | None, allowed_origins: list[str]) -> str:
        """Return the frontend page that receives the code Google sent to the backend."""
        origin = state.partition(".")[2]
        if origin not in allowed_origins: # 임의의 사이트로 코드를 넘기지 않는다.
            raise LoginError(400, "로그인 요청을 확인할 수 없습니다.")
        params = {"state": state}
        if code: # 사용자가 취소하면 구글이 code 없이 돌려보낸다.
            params["code"] = code
        return f"{origin}{FRONTEND_CALLBACK_PATH}?{urlencode(params)}"

    def finish_google_login(self, code: str) -> dict:
        """Verify the code with Google, then sign in to Supabase with the Google ID token."""
        if not code.strip():
            raise LoginError(400, "구글 인증 코드가 없습니다.")
        google_tokens = self._exchange_google_code(code)
        return self._sign_in_supabase(google_tokens)

    def _exchange_google_code(self, code: str) -> dict:
        form = {
            "code": code,
            "client_id": self._env("GOOGLE_CLIENT_ID"),
            "client_secret": self._env("GOOGLE_CLIENT_SECRET"),
            "redirect_uri": self._env("GOOGLE_REDIRECT_URI"),
            "grant_type": "authorization_code",
        }
        status_code, payload = self._post(GOOGLE_TOKEN_URL, "구글 인증 서버에 연결할 수 없습니다.", data=form)
        if status_code != 200:
            if payload.get("error") == "invalid_client":
                raise LoginError(401, "구글 클라이언트 ID 또는 시크릿이 올바르지 않습니다.")
            raise LoginError(401, "구글 로그인에 실패했습니다. 다시 시도해 주세요.")
        if not payload.get("id_token") or not payload.get("access_token"):
            raise LoginError(401, "구글 로그인 승인이 완료되지 않았습니다.")
        return payload

    def _sign_in_supabase(self, google_tokens: dict) -> dict:
        supabase_url = self._env("SUPABASE_URL").rstrip("/")
        supabase_key = os.getenv("SUPABASE_ANON_KEY", "").strip() or self._env("SUPABASE_KEY")
        status_code, payload = self._post(
            f"{supabase_url}/auth/v1/token?grant_type=id_token",
            "Supabase 인증 서버에 연결할 수 없습니다.",
            headers={"apikey": supabase_key, "Authorization": f"Bearer {supabase_key}"},
            json={
                "provider": "google",
                "id_token": google_tokens["id_token"],
                "access_token": google_tokens["access_token"],
            },
        )
        if status_code != 200:
            reason = payload.get("error_description") or payload.get("msg") or "승인되지 않은 계정입니다."
            raise LoginError(401, f"Supabase 로그인에 실패했습니다: {reason}")
        user = payload.get("user") or {}
        if not payload.get("access_token") or not user.get("id") or not user.get("email"):
            raise LoginError(401, "Supabase 로그인 승인이 완료되지 않았습니다.")
        return {
            "access_token": payload["access_token"],
            "expires_in": int(payload.get("expires_in") or 3600),
            "user": {"id": user["id"], "email": user["email"]},
        }

    @staticmethod
    def _env(name: str) -> str:
        value = os.getenv(name, "").strip()
        if not value:
            raise LoginError(500, f"환경 변수 {name}가 설정되지 않았습니다.")
        return value

    @staticmethod
    def _post(url: str, connection_error: str, **options) -> tuple[int, dict]:
        try:
            response = httpx.post(url, timeout=10, **options)
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            raise LoginError(502, connection_error) from None
        return response.status_code, payload if isinstance(payload, dict) else {}
