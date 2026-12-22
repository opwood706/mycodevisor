from dataclasses import dataclass, field


@dataclass(frozen=True)
class MailAttachment:
    filename: str
    content: str  # base64
    content_type: str


@dataclass(frozen=True)
class MailEntity:
    """One mail to send. reply_to and attachments are left out of the sent payload when empty."""

    to: list[str]
    subject: str
    text: str
    reply_to: str | None = None
    attachments: list[MailAttachment] | None = field(default=None)
