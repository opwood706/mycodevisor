from dataclasses import dataclass


@dataclass(frozen=True)
class SajuFortuneInputDto:
    birth_date: str
    birth_time: str | None
    name: str | None
