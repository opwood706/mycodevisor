from abc import ABC, abstractmethod

from backend.spokes.admin.mail.domain.entities.member_entity import MemberEntity


class MemberDirectoryPort(ABC):
    @abstractmethod
    def list_members(self) -> list[MemberEntity]:
        """Return every registered member that has an email. Raise AddressBookError on failure."""
