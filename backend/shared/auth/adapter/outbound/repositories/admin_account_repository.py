import os
from collections.abc import Callable

from backend.shared.auth.domain.constants.auth_constants import ADMIN_EMAILS_ENV
from backend.shared.auth.use_cases.ports.output.admin_account_port import AdminAccountPort


class AdminAccountRepository(AdminAccountPort):
    """Reads the admin emails from the ADMIN_EMAILS environment variable (comma separated)."""

    def __init__(self, reload_env: Callable[[], None]):
        self.reload_env = reload_env  # main.py가 .env를 다시 읽는 함수를 넘겨준다.

    def emails(self) -> set[str]:
        self.reload_env()
        return {email.strip().lower() for email in os.getenv(ADMIN_EMAILS_ENV, "").split(",") if email.strip()}
