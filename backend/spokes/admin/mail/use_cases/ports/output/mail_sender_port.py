from abc import ABC, abstractmethod

from backend.spokes.admin.mail.domain.entities.mail_entity import MailEntity


class MailSenderPort(ABC):
    @abstractmethod
    def ensure_configured(self) -> None:
        """Raise MailNotConfiguredError when sending is not set up."""

    @abstractmethod
    def send(self, mail: MailEntity) -> str | None:
        """Send and return the provider's mail id. Raise MailSendFailedError on failure."""
