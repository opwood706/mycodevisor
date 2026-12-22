import os

import resend

from backend.spokes.admin.mail.domain.entities.mail_entity import MailEntity
from backend.spokes.admin.mail.domain.entities.mail_error import MailNotConfiguredError, MailSendFailedError
from backend.spokes.admin.mail.use_cases.ports.output.mail_sender_port import MailSenderPort


class ResendMailRepository(MailSenderPort):
    def ensure_configured(self) -> None:
        if not os.getenv("RESEND_API_KEY", "").strip() or not os.getenv("RESEND_FROM", "").strip():
            raise MailNotConfiguredError()

    def send(self, mail: MailEntity) -> str | None:
        self.ensure_configured()
        resend.api_key = os.getenv("RESEND_API_KEY", "").strip()
        payload = {"from": os.getenv("RESEND_FROM", "").strip(), "to": mail.to, "subject": mail.subject, "text": mail.text}
        if mail.reply_to is not None:
            payload["reply_to"] = mail.reply_to
        if mail.attachments is not None:
            payload["attachments"] = [
                {"filename": a.filename, "content": a.content, "content_type": a.content_type} for a in mail.attachments
            ]
        try:
            result = resend.Emails.send(payload)
        except Exception:
            raise MailSendFailedError()
        return result.get("id") if isinstance(result, dict) else None
