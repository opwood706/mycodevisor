import type { OfficeAgentStatus, OfficeRoomId, OfficeStaff } from "@/lib/office";
import type { SpriteRole } from "@/lib/office-sprites";

// 관리자 사무실 단일 레이아웃 데이터. 2D(SVG 아이소메트릭)와 3D(React Three Fiber) 뷰가 같은 데이터를 그린다.
// 좌표: x는 오른쪽 벽(창문 벽)을 따라, y는 왼쪽 벽(배너 벽)을 따라, z는 높이. 바닥은 FLOOR_SIZE x FLOOR_SIZE칸이다.
// 홈페이지와 같은 Blue Dream World 분위기: 하늘색 벽과 물결, 흰 책상, 파란 의자, 풍경 창, 여우 조형물과 피규어.

export type TeamId = "ops" | "cctv" | "ml" | "content";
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
  depth?: number; // 2D에서 그리는 순서(x + y). 긴 가구 위에 올린 물건이 가구에 가려지지 않게 정한다.
};
export type Patch = { x: number; y: number; w: number; d: number; color: string };
export type Zone = { id: string; en: string; ko: string; label: Point3 };
// 벽에 걸린 글자 현수막(2D는 기울인 SVG 글자, 3D는 캔버스 텍스처)
export type Banner = Decal & { text: string; textColor: string; mark?: boolean }; // mark: 글자 앞에 D 로고를 그린다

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
];

// 자리 기준점: 책상(카메라 쪽) 바로 뒤. 의자는 그 뒤 0.35칸에 있고 3D에서는 의자에 앉는다.
const Y_BACK = 1.7; // 창가 줄
const X_LEFT = 1.25; // 배너 벽 줄
const Y_ISLAND_1 = 6.1;
const Y_ISLAND_2 = 11.1;
const X_RIGHT = 12.1;

export const AGENTS: Agent[] = [
  { id: "manager", role: "총괄 매니저", desk: "관리자모드", greeting: "안녕하세요. 오늘 사무실 업무를 정리해 드릴게요.", team: "ops", sprite: "secretary", home: { x: X_LEFT, y: 3.8, z: 0 }, facing: "+x", hair: "#2f3550" },
  { id: "mail", role: "잡화상인", desk: "메일관리자", greeting: "새로 들어온 분의 메일을 관리하고 있어요.", team: "ops", sprite: "secretary", home: { x: X_LEFT, y: 6.6, z: 0 }, facing: "+x", href: "/admin/mail", hair: "#2f3550" },
  { id: "collector", role: "데이터 수집가", desk: "데이터 수집", greeting: "범죄·CCTV·인구 데이터를 모으고 있어요.", team: "cctv", sprite: "eng_qa", home: { x: 9.3, y: Y_BACK, z: 0 }, facing: "+y", href: "/seoul", robot: true },
  { id: "analyst", role: "데이터 분석가", desk: "범죄 상관관계", greeting: "구별 범죄와 CCTV의 관계를 살펴보는 중이에요.", team: "cctv", sprite: "marketing", home: { x: 11.7, y: Y_BACK, z: 0 }, facing: "+y", href: "/seoul", hair: "#f08a7e" },
  { id: "planner", role: "배분 설계자", desk: "배분 전략", greeting: "신규 CCTV를 어디에 둘지 계산하고 있어요.", team: "cctv", sprite: "eng_qa", home: { x: 14.1, y: Y_BACK, z: 0 }, facing: "+y", href: "/seoul", robot: true },
  { id: "engineer", role: "피처 엔지니어", desk: "피처작업", greeting: "올려 주신 데이터에서 쓸 만한 피처를 찾고 있어요.", team: "ml", sprite: "eng_qa", home: { x: 5.7, y: Y_ISLAND_1, z: 0 }, facing: "+y", href: "/feature-work", hair: "#3b5bd6", glasses: true },
  { id: "modeler", role: "모델러", desk: "타이타닉", greeting: "승객 데이터로 생존 예측 모델을 다듬고 있어요.", team: "ml", sprite: "eng_qa", home: { x: 8.1, y: Y_ISLAND_1, z: 0 }, facing: "+y", href: "/titanic", robot: true },
  { id: "cartographer", role: "지도 제작자", desk: "Folium 지도", greeting: "배분 결과를 지도에 그리고 있어요.", team: "cctv", sprite: "marketing", home: { x: 5.7, y: Y_ISLAND_2, z: 0 }, facing: "+y", href: "/seoul", hair: "#f08a7e" },
  { id: "persona", role: "페르소나 디자이너", desk: "페르소나", greeting: "새 캐릭터의 성격을 설계하고 있어요.", team: "content", sprite: "marketing", home: { x: 8.1, y: Y_ISLAND_2, z: 0 }, facing: "+y", href: "/persona", hair: "#f59e4b" },
  { id: "fortune", role: "사주풀이 관리자", desk: "사주풀이 관리", greeting: "사주풀이 페이지를 관리하고 있어요.", team: "content", sprite: "hr", home: { x: X_RIGHT, y: 6.6, z: 0 }, facing: "+x", href: "/admin/saju", hair: "#b79ce0" },
];

// 추가한 직원이 앉는 빈자리. 개수는 백엔드 office_staff_interactors.py의 SPARE_SEAT_COUNT와 같아야 한다.
export const SPARE_SEATS: Pick<Agent, "home" | "facing">[] = [
  { home: { x: 5.7, y: 8.65, z: 0 }, facing: "-y" },
  { home: { x: 8.1, y: 8.65, z: 0 }, facing: "-y" },
  { home: { x: X_RIGHT, y: 9.6, z: 0 }, facing: "+x" },
  { home: { x: 5.7, y: 13.6, z: 0 }, facing: "-y" },
  { home: { x: 8.1, y: 13.6, z: 0 }, facing: "-y" },
  { home: { x: 1.95, y: 14.25, z: 0 }, facing: "+y" },
  { home: { x: 12.95, y: 14.25, z: 0 }, facing: "+y" },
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

// 이름표에 굵게 쓰는 글자와 그 옆 설명. 추가한 직원은 이름·역할, 기본 직원은 역할·담당 업무다.
export const agentTitle = (agent: Agent) => agent.name ?? agent.role;
export const agentDuty = (agent: Agent) => agent.desk ?? agent.role;

// 스킬 트리: 업무가 이어지는 순서대로 에이전트를 잇는다.
export const SKILL_TRACKS: { title: string; agentIds: string[] }[] = [
  { title: "서울 CCTV", agentIds: ["collector", "analyst", "planner", "cartographer"] },
  { title: "머신러닝", agentIds: ["engineer", "modeler"] },
];

// 참조 이미지에는 구역 간판이 없고 벽 배너만 있다.
export const ZONES: Zone[] = [];

export const BANNER: Banner = {
  plane: "x",
  at: 0.02,
  from: 2.4,
  to: 9.4,
  z1: 1.75,
  z2: 3.0,
  color: COLORS.banner,
  text: "AI 전담팀",
  mark: true,
  textColor: COLORS.bannerText,
};

// 이 공간의 이름표(왼쪽 벽 앞쪽, 큰 화분 옆)
export const OFFICE_SIGN: Banner = {
  plane: "x",
  at: 0.02,
  from: 11.4,
  to: 15.4,
  z1: 1.4,
  z2: 2.4,
  color: COLORS.banner,
  text: "제1 사무실",
  textColor: COLORS.bannerText,
};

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
// 메일: 비서 책상 앞, 학습: 책장 앞(책을 보며 공부)
const MAIL_SPOT = { x: 2.9, y: 4.4 };
const TRAINING_SPOT = { x: 3.4, y: 1.5 };
export const STAIR_TOP: Point3 = { x: 4.8, y: 5.4, z: DECK_Z };
export const STAIR_BOTTOM: Point3 = { x: 7.1, y: 5.4, z: 0 };
const OFFSETS = [0, 0.7, 1.4, 2.1, 2.8];

export function agentSpot(agent: Agent, status: OfficeAgentStatus | undefined): Point3 {
  const offset = OFFSETS[Math.max(0, AGENTS.indexOf(agent)) % OFFSETS.length];
  if (status === "mail" && agent.id !== "mail") return { x: MAIL_SPOT.x + offset, y: MAIL_SPOT.y, z: 0 };
  if (status === "training") return { x: TRAINING_SPOT.x + offset, y: TRAINING_SPOT.y, z: 0 };
  return agent.home;
}

// 대기 중인 직원이 산책 삼아 들르는 장소. 가구와 겹치면 office-motion이 가까운 빈칸으로 옮긴다.
export const WANDER_SPOTS: { name: string; point: Point3 }[] = [
  { name: "책장 앞", point: { x: 4.7, y: 1.5, z: 0 } },
  { name: "창가 화분", point: { x: 7.6, y: 1.8, z: 0 } },
  { name: "창가 통로", point: { x: 10.2, y: 3.9, z: 0 } },
  { name: "여우 피규어 선반", point: { x: 14.6, y: 6.2, z: 0 } },
  { name: "배너 앞", point: { x: 3.2, y: 8.8, z: 0 } },
  { name: "섬 사이 통로", point: { x: 10.4, y: 8.4, z: 0 } },
  { name: "앉은 여우 책상", point: { x: 2.2, y: 13.9, z: 0 } },
  { name: "앞쪽 책상", point: { x: 12.4, y: 13.9, z: 0 } },
  { name: "여우 조형물", point: { x: 14.2, y: 12.0, z: 0 } },
];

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
export const DEFAULT_CAMERA = { x: 7.3, y: 7.3, z: 0, zoom: 1.25 };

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

const DESK_H = 0.8;
const TOP_T = 0.08; // 상판 두께

// 원목 상판 + 흰 옆판 책상. along "x"면 x 방향으로 긴 책상(옆판이 x 양 끝), "y"면 y 방향으로 길다.
function desk(x: number, y: number, w: number, d: number, along: "x" | "y"): Box[] {
  const top: Box = { x, y, z: DESK_H - TOP_T, w, d, h: TOP_T, color: COLORS.wood };
  const legH = DESK_H - TOP_T;
  const legs: Box[] =
    along === "x"
      ? [
          { x, y, w: 0.08, d, h: legH, color: COLORS.deskLeg },
          { x: x + w - 0.08, y, w: 0.08, d, h: legH, color: COLORS.deskLeg },
        ]
      : [
          { x, y, w, d: 0.08, h: legH, color: COLORS.deskLeg },
          { x, y: y + d - 0.08, w, d: 0.08, h: legH, color: COLORS.deskLeg },
        ];
  return [...legs, top];
}

// 모니터. facing은 화면이 향하는 쪽: "+y"/"+x"면 카메라 쪽이라 화면이 보이고, "-y"/"-x"면 뒷면(검정)이 보인다.
function monitor(x: number, y: number, facing: "+y" | "-y" | "+x" | "-x", screen = COLORS.screen): Box[] {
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

function keyboard(x: number, y: number, alongX = true): Box {
  return alongX ? { x, y, z: DESK_H, w: 0.62, d: 0.22, h: 0.04, color: COLORS.keyboard } : { x, y, z: DESK_H, w: 0.22, d: 0.62, h: 0.04, color: COLORS.keyboard };
}

// 파란 의자: 다리 + 좌판 + 등받이. back은 등받이가 붙는 쪽.
export function chair(x: number, y: number, back: "-x" | "+x" | "-y" | "+y"): Box[] {
  const base: Box = { x: x + 0.28, y: y + 0.28, w: 0.14, d: 0.14, h: 0.42, color: COLORS.chairDark, round: true, walkable: true };
  const seat: Box = { x, y, z: 0.42, w: 0.7, d: 0.7, h: 0.1, color: COLORS.chair, walkable: true };
  const rest: Box =
    back === "-y"
      ? { x: x + 0.05, y, z: 0.52, w: 0.6, d: 0.09, h: 0.72, color: COLORS.chair, walkable: true }
      : back === "+y"
        ? { x: x + 0.05, y: y + 0.61, z: 0.52, w: 0.6, d: 0.09, h: 0.72, color: COLORS.chair, walkable: true }
        : back === "-x"
          ? { x, y: y + 0.05, z: 0.52, w: 0.09, d: 0.6, h: 0.72, color: COLORS.chair, walkable: true }
          : { x: x + 0.61, y: y + 0.05, z: 0.52, w: 0.09, d: 0.6, h: 0.72, color: COLORS.chair, walkable: true };
  return [base, seat, rest];
}

export function plant(x: number, y: number, z = 0, size = 0.7): Box {
  return { x, y, z, w: size, d: size, h: size, color: COLORS.pot, leaves: true, leafScale: size / 0.7, round: true };
}

// 책상 위 작은 소품(피규어·컵·책)
function prop(x: number, y: number, w: number, h: number, color: string, round = true, z = DESK_H): Box {
  return { x, y, z, w, d: w, h, color, round };
}

// 여우 피규어: 낮은 받침 + 여우 그림
function foxFigure(x: number, y: number, z: number, height: number, name: string, ratio: number, base: Pick<Box, "w" | "h" | "color">, depth?: number): Box {
  return { x, y, z, d: base.w, round: true, depth, figure: { src: `/office/fox-${name}.webp`, height, ratio }, ...base };
}
const FIGURE_BASE = { w: 0.46, h: 0.08, color: "#ffffff" };

// 바닥 가운데의 둥근 러그(D 로고). 바닥에 붙는 그림이라 길찾기와 상관없다.
export const RUG = { x: 11.5, y: 11.95, radius: 1.5, src: "/office/rug.webp" };

// ---- 공간 ----

// 두 벽: 왼쪽(배너) 벽은 x<0, 뒤쪽(창문) 벽은 y<0에 세운다. 방 안쪽 면(x=0, y=0)만 화면에 보인다.
export const WALLS: Box[] = [
  { x: -0.35, y: -0.35, w: 0.35, d: FLOOR_SIZE + 0.35, h: 3.4, color: COLORS.wall },
  { x: 0, y: -0.35, w: FLOOR_SIZE, d: 0.35, h: 3.4, color: COLORS.wall },
];

// 카펫은 단색 + 타일 줄눈(2D 뷰가 그린다). 러그 없음.
export const PATCHES: Patch[] = [];

// 큰 창: 홈 화면의 Blue Dream World 풍경이 보인다.
const WINDOW = { from: 8.0, to: 15.6, z1: 0.95, z2: 3.05 };
const WINDOW_BAR = 0.05; // 창살 두께의 절반
export const WALL_DECALS: Decal[] = [
  // 걸레받이
  { plane: "x", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.16, color: COLORS.wallTrim },
  { plane: "y", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.16, color: COLORS.wallTrim },
  // 벽 아래쪽 파란 물결(홈페이지 푸터와 같은 무늬)
  { plane: "x", at: 0.006, from: 0, to: FLOOR_SIZE, z1: 0.16, z2: 1.35, color: COLORS.wallTrim, src: "/office/wall-wave.webp" },
  // 창틀, 풍경, 창살
  { plane: "y", at: 0.008, from: WINDOW.from - 0.1, to: WINDOW.to + 0.1, z1: WINDOW.z1 - 0.1, z2: WINDOW.z2 + 0.1, color: COLORS.frame },
  { plane: "y", at: 0.012, from: WINDOW.from, to: WINDOW.to, z1: WINDOW.z1, z2: WINDOW.z2, color: COLORS.wallTrim, src: "/office/window-view.webp" },
  ...[1, 2].map((i): Decal => {
    const at = WINDOW.from + ((WINDOW.to - WINDOW.from) * i) / 3;
    return { plane: "y", at: 0.014, from: at - WINDOW_BAR, to: at + WINDOW_BAR, z1: WINDOW.z1, z2: WINDOW.z2, color: COLORS.frame };
  }),
  // 배너 뒤 그림자 띠
  { plane: "x", at: 0.01, from: BANNER.from + 0.06, to: BANNER.to + 0.06, z1: BANNER.z1 - 0.06, z2: BANNER.z2 - 0.06, color: COLORS.wallTrim },
];

// 에이전트실 문(왼쪽 벽, 배너와 "제1 사무실" 이름표 사이. 원래 큰 화분이 있던 자리). 누르면 에이전트실로 들어간다.
export const AGENT_ROOM_NAME = "에이전트실";
const AGENT_DOOR = { y: 9.75, d: 1.4, h: 2.35 };
export const AGENT_ROOM_DOOR: Box[] = [
  {
    x: 0,
    y: AGENT_DOOR.y,
    w: 0.1,
    d: AGENT_DOOR.d,
    h: AGENT_DOOR.h,
    color: COLORS.woodDark,
    decals: [
      { plane: "x", at: 0.1, from: AGENT_DOOR.y + 0.1, to: AGENT_DOOR.y + AGENT_DOOR.d - 0.1, z1: 0.04, z2: AGENT_DOOR.h - 0.1, color: COLORS.door },
      { plane: "x", at: 0.1, from: AGENT_DOOR.y + 0.35, to: AGENT_DOOR.y + AGENT_DOOR.d - 0.35, z1: 1.3, z2: 2.0, color: "#c7d2fe", glow: true },
    ],
  },
  { x: 0.1, y: AGENT_DOOR.y + 0.22, z: 0.95, w: 0.1, d: 0.1, h: 0.12, color: COLORS.monitor },
];
export const AGENT_ROOM_DOOR_SIGN: Banner = {
  plane: "x",
  at: 0.02,
  from: AGENT_DOOR.y - 0.2,
  to: AGENT_DOOR.y + AGENT_DOOR.d + 0.2,
  z1: 2.5,
  z2: 2.95,
  color: COLORS.banner,
  text: AGENT_ROOM_NAME,
  textColor: COLORS.bannerText,
};

// 다목적 회의실 문(뒤쪽 벽, 모서리와 책장 사이). 누르면 회의실로 들어간다. 두 뷰가 클릭을 직접 처리하므로 FURNITURE에 넣지 않는다.
const DOOR = { x: 1.1, w: 1.4, h: 2.35 };
export const MEETING_DOOR: Box[] = [
  {
    x: DOOR.x,
    y: 0,
    w: DOOR.w,
    d: 0.1,
    h: DOOR.h,
    color: COLORS.woodDark,
    decals: [
      { plane: "y", at: 0.1, from: DOOR.x + 0.1, to: DOOR.x + DOOR.w - 0.1, z1: 0.04, z2: DOOR.h - 0.1, color: COLORS.door },
      { plane: "y", at: 0.1, from: DOOR.x + 0.35, to: DOOR.x + DOOR.w - 0.35, z1: 1.3, z2: 2.0, color: COLORS.screen, glow: true },
    ],
  },
  { x: DOOR.x + DOOR.w - 0.32, y: 0.1, z: 0.95, w: 0.1, d: 0.1, h: 0.12, color: COLORS.monitor },
];
export const MEETING_ROOM_NAME = "다목적 회의실";
// 직원 위치 옮기기에서 고르는 공간
export const ROOM_NAMES: Record<OfficeRoomId, string> = { office: OFFICE_SIGN.text, agent_room: AGENT_ROOM_NAME, meeting_room: MEETING_ROOM_NAME };
export const MEETING_DOOR_SIGN: Banner = {
  plane: "y",
  at: 0.02,
  from: DOOR.x - 0.25,
  to: DOOR.x + DOOR.w + 0.25,
  z1: 2.5,
  z2: 2.95,
  color: COLORS.banner,
  text: MEETING_ROOM_NAME,
  textColor: COLORS.bannerText,
};

// 책장(뒤쪽 벽 가운데): 원목 틀 + 3단 책
const SHELF = { x: 3.4, y: 0.05, w: 2.6, d: 0.7, h: 2.1 };
const BOOK_COLORS = ["#4267f5", "#a7c7ff", "#ffffff", "#6ba4ff", "#59d0ff", "#ffd166", "#8b7bff", "#e9f0ff", "#3f8cff"];
const SHELF_DECALS: Decal[] = [0.12, 0.8, 1.45].flatMap((z, row) => [
  { plane: "y" as const, at: SHELF.y + SHELF.d, from: SHELF.x + 0.08, to: SHELF.x + SHELF.w - 0.08, z1: z, z2: z + 0.58, color: "#1a2a50" },
  ...Array.from({ length: 9 }, (_, i) => {
    const from = SHELF.x + 0.16 + i * 0.25 + (row === 1 && i > 5 ? 0.12 : 0);
    const tall = 0.42 + ((i * 7 + row * 3) % 4) * 0.035;
    return { plane: "y" as const, at: SHELF.y + SHELF.d + 0.002, from, to: from + 0.19, z1: z, z2: z + tall, color: BOOK_COLORS[(i + row * 4) % BOOK_COLORS.length] };
  }).filter((_, i) => !(row === 1 && i === 6)),
]);

// 오른쪽 벽 쪽 여우 피규어 선반
const TOY_SHELF = { x: 15.15, y: 3.8, w: 0.8, d: 4.0, h: 0.9 };
const SHELF_DEPTH = TOY_SHELF.x + TOY_SHELF.w / 2 + TOY_SHELF.y + TOY_SHELF.d / 2 + 0.1;

const FURNITURE_ITEMS: Box[] = [
  // 책장과 책장 위 작은 화분, 옆 큰 나무 화분
  { ...SHELF, color: COLORS.woodDark, decals: SHELF_DECALS },
  plant(5.3, 0.15, SHELF.h, 0.45),
  prop(3.6, 0.2, 0.3, 0.32, "#fbbf24", true, SHELF.h),
  plant(6.5, 0.3, 0, 1.0),

  // 창가 줄: 원목 책상 3개(직원은 창과 책상 사이에서 카메라를 보고 앉는다)
  ...[8.3, 10.7, 13.1].flatMap((x, i) => [
    ...desk(x, 2.0, 2.0, 1.0, "x"),
    ...monitor(x + 0.55, 2.78, "-y"),
    keyboard(x + 0.69, 2.15),
    ...chair(x + 0.65, 1.0, "-y"),
    prop(x + 1.62, 2.2, 0.16, 0.22, ["#f472b6", "#60a5fa", "#facc15"][i]),
    prop(x + 0.15, 2.55, 0.2, 0.18, "#f8fafc"),
  ]),

  // 배너 벽 줄: y 방향으로 긴 책상 2개
  ...[2.8, 5.6].flatMap((y, i) => [
    ...desk(1.55, y, 1.0, 2.0, "y"),
    ...monitor(2.32, y + 0.55, "-x"),
    keyboard(1.68, y + 0.69, false),
    ...chair(0.55, y + 0.65, "-x"),
    prop(1.75, y + 1.62, 0.18, 0.2, i === 0 ? "#fb923c" : "#a78bfa"),
  ]),

  // 가운데 섬 1: 뒷줄(직원 자리, 모니터 뒷면) + 앞줄(빈 자리, 화면이 보이는 모니터)
  ...[4.6, 7.0].flatMap((x, i) => [
    ...desk(x, 6.4, 2.2, 1.0, "x"),
    ...monitor(x + 0.65, 7.2, "-y"),
    keyboard(x + 0.79, 6.55),
    ...chair(x + 0.75, 5.4, "-y"),
    ...desk(x, 7.4, 2.2, 1.0, "x"),
    ...monitor(x + 0.3, 7.5, "+y", i === 0 ? "#dbeafe" : "#1e293b"),
    ...monitor(x + 1.25, 7.5, "+y", i === 0 ? "#1e293b" : "#e0f2fe"),
    keyboard(x + 0.8, 8.05),
    ...chair(x + 0.75, 8.65, "+y"),
    prop(x + 0.12, 6.6, 0.18, 0.24, ["#38bdf8", "#f97316"][i]),
  ]),

  // 가운데 섬 2
  ...[4.6, 7.0].flatMap((x, i) => [
    ...desk(x, 11.4, 2.2, 1.0, "x"),
    ...monitor(x + 0.65, 12.2, "-y"),
    keyboard(x + 0.79, 11.55),
    ...chair(x + 0.75, 10.4, "-y"),
    ...desk(x, 12.4, 2.2, 1.0, "x"),
    ...monitor(x + 0.75, 12.5, "+y", i === 0 ? "#1e293b" : "#dbeafe"),
    keyboard(x + 0.8, 13.05),
    ...chair(x + 0.75, 13.6, "+y"),
    prop(x + 1.85, 11.6, 0.2, 0.26, ["#4ade80", "#f472b6"][i]),
  ]),

  // 오른쪽 줄: y 방향으로 긴 책상 2개
  ...[5.6, 8.6].flatMap((y) => [...desk(12.4, y, 1.0, 2.0, "y"), ...monitor(13.17, y + 0.55, "-x"), keyboard(12.53, y + 0.69, false), ...chair(11.4, y + 0.65, "-x")]),

  // 여우 피규어 선반
  { ...TOY_SHELF, color: COLORS.woodDark, decals: [{ plane: "x", at: TOY_SHELF.x + TOY_SHELF.w, from: TOY_SHELF.y + 0.1, to: TOY_SHELF.y + TOY_SHELF.d - 0.1, z1: 0.1, z2: 0.8, color: COLORS.door }] },
  plant(15.25, 3.9, TOY_SHELF.h, 0.55),
  foxFigure(15.3, 4.9, TOY_SHELF.h, 1.15, "police", 0.77, FIGURE_BASE, SHELF_DEPTH),
  foxFigure(15.3, 5.85, TOY_SHELF.h, 1.15, "captain", 0.67, FIGURE_BASE, SHELF_DEPTH + 0.1),
  foxFigure(15.3, 6.8, TOY_SHELF.h, 1.05, "success", 0.77, FIGURE_BASE, SHELF_DEPTH + 0.2),

  // 앞쪽 왼쪽: 남색 데스크 매트와 앉은 여우가 있는 책상
  ...desk(0.6, 14.6, 3.0, 1.0, "x"),
  { x: 0.9, y: 14.75, z: DESK_H, w: 1.8, d: 0.7, h: 0.02, color: COLORS.woodDark },
  ...monitor(2.75, 14.65, "+y"),
  keyboard(1.2, 15.05),
  foxFigure(0.72, 14.9, DESK_H, 0.95, "sitting", 0.82, FIGURE_BASE, 17.3),
  prop(2.9, 15.2, 0.2, 0.26, "#f1f5f9"),
  ...chair(1.6, 13.55, "-y"),

  // 앞쪽 오른쪽 책상
  ...desk(10.6, 14.6, 3.6, 1.0, "x"),
  ...monitor(11.0, 14.65, "+y", "#1e293b"),
  ...monitor(12.3, 14.65, "+y"),
  keyboard(12.45, 15.15),
  prop(13.75, 14.85, 0.22, 0.28, "#fda4af"),
  ...chair(12.6, 13.55, "-y"),

  // 파란 바위 위의 인사하는 여우(사무실의 상징)와 화분
  foxFigure(14.1, 11.9, 0, 2.7, "greeting", 0.79, { w: 1.5, h: 0.4, color: "#2f62e6" }),
  plant(4.0, 14.8, 0, 0.7),
];

// 화가 알고리즘: 뒤(x+y가 작은 쪽)부터, 같은 자리면 낮은 것부터 그린다.
const depthOf = (box: Box) => box.depth ?? box.x + box.w / 2 + box.y + box.d / 2;
export const FURNITURE = [...FURNITURE_ITEMS].sort((a, b) => depthOf(a) - depthOf(b) || (a.z ?? 0) - (b.z ?? 0));
