import asyncio
import json
import random
from collections.abc import AsyncIterator
from dataclasses import asdict
from datetime import datetime, timezone
from typing import Optional

from backend.spokes.workspace.office.use_cases.dtos.office_output_dto import (
    OfficeAgentStateDto,
    OfficeEventDto,
    OfficeSnapshotDto,
)

# mock 이벤트 대본: agent_id -> (status, task, target_agent_id) 후보. 첫 항목이 초기 상태다.
# agent_id는 프론트엔드 lib/office-layout.ts의 AGENTS id와 같아야 한다.
AGENT_SCRIPTS: dict[str, list[tuple[str, str, Optional[str]]]] = {
    "manager": [
        ("working", "오늘 업무 브리핑 정리", None),
        ("mail", "보고서를 메일 허브로 전달", None),
        ("idle", "대기 중", None),
    ],
    "mail": [
        ("mail", "새로 들어온 분의 메일을 관리", None),
        ("working", "문의 메일 분류", None),
        ("idle", "대기 중", None),
    ],
    "collector": [
        ("working", "범죄·CCTV·인구 데이터 수집", None),
        ("connected", "수집 데이터를 상관관계 분석으로 전달", "analyst"),
        ("idle", "대기 중", None),
    ],
    "analyst": [
        ("working", "구별 범죄와 CCTV 관계 분석", None),
        ("connected", "상관관계 결과를 배분 전략으로 전달", "planner"),
        ("idle", "대기 중", None),
    ],
    "planner": [
        ("working", "신규 CCTV 배분 계산", None),
        ("connected", "배분 결과를 지도 제작으로 전달", "cartographer"),
        ("idle", "대기 중", None),
    ],
    "cartographer": [
        ("working", "Folium 지도 렌더링", None),
        ("mail", "지도 결과를 메일로 공유", None),
        ("idle", "대기 중", None),
    ],
    "engineer": [
        ("working", "피처 정리", None),
        ("connected", "피처를 모델러에게 전달", "modeler"),
        ("idle", "대기 중", None),
    ],
    "modeler": [
        ("training", "서버 랩에서 생존 예측 모델 학습", None),
        ("working", "모델 평가", None),
        ("idle", "대기 중", None),
    ],
    "fortune": [
        ("working", "사주풀이 페이지 점검", None),
        ("mail", "사주 문의 메일 확인", None),
        ("idle", "대기 중", None),
    ],
    "persona": [
        ("working", "새 캐릭터 성격 설계", None),
        ("connected", "캐릭터 설정을 사주풀이 관리자에게 전달", "fortune"),
        ("idle", "대기 중", None),
    ],
    # 2층 LLM 임원
    "claude_code": [
        ("working", "기능 개발과 실행 확인", None),
        ("connected", "완성한 코드를 검토로 전달", "codex"),
        ("idle", "대기 중", None),
    ],
    "claude_duet": [
        ("working", "맡은 개발을 자동으로 진행", None),
        ("connected", "진행한 개발을 클로드 코드에게 전달", "claude_code"),
        ("idle", "대기 중", None),
    ],
    "codex": [
        ("working", "올라온 코드 검토", None),
        ("mail", "검토 결과를 메일로 공유", None),
        ("idle", "대기 중", None),
    ],
    "gemini": [
        ("working", "디자인 초안 제작", None),
        ("connected", "완성한 디자인을 SNS 담당에게 전달", "muse"),
        ("idle", "대기 중", None),
    ],
    "muse": [
        ("working", "SNS에 올릴 소식 준비", None),
        ("mail", "SNS 반응을 메일로 공유", None),
        ("idle", "대기 중", None),
    ],
    "pickle_adotall": [
        ("working", "주식·경제·뉴스 정리", None),
        ("mail", "오늘의 뉴스를 메일로 공유", None),
        ("idle", "대기 중", None),
    ],
    # 2층 매니저
    "titanic_manager": [
        ("working", "타이타닉 업무 총괄", None),
        ("mail", "생존 예측 결과 보고", None),
        ("idle", "대기 중", None),
    ],
    "persona_manager": [
        ("working", "페르소나 업무 총괄", None),
        ("mail", "캐릭터 설계 결과 보고", None),
        ("idle", "대기 중", None),
    ],
}

EVENT_INTERVAL_SECONDS = 2.0
# 서버리스 함수 시간 제한 안에서 스트림을 끝낸다. 브라우저 EventSource가 RETRY_MILLISECONDS 뒤 다시 연결한다.
EVENTS_PER_STREAM = 30
RETRY_MILLISECONDS = 1000


class OfficeInteractors:
    # mock 상태는 프로세스 메모리에만 둔다 (Supabase에 저장하지 않음).
    states: dict[str, OfficeAgentStateDto] = {}
    last_event_id = 0

    def __init__(self):
        pass

    def get_agents(self) -> OfficeSnapshotDto:
        """Return every agent's current status."""
        self._ensure_states()
        return OfficeSnapshotDto(agents=list(OfficeInteractors.states.values()))

    def next_event(self) -> OfficeEventDto:
        """Pick a random agent, move it to a different scripted status and return the change."""
        self._ensure_states()
        agent_id = random.choice(list(AGENT_SCRIPTS))
        current = OfficeInteractors.states[agent_id]
        options = [option for option in AGENT_SCRIPTS[agent_id] if option[0] != current.status] or AGENT_SCRIPTS[agent_id]
        status, task, target_agent_id = random.choice(options)

        OfficeInteractors.last_event_id += 1
        event = OfficeEventDto(
            event_id=OfficeInteractors.last_event_id,
            agent_id=agent_id,
            status=status,
            task=task,
            target_agent_id=target_agent_id,
            updated_at=datetime.now(timezone.utc),
        )
        OfficeInteractors.states[agent_id] = OfficeAgentStateDto(
            **{key: value for key, value in asdict(event).items() if key != "event_id"}
        )
        return event

    async def stream_events(self) -> AsyncIterator[str]:
        """Yield status changes in Server-Sent Events format, then end the stream."""
        yield f"retry: {RETRY_MILLISECONDS}\n\n"
        for _ in range(EVENTS_PER_STREAM):
            await asyncio.sleep(EVENT_INTERVAL_SECONDS)
            event = self.next_event()
            payload = json.dumps(asdict(event), default=lambda value: value.isoformat())
            yield f"id: {event.event_id}\nevent: agent_status\ndata: {payload}\n\n"

    def _ensure_states(self) -> None:
        if OfficeInteractors.states:
            return
        now = datetime.now(timezone.utc)
        for agent_id, options in AGENT_SCRIPTS.items():
            status, task, target_agent_id = options[0]
            OfficeInteractors.states[agent_id] = OfficeAgentStateDto(
                agent_id=agent_id, status=status, task=task, target_agent_id=target_agent_id, updated_at=now
            )
