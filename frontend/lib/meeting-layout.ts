import { MEETING_ROOM_NAME, COLORS, SKY, plant, type Banner, type Box, type Decal } from "@/lib/office-layout";

// 다목적 회의실 배치. 2D(meeting-room-2d)와 3D(meeting-room-3d)가 같은 데이터를 그린다.
// 좌표는 사무실과 같다: x는 오른쪽, y는 앞쪽(3D의 z), z는 높이.

export type Point = { x: number; y: number };
export type Seat = { id: string; label: string; x: number; y: number; facing: Point };

export const ROOM = { w: 12, d: 9.6, wallH: 4.8 };
const TABLE = { x: 3.2, y: 3.6, w: 5.6, d: 2.2, top: 0.82 };
export const SEAT_TOP_Z = 0.42; // 의자 좌판 윗면

const WOOD = "#cfa06a";
const WOOD_DARK = "#a97843";
const FRAME = "#5b636d";
const MESH = "#4b5563";
const GLOW = "#7dd3fc";

// ---- 의자와 자리 ----
// id는 백엔드 office_schema.py의 MeetingSeatId와 같아야 한다.

const SIDE_X = [4.2, 6, 7.8];
export const SEATS: Seat[] = [
  ...SIDE_X.map((x, i) => ({ id: `back-${i + 1}`, label: `안쪽 ${i + 1}번 자리`, x, y: 3.05, facing: { x: 0, y: 1 } })),
  { id: "head", label: "스크린 맞은편 상석", x: 9.4, y: 4.7, facing: { x: -1, y: 0 } },
  ...SIDE_X.map((x, i) => ({ id: `front-${i + 1}`, label: `앞쪽 ${i + 1}번 자리`, x, y: 6.35, facing: { x: 0, y: -1 } })),
];

// 자리 기준 상자: ahead는 바라보는 쪽으로, side는 옆으로 떨어진 거리다.
export function seatBox({ x, y, facing }: Seat, ahead: number, side: number, depth: number, width: number, rest: Pick<Box, "z" | "h" | "color" | "round">): Box {
  const w = facing.x !== 0 ? depth : width;
  const d = facing.x !== 0 ? width : depth;
  return { x: x + facing.x * ahead + facing.y * side - w / 2, y: y + facing.y * ahead + facing.x * side - d / 2, w, d, ...rest };
}

export function chairBoxes(seat: Seat): Box[] {
  return [
    seatBox(seat, 0, 0, 0.56, 0.56, { h: 0.05, color: FRAME, round: true }),
    seatBox(seat, 0, 0, 0.1, 0.1, { z: 0.05, h: 0.27, color: FRAME, round: true }),
    seatBox(seat, 0, 0, 0.66, 0.68, { z: SEAT_TOP_Z - 0.1, h: 0.1, color: MESH }),
    seatBox(seat, -0.33, 0, 0.07, 0.62, { z: SEAT_TOP_Z + 0.08, h: 0.85, color: MESH }),
    ...[-0.36, 0.36].flatMap((side) => [
      seatBox(seat, 0, side, 0.06, 0.05, { z: SEAT_TOP_Z - 0.06, h: 0.32, color: FRAME }),
      seatBox(seat, 0.02, side, 0.38, 0.07, { z: SEAT_TOP_Z + 0.26, h: 0.05, color: FRAME }),
    ]),
  ];
}

// 자리마다 놓인 노트북. 화면은 앉은 사람 쪽을 본다.
function laptop(seat: Seat): Box[] {
  const { facing } = seat;
  const lid = seatBox(seat, 1.12, 0, 0.03, 0.62, { z: TABLE.top + 0.03, h: 0.46, color: "#c5cad1" });
  const plane = facing.x !== 0 ? "x" : "y";
  const back = facing.x + facing.y > 0;
  const at = plane === "x" ? (back ? lid.x : lid.x + lid.w) : back ? lid.y : lid.y + lid.d;
  const from = plane === "x" ? lid.y : lid.x;
  const z = TABLE.top + 0.03;
  lid.decals = [
    { plane, at, from: from + 0.03, to: from + 0.59, z1: z + 0.04, z2: z + 0.43, color: "#1e293b", glow: true, back },
    { plane, at, from: from + 0.09, to: from + 0.36, z1: z + 0.3, z2: z + 0.35, color: "#60a5fa", glow: true, back },
    { plane, at, from: from + 0.09, to: from + 0.5, z1: z + 0.2, z2: z + 0.24, color: "#94a3b8", glow: true, back },
    { plane, at, from: from + 0.09, to: from + 0.42, z1: z + 0.1, z2: z + 0.14, color: "#4ade80", glow: true, back },
  ];
  return [
    seatBox(seat, 0.9, 0, 0.42, 0.62, { z: TABLE.top, h: 0.03, color: "#d7dbe0" }),
    seatBox(seat, 0.94, 0, 0.2, 0.5, { z: TABLE.top + 0.03, h: 0.008, color: "#4b5563" }),
    lid,
  ];
}

const onTable = (x: number, y: number, w: number, d: number, h: number, color: string, round = false): Box => ({ x, y, z: TABLE.top, w, d, h, color, round });

// ---- 공간 ----

export const SHELL: Box[] = [
  { x: -0.3, y: -0.3, w: 0.3, d: ROOM.d + 0.3, h: ROOM.wallH, color: COLORS.wall },
  { x: 0, y: -0.3, w: ROOM.w, d: 0.3, h: ROOM.wallH, color: COLORS.wall },
  { x: 0, y: 0, z: -0.3, w: ROOM.w, d: ROOM.d, h: 0.3, color: "#ded6c9" },
  { x: 2.7, y: 2, z: 0, w: 7.8, d: 5.4, h: 0.02, color: "#b9c1c8" }, // 러그
];

// 뒤쪽 벽: 가운데 원목 벽, 양옆은 도심이 보이는 큰 창
const PANEL = { from: 4, to: 8 };
const WINDOWS = [
  { from: 0.5, to: 3.6 },
  { from: 8.4, to: 11.5 },
];
const BUILDINGS: [number, number, number][] = [
  [0.1, 0.55, 1.7],
  [0.7, 0.7, 2.5],
  [1.5, 0.5, 1.4],
  [2.1, 0.75, 2.1],
];
const wall = (from: number, to: number, z1: number, z2: number, color: string, glow = false): Decal => ({ plane: "y", at: 0, from, to, z1, z2, color, glow });

export const BACK_WALL: Decal[] = [
  wall(0, ROOM.w, 0, 0.16, COLORS.wallTrim),
  ...WINDOWS.flatMap(({ from, to }) => [
    wall(from, to, 0.5, 4.3, "#f8fafc"),
    wall(from + 0.08, to - 0.08, 0.58, 4.22, SKY, true),
    ...BUILDINGS.map(([x, w, h], i) => wall(from + 0.08 + x, from + 0.08 + x + w, 0.58, 0.58 + h, i % 2 === 0 ? "#b7c9d8" : "#a5bacb", true)),
    ...[1, 2].map((i) => wall(from + (i * (to - from)) / 3 - 0.03, from + (i * (to - from)) / 3 + 0.03, 0.5, 4.3, "#f8fafc")),
    wall(from, to, 2.9, 2.96, "#f8fafc"),
  ]),
  wall(PANEL.from, PANEL.to, 0, ROOM.wallH - 0.05, WOOD),
  ...Array.from({ length: 9 }, (_, i) => PANEL.from + ((i + 1) * (PANEL.to - PANEL.from)) / 10).map((x) => wall(x - 0.015, x + 0.015, 0, ROOM.wallH - 0.05, WOOD_DARK)),
];

export const SIGN: Banner = { plane: "y", at: 0, from: 4.35, to: 7.65, z1: 3.3, z2: 4.1, color: COLORS.banner, text: MEETING_ROOM_NAME, textColor: COLORS.bannerText };

// 왼쪽 벽의 대형 스크린과 천장 레일에 매단 빔프로젝터
export const SCREEN = { from: 2.2, to: 7.2, z1: 0.75, z2: 4.5 };
export const SCREEN_CASE: Box[] = [
  { x: 0, y: SCREEN.from - 0.12, z: SCREEN.z1 - 0.12, w: 0.05, d: SCREEN.to - SCREEN.from + 0.24, h: SCREEN.z2 - SCREEN.z1 + 0.24, color: "#30353c" },
  { x: 0, y: SCREEN.from - 0.2, z: SCREEN.z2 + 0.06, w: 0.18, d: SCREEN.to - SCREEN.from + 0.4, h: 0.18, color: "#f1f5f9" },
];
export const SCREEN_X = 0.07; // 스크린 면(테두리보다 살짝 앞)
export const REFLECTION_DEPTH = 2.4; // 바닥에 비치는 길이
export const LENS = { x: 6.05, y: 4.7, z: 4.22 };
export const PROJECTOR: Box[] = [
  { x: 0, y: 4.65, z: 4.68, w: 6.7, d: 0.1, h: 0.08, color: "#aab1ba" },
  { x: 6.42, y: 4.67, z: 4.35, w: 0.06, d: 0.06, h: 0.33, color: FRAME },
  { x: 6.12, y: 4.45, z: 4.12, w: 0.5, d: 0.5, h: 0.23, color: "#f8fafc" },
  { x: 6.06, y: 4.6, z: 4.12, w: 0.08, d: 0.2, h: 0.2, color: "#1e293b" },
];

// 테이블보다 뒤(BACK), 테이블, 앞(FRONT) 순서로 그리면 2D에서 앞뒤가 맞는다.
export const BACK_FURNITURE: Box[] = [
  plant(0.35, 0.35, 0, 0.9),
  // 원목 벽 앞 수납장과 소품
  { x: 4.6, y: 0.05, w: 2.8, d: 0.5, h: 0.75, color: WOOD_DARK, decals: [4.68, 5.6, 6.52].map((x) => ({ plane: "y" as const, at: 0.55, from: x, to: x + 0.8, z1: 0.08, z2: 0.67, color: WOOD })) },
  plant(4.75, 0.12, 0.75, 0.36),
  { x: 6.7, y: 0.18, z: 0.75, w: 0.22, d: 0.22, h: 0.3, color: "#f1f5f9", round: true },
];

const MIDDLE_Y = TABLE.y + TABLE.d / 2;
export const TABLE_BOXES: Box[] = [
  // 원목 판 다리와 상판
  { x: TABLE.x + 0.8, y: TABLE.y + 0.6, w: 0.25, d: TABLE.d - 1.2, h: TABLE.top - 0.12, color: WOOD_DARK },
  { x: TABLE.x + TABLE.w - 1.05, y: TABLE.y + 0.6, w: 0.25, d: TABLE.d - 1.2, h: TABLE.top - 0.12, color: WOOD_DARK },
  { x: TABLE.x, y: TABLE.y, z: TABLE.top - 0.12, w: TABLE.w, d: TABLE.d, h: 0.12, color: WOOD },
  // 자리를 잇는 빛나는 회로선
  onTable(TABLE.x + 0.5, MIDDLE_Y - 0.015, 4.7, 0.03, 0.006, GLOW),
  ...SIDE_X.map((x) => onTable(x + 0.45, MIDDLE_Y - 0.55, 0.03, 1.1, 0.006, GLOW)),
  // 매립 콘센트
  onTable(4.95, MIDDLE_Y - 0.13, 0.5, 0.26, 0.03, "#374151"),
  onTable(6.75, MIDDLE_Y - 0.13, 0.5, 0.26, 0.03, "#374151"),
  // 컵·서류·태블릿
  onTable(3.6, 3.85, 0.17, 0.17, 0.18, "#ffffff", true),
  onTable(5.35, 5.35, 0.17, 0.17, 0.18, "#ffffff", true),
  onTable(8.45, 5.25, 0.17, 0.17, 0.18, "#ffffff", true),
  onTable(6.75, 3.8, 0.34, 0.44, 0.012, "#ffffff"),
  onTable(4.85, 3.8, 0.32, 0.42, 0.02, "#1f2937"),
  onTable(6.85, 5.2, 0.34, 0.44, 0.012, "#ffffff"),
  ...SEATS.flatMap(laptop),
].sort((a, b) => (a.z === TABLE.top || (a.z ?? 0) > TABLE.top ? 1 : 0) - (b.z === TABLE.top || (b.z ?? 0) > TABLE.top ? 1 : 0) || a.x + a.w / 2 + a.y + a.d / 2 - (b.x + b.w / 2 + b.y + b.d / 2));

export const FRONT_FURNITURE: Box[] = [plant(10.9, 0.35, 0, 0.9), plant(0.3, 8.6, 0, 0.75)];

// 오른쪽 유리 칸막이
export const GLASS: Box[] = [
  { x: ROOM.w - 0.06, y: 0, w: 0.06, d: 2.4, h: 3.6, color: "#bfe0ee", opacity: 0.22 },
  { x: ROOM.w - 0.08, y: 0, z: 3.6, w: 0.1, d: 2.4, h: 0.08, color: "#aab1ba" },
  { x: ROOM.w - 0.08, y: 2.36, w: 0.1, d: 0.08, h: 3.68, color: "#aab1ba" },
];

// 테이블 앞(카메라 쪽)에 있는지
export const inFrontOfTable = ({ x, y }: Point) => x >= TABLE.x + TABLE.w || y >= TABLE.y + TABLE.d;

// 서는 자리. 사무실 직원은 최대 17명(기본 10명 + 추가 7명)이다. 모두 통로(AISLE) 바깥이라 가구와 겹치지 않는다.
export const SPOTS: Point[] = [
  ...[6, 4.6, 7.4, 3.2, 8.8].map((x) => ({ x, y: 1.4 })),
  ...[3.4, 4.8, 6.2, 7.6].map((y) => ({ x: 11.2, y })),
  ...[6, 4.6, 7.4, 3.2, 8.8, 1.8, 10.2].map((x) => ({ x, y: 8.6 })),
  { x: 10.2, y: 1.4 },
];

// ---- 걷는 길 ----

// 테이블과 의자를 한 바퀴 도는 통로
const AISLE = { left: 2.3, top: 2.15, right: 10.4, bottom: 7.3 };
const AISLE_W = AISLE.right - AISLE.left;
const AISLE_H = AISLE.bottom - AISLE.top;
const AISLE_LENGTH = 2 * (AISLE_W + AISLE_H);
// 왼쪽 위에서 시계 방향으로 잰 모서리 위치
const CORNERS: { at: number; point: Point }[] = [
  { at: 0, point: { x: AISLE.left, y: AISLE.top } },
  { at: AISLE_W, point: { x: AISLE.right, y: AISLE.top } },
  { at: AISLE_W + AISLE_H, point: { x: AISLE.right, y: AISLE.bottom } },
  { at: 2 * AISLE_W + AISLE_H, point: { x: AISLE.left, y: AISLE.bottom } },
];

// 통로에서 가장 가까운 지점과 그 위치(시계 방향 거리)
function onAisle({ x, y }: Point): { at: number; point: Point } {
  const cx = Math.min(AISLE.right, Math.max(AISLE.left, x));
  const cy = Math.min(AISLE.bottom, Math.max(AISLE.top, y));
  const sides = [
    { gap: Math.abs(y - AISLE.top), at: cx - AISLE.left, point: { x: cx, y: AISLE.top } },
    { gap: Math.abs(x - AISLE.right), at: AISLE_W + cy - AISLE.top, point: { x: AISLE.right, y: cy } },
    { gap: Math.abs(y - AISLE.bottom), at: AISLE_W + AISLE_H + AISLE.right - cx, point: { x: cx, y: AISLE.bottom } },
    { gap: Math.abs(x - AISLE.left), at: 2 * AISLE_W + AISLE_H + AISLE.bottom - cy, point: { x: AISLE.left, y: cy } },
  ];
  return sides.reduce((best, side) => (side.gap < best.gap ? side : best));
}

// 의자 등받이를 뚫지 않도록 의자 옆으로 드나든다.
const STEP_ASIDE = 0.75;
const besideSeat = ({ x, y, facing }: Seat): Point => ({ x: x + Math.abs(facing.y) * STEP_ASIDE, y: y + Math.abs(facing.x) * STEP_ASIDE });

// from에서 to(자리 또는 서는 곳)까지의 경유지. 통로를 짧은 쪽으로 돌아간다. 자리로 갈 때 마지막 경유지는 의자다.
export function walkPath(from: Point, to: Seat | Point): Point[] {
  const leaving = SEATS.find((seat) => Math.hypot(seat.x - from.x, seat.y - from.y) < STEP_ASIDE);
  const arrival = "facing" in to ? besideSeat(to) : to;
  const departure = leaving ? besideSeat(leaving) : from;
  const start = onAisle(departure);
  const end = onAisle(arrival);
  const clockwise = (end.at - start.at + AISLE_LENGTH) % AISLE_LENGTH;
  const forward = clockwise <= AISLE_LENGTH / 2;
  const reach = forward ? clockwise : AISLE_LENGTH - clockwise;
  const corners = CORNERS.map(({ at, point }) => ({ point, gap: ((forward ? at - start.at : start.at - at) + AISLE_LENGTH) % AISLE_LENGTH }))
    .filter(({ gap }) => gap > 0 && gap < reach)
    .sort((a, b) => a.gap - b.gap)
    .map(({ point }) => point);
  const path = [...(leaving ? [departure] : []), start.point, ...corners, end.point, arrival];
  return "facing" in to ? [...path, { x: to.x, y: to.y }] : path;
}
