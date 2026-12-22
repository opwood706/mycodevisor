from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel

# 관리자 사무실 에이전트 상태. 프론트엔드 lib/office.ts의 OfficeAgentStatus와 같아야 한다.
OfficeAgentStatus = Literal["idle", "working", "mail", "training", "connected"]


class OfficeAgentState(BaseModel):
    """One agent's current status. target_agent_id is set when status is connected (data pipeline)."""

    agent_id: str
    status: OfficeAgentStatus
    task: str
    target_agent_id: Optional[str] = None
    updated_at: datetime


class OfficeEvent(OfficeAgentState):
    """One status change sent on GET /office/events (Server-Sent Events)."""

    event_id: int


class OfficeSchema(BaseModel):
    """GET /office/agents response: current status of every agent."""

    agents: list[OfficeAgentState]
