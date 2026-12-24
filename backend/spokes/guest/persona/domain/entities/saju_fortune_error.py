class SajuFortuneError(Exception):
    """Bad input. The router turns it into HTTP 400 with this message."""

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail
