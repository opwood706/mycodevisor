import base64
import binascii
from pathlib import PurePath

from backend.spokes.admin.mail.domain.constants.mail_constants import ALLOWED_TYPES, MAX_TOTAL_BYTES, RECIPIENT
from backend.spokes.admin.mail.domain.entities.mail_entity import MailAttachment, MailEntity
from backend.spokes.admin.mail.domain.entities.mail_error import MailInvalidError
from backend.spokes.admin.mail.use_cases.dtos.contact_input_dto import ContactInputDto
from backend.spokes.admin.mail.use_cases.interactors.contact_limiter import ContactLimiter
from backend.spokes.admin.mail.use_cases.ports.output.mail_sender_port import MailSenderPort


class ContactInteractors:
    def __init__(self, sender: MailSenderPort, limiter: ContactLimiter):
        self.sender = sender
        self.limiter = limiter

    def send(self, contact: ContactInputDto, client_ip: str) -> None:
        """Send the website contact form to RECIPIENT."""
        self.sender.ensure_configured()

        attachments = []
        total_bytes = 0
        for attachment in contact.attachments:
            file_name = PurePath(attachment.file_name).name  # 경로가 붙어 와도 파일 이름만 쓴다
            extension = PurePath(file_name).suffix.lower()
            if extension not in ALLOWED_TYPES:
                raise MailInvalidError(422, f"Unsupported attachment type: {file_name}")
            try:
                data = base64.b64decode(attachment.data_base64, validate=True)
            except (binascii.Error, ValueError):
                raise MailInvalidError(422, f"Attachment is not valid base64: {file_name}")
            total_bytes += len(data)
            if total_bytes > MAX_TOTAL_BYTES:
                raise MailInvalidError(413, "Attachments must be 3MB or less in total.")
            attachments.append(
                MailAttachment(filename=file_name, content=base64.b64encode(data).decode(), content_type=ALLOWED_TYPES[extension])
            )

        self.limiter.check(client_ip)  # 잘못된 첨부로 거절된 요청은 횟수에 넣지 않는다.
        self.sender.send(
            MailEntity(
                to=[RECIPIENT],
                reply_to=contact.reply_email,
                subject=f"[Najomdowa] 웹사이트 문의 - {contact.reply_email}",
                text=f"회신받을 이메일: {contact.reply_email}\n\n{contact.message}",
                attachments=attachments,
            )
        )
