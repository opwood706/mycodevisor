import type { OfficeAgentStatus, OfficeRoomId, OfficeStaff } from "@/lib/office";
import type { SpriteRole } from "@/lib/office-sprites";
import { isSamePoint } from "@/lib/path-grid";

// 관리자 사무실의 직원과 자리. 사무실 두 층의 모양은 public/office의 3D 파일이고, 층별 이름표·문·통로는 office-floors.ts에 있다.
// 좌표: x는 오른쪽 벽(창문 벽)을 따라, y는 왼쪽 벽(배너 벽)을 따라, z는 높이. 바닥은 FLOOR_SIZE x FLOOR_SIZE칸이다.

export type TeamId = "ops" | "ml" | "content" | "llm" | "manager";
export type FloorId = "1f" | "2f";
export type OfficeSeat = Seat;
type Seat = { home: Point3; facing: "+x" | "-x" | "+y" | "-y" };
export type Team = { id: TeamId; title: string; color: string };
export type Point3 = { x: number; y: number; z: number };

export type Agent = {
  id: string; // 백엔드 office_interactors.py의 AGENT_SCRIPTS 키와 같아야 한다.
  name?: string; // 직원 이름: 추가한 직원의 이름, 또는 관리자가 바꾼 기본 직원의 이름(없으면 역할이 이름 자리에 보인다)
  role: string;
  desk?: string; // 기본 직원의 담당 업무
  greeting: string;
  team: TeamId;
  sprite: SpriteRole; // 캐릭터 스프라이트 시트(역할별 공유)
  home: Point3; // 자기 책상 뒤(카메라를 보고 앉는 자리)
  facing: "+x" | "-x" | "+y" | "-y"; // 자리에 앉았을 때 바라보는 방향(책상·모니터 쪽). 3D 뷰가 쓴다.
  floor?: FloorId; // 자리가 있는 층(없으면 1층)
  seats?: Record<FloorId, Seat>; // 모든 층에 상주하는 직원(총괄 비서)의 층별 자리
  robot?: boolean;
  href?: string; // 말풍선의 "작업장 이동" 버튼이 여는 페이지(없으면 버튼도 없다)
  hair?: string; // 사람 직원 머리색(스프라이트 폴백용)
  glasses?: boolean;
  personal?: boolean; // 사용자가 만든 내 직원
  room?: OfficeRoomId; // 옮겨 간 공간(없으면 자기 층의 자기 자리)
  roomSeat?: number; // 에이전트실에서 앉은 자리(AGENT_ROOM_SEATS 번호)
};

export const FLOOR_SIZE = 16;
export const DECK_Z = 1.1; // 2층 덱 높이(현재 배치에는 덱이 없지만 길찾기 기준값으로 남겨 둔다)
export const TEAMS: Team[] = [
  { id: "ops", title: "운영", color: "#d97706" },
  { id: "ml", title: "머신러닝", color: "#7c3aed" },
  { id: "content", title: "콘텐츠", color: "#db2777" },
  { id: "llm", title: "LLM 임원", color: "#2563eb" },
  { id: "manager", title: "매니저", color: "#0f766e" },
];

// 자리(home)는 책상 바로 뒤이고, 의자 가운데는 그 뒤 0.35칸에 있다. 책상 위치는 public/office의 3D 파일과 같아야 한다.
const seat = (x: number, y: number, facing: Seat["facing"]): Seat => ({ home: { x, y, z: 0 }, facing });
const CCTV_Y = 1.55; // 1층 창가의 서울 CCTV 구역
const ISLAND_BACK = 10.6; // 1층 책상 섬의 안쪽 줄과 앞쪽 줄
const ISLAND_FRONT = 12.98;
const GUEST_Y = 14.25; // 1층 앞쪽의 고객·직원 공용 책상

export const AGENTS: Agent[] = [
  // 총괄 비서(오케스트레이터): 모든 층에 상주한다.
  { id: "manager", role: "총괄 비서", desk: "오케스트레이터", greeting: "안녕하세요. 어느 층에서든 필요한 일을 말씀해 주세요.", team: "ops", sprite: "secretary", ...seat(7.5, 6.9, "+y"), seats: { "1f": seat(7.5, 6.9, "+y"), "2f": seat(7.6, 7.3, "+y") }, hair: "#2f3550" },

  // 1층 스태프
  { id: "mail", role: "잡화상인", desk: "메일관리자", greeting: "새로 들어온 분의 메일을 관리하고 있어요.", team: "ops", sprite: "secretary", ...seat(2.4, ISLAND_FRONT, "-y"), href: "/admin/mail", hair: "#2f3550" },
  { id: "seoul_manager", role: "서울 CCTV", desk: "CCTV 매니저", greeting: "데이터 수집부터 분석, 배분, 지도까지 서울 CCTV 업무를 총괄합니다.", team: "manager", sprite: "eng_qa", ...seat(11.25, CCTV_Y, "+y"), href: "/seoul", hair: "#2f3550" },
  { id: "engineer", role: "피처 엔지니어", desk: "피처작업", greeting: "올려 주신 데이터에서 쓸 만한 피처를 찾고 있어요.", team: "ml", sprite: "eng_qa", ...seat(4.95, ISLAND_BACK, "+y"), href: "/feature-work", hair: "#3b5bd6", glasses: true },
  { id: "modeler", role: "모델러", desk: "타이타닉", greeting: "승객 데이터로 생존 예측 모델을 다듬고 있어요.", team: "ml", sprite: "eng_qa", ...seat(7.15, ISLAND_BACK, "+y"), href: "/titanic", robot: true },
  { id: "persona", role: "페르소나 디자이너", desk: "페르소나", greeting: "새 캐릭터의 성격을 설계하고 있어요.", team: "content", sprite: "marketing", ...seat(12.15, 5.75, "+x"), href: "/persona", hair: "#f59e4b" },
  { id: "fortune", role: "사주풀이 관리자", desk: "사주풀이 관리", greeting: "사주풀이 페이지를 관리하고 있어요.", team: "content", sprite: "hr", ...seat(12.15, 8.05, "+x"), href: "/admin/saju", hair: "#b79ce0" },

  // 2층 LLM 임원
  { id: "claude_code", role: "클로드 코드", desk: "개발 및 실행", greeting: "기능을 개발하고 실행까지 확인합니다.", team: "llm", sprite: "eng_qa", floor: "2f", ...seat(1.2, 12.35, "+x"), hair: "#3b5bd6" },
  { id: "claude_duet", role: "클로드 듀엣", desk: "자동 개발자", greeting: "맡겨 두신 개발을 알아서 이어 갑니다.", team: "llm", sprite: "hr", floor: "2f", ...seat(2.85, 11.0, "+y"), hair: "#b79ce0" },
  { id: "codex", role: "코덱스", desk: "코드 검토", greeting: "올라온 코드를 꼼꼼히 검토합니다.", team: "llm", sprite: "secretary", floor: "2f", ...seat(7.95, 11.9, "+y"), hair: "#2f3550" },
  { id: "gemini", role: "제미나이", desk: "디자인 제작 및 초안", greeting: "디자인 초안을 그려 드려요.", team: "llm", sprite: "marketing", floor: "2f", ...seat(3.9, 3.95, "-x"), hair: "#f08a7e" },
  { id: "muse", role: "뮤즈", desk: "SNS 관리", greeting: "SNS에 올릴 소식을 준비하고 있어요.", team: "llm", sprite: "hr", floor: "2f", ...seat(3.9, 2.0, "-x"), hair: "#b79ce0" },
  { id: "pickle_adotall", role: "픽클 에이닷올", desk: "주식·경제·뉴스", greeting: "주식, 경제, 뉴스를 챙겨 봅니다.", team: "llm", sprite: "eng_qa", floor: "2f", ...seat(9.02, 2.4, "-y"), robot: true },

  // 2층 매니저(서브 에이전트)
  { id: "titanic_manager", role: "타이타닉", desk: "타이타닉 매니저", greeting: "타이타닉 업무를 총괄합니다.", team: "manager", sprite: "secretary", floor: "2f", ...seat(13.75, 9.95, "-y"), href: "/titanic", hair: "#2f3550" },
  { id: "persona_manager", role: "페르소나", desk: "페르소나 매니저", greeting: "페르소나 업무를 총괄합니다.", team: "manager", sprite: "marketing", floor: "2f", ...seat(13.65, 14.55, "-y"), href: "/persona", hair: "#f59e4b" },
];

// 기본 직원은 모두 여우다: 총괄 매니저, 매니저(2층 직원과 서울 CCTV), 1층 직원. 다른 공간으로 옮겨도 같다.
// 관리자나 사용자가 추가한 직원은 직접 고른 캐릭터를 쓰므로 undefined다.
export type FoxRole = "general_manager" | "manager" | "staff";
export function foxRoleOf(agent: Agent): FoxRole | undefined {
  if (agent.id === "manager") return "general_manager";
  if (agent.team === "llm" || agent.team === "manager") return "manager";
  return AGENTS.some(({ id }) => id === agent.id) ? "staff" : undefined;
}

// 추가한 직원이 앉는 1층 빈자리. 개수는 백엔드 office_staff_interactors.py의 SPARE_SEAT_COUNT와 같아야 한다.
export const SPARE_SEATS: Seat[] = [
  seat(10.75, GUEST_Y, "+y"),
  seat(12.15, GUEST_Y, "+y"),
  seat(13.55, GUEST_Y, "+y"),
  seat(14.95, GUEST_Y, "+y"),
  seat(2.4, ISLAND_BACK, "+y"),
  seat(4.95, ISLAND_FRONT, "-y"),
  seat(7.15, ISLAND_FRONT, "-y"),
];

// 다른 층에서 온 직원이 앉는 자리. 개수는 백엔드 office_staff_interactors.py의 FLOOR_SEAT_COUNTS와 같아야 한다.
export const FLOOR_SEATS: Record<FloorId, Seat[]> = {
  // 앞의 7자리는 추가한 직원과 함께 쓰고, 뒤의 3자리는 서울 CCTV 구역의 남는 책상이다(9.45는 이름표가 벽의 명패를 가려 마지막에 쓴다).
  "1f": [...SPARE_SEATS, seat(13.05, CCTV_Y, "+y"), seat(14.85, CCTV_Y, "+y"), seat(9.45, CCTV_Y, "+y")],
  // 주인 없는 책상 6자리 다음에 소파 5자리
  "2f": [
    seat(7.0, 2.4, "-y"),
    seat(7.95, 14.4, "-y"),
    seat(1.3, 3.95, "+x"),
    seat(1.3, 2.0, "+x"),
    seat(13.75, 8.35, "+y"),
    seat(13.65, 12.95, "+y"),
    seat(12.1, 2.75, "+x"),
    seat(14.95, 2.6, "-x"),
    seat(13.5, 4.3, "-y"),
    seat(13.4, 1.45, "+y"),
    seat(2.55, 14.3, "-y"),
  ],
};
export const FLOOR_ROOMS: Record<FloorId, OfficeRoomId> = { "1f": "office_1f", "2f": "office_2f" };

// 사무실 층의 자리와 층. 회의실이거나 자리 번호가 없으면 undefined다.
function floorSeat(room: OfficeRoomId, seatIndex: number | null): (Seat & { floor: FloorId }) | undefined {
  const floor = (Object.keys(FLOOR_ROOMS) as FloorId[]).find((id) => FLOOR_ROOMS[id] === room);
  return floor && seatIndex !== null ? { ...FLOOR_SEATS[floor][seatIndex], floor } : undefined;
}

// 지금 있는 직원: 빼지 않은 기본 직원 + 추가한 직원. 다른 공간으로 옮긴 직원은 room에 그 공간을 적는다.
export function agentsOf(staff: OfficeStaff): Agent[] {
  const placed = (agent: Agent): Agent => {
    const place = staff.agent_rooms.find((item) => item.agent_id === agent.id);
    if (!place) return agent;
    return { ...agent, ...floorSeat(place.room_id, place.seat_index), room: place.room_id, roomSeat: place.seat_index ?? undefined };
  };
  const named = (agent: Agent): Agent => {
    const renamed = staff.renamed_agents.find((item) => item.agent_id === agent.id);
    return renamed ? { ...agent, name: renamed.name } : agent;
  };
  return [
    ...AGENTS.filter((agent) => !staff.removed_agent_ids.includes(agent.id)).map(named),
    ...staff.added_agents.map(({ agent_id, name, role, sprite, room_id, seat_index, is_personal }): Agent => ({
      id: agent_id,
      name,
      role,
      greeting: `안녕하세요, ${role} ${name}입니다.`,
      team: "ops",
      sprite,
      personal: is_personal,
      ...(floorSeat(room_id, seat_index) ?? SPARE_SEATS[0]),
    })),
  ].map(placed);
}

// 직원이 있는 공간. 옮기지 않은 직원은 자기 층의 사무실이다.
export const roomOf = (agent: Agent): OfficeRoomId => agent.room ?? FLOOR_ROOMS[agent.floor ?? "1f"];
export const isInRoom = (agent: Agent, room: OfficeRoomId) => roomOf(agent) === room;
export const isInOffice = (agent: Agent) => Object.values(FLOOR_ROOMS).includes(roomOf(agent));

// 이 층에 자리가 있는 직원 목록. 모든 층에 상주하는 직원은 그 층의 자리로 바꿔 준다.
export const agentsOnFloor = (agents: Agent[], floor: FloorId): Agent[] =>
  agents
    .filter((agent) => isInOffice(agent) && (agent.seats !== undefined || (agent.floor ?? "1f") === floor))
    .map((agent) => (agent.seats ? { ...agent, ...agent.seats[floor], floor } : agent));

// 이 층의 모든 의자(기본 직원의 책상과 빈자리). 의자 가운데는 home에서 SEAT_BACK만큼 뒤에 있다.
export const SEAT_BACK = 0.35;
const FLOOR_CHAIRS: Record<FloorId, Seat[]> = {
  "1f": [...agentsOnFloor(AGENTS, "1f"), ...FLOOR_SEATS["1f"]].map(({ home, facing }) => ({ home, facing })),
  "2f": [...agentsOnFloor(AGENTS, "2f"), ...FLOOR_SEATS["2f"]].map(({ home, facing }) => ({ home, facing })),
};
export const chairsOnFloor = (floor: FloorId) => FLOOR_CHAIRS[floor];
export const chairAt = (floor: FloorId, point: { x: number; y: number }) => FLOOR_CHAIRS[floor].find(({ home }) => isSamePoint(home, point));

// 이름표에 굵게 쓰는 글자와 그 옆 설명. 추가한 직원은 이름·역할, 기본 직원은 역할·담당 업무다.
export const agentTitle = (agent: Agent) => agent.name ?? agent.role;
export const agentDuty = (agent: Agent) => agent.desk ?? agent.role;

// 스킬 트리: 업무가 이어지는 순서대로 에이전트를 잇는다.
export const SKILL_TRACKS: { title: string; agentIds: string[] }[] = [
  { title: "서울 CCTV", agentIds: ["seoul_manager"] },
  { title: "머신러닝", agentIds: ["engineer", "modeler"] },
];

export const STATUS_LABELS: Record<OfficeAgentStatus, string> = {
  idle: "대기",
  working: "작업 중",
  mail: "메일",
  training: "학습 중",
  connected: "업무 연결",
};

export const STATUS_COLORS: Record<OfficeAgentStatus, string> = {
  idle: "#94a3b8",
  working: "#f59e0b",
  mail: "#0ea5e9",
  training: "#8b5cf6",
  connected: "#10b981",
};

// 상태에 따라 에이전트가 이동하는 장소. 여러 명이 모이면 OFFSETS 순서로 비켜 선다.
// 메일: 1층 메일 책상 앞, 학습: 1층은 로고 러그 옆, 2층은 전략 보드 앞. 2층에는 메일 자리가 없어 자기 자리에서 처리한다.
const MAIL_SPOT = { x: 1.6, y: 8.9 };
const TRAINING_SPOTS: Record<FloorId, { x: number; y: number }> = { "1f": { x: 8.4, y: 9.0 }, "2f": { x: 5.8, y: 4.4 } };
export const STAIR_TOP: Point3 = { x: 4.8, y: 5.4, z: DECK_Z };
export const STAIR_BOTTOM: Point3 = { x: 7.1, y: 5.4, z: 0 };
const OFFSETS = [0, 0.7, 1.4, 2.1, 2.8];

export function agentSpot(agent: Agent, status: OfficeAgentStatus | undefined): Point3 {
  const floor = agent.floor ?? "1f";
  const offset = OFFSETS[Math.max(0, AGENTS.findIndex((item) => item.id === agent.id)) % OFFSETS.length];
  if (status === "mail" && agent.id !== "mail" && floor === "1f") return { x: MAIL_SPOT.x + offset, y: MAIL_SPOT.y, z: 0 };
  if (status === "training") return { x: TRAINING_SPOTS[floor].x + offset, y: TRAINING_SPOTS[floor].y, z: 0 };
  return agent.home;
}

export function teamOf(id: TeamId): Team {
  return TEAMS.find((team) => team.id === id) ?? TEAMS[0];
}

export function agentById(agents: Agent[], id: string): Agent | undefined {
  return agents.find((agent) => agent.id === id);
}

// ---- 2D 아이소메트릭 투영 (2D 뷰와 미니맵이 함께 쓴다) ----

export const TILE_W = 48;
export const TILE_H = 24;
export const LIFT = 22;
export const VIEW = { w: 1160, h: 652 };
// 참조 이미지처럼 방 전체(두 벽 + 바닥)가 한 화면에 들어오는 시작 카메라
export const DEFAULT_CAMERA = { x: 8, y: 8.2, z: 0.4, zoom: 1.3 };

export function iso(x: number, y: number, z = 0): [number, number] {
  return [((x - y) * TILE_W) / 2, ((x + y) * TILE_H) / 2 - z * LIFT];
}

// 화면 좌표(z=0 바닥 기준)를 바닥 좌표로 되돌린다.
export function fromIso(sx: number, sy: number): { x: number; y: number } {
  const diff = sx / (TILE_W / 2);
  const sum = sy / (TILE_H / 2);
  return { x: (sum + diff) / 2, y: (sum - diff) / 2 };
}

// 카메라(바닥 좌표 중심 + 배율)가 보는 화면 영역. 2D viewBox와 미니맵 프러스텀에 쓴다.
export function cameraRect(camera: Point3 & { zoom: number }) {
  const [cx, cy] = iso(camera.x, camera.y, camera.z);
  const w = VIEW.w / camera.zoom;
  const h = VIEW.h / camera.zoom;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

// ---- 공간 이름 ----

export const FLOOR_NAMES: Record<FloorId, string> = { "1f": "제1사무실", "2f": "제2사무실" };
export const MEETING_ROOM_NAME = "제1회의실"; // 관리자가 인증한 팀원
export const AGENT_ROOM_NAME = "제2회의실"; // 모두가 쓰는 공간
// 직원 위치 옮기기에서 고르는 공간
export const ROOM_NAMES: Record<OfficeRoomId, string> = {
  office_1f: `${FLOOR_NAMES["1f"]} : 1층`,
  office_2f: `${FLOOR_NAMES["2f"]} : 2층`,
  agent_room: AGENT_ROOM_NAME,
  meeting_room: MEETING_ROOM_NAME,
};
