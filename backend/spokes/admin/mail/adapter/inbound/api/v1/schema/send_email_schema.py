from pydantic import BaseModel, Field

from backend.spokes.admin.mail.domain.constants.mail_constants import EMAIL_PATTERN


class SendEmailSchema(BaseModel):
    """메일관리 페이지에서 작성한 메일. 필드명은 프론트 SendEmailRequest 타입과 같다."""

    to: str = Field(max_length=254, pattern=EMAIL_PATTERN)
    subject: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=10000)


class SendEmailResponse(BaseModel):
    sent: bool
    email_id: str | None
