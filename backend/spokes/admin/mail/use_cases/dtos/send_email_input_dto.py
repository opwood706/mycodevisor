from dataclasses import dataclass


@dataclass(frozen=True)
class SendEmailInputDto:
    to: str
    subject: str
    message: str
