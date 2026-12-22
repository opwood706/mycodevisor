import base64
import json
from urllib.parse import urlencode

import httpx

from backend.shared.auth.adapter.outbound.repositories.env_reader import EnvReader
from backend.shared.auth.domain.constants.auth_constants import GOOGLE_AUTH_URL, GOOGLE_TOKEN_URL
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.google_oauth_port import GoogleOauthPort


class GoogleOauthRepository(GoogleOauthPort):
    def authorization_url(self, state: str) -> str:
        client_id = EnvReader.require("GOOGLE_CLIENT_ID")
        EnvReader.require("GOOGLE_CLIENT_SECRET")  # 시크릿이 없으면 구글 화면으로 보내기 전에 실패시킨다.
        query = urlencode({
            "client_id": client_id,
            "redirect_uri": EnvReader.require("GOOGLE_REDIRECT_URI"),
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "prompt": "select_account",
        })
        return f"{GOOGLE_AUTH_URL}?{query}"

    def exchange_code(self, code: str) -> dict:
        form = {
            "code": code,
            "client_id": EnvReader.require("GOOGLE_CLIENT_ID"),
            "client_secret": EnvReader.require("GOOGLE_CLIENT_SECRET"),
            "redirect_uri": EnvReader.require("GOOGLE_REDIRECT_URI"),
            "grant_type": "authorization_code",
        }
        status_code, payload = post_json(GOOGLE_TOKEN_URL, "구글 인증 서버에 연결할 수 없습니다.", data=form)
        if status_code != 200:
            if payload.get("error") == "invalid_client":
                raise AuthError(401, "구글 클라이언트 ID 또는 시크릿이 올바르지 않습니다.")
            raise AuthError(401, "구글 로그인에 실패했습니다. 다시 시도해 주세요.")
        if not payload.get("id_token") or not payload.get("access_token"):
            raise AuthError(401, "구글 로그인 승인이 완료되지 않았습니다.")
        return payload

    def verified_email(self, tokens: dict) -> str | None:
        # id_token은 위 exchange_code가 구글 토큰 서버에서 TLS로 직접 받은 값이라 서명 검증 없이 내용을 읽는다(OpenID Connect Core 3.1.3.7).
        try:
            body = tokens["id_token"].split(".")[1]
            claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        except (KeyError, IndexError, ValueError):
            return None
        email = claims.get("email")
        if not isinstance(email, str) or claims.get("email_verified") is not True:
            return None
        return email.strip().lower()


def post_json(url: str, connection_error: str, **options) -> tuple[int, dict]:
    try:
        response = httpx.post(url, timeout=10, **options)
        payload = response.json()
    except (httpx.HTTPError, ValueError):
        raise AuthError(502, connection_error) from None
    return response.status_code, payload if isinstance(payload, dict) else {}
