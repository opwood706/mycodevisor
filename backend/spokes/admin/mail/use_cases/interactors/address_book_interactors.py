from backend.spokes.admin.mail.domain.entities.member_entity import MemberEntity
from backend.spokes.admin.mail.use_cases.ports.output.member_directory_port import MemberDirectoryPort


class AddressBookInteractors:
    def __init__(self, directory: MemberDirectoryPort):
        self.directory = directory

    def list_members(self) -> list[MemberEntity]:
        """Registered members for the admin address book, one per email, sorted by email."""
        unique = {member.email.strip().lower(): member for member in self.directory.list_members() if member.email.strip()}
        return [unique[email] for email in sorted(unique)]
