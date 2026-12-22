import { API_BASE_URL } from "@/lib/api";

// 백엔드 office_schema.py의 OfficeAgentStatus, OfficeAgentState, OfficeEvent, OfficeSchema와 필드명이 같아야 한다.
export type OfficeAgentStatus = "idle" | "working" | "mail" | "training" | "connected";

export type OfficeAgentState = {
  agent_id: string;
  status: OfficeAgentStatus;
  task: string;
  target_agent_id: string | null;
  updated_at: string;
};

export type OfficeEvent = OfficeAgentState & { event_id: number };

export type OfficeSnapshot = { agents: OfficeAgentState[] };

export type OfficeStreamStatus = "connecting" | "live" | "offline";

const STATUSES: OfficeAgentStatus[] = ["idle", "working", "mail", "training", "connected"];

function isOfficeEvent(value: unknown): value is OfficeEvent {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.event_id === "number" &&
    typeof record.agent_id === "string" &&
    typeof record.task === "string" &&
    typeof record.updated_at === "string" &&
    STATUSES.some((status) => status === record.status) &&
    (record.target_agent_id === null || typeof record.target_agent_id === "string")
  );
}

// GET /office/agents: 실패하면 예외를 던져 화면이 실패로 처리하게 한다.
export async function fetchOfficeSnapshot(signal: AbortSignal): Promise<OfficeSnapshot> {
  const response = await fetch(`${API_BASE_URL}/office/agents`, { signal, cache: "no-store", credentials: "include" });
  if (!response.ok) throw new Error(`office snapshot failed: ${response.status}`);
  return (await response.json()) as OfficeSnapshot;
}

// GET /office/events (Server-Sent Events) 구독. 반환한 함수로 연결을 닫는다.
export function subscribeOfficeEvents(onEvent: (event: OfficeEvent) => void, onStatus: (status: OfficeStreamStatus) => void): () => void {
  const source = new EventSource(`${API_BASE_URL}/office/events`, { withCredentials: true }); // 관리자 전용 API라 세션 쿠키를 보낸다.
  source.onopen = () => onStatus("live");
  // 서버가 스트림을 끝내면 브라우저가 다시 연결한다(CONNECTING). 완전히 닫히면 실패로 본다.
  source.onerror = () => onStatus(source.readyState === EventSource.CLOSED ? "offline" : "connecting");
  source.addEventListener("agent_status", (message) => {
    const data: unknown = JSON.parse(message.data);
    if (isOfficeEvent(data)) onEvent(data);
  });
  return () => source.close();
}
