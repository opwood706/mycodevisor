from dataclasses import dataclass
from datetime import datetime
from typing import Literal


OfficeAgentStatus = Literal["idle", "working", "mail", "training", "connected"]


@dataclass(frozen=True)
class OfficeAgentStateDto:
    agent_id: str
    status: OfficeAgentStatus
    task: str
    target_agent_id: str | None
    updated_at: datetime


@dataclass(frozen=True)
class OfficeEventDto(OfficeAgentStateDto):
    event_id: int


@dataclass(frozen=True)
class OfficeSnapshotDto:
    agents: list[OfficeAgentStateDto]
