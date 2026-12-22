from collections.abc import Callable

from backend.spokes.admin.mail.use_cases.ports.output.session_verifier_port import SessionVerifierPort


class CallableSessionVerifier(SessionVerifierPort):
    """Wraps the session check main.py already has, so this module never imports main.py."""

    def __init__(self, verify_session: Callable[[str], dict]):
        self.verify_session = verify_session

    def verify(self, access_token: str) -> dict:
        return self.verify_session(access_token)
