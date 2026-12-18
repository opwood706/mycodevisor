import base64
import binascii
import os
import smtplib
from email.message import EmailMessage
from pathlib import PurePath

from launcher.contact.model.contact_model import ContactModel, ContactResult

RECIPIENT = "dowadream@najomdowa.com"
# 이미지 또는 PDF/TXT/DOC/HWP만 받는다. 확장자: MIME 형식
ALLOWED_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".hwp": "application/x-hwp",
    ".hwpx": "application/haansofthwpx",
}
# Vercel 함수의 요청 본문 한도(4.5MB)를 넘지 않도록 base64로 늘어나기 전 기준 3MB로 제한한다.
MAX_TOTAL_BYTES = 3 * 1024 * 1024
SMTP_TIMEOUT_SECONDS = 20


class ContactError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class ContactService:

    def __init__(self):
        pass

    def send(self, contact: ContactModel) -> ContactResult:
        """Send the form to RECIPIENT through SMTP. Raise ContactError on bad input or a failed send."""
        host = os.getenv("SMTP_HOST", "").strip()
        username = os.getenv("SMTP_USERNAME", "").strip()
        password = os.getenv("SMTP_PASSWORD", "").strip()
        if not host or not username or not password:
            raise ContactError(503, "Mail sending is not configured (SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD).")
        try:
            port = int(os.getenv("SMTP_PORT", "587"))
        except ValueError:
            raise ContactError(503, "SMTP_PORT must be a number.")

        mail = EmailMessage()
        mail["Subject"] = f"[Najomdowa] 웹사이트 문의 - {contact.reply_email}"
        mail["From"] = os.getenv("SMTP_FROM", "").strip() or username
        mail["To"] = RECIPIENT
        mail["Reply-To"] = contact.reply_email
        mail.set_content(f"회신받을 이메일: {contact.reply_email}\n\n{contact.message}")

        total_bytes = 0
        for attachment in contact.attachments:
            file_name = PurePath(attachment.file_name).name  # 경로가 붙어 와도 파일 이름만 쓴다
            extension = PurePath(file_name).suffix.lower()
            if extension not in ALLOWED_TYPES:
                raise ContactError(422, f"Unsupported attachment type: {file_name}")
            try:
                data = base64.b64decode(attachment.data_base64, validate=True)
            except (binascii.Error, ValueError):
                raise ContactError(422, f"Attachment is not valid base64: {file_name}")
            total_bytes += len(data)
            if total_bytes > MAX_TOTAL_BYTES:
                raise ContactError(413, "Attachments must be 3MB or less in total.")
            maintype, subtype = ALLOWED_TYPES[extension].split("/", 1)
            mail.add_attachment(data, maintype=maintype, subtype=subtype, filename=file_name)

        try:
            if port == 465:
                with smtplib.SMTP_SSL(host, port, timeout=SMTP_TIMEOUT_SECONDS) as server:
                    server.login(username, password)
                    server.send_message(mail)
            else:
                with smtplib.SMTP(host, port, timeout=SMTP_TIMEOUT_SECONDS) as server:
                    server.starttls()
                    server.login(username, password)
                    server.send_message(mail)
        except smtplib.SMTPAuthenticationError:
            raise ContactError(502, "The mail server rejected the SMTP login.")
        except (smtplib.SMTPException, OSError):
            raise ContactError(502, "The mail could not be sent.")
        return ContactResult(sent=True)
