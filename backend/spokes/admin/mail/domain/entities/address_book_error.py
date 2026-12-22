class AddressBookError(Exception):
    """The member list could not be read. The router turns it into this HTTP status and message."""

    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
