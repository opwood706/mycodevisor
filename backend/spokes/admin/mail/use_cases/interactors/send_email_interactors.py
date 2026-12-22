from backend.spokes.admin.mail.domain.entities.mail_entity import MailEntity
from backend.spokes.admin.mail.domain.entities.mail_error import MailInvalidError
from backend.spokes.admin.mail.use_cases.dtos.send_email_input_dto import SendEmailInputDto
from backend.spokes.admin.mail.use_cases.ports.output.mail_sender_port import MailSenderPort
from backend.spokes.admin.mail.use_cases.ports.output.session_verifier_port import SessionVerifierPort


class SendEmailInteractors:
    def __init__(self, sender: MailSenderPort, session: SessionVerifierPort):
        self.sender = sender
        self.session = session

    def send(self, mail: SendEmailInputDto, access_token: str | None) -> str | None:
        """Send a mail written on the admin mail page. Only a logged-in admin may send."""
        # 우리 도메인 주소로 아무에게나 메일을 보낼 수 있으므로 관리자만 허용한다(verify가 401·403을 낸다).
        if not access_token:
            raise MailInvalidError(401, "로그인이 필요합니다.")
        self.session.verify(access_token)
        self.sender.ensure_configured()
        # html 대신 text로 보내 입력한 내용이 HTML로 해석되지 않게 한다.
        return self.sender.send(MailEntity(to=[mail.to], subject=mail.subject, text=mail.message))
