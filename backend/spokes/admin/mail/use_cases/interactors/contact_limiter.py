import time
from threading import Lock

from backend.spokes.admin.mail.domain.constants.mail_constants import CONTACT_LIMIT, CONTACT_LIMIT_SECONDS
from backend.spokes.admin.mail.domain.entities.mail_error import MailInvalidError


class ContactLimiter:
    """Limits how often one visitor can send the public contact form.

    기록은 이 서버의 메모리에만 있다. 서버가 여러 대면 대수만큼 더 보낼 수 있고, 서버가 새로 켜지면 기록이 사라진다.
    """

    def __init__(self):
        self.sent_at: dict[str, list[float]] = {}
        self.lock = Lock()

    def check(self, client_ip: str) -> None:
        """Record one send. Raise 429 when this visitor already reached the limit."""
        now = time.monotonic()
        with self.lock:
            recent = {ip: [at for at in times if now - at < CONTACT_LIMIT_SECONDS] for ip, times in self.sent_at.items()}
            self.sent_at = {ip: times for ip, times in recent.items() if times}
            times = self.sent_at.setdefault(client_ip, [])
            if len(times) >= CONTACT_LIMIT:
                raise MailInvalidError(429, f"문의를 너무 많이 보냈습니다. {CONTACT_LIMIT_SECONDS // 60}분 뒤에 다시 시도해 주세요.")
            times.append(now)
