from backend.hub.auth.model.auth_model import AuthResponse


class AuthService:
    def get_auth(self) -> AuthResponse:
        # TODO: 데이터 조회와 가공 로직 구현
        return AuthResponse(message="Auth")
