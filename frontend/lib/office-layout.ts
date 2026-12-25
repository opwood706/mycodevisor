import type { OfficeAgentStatus, OfficeRoomId, OfficeStaff } from "@/lib/office";
import type { SpriteRole } from "@/lib/office-sprites";

// 관리자 사무실의 직원·색·가구 부품. 층마다의 배치는 office-floor-first.ts, office-floor-second.ts에 있고 2D·3D 뷰가 같은 데이터를 그린다.
// 좌표: x는 오른쪽 벽(창문 벽)을 따라, y는 왼쪽 벽(배너 벽)을 따라, z는 높이. 바닥은 FLOOR_SIZE x FLOOR_SIZE칸이다.

export type TeamId = "ops" | "cctv" | "ml" | "content" | "llm" | "manager";
export type FloorId = "1f" | "2f";
type Seat = { home: Point3; facing: "+x" | "+y" | "-y" };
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
  facing: "+x" | "+y" | "-y"; // 자리에 앉았을 때 바라보는 방향(책상·모니터 쪽). 3D 뷰가 쓴다.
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
// 부채꼴 띠(안내 데스크, 파노라마 화면). 중심과 바깥 반지름은 상자의 x·y·w가 정하고, 각도(도)는 +x에서 +y 쪽으로 잰다.
export type Arc = { inner: number; from: number; to: number };
// 상자 위에 세우는 여우 그림. height는 레이아웃 z 높이, ratio는 그림의 가로/세로 비율이다.
export type Figure = { src: string; height: number; ratio: number };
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
  figure?: Figure;
  arc?: Arc;
  glow?: boolean; // 스스로 빛나는 물건(네온 띠, 화면)
  sign?: Banner; // 앞면에 붙는 글자판(구역 이름표)
  depth?: number; // 2D에서 그리는 순서(x + y). 긴 가구 위에 올린 물건이 가구에 가려지지 않게 정한다.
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

// 자리(home)는 책상 바로 뒤이고, 의자는 그 뒤 0.35칸에 있다. 책상 위치는 층별 배치 파일과 같아야 한다.
const seat = (x: number, y: number, facing: Seat["facing"]): Seat => ({ home: { x, y, z: 0 }, facing });
const CCTV_Y = 1.7; // 1층 창가의 서울 CCTV 구역

export const AGENTS: Agent[] = [
  // 총괄 비서(오케스트레이터): 모든 층에 상주한다.
  { id: "manager", role: "총괄 비서", desk: "오케스트레이터", greeting: "안녕하세요. 어느 층에서든 필요한 일을 말씀해 주세요.", team: "ops", sprite: "secretary", ...seat(6.1, 6.1, "+y"), seats: { "1f": seat(6.1, 6.1, "+y"), "2f": seat(7.6, 7.4, "+y") }, hair: "#2f3550" },

  // 1층 스태프
  { id: "mail", role: "잡화상인", desk: "메일관리자", greeting: "새로 들어온 분의 메일을 관리하고 있어요.", team: "ops", sprite: "secretary", ...seat(1.15, 6.55, "+x"), href: "/admin/mail", hair: "#2f3550" },
  { id: "collector", role: "데이터 수집가", desk: "데이터 수집", greeting: "범죄·CCTV·인구 데이터를 모으고 있어요.", team: "cctv", sprite: "eng_qa", ...seat(8.35, CCTV_Y, "+y"), href: "/seoul", robot: true },
  { id: "analyst", role: "데이터 분석가", desk: "범죄 상관관계", greeting: "구별 범죄와 CCTV의 관계를 살펴보는 중이에요.", team: "cctv", sprite: "marketing", ...seat(10.45, CCTV_Y, "+y"), href: "/seoul", hair: "#f08a7e" },
  { id: "planner", role: "배분 설계자", desk: "배분 전략", greeting: "신규 CCTV를 어디에 둘지 계산하고 있어요.", team: "cctv", sprite: "eng_qa", ...seat(12.55, CCTV_Y, "+y"), href: "/seoul", robot: true },
  { id: "cartographer", role: "지도 제작자", desk: "Folium 지도", greeting: "배분 결과를 지도에 그리고 있어요.", team: "cctv", sprite: "marketing", ...seat(14.65, CCTV_Y, "+y"), href: "/seoul", hair: "#f08a7e" },
  { id: "engineer", role: "피처 엔지니어", desk: "피처작업", greeting: "올려 주신 데이터에서 쓸 만한 피처를 찾고 있어요.", team: "ml", sprite: "eng_qa", ...seat(1.95, 10.5, "+y"), href: "/feature-work", hair: "#3b5bd6", glasses: true },
  { id: "modeler", role: "모델러", desk: "타이타닉", greeting: "승객 데이터로 생존 예측 모델을 다듬고 있어요.", team: "ml", sprite: "eng_qa", ...seat(4.05, 10.5, "+y"), href: "/titanic", robot: true },
  { id: "persona", role: "페르소나 디자이너", desk: "페르소나", greeting: "새 캐릭터의 성격을 설계하고 있어요.", team: "content", sprite: "marketing", ...seat(11.6, 6.15, "+x"), href: "/persona", hair: "#f59e4b" },
  { id: "fortune", role: "사주풀이 관리자", desk: "사주풀이 관리", greeting: "사주풀이 페이지를 관리하고 있어요.", team: "content", sprite: "hr", ...seat(11.6, 8.25, "+x"), href: "/admin/saju", hair: "#b79ce0" },

  // 2층 LLM 임원
  { id: "claude_code", role: "클로드 코드", desk: "개발 및 실행", greeting: "기능을 개발하고 실행까지 확인합니다.", team: "llm", sprite: "eng_qa", floor: "2f", ...seat(1.75, 11.4, "+x"), hair: "#3b5bd6" },
  { id: "claude_duet", role: "클로드 듀엣", desk: "자동 개발자", greeting: "맡겨 두신 개발을 알아서 이어 갑니다.", team: "llm", sprite: "hr", floor: "2f", ...seat(3.3, 10.45, "+y"), hair: "#b79ce0" },
  { id: "codex", role: "코덱스", desk: "코드 검토", greeting: "올라온 코드를 꼼꼼히 검토합니다.", team: "llm", sprite: "secretary", floor: "2f", ...seat(7.75, 11.5, "+y"), hair: "#2f3550" },
  { id: "gemini", role: "제미나이", desk: "디자인 제작 및 초안", greeting: "디자인 초안을 그려 드려요.", team: "llm", sprite: "marketing", floor: "2f", ...seat(2.05, 1.7, "+y"), hair: "#f08a7e" },
  { id: "muse", role: "뮤즈", desk: "SNS 관리", greeting: "SNS에 올릴 소식을 준비하고 있어요.", team: "llm", sprite: "hr", floor: "2f", ...seat(4.15, 1.7, "+y"), hair: "#b79ce0" },
  { id: "pickle_adotall", role: "픽클 에이닷올", desk: "주식·경제·뉴스", greeting: "주식, 경제, 뉴스를 챙겨 봅니다.", team: "llm", sprite: "eng_qa", floor: "2f", ...seat(9.85, 1.7, "+y"), robot: true },

  // 2층 매니저(서브 에이전트)
  { id: "titanic_manager", role: "타이타닉", desk: "타이타닉 매니저", greeting: "타이타닉 업무를 총괄합니다.", team: "manager", sprite: "secretary", floor: "2f", ...seat(13.7, 8.75, "-y"), href: "/titanic", hair: "#2f3550" },
  { id: "persona_manager", role: "페르소나", desk: "페르소나 매니저", greeting: "페르소나 업무를 총괄합니다.", team: "manager", sprite: "marketing", floor: "2f", ...seat(13.7, 13.65, "-y"), href: "/persona", hair: "#f59e4b" },
];

// 추가한 직원이 앉는 1층 빈자리. 개수는 백엔드 office_staff_interactors.py의 SPARE_SEAT_COUNT와 같아야 한다.
export const SPARE_SEATS: Seat[] = [
  seat(8.35, 13.55, "+y"),
  seat(10.45, 13.55, "+y"),
  seat(12.55, 13.55, "+y"),
  seat(14.65, 13.55, "+y"),
  seat(1.15, 8.35, "+x"),
  seat(1.95, 13.05, "-y"),
  seat(4.05, 13.05, "-y"),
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
const MAIL_SPOT = { x: 3.2, y: 8.9 };
const TRAINING_SPOTS: Record<FloorId, { x: number; y: number }> = { "1f": { x: 7.4, y: 8.4 }, "2f": { x: 11.9, y: 5.4 } };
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
export const DEFAULT_CAMERA = { x: 7.3, y: 7.3, z: 0, zoom: 1.15 };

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

export const DESK_H = 0.8;
const TOP_T = 0.08; // 상판 두께

// 원목 상판 + 흰 옆판 책상. along "x"면 x 방향으로 긴 책상(옆판이 x 양 끝), "y"면 y 방향으로 길다.
export function desk(x: number, y: number, w: number, d: number, along: "x" | "y", { top: topColor, leg: legColor } = { top: COLORS.wood, leg: COLORS.deskLeg }): Box[] {
  const top: Box = { x, y, z: DESK_H - TOP_T, w, d, h: TOP_T, color: topColor };
  const legH = DESK_H - TOP_T;
  const legs: Box[] =
    along === "x"
      ? [
          { x, y, w: 0.08, d, h: legH, color: legColor },
          { x: x + w - 0.08, y, w: 0.08, d, h: legH, color: legColor },
        ]
      : [
          { x, y, w, d: 0.08, h: legH, color: legColor },
          { x, y: y + d - 0.08, w, d: 0.08, h: legH, color: legColor },
        ];
  return [...legs, top];
}

// 모니터. facing은 화면이 향하는 쪽: "+y"/"+x"면 카메라 쪽이라 화면이 보이고, "-y"/"-x"면 뒷면(검정)이 보인다.
export function monitor(x: number, y: number, facing: "+y" | "-y" | "+x" | "-x", screen = COLORS.screen): Box[] {
  const z = DESK_H + 0.12;
  const alongX = facing === "+y" || facing === "-y";
  const body: Box = alongX ? { x, y, z, w: 0.9, d: 0.08, h: 0.6, color: COLORS.monitor } : { x, y, z, w: 0.08, d: 0.9, h: 0.6, color: COLORS.monitor };
  const stand: Box = alongX
    ? { x: x + 0.38, y: y - 0.02, z: DESK_H, w: 0.14, d: 0.12, h: 0.12, color: COLORS.monitor }
    : { x: x - 0.02, y: y + 0.38, z: DESK_H, w: 0.12, d: 0.14, h: 0.12, color: COLORS.monitor };
  if (facing === "+y") {
    // 화면 내용: 밝은 UI 창 + 코드 줄
    body.decals = [
      { plane: "y", at: y + 0.08, from: x + 0.05, to: x + 0.85, z1: z + 0.05, z2: z + 0.55, color: screen, glow: true },
      { plane: "y", at: y + 0.081, from: x + 0.12, to: x + 0.5, z1: z + 0.4, z2: z + 0.46, color: "#60a5fa" },
      { plane: "y", at: y + 0.081, from: x + 0.12, to: x + 0.7, z1: z + 0.28, z2: z + 0.33, color: "#94a3b8" },
      { plane: "y", at: y + 0.081, from: x + 0.12, to: x + 0.6, z1: z + 0.16, z2: z + 0.21, color: "#4ade80" },
    ];
  } else if (facing === "-y") {
    // 직원 쪽(-y) 화면: 3D에서 원근 카메라로 돌려 보면 보인다.
    body.decals = [{ plane: "y", at: y, from: x + 0.05, to: x + 0.85, z1: z + 0.05, z2: z + 0.55, color: screen, glow: true, back: true }];
  } else if (facing === "-x") {
    body.decals = [{ plane: "x", at: x, from: y + 0.05, to: y + 0.85, z1: z + 0.05, z2: z + 0.55, color: screen, glow: true, back: true }];
  } else if (facing === "+x") {
    body.decals = [
      { plane: "x", at: x + 0.08, from: y + 0.05, to: y + 0.85, z1: z + 0.05, z2: z + 0.55, color: screen, glow: true },
      { plane: "x", at: x + 0.081, from: y + 0.3, to: y + 0.78, z1: z + 0.4, z2: z + 0.46, color: "#60a5fa" },
      { plane: "x", at: x + 0.081, from: y + 0.2, to: y + 0.78, z1: z + 0.28, z2: z + 0.33, color: "#94a3b8" },
    ];
  }
  return [stand, body];
}

export function keyboard(x: number, y: number, alongX = true): Box {
  return alongX ? { x, y, z: DESK_H, w: 0.62, d: 0.22, h: 0.04, color: COLORS.keyboard } : { x, y, z: DESK_H, w: 0.22, d: 0.62, h: 0.04, color: COLORS.keyboard };
}

// 파란 의자: 다리 + 좌판 + 등받이. back은 등받이가 붙는 쪽.
export function chair(x: number, y: number, back: "-x" | "+x" | "-y" | "+y", color = COLORS.chair): Box[] {
  const base: Box = { x: x + 0.28, y: y + 0.28, w: 0.14, d: 0.14, h: 0.42, color: COLORS.chairDark, round: true, walkable: true };
  const seat: Box = { x, y, z: 0.42, w: 0.7, d: 0.7, h: 0.1, color, walkable: true };
  const rest: Box =
    back === "-y"
      ? { x: x + 0.05, y, z: 0.52, w: 0.6, d: 0.09, h: 0.72, color, walkable: true }
      : back === "+y"
        ? { x: x + 0.05, y: y + 0.61, z: 0.52, w: 0.6, d: 0.09, h: 0.72, color, walkable: true }
        : back === "-x"
          ? { x, y: y + 0.05, z: 0.52, w: 0.09, d: 0.6, h: 0.72, color, walkable: true }
          : { x: x + 0.61, y: y + 0.05, z: 0.52, w: 0.09, d: 0.6, h: 0.72, color, walkable: true };
  return [base, seat, rest];
}

export function plant(x: number, y: number, z = 0, size = 0.7): Box {
  return { x, y, z, w: size, d: size, h: size, color: COLORS.pot, leaves: true, leafScale: size / 0.7, round: true };
}

// 책상 위 작은 소품(피규어·컵·책)
export function prop(x: number, y: number, w: number, h: number, color: string, round = true, z = DESK_H): Box {
  return { x, y, z, w, d: w, h, color, round };
}

// 여우 피규어: 낮은 받침 + 여우 그림
export function foxFigure(x: number, y: number, z: number, height: number, name: string, ratio: number, base: Pick<Box, "w" | "h" | "color">, depth?: number): Box {
  return { x, y, z, d: base.w, round: true, depth, figure: { src: `/office/fox-${name}.webp`, height, ratio }, ...base };
}
export const FIGURE_BASE = { w: 0.46, h: 0.08, color: "#ffffff" };

// 부채꼴 띠. depth는 직원과의 앞뒤 순서(x + y)라서, 부채꼴 가운데가 있는 쪽으로 정한다.
export function arc(x: number, y: number, radius: number, inner: number, from: number, to: number, rest: Pick<Box, "z" | "h" | "color" | "glow" | "opacity">): Box {
  const middle = ((from + to) / 2) * (Math.PI / 180);
  const reach = (radius + inner) / 2;
  return { x: x - radius, y: y - radius, w: radius * 2, d: radius * 2, arc: { inner, from, to }, depth: x + y + reach * (Math.cos(middle) + Math.sin(middle)), ...rest };
}

// 긴 칸막이·난간을 2칸 안팎으로 나눈다. 짧아야 2D에서 앞뒤 순서가 맞는다.
const PANEL = 2;
export function panels(x: number, y: number, length: number, along: "x" | "y", thickness: number, rest: Pick<Box, "z" | "h" | "color" | "glow" | "opacity">): Box[] {
  const count = Math.max(1, Math.round(length / PANEL));
  const step = length / count;
  return Array.from({ length: count }, (_, i): Box => (along === "x" ? { x: x + step * i, y, w: step, d: thickness, ...rest } : { x, y: y + step * i, w: thickness, d: step, ...rest }));
}

export const NEON = "#5fd4ff";

// 유리 엘리베이터. 문은 door 쪽 면에 있고, 누르면 다른 층으로 간다. 뒤에서 앞 순서로 늘어놓는다(2D가 그대로 그린다).
export function elevator(x: number, y: number, door: "x" | "y", frame: string, text: string): Box[] {
  const size = 2.5;
  const height = 3.3;
  const glass = { color: "#a9dcff", opacity: 0.32 };
  const at = door === "y" ? y + size : x + size;
  const [from, to] = door === "y" ? [x, x + size] : [y, y + size];
  const post = (px: number, py: number): Box => ({ x: px, y: py, w: 0.12, d: 0.12, h: height, color: frame });
  const doorBox: Box = door === "y" ? { x: x + 0.45, y: at - 0.06, w: 1.6, d: 0.06, h: 2.4, color: frame } : { x: at - 0.06, y: y + 0.45, w: 0.06, d: 1.6, h: 2.4, color: frame };
  const leaf = (a: number, b: number): Decal => ({ plane: door, at, from: from + a, to: from + b, z1: 0.06, z2: 2.28, color: "#bfe6ff", glow: true });
  const header: Box = door === "y" ? { x, y: at - 0.1, z: 2.55, w: size, d: 0.12, h: 0.7, color: frame } : { x: at - 0.1, y, z: 2.55, w: 0.12, d: size, h: 0.7, color: frame };
  return [
    { x, y, w: size, d: size, h: 0.06, color: "#dbe8f8" },
    { x, y, w: size, d: 0.06, h: height, color: "#cfe0f5" },
    { x, y, w: 0.06, d: size, h: height, color: "#cfe0f5" },
    { x: x + 0.3, y: y + 0.06, z: 0.5, w: size - 0.6, d: 0.04, h: 0.08, color: NEON, glow: true },
    { x: x + 0.06, y: y + 0.3, z: 0.5, w: 0.04, d: size - 0.6, h: 0.08, color: NEON, glow: true },
    post(x + size - 0.12, y),
    post(x, y + size - 0.12),
    door === "y" ? { x: x + size - 0.05, y, w: 0.05, d: size, h: height, ...glass } : { x, y: y + size - 0.05, w: size, d: 0.05, h: height, ...glass },
    door === "y" ? { x, y: at - 0.05, w: size, d: 0.05, h: height, ...glass } : { x: at - 0.05, y, w: 0.05, d: size, h: height, ...glass },
    { ...doorBox, decals: [leaf(0.55, 1.22), leaf(1.28, 1.95)] },
    { ...header, sign: { plane: door, at: at + 0.02, from: from + 0.1, to: to - 0.1, z1: 2.6, z2: 3.2, color: "#16305c", text, textColor: "#a5ecff" } },
    post(x + size - 0.12, y + size - 0.12),
    { x: x - 0.05, y: y - 0.05, z: height, w: size + 0.12, d: size + 0.12, h: 0.08, color: NEON, glow: true },
    { x: x - 0.08, y: y - 0.08, z: height + 0.08, w: size + 0.18, d: size + 0.18, h: 0.2, color: frame },
  ];
}

// ---- 공간 이름 ----

export const MEETING_ROOM_NAME = "제1회의실"; // 관리자가 인증한 팀원
export const AGENT_ROOM_NAME = "제2회의실"; // 모두가 쓰는 공간
// 직원 위치 옮기기에서 고르는 공간
export const ROOM_NAMES: Record<OfficeRoomId, string> = { office: "사무실", agent_room: AGENT_ROOM_NAME, meeting_room: MEETING_ROOM_NAME };

// ---- 층 ----

// home: 메인화면, elevator: 다른 층, meeting: 제1회의실, agent: 제2회의실
export type DoorId = "home" | "elevator" | "meeting" | "agent";
export type OfficeDoor = { id: DoorId; label: string; boxes: Box[]; front?: boolean }; // front: 가구와 직원보다 앞에 그린다(2D)
export type Rug = { x: number; y: number; radius: number; src: string };
export type OfficeFloor = {
  id: FloorId;
  name: string;
  badge: string; // 왼쪽 위 제목 옆 이름표
  ground: { color: string; line: string; side: string; plank: boolean }; // plank: 원목 마루(아니면 타일)
  walls: Box[];
  wallDecals: Decal[];
  banners: Banner[];
  patches: Patch[];
  rugs: Rug[];
  doors: OfficeDoor[];
  furniture: Box[]; // 그리는 순서대로 정렬된 가구
  wanderSpots: Point3[]; // 대기 중인 직원이 산책 삼아 들르는 장소. 가구와 겹치면 office-motion이 가까운 빈칸으로 옮긴다.
};

// 화가 알고리즘: 뒤(x+y가 작은 쪽)부터, 같은 자리면 낮은 것부터 그린다.
const depthOf = (box: Box) => box.depth ?? box.x + box.w / 2 + box.y + box.d / 2;
export const sortByDepth = (boxes: Box[]) => [...boxes].sort((a, b) => depthOf(a) - depthOf(b) || (a.z ?? 0) - (b.z ?? 0));

// 바닥 앞쪽 두 모서리의 네온 띠
export const FLOOR_EDGE: Decal[] = (["x", "y"] as const).map((plane) => ({ plane, at: FLOOR_SIZE, from: 0, to: FLOOR_SIZE, z1: -0.24, z2: -0.12, color: NEON, glow: true }));

// 여러 벽 장식에 같은 테두리를 두른다(가는 띠 4개).
export function frame(plane: Decal["plane"], from: number, to: number, z1: number, z2: number, color: string, at = 0.012, t = 0.05): Decal[] {
  return [
    { plane, at, from, to, z1, z2: z1 + t, color },
    { plane, at, from, to, z1: z2 - t, z2, color },
    { plane, at, from, to: from + t, z1, z2, color },
    { plane, at, from: to - t, to, z1, z2, color },
  ];
}
