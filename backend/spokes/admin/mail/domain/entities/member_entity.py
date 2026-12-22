from dataclasses import dataclass


@dataclass(frozen=True)
class MemberEntity:
    """A registered member shown in the address book."""

    email: str
