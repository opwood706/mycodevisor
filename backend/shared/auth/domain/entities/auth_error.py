class AuthError(Exception):
    """A login failure with the HTTP status and message the frontend gets."""

    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
