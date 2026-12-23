import re
import time
from threading import Lock

from backend.shared.auth.domain.constants.auth_constants import (
    ALLOWED_TEAM,
    PASSWORD_MAX_BYTES,
    PASSWORD_MIN_LENGTH,
    SIGNUP_CODE_PATTERN,
    SIGNUP_CODE_WAIT_SECONDS,
    SIGNUP_EMAIL_PATTERN,
)
from backend.shared.auth.domain.entities.auth_error import AuthError
from backend.shared.auth.use_cases.ports.output.admin_account_port import AdminAccountPort
from backend.shared.auth.use_cases.ports.output.signup_member_port import SignupMemberPort
from backend.shared.auth.use_cases.ports.output.signup_port import SignupPort


class SignupInteractors:
    """Sign-up by emailed code. Never log the code, the password or the token."""

    def __init__(self, signup: SignupPort, members: SignupMemberPort, admins: AdminAccountPort):
        self.signup = signup
        self.members = members
        self.admins = admins
        self.requested_at: dict[str, float] = {}
        self.lock = Lock()

    def send_code(self, email: str) -> str:
        email = self.normalize_email(email)
        # 등록 여부를 확인하기 전에 모든 이메일에 똑같이 적용한다. Supabase의 제한만 쓰면 등록된 이메일만 429가 나와 등록 여부가 드러난다.
        self.limit_requests(email)
        if email in self.admins.emails() or self.members.team_of(email) == ALLOWED_TEAM:
            self.signup.send_code(email)
        return "등록된 이메일이면 인증번호를 보냈습니다. 메일함을 확인해 주세요."

    def verify_code(self, email: str, code: str, sent_recently: bool) -> str:
        email = self.normalize_email(email)
        code = code.strip()
        if not re.fullmatch(SIGNUP_CODE_PATTERN, code):
            raise AuthError(422, "메일로 받은 인증번호를 숫자로 입력해 주세요.")
        access_token = self.signup.verify_code(email, code)
        if access_token is None:
            if sent_recently:
                raise AuthError(400, "인증번호가 올바르지 않습니다.")
            raise AuthError(410, "인증번호가 만료되었습니다. 번호를 다시 받아 주세요.")
        return access_token

    def set_password(self, access_token: str | None, password: str) -> None:
        if not access_token:
            raise AuthError(401, "이메일 확인이 만료되었습니다. 번호를 다시 받아 주세요.")
        if len(password) < PASSWORD_MIN_LENGTH:
            raise AuthError(422, f"비밀번호는 {PASSWORD_MIN_LENGTH}자 이상이어야 합니다.")
        if len(password.encode("utf-8")) > PASSWORD_MAX_BYTES:
            raise AuthError(422, "비밀번호가 너무 깁니다.")
        self.signup.set_password(access_token, password)

    def normalize_email(self, email: str) -> str:
        email = email.strip().lower()
        if len(email) > 254 or not re.fullmatch(SIGNUP_EMAIL_PATTERN, email):
            raise AuthError(422, "이메일 형식이 올바르지 않습니다.")
        return email

    def limit_requests(self, email: str) -> None:
        now = time.monotonic()
        with self.lock:
            self.requested_at = {key: at for key, at in self.requested_at.items() if now - at < SIGNUP_CODE_WAIT_SECONDS}
            if email in self.requested_at:
                raise AuthError(429, "요청이 너무 많습니다. 1분 뒤에 다시 시도해 주세요.")
            self.requested_at[email] = now
