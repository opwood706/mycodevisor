from dataclasses import dataclass


@dataclass(frozen=True)
class ContactAttachmentDto:
    file_name: str
    content_type: str
    data_base64: str


@dataclass(frozen=True)
class ContactInputDto:
    reply_email: str
    message: str
    attachments: list[ContactAttachmentDto]
