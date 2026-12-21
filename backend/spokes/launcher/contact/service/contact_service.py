import base64
import binascii
import os
from pathlib import PurePath

import resend

from backend.spokes.launcher.contact.model.contact_model import ContactModel, ContactResult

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


class ContactError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class ContactService:

    def __init__(self):
        pass

    def send(self, contact: ContactModel) -> ContactResult:
        """Send the form to RECIPIENT through Resend. Raise ContactError on bad input or a failed send."""
        api_key = os.getenv("RESEND_API_KEY", "").strip()
        sender = os.getenv("RESEND_FROM", "").strip()
        if not api_key or not sender:
            raise ContactError(503, "Mail sending is not configured (RESEND_API_KEY, RESEND_FROM).")

        attachments = []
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
            attachments.append(
                {"filename": file_name, "content": base64.b64encode(data).decode(), "content_type": ALLOWED_TYPES[extension]}
            )

        resend.api_key = api_key
        try:
            resend.Emails.send(
                {
                    "from": sender,
                    "to": [RECIPIENT],
                    "reply_to": contact.reply_email,
                    "subject": f"[Najomdowa] 웹사이트 문의 - {contact.reply_email}",
                    "text": f"회신받을 이메일: {contact.reply_email}\n\n{contact.message}",
                    "attachments": attachments,
                }
            )
        except Exception:
            raise ContactError(502, "The mail could not be sent.")
        return ContactResult(sent=True)
