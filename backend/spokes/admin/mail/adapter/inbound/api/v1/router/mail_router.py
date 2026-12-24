from collections.abc import Callable

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request

from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE

from backend.spokes.admin.mail.adapter.inbound.api.v1.schema.address_book_schema import AddressBookSchema
from backend.spokes.admin.mail.adapter.inbound.api.v1.schema.contact_schema import ContactResult, ContactSchema
from backend.spokes.admin.mail.adapter.inbound.api.v1.schema.send_email_schema import SendEmailResponse, SendEmailSchema
from backend.spokes.admin.mail.adapter.outbound.repositories.callable_session_verifier import CallableSessionVerifier
from backend.spokes.admin.mail.adapter.outbound.repositories.resend_mail_repository import ResendMailRepository
from backend.spokes.admin.mail.adapter.outbound.repositories.supabase_member_repository import SupabaseMemberRepository
from backend.spokes.admin.mail.domain.entities.address_book_error import AddressBookError
from backend.spokes.admin.mail.domain.entities.mail_error import MailInvalidError, MailNotConfiguredError, MailSendFailedError
from backend.spokes.admin.mail.use_cases.dtos.contact_input_dto import ContactAttachmentDto, ContactInputDto
from backend.spokes.admin.mail.use_cases.dtos.send_email_input_dto import SendEmailInputDto
from backend.spokes.admin.mail.use_cases.interactors.address_book_interactors import AddressBookInteractors
from backend.spokes.admin.mail.use_cases.interactors.contact_interactors import ContactInteractors
from backend.spokes.admin.mail.use_cases.interactors.contact_limiter import ContactLimiter
from backend.spokes.admin.mail.use_cases.interactors.send_email_interactors import SendEmailInteractors

# 엔드포인트마다 기존 응답 문구를 그대로 유지한다 (프론트가 detail을 화면에 보여 준다).
CONTACT_MESSAGES = {
    MailNotConfiguredError: (503, "Mail sending is not configured (RESEND_API_KEY, RESEND_FROM)."),
    MailSendFailedError: (502, "The mail could not be sent."),
}
SEND_EMAIL_MESSAGES = {
    MailNotConfiguredError: (503, "메일 발송 설정(RESEND_API_KEY, RESEND_FROM)이 없습니다."),
    MailSendFailedError: (502, "메일을 보내지 못했습니다."),
}


def to_http_error(error: Exception, messages: dict) -> HTTPException:
    if isinstance(error, MailInvalidError):
        return HTTPException(status_code=error.status_code, detail=error.detail)
    status_code, detail = messages[type(error)]
    return HTTPException(status_code=status_code, detail=detail)


def client_ip_of(request: Request) -> str:
    """The visitor's IP. Vercel overwrites X-Forwarded-For, so a visitor cannot forge it there. Run elsewhere, it can be forged."""
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return forwarded or (request.client.host if request.client else "unknown")


def create_mail_router(verify_session: Callable[[str], dict]) -> APIRouter:
    """main.py passes its Supabase session check in, so this module does not import main.py."""
    router = APIRouter()
    sender = ResendMailRepository()
    contact_limiter = ContactLimiter()
    session = CallableSessionVerifier(verify_session)

    @router.post("/contact", response_model=ContactResult)  # 메일 보내기 양식을 dowadream@najomdowa.com으로 보냄
    def send_contact(contact: ContactSchema, request: Request):
        dto = ContactInputDto(
            reply_email=contact.reply_email,
            message=contact.message,
            attachments=[ContactAttachmentDto(a.file_name, a.content_type, a.data_base64) for a in contact.attachments],
        )
        try:
            ContactInteractors(sender, contact_limiter).send(dto, client_ip_of(request))
        except (MailInvalidError, MailNotConfiguredError, MailSendFailedError) as error:
            raise to_http_error(error, CONTACT_MESSAGES)
        return ContactResult(sent=True)

    @router.post("/send-email", response_model=SendEmailResponse)  # 메일관리 페이지의 메일을 Resend로 보냄
    def send_email(data: SendEmailSchema, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            email_id = SendEmailInteractors(sender, session).send(
                SendEmailInputDto(to=data.to, subject=data.subject, message=data.message), access_token
            )
        except (MailInvalidError, MailNotConfiguredError, MailSendFailedError) as error:
            raise to_http_error(error, SEND_EMAIL_MESSAGES)
        return {"sent": True, "email_id": email_id}

    # 메일관리 주소록: users 테이블에 등록된 회원 이메일 목록. 관리자 전용(require_admin을 그대로 dependency로 쓴다).
    @router.get("/address-book", response_model=AddressBookSchema, dependencies=[Depends(verify_session)])
    def address_book():
        try:
            members = AddressBookInteractors(SupabaseMemberRepository()).list_members()
        except AddressBookError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)
        return {"members": [{"email": member.email} for member in members]}

    return router
