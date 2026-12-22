from abc import ABC, abstractmethod

from backend.shared.auth.domain.entities.auth_entity import AuthEntity, AuthUser


class SupabaseAuthPort(ABC):
    @abstractmethod
    def sign_in_with_password(self, email: str, password: str) -> AuthEntity: ...

    @abstractmethod
    def sign_in_with_google(self, id_token: str, access_token: str) -> AuthEntity: ...

    @abstractmethod
    def get_user(self, access_token: str) -> AuthUser: ...
