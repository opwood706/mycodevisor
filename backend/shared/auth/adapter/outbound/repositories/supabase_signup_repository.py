import os
from collections.abc import Callable

import httpx

from backend.shared.auth.adapter.outbound.repositories.env_reader import EnvReader
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.signup_port import SignupPort

# 사용자가 다시 시도해도 풀리지 않는 Supabase 설정 문제(기본 메일 서버의 수신자 제한, 가입·이메일 로그인 꺼짐)
MAIL_SETTING_ERRORS = {"email_address_not_authorized", "email_provider_disabled", "otp_disabled", "signup_disabled"}
PASSWORD_ERRORS = {
    "weak_password": "비밀번호가 너무 쉽습니다. 더 복잡하게 정해 주세요.",
    "same_password": "지금 쓰는 비밀번호와 다르게 정해 주세요.",
}


class SupabaseSignupRepository(SignupPort):
    def __init__(self, reload_env: Callable[[], None]):
        self.reload_env = reload_env  # main.py가 .env를 다시 읽는 함수를 넘겨준다.

    def send_code(self, email: str) -> None:
        status_code, payload = self.request("POST", "otp", {"email": email, "create_user": True})
        if status_code == 200:
            return
        if payload.get("error_code") in MAIL_SETTING_ERRORS:
            raise AuthError(503, "인증번호 메일 발송 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.")
        raise AuthError(502, "인증번호 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.")

    def verify_code(self, email: str, code: str) -> str | None:
        status_code, payload = self.request("POST", "verify", {"type": "email", "email": email, "token": code})
        if payload.get("error_code") == "otp_expired":  # 틀린 번호와 만료된 번호 모두 이 코드로 온다.
            return None
        access_token = payload.get("access_token")
        if status_code != 200 or not isinstance(access_token, str) or not access_token:
            raise AuthError(502, "인증번호를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        return access_token

    def set_password(self, access_token: str, password: str) -> None:
        status_code, payload = self.request("PUT", "user", {"password": password}, access_token)
        if status_code == 200:
            return
        error_code = payload.get("error_code")
        if error_code in PASSWORD_ERRORS:
            raise AuthError(422, PASSWORD_ERRORS[error_code])
        if status_code in (401, 403):
            raise AuthError(401, "이메일 확인이 만료되었습니다. 번호를 다시 받아 주세요.")
        raise AuthError(502, "비밀번호를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")

    def request(self, method: str, path: str, body: dict, access_token: str | None = None) -> tuple[int, dict]:
        """Call Supabase Auth. Logs only the status and Supabase's error code and message, never the request body."""
        self.reload_env()
        supabase_url = EnvReader.require("SUPABASE_URL").rstrip("/")
        headers = {"apikey": os.getenv("SUPABASE_ANON_KEY", "").strip() or EnvReader.require("SUPABASE_KEY")}
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        try:
            response = httpx.request(method, f"{supabase_url}/auth/v1/{path}", json=body, headers=headers, timeout=10)
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            raise AuthError(502, "Supabase 인증 서버에 연결할 수 없습니다.") from None
        payload = payload if isinstance(payload, dict) else {}
        if not response.is_success:
            print(f"[SIGNUP] {path} failed: supabase_status={response.status_code}, error_code={payload.get('error_code')}, message={payload.get('msg')}", flush=True)
        if response.status_code == 429:
            raise AuthError(429, "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.")
        return response.status_code, payload
