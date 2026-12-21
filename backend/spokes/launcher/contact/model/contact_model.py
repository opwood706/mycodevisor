from pydantic import BaseModel, Field

# 회신 주소에 줄바꿈 등이 들어가 메일 헤더를 바꾸지 못하도록 단순한 형식만 허용한다.
EMAIL_PATTERN = r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$"


class ContactAttachment(BaseModel):
    """One attached file. data_base64 is the file content in base64."""

    file_name: str = Field(min_length=1, max_length=200)
    content_type: str = Field(default="application/octet-stream", max_length=100)
    data_base64: str = Field(min_length=1)


class ContactModel(BaseModel):
    """Message the 메일 보내기 form sends. Field names match the frontend ContactMessage type."""

    reply_email: str = Field(max_length=254, pattern=EMAIL_PATTERN)
    message: str = Field(min_length=1, max_length=5000)
    attachments: list[ContactAttachment] = Field(default_factory=list, max_length=3)


class ContactResult(BaseModel):
    sent: bool
