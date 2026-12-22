class MailError(Exception):
    """Base class. The router turns each kind into the HTTP status and message of its endpoint."""


class MailNotConfiguredError(MailError):
    pass


class MailSendFailedError(MailError):
    pass


class MailInvalidError(MailError):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
