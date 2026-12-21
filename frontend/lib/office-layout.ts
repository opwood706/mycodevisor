import type { OfficeAgentStatus } from "@/lib/office";

// 관리자 사무실 단일 레이아웃 데이터. 2D(SVG 아이소메트릭)와 3D(React Three Fiber) 뷰가 같은 데이터를 그린다.
// 좌표: x는 오른쪽 벽을 따라, y는 왼쪽 벽을 따라, z는 높이. 바닥은 FLOOR_SIZE x FLOOR_SIZE칸이다.

export type TeamId = "ops" | "cctv" | "ml" | "content";
export type Team = { id: TeamId; title: string; color: string };
export type Point3 = { x: number; y: number; z: number };

export type Agent = {
  id: string; // 백엔드 office_service.py의 AGENT_SCRIPTS 키와 같아야 한다.
  role: string;
  desk: string;
  greeting: string;
  team: TeamId;
  home: Point3;
  robot?: boolean;
  href?: string;
  hair?: string; // 사람 직원 머리색
  glasses?: boolean;
};

// 벽면·가구 앞면에 붙는 사각형(창문, 화면, 책 등). plane "y"는 y=at 면, "x"는 x=at 면.
export type Decal = { plane: "x" | "y"; at: number; from: number; to: number; z1: number; z2: number; color: string; glow?: boolean };
// round: 원기둥(원형 테이블·스툴·화분). 지름은 w를 쓴다.
export type Box = { x: number; y: number; z?: number; w: number; d: number; h: number; color: string; opacity?: number; decals?: Decal[]; leaves?: boolean; round?: boolean };
export type Patch = { x: number; y: number; w: number; d: number; color: string };
export type Zone = { id: string; en: string; ko: string; label: Point3 };

export const FLOOR_SIZE = 16;
export const DECK_Z = 1.1; // 낮은 화이트 단상 위 CEO 덱
export const SKY = "sky"; // 창밖 하늘: 2D는 그라데이션, 3D는 단색으로 그린다.

// 화이트 클레이 톤 사무실: 흰 바닥 플랫폼, 흰 가구, 파스텔 러그, 초록 화분
export const COLORS = {
  outline: "#9aa3af",
  wood: "#e9dcc8",
  whiteDesk: "#fbfbfa",
  monitor: "#e5e7eb",
  screen: "#bae6fd",
  plant: "#5aa469",
  pot: "#f5f5f4",
  glass: "#dbeafe",
  floor: "#f7f7f5",
  deck: "#eee6d8",
  skyline: "#8fb0cc",
  server: "#eef0f3",
  core: "#22d3ee",
  sofa: "#f1f0ee",
  chair: "#e7e5e4",
};

export const TEAMS: Team[] = [
  { id: "ops", title: "운영", color: "#d97706" },
  { id: "cctv", title: "서울 CCTV", color: "#0284c7" },
  { id: "ml", title: "머신러닝", color: "#7c3aed" },
  { id: "content", title: "콘텐츠", color: "#db2777" },
];

export const AGENTS: Agent[] = [
  { id: "manager", role: "총괄 매니저", desk: "관리자모드", greeting: "안녕하세요. 오늘 사무실 업무를 정리해 드릴게요.", team: "ops", home: { x: 3.2, y: 3.6, z: DECK_Z }, hair: "#f59e4b", glasses: true },
  { id: "mail", role: "잡화상인", desk: "메일관리자", greeting: "새로 들어온 분의 메일을 관리하고 있어요.", team: "ops", home: { x: 3.4, y: 14, z: 0 }, href: "/admin/mail", hair: "#f49ac1" },
  { id: "collector", role: "데이터 수집가", desk: "데이터 수집", greeting: "범죄·CCTV·인구 데이터를 모으고 있어요.", team: "cctv", home: { x: 10.4, y: 4.9, z: 0 }, robot: true },
  { id: "analyst", role: "데이터 분석가", desk: "범죄 상관관계", greeting: "구별 범죄와 CCTV의 관계를 살펴보는 중이에요.", team: "cctv", home: { x: 12.1, y: 4.9, z: 0 }, hair: "#4f7df0" },
  { id: "planner", role: "배분 설계자", desk: "배분 전략", greeting: "신규 CCTV를 어디에 둘지 계산하고 있어요.", team: "cctv", home: { x: 13.8, y: 4.9, z: 0 }, robot: true },
  { id: "cartographer", role: "지도 제작자", desk: "Folium 지도", greeting: "배분 결과를 지도에 그리고 있어요.", team: "cctv", home: { x: 9.6, y: 2.2, z: 0 }, hair: "#f49ac1" },
  { id: "engineer", role: "피처 엔지니어", desk: "피처작업", greeting: "올려 주신 데이터에서 쓸 만한 피처를 찾고 있어요.", team: "ml", home: { x: 9.8, y: 10.2, z: 0 }, hair: "#4f7df0", glasses: true },
  { id: "modeler", role: "모델러", desk: "타이타닉", greeting: "승객 데이터로 생존 예측 모델을 다듬고 있어요.", team: "ml", home: { x: 13.4, y: 10.2, z: 0 }, robot: true },
  { id: "fortune", role: "사주풀이 관리자", desk: "사주풀이 관리", greeting: "사주풀이 페이지를 관리하고 있어요.", team: "content", home: { x: 2.4, y: 10.4, z: 0 }, href: "/admin/saju", hair: "#f49ac1" },
  { id: "persona", role: "페르소나 디자이너", desk: "페르소나", greeting: "새 캐릭터의 성격을 설계하고 있어요.", team: "content", home: { x: 3.9, y: 10.4, z: 0 }, hair: "#f59e4b" },
];

// 스킬 트리: 업무가 이어지는 순서대로 에이전트를 잇는다.
export const SKILL_TRACKS: { title: string; agentIds: string[] }[] = [
  { title: "서울 CCTV", agentIds: ["collector", "analyst", "planner", "cartographer"] },
  { title: "머신러닝", agentIds: ["engineer", "modeler"] },
];

export const ZONES: Zone[] = [
  { id: "deck", en: "CEO COMMAND DECK", ko: "총괄 커맨드 덱", label: { x: 0, y: 3.5, z: 3.4 } },
  { id: "lab", en: "LIVE CCTV / DEEP-LEARNING DATA LAB", ko: "CCTV 관제 · 서버", label: { x: 15.5, y: 0, z: 3.6 } },
  { id: "content", en: "CONTENT STUDIO & HR RECRUITING", ko: "콘텐츠 스튜디오 · 채용", label: { x: 5, y: 11.8, z: 0 } },
  { id: "mail", en: "SECRETARY HUB / MAIL DISPATCH", ko: "운영 디스패치 · 메일", label: { x: 2, y: 16.2, z: 0 } },
  { id: "ml", en: "ML & MODEL AGENTS WORKSPACE", ko: "ML 워크스페이스", label: { x: 16, y: 11, z: 0 } },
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
const MAIL_SPOT = { x: 2.2, y: 14.6 };
const TRAINING_SPOT = { x: 11, y: 2.6 };
const STAIR_TOP: Point3 = { x: 4.8, y: 5.4, z: DECK_Z };
const STAIR_BOTTOM: Point3 = { x: 6.8, y: 5.4, z: 0 };
const OFFSETS = [0, 0.7, 1.4, 2.1, 2.8];

export const HOLO_CORE: Point3 = { x: 12.4, y: 2.4, z: 2.8 };

export function agentSpot(agent: Agent, status: OfficeAgentStatus | undefined): Point3 {
  const offset = OFFSETS[AGENTS.indexOf(agent) % OFFSETS.length];
  if (status === "mail" && agent.id !== "mail") return { x: MAIL_SPOT.x + offset, y: MAIL_SPOT.y, z: 0 };
  if (status === "training") return { x: TRAINING_SPOT.x + offset, y: TRAINING_SPOT.y, z: 0 };
  return agent.home;
}

// 자리에서 상태 장소까지의 이동 경로. 2층 덱에서는 계단을 거쳐 내려온다.
export function agentPath(agent: Agent, status: OfficeAgentStatus | undefined): Point3[] {
  const spot = agentSpot(agent, status);
  if (spot === agent.home) return [];
  const start = agent.home.z > 0 ? [agent.home, STAIR_TOP, STAIR_BOTTOM] : [agent.home];
  const last = start[start.length - 1];
  return [...start, { x: spot.x, y: last.y, z: 0 }, spot];
}

export function teamOf(id: TeamId): Team {
  return TEAMS.find((team) => team.id === id) ?? TEAMS[0];
}

export function agentById(id: string): Agent | undefined {
  return AGENTS.find((agent) => agent.id === id);
}

// ---- 2D 아이소메트릭 투영 (2D 뷰와 미니맵이 함께 쓴다) ----

export const TILE_W = 48;
export const TILE_H = 24;
export const LIFT = 22;
export const VIEW = { w: 1160, h: 652 };
export const DEFAULT_CAMERA = { x: 5.25, y: 6.08, z: 0, zoom: 1 };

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

// ---- 공간 ----
// 참조 이미지처럼 벽 없는 흰 플랫폼 위에 흰 가구·원형 테이블·소파·화분을 배치한다.

function monitor(x: number, y: number, z = 0.8): Box {
  return {
    x,
    y,
    z,
    w: 1,
    d: 0.12,
    h: 0.7,
    color: COLORS.monitor,
    decals: [{ plane: "y", at: y + 0.12, from: x + 0.08, to: x + 0.92, z1: z + 0.08, z2: z + 0.62, color: COLORS.screen, glow: true }],
  };
}

function plant(x: number, y: number, z = 0): Box {
  return { x, y, z, w: 0.7, d: 0.7, h: 0.7, color: COLORS.pot, leaves: true, round: true };
}

function glass(x: number, y: number, w: number, d: number, h = 2.6, z = 0): Box {
  return { x, y, z, w, d, h, color: COLORS.glass, opacity: 0.45 };
}

function desk(x: number, y: number, w: number, d = 1): Box {
  return { x, y, w, d, h: 0.8, color: COLORS.whiteDesk };
}

function stool(x: number, y: number): Box {
  return { x, y, w: 0.5, d: 0.5, h: 0.45, color: COLORS.chair, round: true };
}

// 등받이가 +y 쪽에 있는 소파(방 안쪽을 바라본다)
function sofa(x: number, y: number, w: number): Box[] {
  return [
    { x, y, w, d: 1, h: 0.45, color: COLORS.sofa },
    { x, y: y + 0.7, w, d: 0.3, h: 0.95, color: COLORS.sofa },
    { x, y, w: 0.25, d: 1, h: 0.7, color: COLORS.sofa },
    { x: x + w - 0.25, y, w: 0.25, d: 1, h: 0.7, color: COLORS.sofa },
  ];
}

export const WALLS: Box[] = [];

// 아주 옅은 파스텔 러그: 데이터 랩(블루), 콘텐츠(라벤더), 메일 허브(민트), ML(베이지)
export const PATCHES: Patch[] = [
  { x: 8.6, y: 0.2, w: 7.2, d: 5.4, color: "#e8f1fa" },
  { x: 0.6, y: 7.4, w: 5.8, d: 4, color: "#f1ecf9" },
  { x: 0.8, y: 12, w: 4.8, d: 3.6, color: "#e7f5ee" },
  { x: 7.4, y: 7.4, w: 8.2, d: 6.4, color: "#f6f1e8" },
];

export const WALL_DECALS: Decal[] = [];

const STAIR_STEPS = 3;

const FURNITURE_ITEMS: Box[] = [
  // 1. CEO 커맨드 덱: 낮은 흰 단상 + 원목 상판, 책상·소파·화분·유리 난간
  {
    x: 0,
    y: 0,
    w: 5,
    d: 7,
    h: DECK_Z - 0.25,
    color: "#f3f4f6",
    decals: [
      { plane: "y", at: 7, from: 0.3, to: 4.7, z1: 0.38, z2: 0.48, color: "#99f6e4", glow: true },
      { plane: "x", at: 5, from: 0.3, to: 4.4, z1: 0.38, z2: 0.48, color: "#99f6e4", glow: true },
    ],
  },
  { x: 0, y: 0, z: DECK_Z - 0.25, w: 5, d: 7, h: 0.25, color: COLORS.deck },
  { x: 1.2, y: 2.4, z: DECK_Z, w: 1.2, d: 2.4, h: 0.75, color: COLORS.wood },
  {
    x: 2.25,
    y: 3,
    z: DECK_Z + 0.75,
    w: 0.12,
    d: 1.1,
    h: 0.65,
    color: COLORS.monitor,
    decals: [{ plane: "x", at: 2.37, from: 3.08, to: 4.02, z1: DECK_Z + 0.83, z2: DECK_Z + 1.32, color: COLORS.screen, glow: true }],
  },
  { x: 0.3, y: 0.4, z: DECK_Z, w: 0.9, d: 2, h: 0.45, color: COLORS.sofa },
  { x: 0.3, y: 0.4, z: DECK_Z, w: 0.3, d: 2, h: 0.95, color: COLORS.sofa },
  { x: 0.3, y: 0.4, z: DECK_Z, w: 0.9, d: 0.25, h: 0.7, color: COLORS.sofa },
  { x: 0.3, y: 2.15, z: DECK_Z, w: 0.9, d: 0.25, h: 0.7, color: COLORS.sofa },
  plant(0.4, 5.8, DECK_Z),
  plant(3.9, 0.3, DECK_Z),
  glass(4.9, 0, 0.1, 4.5, 0.7, DECK_Z),
  glass(0, 6.9, 5, 0.1, 0.7, DECK_Z),
  // 연결 계단
  ...Array.from({ length: STAIR_STEPS }, (_, i) => ({
    x: 5 + i * 0.45,
    y: 4.6,
    w: 0.45,
    d: 1.6,
    h: (DECK_Z * (STAIR_STEPS - i)) / (STAIR_STEPS + 1),
    color: COLORS.deck,
  })),
  // 5. LIVE CCTV / 딥러닝 데이터 랩: 스탠드형 관제 스크린 + 흰 서버 캐비닛
  {
    x: 9.2,
    y: 0.15,
    w: 3.8,
    d: 0.2,
    h: 2.6,
    color: "#f5f5f4",
    decals: [
      { plane: "y", at: 0.35, from: 9.35, to: 12.85, z1: 0.85, z2: 2.45, color: "#1e293b" },
      { plane: "y", at: 0.35, from: 9.6, to: 11.4, z1: 2.05, z2: 2.15, color: "#22d3ee", glow: true },
      { plane: "y", at: 0.35, from: 11.7, to: 12.6, z1: 1.75, z2: 1.85, color: "#4ade80", glow: true },
      { plane: "y", at: 0.35, from: 9.6, to: 10.9, z1: 1.4, z2: 1.5, color: "#a78bfa", glow: true },
    ],
  },
  ...[13.5, 14.7].map((x, i) => ({
    x,
    y: 0.2,
    w: 1,
    d: 1,
    h: 2.2,
    color: COLORS.server,
    decals: [0.5, 1, 1.5].map((z, row) => ({
      plane: "y" as const,
      at: 1.2,
      from: x + 0.15,
      to: x + 0.85,
      z1: z,
      z2: z + 0.1,
      color: (i + row) % 2 === 0 ? "#4ade80" : "#38bdf8",
      glow: true,
    })),
  })),
  desk(9.6, 3.2, 5.6),
  monitor(10, 3.3),
  monitor(11.7, 3.3),
  monitor(13.4, 3.3),
  // 3. 콘텐츠 스튜디오 & 채용(HR): 스탠드 화이트보드, 원형 회의 테이블, 채용 키오스크
  {
    x: 0.3,
    y: 7.9,
    w: 0.15,
    d: 2.6,
    h: 2.2,
    color: "#fafafa",
    decals: [
      { plane: "x", at: 0.45, from: 8.3, to: 8.6, z1: 1, z2: 1.5, color: "#f9a8d4" },
      { plane: "x", at: 0.45, from: 8.75, to: 9.05, z1: 1, z2: 1.8, color: "#93c5fd" },
      { plane: "x", at: 0.45, from: 9.2, to: 9.5, z1: 1, z2: 1.65, color: "#fcd34d" },
      { plane: "x", at: 0.45, from: 9.8, to: 10.3, z1: 1.3, z2: 1.9, color: "#bbf7d0" },
    ],
  },
  { x: 2.1, y: 8.1, w: 2, d: 2, h: 0.75, color: COLORS.whiteDesk, round: true },
  { x: 2.95, y: 8.95, z: 0.75, w: 0.3, d: 0.3, h: 0.25, color: COLORS.monitor, round: true },
  stool(1.4, 8.85),
  stool(2.85, 7.45),
  stool(4.3, 8.85),
  {
    x: 5.4,
    y: 8.4,
    w: 0.8,
    d: 0.8,
    h: 1.9,
    color: "#f8fafc",
    decals: [{ plane: "y", at: 9.2, from: 5.5, to: 6.1, z1: 0.9, z2: 1.7, color: "#a7f3d0", glow: true }],
  },
  // 2. 비서 허브 / 메일 디스패치: 흰 접수 데스크
  { x: 1.6, y: 12.4, w: 3.2, d: 1.1, h: 0.8, color: COLORS.whiteDesk },
  monitor(2, 12.5),
  monitor(3.4, 12.5),
  // 라운지: 앞쪽 소파 + 원형 티 테이블
  ...sofa(6.4, 14.6, 2.4),
  { x: 7.1, y: 13.4, w: 1, d: 1, h: 0.4, color: COLORS.whiteDesk, round: true },
  // 4. ML 워크스페이스: 스탠드 화이트보드, 2인 데스크 4개, 스툴
  {
    x: 8.4,
    y: 7.6,
    w: 2.8,
    d: 0.12,
    h: 2.2,
    color: "#fafafa",
    decals: [
      { plane: "y", at: 7.72, from: 8.7, to: 9.5, z1: 1.5, z2: 1.9, color: "#fde68a" },
      { plane: "y", at: 7.72, from: 9.7, to: 10.5, z1: 1.5, z2: 1.9, color: "#bbf7d0" },
      { plane: "y", at: 7.72, from: 8.7, to: 10.9, z1: 1.3, z2: 1.35, color: "#60a5fa" },
    ],
  },
  ...[8.4, 11.8].flatMap((y) => [8.6, 12.2].flatMap((x) => [desk(x, y, 2.4), monitor(x + 0.1, y + 0.1), monitor(x + 1.3, y + 0.1)])),
  stool(9, 13),
  stool(10.4, 13),
  stool(12.6, 13),
  stool(14, 13),
  // 화분
  plant(6.3, 0.5),
  plant(15.1, 6.3),
  plant(0.3, 15),
  plant(15.1, 15.1),
  plant(6.4, 11.9),
];

// 화가 알고리즘: 1층 → 덱 위 순서로, 같은 층에서는 뒤(x+y가 작은 쪽)부터 그린다.
export const FURNITURE = [...FURNITURE_ITEMS].sort(
  (a, b) =>
    Number((a.z ?? 0) >= DECK_Z) - Number((b.z ?? 0) >= DECK_Z) ||
    a.x + a.w / 2 + a.y + a.d / 2 - (b.x + b.w / 2 + b.y + b.d / 2) ||
    (a.z ?? 0) - (b.z ?? 0),
);
