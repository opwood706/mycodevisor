import os

from backend.shared.auth.domain.entities.auth_error import AuthError


class EnvReader:
    @staticmethod
    def require(name: str) -> str:
        value = os.getenv(name, "").strip()
        if not value:
            raise AuthError(500, f"환경 변수 {name}가 설정되지 않았습니다.")
        return value
