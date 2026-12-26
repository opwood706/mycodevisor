import { API_BASE_URL } from "@/lib/api";
import type { SpriteRole } from "@/lib/office-sprites";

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

// 백엔드 OfficeStaffInput, OfficeAddedAgent, OfficeStaffSchema와 필드명이 같아야 한다.
export type OfficeStaffInput = { name: string; role: string; sprite: SpriteRole };
// room_id, seat_index: 자기 책상이 있는 층과 자리. is_personal: 사용자가 만든 내 직원
export type OfficeAddedAgent = OfficeStaffInput & { agent_id: string; room_id: OfficeRoomId; seat_index: number; is_personal: boolean };
// 백엔드 OfficeRoomId, OfficeAgentRoom과 필드명이 같아야 한다. agent_rooms에 없는 직원은 자기 층의 자기 자리에 있다.
export type OfficeRoomId = "office_1f" | "office_2f" | "agent_room" | "meeting_room";
export type OfficeAgentRoom = { agent_id: string; room_id: OfficeRoomId; seat_index: number | null };
// 백엔드 OfficeRenamedAgent와 필드명이 같아야 한다. 관리자가 이름을 바꾼 기본 직원이다.
export type OfficeRenamedAgent = { agent_id: string; name: string };
export type OfficeStaff = { added_agents: OfficeAddedAgent[]; removed_agent_ids: string[]; agent_rooms: OfficeAgentRoom[]; renamed_agents: OfficeRenamedAgent[] };

// 백엔드 OfficeMember, OfficeMembersSchema와 필드명이 같아야 한다. 계정마다 고른 직원이다.
// is_online: 지금 로그인해 사무실 화면을 보고 있는지
// meeting_seat_id: 회의실에서 앉은 의자(서 있거나 회의실 밖이면 null)
export type OfficeMember = { agent_id: string; display_name: string; is_me: boolean; is_online: boolean; meeting_seat_id: string | null };
export type OfficeMembers = { members: OfficeMember[] };
// 백엔드 OfficePersonalAgentSchema와 필드명이 같아야 한다. personal_agent_id: 내가 만든 직원(없으면 null)
export type OfficePersonalAgent = OfficeMembers & { personal_agent_id: string | null; staff: OfficeStaff };

// 백엔드 MeetingApproval, MeetingApprovalsSchema와 필드명이 같아야 한다. 직원을 고른 계정마다 제1회의실에 들어갈 수 있는지다.
export type MeetingApproval = { agent_id: string; display_name: string; is_approved: boolean };
export type MeetingApprovals = { members: MeetingApproval[] };

// 백엔드 OfficePosition, OfficePositionsSchema와 필드명이 같아야 한다. 이 공간을 보고 있는 계정과 그 직원의 위치(null이면 원래 자리)다.
export type OfficePosition = { agent_id: string; is_me: boolean; x: number | null; y: number | null };
export type OfficePositions = { positions: OfficePosition[] };

// 백엔드 OfficeChatRoomId, OfficeMessage, OfficeMessagesSchema와 필드명이 같아야 한다. 오래된 메시지가 먼저 온다.
export type OfficeChatRoomId = Extract<OfficeRoomId, "agent_room" | "meeting_room">;
export type OfficeMessage = { message_id: number; display_name: string; is_me: boolean; content: string; created_at: string };
export type OfficeMessages = { messages: OfficeMessage[] };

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

// 직원 추가·삭제·선택 API. 모두 바뀐 뒤의 전체 목록을 돌려준다. 실패하면 화면에 보여줄 문구를 담은 Error를 던진다.
async function requestOffice<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/office${path}`, { credentials: "include", cache: "no-store", ...init });
  } catch {
    throw new Error("백엔드 서버에 연결할 수 없습니다.");
  }
  if (!response.ok) {
    const { detail }: { detail?: unknown } = await response.json().catch(() => ({}));
    throw new Error(typeof detail === "string" ? detail : "직원 정보를 처리하지 못했습니다.");
  }
  return response.json();
}

export const fetchStaff = () => requestOffice<OfficeStaff>("/staff", {});
export const addStaff = (input: OfficeStaffInput) =>
  requestOffice<OfficeStaff>("/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
export const removeStaff = (agentId: string) => requestOffice<OfficeStaff>(`/staff/${encodeURIComponent(agentId)}`, { method: "DELETE" });
export const restoreStaff = (agentId: string) => requestOffice<OfficeStaff>(`/staff/${encodeURIComponent(agentId)}/restore`, { method: "POST" });
export const renameStaff = (agentId: string, name: string) =>
  requestOffice<OfficeStaff>(`/staff/${encodeURIComponent(agentId)}/name`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
export const moveStaff = (agentId: string, roomId: OfficeRoomId) =>
  requestOffice<OfficeStaff>(`/staff/${encodeURIComponent(agentId)}/room`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room_id: roomId }) });

export const fetchMembers = () => requestOffice<OfficeMembers>("/members", {});
export const selectMyAgent = (agentId: string) =>
  requestOffice<OfficeMembers>("/members/me", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agent_id: agentId }) });
export const clearMyAgent = () => requestOffice<OfficeMembers>("/members/me", { method: "DELETE" });

// 내가 만든 직원(계정당 한 명)
export const fetchPersonalAgent = () => requestOffice<OfficePersonalAgent>("/members/me/agent", {});
export const createPersonalAgent = (input: OfficeStaffInput) =>
  requestOffice<OfficePersonalAgent>("/members/me/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
export const deletePersonalAgent = () => requestOffice<OfficePersonalAgent>("/members/me/agent", { method: "DELETE" });

// 사무실 이용 표시: 화면이 열려 있는 동안 계속 enterOffice를 불러야 이용 중으로 남는다.
// 늦게 처리된 입장이 퇴장을 되돌리지 않게 한 줄로 세워 보낸다.
let presenceQueue: Promise<unknown> = Promise.resolve();
function queuePresence<T>(task: () => Promise<T>): Promise<T> {
  const result = presenceQueue.then(task);
  presenceQueue = result.catch(() => {});
  return result;
}
export const enterOffice = () => queuePresence(() => requestOffice<OfficePersonalAgent>("/presence", { method: "POST" }));
// 창을 닫는 중에도 보내지게 keepalive를 쓴다. 실패해도 시간이 지나면 백엔드가 나간 것으로 처리하므로 결과를 확인하지 않는다.
export const leaveOffice = () => queuePresence(() => fetch(`${API_BASE_URL}/office/presence`, { method: "DELETE", credentials: "include", keepalive: true })).then(() => {}, () => {});

// 제1회의실 인증(관리자 전용)
export const fetchMeetingApprovals = () => requestOffice<MeetingApprovals>("/meeting/approvals", {});
export const setMeetingApproval = (agentId: string, isApproved: boolean) =>
  requestOffice<MeetingApprovals>(`/meeting/approvals/${encodeURIComponent(agentId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_approved: isApproved }) });

// 제1회의실: 관리자와 인증된 팀원만 들어갈 수 있다(아니면 실패한다). 들어온 뒤 계속 enterMeeting을 불러야 참석자로 남는다. 지금 회의실에 있는 사람만 돌려준다.
export const enterMeeting = () => requestOffice<OfficeMembers>("/meeting", { method: "POST" });
// 의자에 앉거나 일어난다. 다른 사람이 앉은 의자면 실패한다.
export const takeMeetingSeat = (seatId: string) =>
  requestOffice<OfficeMembers>("/meeting/seat", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meeting_seat_id: seatId }) });
export const leaveMeetingSeat = () => requestOffice<OfficeMembers>("/meeting/seat", { method: "DELETE" });
// 응답 본문이 없고, 실패해도 백엔드가 시간이 지나면 퇴장으로 처리하므로 결과를 확인하지 않는다.
export const leaveMeeting = () => fetch(`${API_BASE_URL}/office/meeting`, { method: "DELETE", credentials: "include" });

// 공간에서 내 직원 옮기기. point가 null이면 원래 자리로 돌아간다(공간에 들어올 때 부른다).
// isSeated: 의자에 앉는다. 다른 사람이 앉은 의자면 실패한다.
export const fetchRoomPositions = (roomId: OfficeRoomId) => requestOffice<OfficePositions>(`/rooms/${roomId}/positions`, {});
export const saveMyPosition = (roomId: OfficeRoomId, point: { x: number; y: number } | null, isSeated = false) =>
  requestOffice<OfficePositions>(`/rooms/${roomId}/positions/me`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x: point?.x ?? null, y: point?.y ?? null, is_seated: isSeated }) });

// 회의실 채팅. 제1회의실은 관리자와 인증된 팀원만 쓸 수 있다(아니면 실패한다).
export const fetchRoomMessages = (roomId: OfficeChatRoomId) => requestOffice<OfficeMessages>(`/rooms/${roomId}/messages`, {});
export const sendRoomMessage = (roomId: OfficeChatRoomId, content: string) =>
  requestOffice<OfficeMessages>(`/rooms/${roomId}/messages`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) });

// GET /office/events (Server-Sent Events) 구독. 반환한 함수로 연결을 닫는다.
export function subscribeOfficeEvents(onEvent: (event: OfficeEvent) => void, onStatus: (status: OfficeStreamStatus) => void): () => void {
  const source = new EventSource(`${API_BASE_URL}/office/events`, { withCredentials: true }); // 로그인이 필요한 API라 세션 쿠키를 보낸다.
  source.onopen = () => onStatus("live");
  // 서버가 스트림을 끝내면 브라우저가 다시 연결한다(CONNECTING). 완전히 닫히면 실패로 본다.
  source.onerror = () => onStatus(source.readyState === EventSource.CLOSED ? "offline" : "connecting");
  source.addEventListener("agent_status", (message) => {
    const data: unknown = JSON.parse(message.data);
    if (isOfficeEvent(data)) onEvent(data);
  });
  return () => source.close();
}
