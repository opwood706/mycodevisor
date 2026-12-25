import type { OfficeAgentStatus, OfficeRoomId, OfficeStaff } from "@/lib/office";
import type { SpriteRole } from "@/lib/office-sprites";

// 관리자 사무실의 직원·색·회의실 가구 부품. 사무실 두 층의 모양은 public/office의 3D 파일이고, 층별 이름표·문·통로는 office-floors.ts에 있다.
// 좌표: x는 오른쪽 벽(창문 벽)을 따라, y는 왼쪽 벽(배너 벽)을 따라, z는 높이. 바닥은 FLOOR_SIZE x FLOOR_SIZE칸이다.

export type TeamId = "ops" | "cctv" | "ml" | "content" | "llm" | "manager";
export type FloorId = "1f" | "2f";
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
  room?: OfficeRoomId; // 직원이 있는 공간(없으면 제1 사무실 자기 자리)
  roomSeat?: number; // 에이전트실에서 앉은 자리(AGENT_ROOM_SEATS 번호)
};

// 벽면·가구 앞면에 붙는 사각형(창문, 화면, 책 등). plane "y"는 y=at 면, "x"는 x=at 면.
// src: 색 대신 그림을 면에 꽉 채워 붙인다(창밖 풍경, 벽 물결).
// back: 카메라 반대쪽(-y/-x)을 보는 면에 붙는다. 2D에서는 보이지 않아 그리지 않고, 3D에서만 그린다.
export type Decal = { plane: "x" | "y"; at: number; from: number; to: number; z1: number; z2: number; color: string; glow?: boolean; back?: boolean; src?: string };
// round: 원기둥(화분·인형·컵). 지름은 w를 쓴다. leafScale: 화분 잎 크기 배율.
// walkable: 의자처럼 직원이 지나가도 되는 가구(길찾기에서 막지 않는다).
export type Box = {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  color: string;
  opacity?: number;
  decals?: Decal[];
  leaves?: boolean;
  leafScale?: number;
  round?: boolean;
  walkable?: boolean;
};
export type Patch = { x: number; y: number; w: number; d: number; color: string };
// 벽에 걸린 글자 현수막(2D는 기울인 SVG 글자, 3D는 캔버스 텍스처)
export type Banner = Decal & { text: string; textColor: string; mark?: boolean; sub?: string }; // mark: 글자 앞에 D 로고를 그린다. sub: 아래 작은 글자

export const FLOOR_SIZE = 16;
export const DECK_Z = 1.1; // 2층 덱 높이(현재 배치에는 덱이 없지만 길찾기 기준값으로 남겨 둔다)
export const SKY = "sky"; // 창밖 하늘: 2D는 그라데이션, 3D는 단색으로 그린다.

// 홈페이지 브랜드 색(globals.css의 --color-brand-*)에 맞춘 사무실 색
export const COLORS = {
  outline: "#5b78b5",
  wall: "#eef4ff",
  wallTrim: "#a7c7ff",
  floor: "#bfd2f6",
  floorSide: "#7fa3ea",
  carpetLine: "#94b1e8",
  wood: "#fbfdff",
  woodDark: "#2d4373",
  door: "#557bfa",
  deskLeg: "#8fb4ff",
  monitor: "#17233f",
  screen: "#dbeafe",
  keyboard: "#e3ecff",
  chair: "#6488fb",
  chairDark: "#17233f",
  plant: "#4f9a5c",
  pot: "#ffffff",
  frame: "#ffffff",
  banner: "#17233f",
  bannerLine: "#6ba4ff",
  bannerText: "#ffffff",
};

export const TEAMS: Team[] = [
  { id: "ops", title: "운영", color: "#d97706" },
  { id: "cctv", title: "서울 CCTV", color: "#0284c7" },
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
  { id: "collector", role: "데이터 수집가", desk: "데이터 수집", greeting: "범죄·CCTV·인구 데이터를 모으고 있어요.", team: "cctv", sprite: "eng_qa", ...seat(9.45, CCTV_Y, "+y"), href: "/seoul", robot: true },
  { id: "analyst", role: "데이터 분석가", desk: "범죄 상관관계", greeting: "구별 범죄와 CCTV의 관계를 살펴보는 중이에요.", team: "cctv", sprite: "marketing", ...seat(11.25, CCTV_Y, "+y"), href: "/seoul", hair: "#f08a7e" },
  { id: "planner", role: "배분 설계자", desk: "배분 전략", greeting: "신규 CCTV를 어디에 둘지 계산하고 있어요.", team: "cctv", sprite: "eng_qa", ...seat(13.05, CCTV_Y, "+y"), href: "/seoul", robot: true },
  { id: "cartographer", role: "지도 제작자", desk: "Folium 지도", greeting: "배분 결과를 지도에 그리고 있어요.", team: "cctv", sprite: "marketing", ...seat(14.85, CCTV_Y, "+y"), href: "/seoul", hair: "#f08a7e" },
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

// 지금 있는 직원: 빼지 않은 기본 직원 + 추가한 직원. 다른 공간으로 옮긴 직원은 room에 그 공간을 적는다.
export function agentsOf(staff: OfficeStaff): Agent[] {
  const placed = (agent: Agent): Agent => {
    const place = staff.agent_rooms.find((item) => item.agent_id === agent.id);
    return place ? { ...agent, room: place.room_id, roomSeat: place.seat_index ?? undefined } : agent;
  };
  const named = (agent: Agent): Agent => {
    const renamed = staff.renamed_agents.find((item) => item.agent_id === agent.id);
    return renamed ? { ...agent, name: renamed.name } : agent;
  };
  return [
    ...AGENTS.filter((agent) => !staff.removed_agent_ids.includes(agent.id)).map(named),
    ...staff.added_agents.map(({ agent_id, name, role, sprite, seat_index }): Agent => ({
      id: agent_id,
      name,
      role,
      greeting: `안녕하세요, ${role} ${name}입니다.`,
      team: "ops",
      sprite,
      ...SPARE_SEATS[seat_index],
    })),
  ].map(placed);
}

// 이 공간에 있는 직원인지
export const isInRoom = (agent: Agent, room: OfficeRoomId) => (agent.room ?? "office") === room;

// 이 층에 자리가 있는 직원 목록. 모든 층에 상주하는 직원은 그 층의 자리로 바꿔 준다.
export const agentsOnFloor = (agents: Agent[], floor: FloorId): Agent[] =>
  agents
    .filter((agent) => isInRoom(agent, "office") && (agent.seats !== undefined || (agent.floor ?? "1f") === floor))
    .map((agent) => (agent.seats ? { ...agent, ...agent.seats[floor], floor } : agent));

// 이름표에 굵게 쓰는 글자와 그 옆 설명. 추가한 직원은 이름·역할, 기본 직원은 역할·담당 업무다.
export const agentTitle = (agent: Agent) => agent.name ?? agent.role;
export const agentDuty = (agent: Agent) => agent.desk ?? agent.role;

// 스킬 트리: 업무가 이어지는 순서대로 에이전트를 잇는다.
export const SKILL_TRACKS: { title: string; agentIds: string[] }[] = [
  { title: "서울 CCTV", agentIds: ["collector", "analyst", "planner", "cartographer"] },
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

// ---- 가구 부품 ----

export function plant(x: number, y: number, z = 0, size = 0.7): Box {
  return { x, y, z, w: size, d: size, h: size, color: COLORS.pot, leaves: true, leafScale: size / 0.7, round: true };
}

// ---- 공간 이름 ----

export const MEETING_ROOM_NAME = "제1회의실"; // 관리자가 인증한 팀원
export const AGENT_ROOM_NAME = "제2회의실"; // 모두가 쓰는 공간
// 직원 위치 옮기기에서 고르는 공간
export const ROOM_NAMES: Record<OfficeRoomId, string> = { office: "사무실", agent_room: AGENT_ROOM_NAME, meeting_room: MEETING_ROOM_NAME };
