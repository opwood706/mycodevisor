import {
  AGENT_ROOM_NAME,
  COLORS,
  DESK_H,
  FIGURE_BASE,
  FLOOR_SIZE,
  MEETING_ROOM_NAME,
  NEON,
  arc,
  chair,
  desk,
  elevator,
  foxFigure,
  keyboard,
  monitor,
  panels,
  plant,
  prop,
  sortByDepth,
  type Banner,
  type Box,
  type Decal,
  type OfficeFloor,
} from "@/lib/office-layout";

// 1층 제1 사무실(실무/오퍼레이션): 스태프와 고객, 총괄 비서가 상주한다. 업무마다 바닥 색과 유리 칸막이로 구역을 나눈다.

const WALL = "#f1f4fa";
const TRIM = "#9aa9c4";
const GLASS = "#b9dcff";
const WALL_H = 3.2;

// 하늘과 구름이 보이는 큰 창: 창틀, 풍경, 창살
function windowDecals(plane: "x" | "y", from: number, to: number, bars: number): Decal[] {
  const [z1, z2] = [0.7, 2.75];
  return [
    { plane, at: 0.008, from: from - 0.12, to: to + 0.12, z1: z1 - 0.12, z2: z2 + 0.12, color: TRIM },
    { plane, at: 0.012, from, to, z1, z2, color: GLASS, src: "/office/window-view.webp" },
    ...Array.from({ length: bars }, (_, i): Decal => {
      const at = from + ((to - from) * (i + 1)) / (bars + 1);
      return { plane, at: 0.014, from: at - 0.05, to: at + 0.05, z1, z2, color: TRIM };
    }),
  ];
}

// 회의실 문과 문패
function roomDoor(plane: "x" | "y", from: number, text: string, sub: string): Box[] {
  const [w, h] = [1.4, 2.2];
  const face = (a: number, b: number, z1: number, z2: number, color: string, glow = false): Decal => ({ plane, at: 0.1, from: from + a, to: from + b, z1, z2, color, glow });
  const decals = [face(0.12, w - 0.12, 0.04, h - 0.12, "#e6ecf7"), face(0.9, 1.08, 0.5, 1.85, GLASS, true)];
  const sign: Banner = { plane, at: 0.02, from: from - 0.45, to: from + w + 0.45, z1: 2.32, z2: 3.1, color: COLORS.banner, text, sub, textColor: COLORS.bannerText };
  const base = { h, color: TRIM, decals, sign };
  return plane === "x" ? [{ x: 0, y: from, w: 0.1, d: w, ...base }] : [{ x: from, y: 0, w, d: 0.1, ...base }];
}

// 구역 앞의 낮은 유리 칸막이와 이름표
function zoneFront(x: number, y: number, length: number, text: string, signLength = 2.6): Box[] {
  const sign: Banner = { plane: "y", at: y + 0.09, from: x + 0.1, to: x + 0.1 + signLength, z1: 0.12, z2: 0.62, color: COLORS.banner, text, textColor: COLORS.bannerText };
  return [
    { x, y, w: 2.8, d: 0.08, h: 0.72, color: "#dfeaff", sign },
    ...(length > 2.8 ? panels(x + 2.8, y, length - 2.8, "x", 0.08, { h: 0.72, color: GLASS, opacity: 0.4 }) : []),
  ];
}

const EXIT = { x: 3.0, w: 3.4 }; // 메인화면으로 나가는 문
const FRONT = FLOOR_SIZE - 0.1;
const RAIL = { h: 0.8, color: GLASS, opacity: 0.35 };

const FURNITURE: Box[] = [
  // 창가 화분
  plant(5.3, 0.25, 0, 0.75),
  plant(0.4, 14.9, 0, 0.8),

  // 안내 데스크(총괄 비서): 둥근 흰 카운터와 네온 띠
  arc(6.1, 6.1, 1.75, 1.1, -25, 140, { h: DESK_H, color: "#ffffff" }),
  arc(6.1, 6.1, 1.78, 1.68, -25, 140, { z: 0.3, h: 0.08, color: NEON, glow: true }),
  arc(6.1, 6.1, 1.78, 1.6, 15, 110, { z: DESK_H, h: 0.24, color: "#e4edfb" }),
  ...monitor(5.2, 7.2, "-y").map((box) => ({ ...box, depth: 14.2 + (box.z ?? 0) / 10 })),
  { ...plant(7.15, 5.85, DESK_H, 0.32), depth: 14.4 },
  ...chair(5.75, 5.4, "-y"),

  // 서울 CCTV 구역
  ...[7.4, 9.5, 11.6, 13.7].flatMap((x, i) => [
    ...desk(x, 2.0, 1.9, 0.95, "x"),
    ...monitor(x + 0.5, 2.72, "-y"),
    keyboard(x + 0.64, 2.15),
    ...chair(x + 0.6, 1.0, "-y"),
    prop(x + 1.6, 2.2, 0.16, 0.22, ["#f472b6", "#60a5fa", "#facc15", "#4ade80"][i]),
  ]),
  ...zoneFront(7.1, 3.7, 4.2, "서울 CCTV"),
  ...panels(12.9, 3.7, 3.0, "x", 0.08, { h: 0.72, color: GLASS, opacity: 0.4 }),

  // 운영·메일 구역
  ...[5.65, 7.45].flatMap((y, i) => [
    ...desk(1.45, y, 0.95, 1.75, "y"),
    ...monitor(2.18, y + 0.42, "-x"),
    keyboard(1.58, y + 0.56, false),
    ...chair(0.45, y + 0.55, "-x"),
    prop(1.65, y + 1.42, 0.18, 0.2, i === 0 ? "#fb923c" : "#a78bfa"),
  ]),

  // 머신러닝 구역: 마주 보는 책상 4개
  ...[1.0, 3.1].flatMap((x, i) => [
    ...desk(x, 10.8, 1.95, 0.95, "x"),
    ...monitor(x + 0.5, 11.55, "-y"),
    keyboard(x + 0.64, 10.95),
    ...chair(x + 0.6, 9.8, "-y"),
    ...desk(x, 11.75, 1.95, 0.95, "x"),
    ...monitor(x + 0.5, 11.85, "+y", i === 0 ? "#dbeafe" : "#1e293b"),
    keyboard(x + 0.64, 12.4),
    ...chair(x + 0.6, 13.05, "+y"),
    prop(x + 1.6, 11.0, 0.18, 0.24, ["#38bdf8", "#f97316"][i]),
  ]),
  ...zoneFront(0.7, 14.05, 4.9, "머신러닝"),
  ...panels(5.55, 9.6, 2.4, "y", 0.08, { h: 0.72, color: GLASS, opacity: 0.4 }),

  // 콘텐츠 구역
  ...[5.2, 7.3].flatMap((y, i) => [
    ...desk(11.9, y, 0.95, 1.9, "y"),
    ...monitor(12.63, y + 0.5, "-x"),
    keyboard(12.03, y + 0.64, false),
    ...chair(10.9, y + 0.6, "-x"),
    prop(12.1, y + 1.55, 0.18, 0.22, i === 0 ? "#f472b6" : "#c4b5fd"),
  ]),
  ...zoneFront(10.7, 9.5, 2.8, "콘텐츠", 1.7),

  // 여우 피규어 선반(제복 여우들과 화분)
  { x: 15.1, y: 4.6, w: 0.8, d: 3.9, h: 0.9, color: "#ffffff", decals: [{ plane: "x", at: 15.9, from: 4.6, to: 8.5, z1: 0.3, z2: 0.38, color: NEON, glow: true }] },
  { ...plant(15.2, 4.7, 0.9, 0.55), depth: 22.2 },
  foxFigure(15.27, 5.6, 0.9, 1.15, "police", 0.77, FIGURE_BASE, 22.3),
  foxFigure(15.27, 6.55, 0.9, 1.15, "captain", 0.67, FIGURE_BASE, 22.4),
  foxFigure(15.27, 7.5, 0.9, 1.05, "success", 0.77, FIGURE_BASE, 22.5),

  // 네온 받침 위의 인사하는 여우
  { x: 13.65, y: 10.0, w: 2.1, d: 2.1, h: 0.18, color: "#ffffff", round: true },
  { x: 13.7, y: 10.05, z: 0.18, w: 2.0, d: 2.0, h: 0.06, color: NEON, glow: true, round: true },
  { ...foxFigure(13.8, 10.15, 0.24, 2.7, "greeting", 0.79, { w: 1.8, h: 0.14, color: "#eaf2ff" }), depth: 25.8 },

  // 고객·신규 직원 구역
  ...[7.4, 9.5, 11.6, 13.7].flatMap((x, i) => [
    ...desk(x, 13.85, 1.9, 0.95, "x"),
    ...monitor(x + 0.5, 14.57, "-y"),
    keyboard(x + 0.64, 14.0),
    ...chair(x + 0.6, 12.85, "-y"),
    prop(x + 1.6, 14.05, 0.18, 0.24, ["#fda4af", "#93c5fd", "#fde68a", "#86efac"][i]),
  ]),
  ...zoneFront(7.3, 15.2, 8.4, "고객 · 직원"),

  // 앞쪽 유리 난간(나가는 문 자리는 비운다)
  ...panels(0, FRONT, EXIT.x, "x", 0.08, RAIL),
  ...panels(EXIT.x + EXIT.w, FRONT, FLOOR_SIZE - EXIT.x - EXIT.w, "x", 0.08, RAIL),
  ...panels(FRONT, 4.0, FLOOR_SIZE - 4.0, "y", 0.08, RAIL),
];

const EXIT_FRAME = "#dfe8f6";
const EXIT_DOOR: Box[] = [
  { x: EXIT.x - 0.2, y: FLOOR_SIZE, z: -0.4, w: EXIT.w + 0.4, d: 1.1, h: 0.36, color: "#d3dff2" },
  { x: EXIT.x + 0.3, y: FRONT, w: 0.75, d: 0.06, h: 1.9, color: GLASS, opacity: 0.4 },
  { x: EXIT.x + EXIT.w - 1.05, y: FRONT, w: 0.75, d: 0.06, h: 1.9, color: GLASS, opacity: 0.4 },
  { x: EXIT.x, y: FRONT - 0.15, w: 0.3, d: 0.4, h: 1.9, color: EXIT_FRAME, decals: [{ plane: "y", at: FRONT + 0.25, from: EXIT.x + 0.12, to: EXIT.x + 0.18, z1: 0, z2: 1.9, color: NEON, glow: true }] },
  { x: EXIT.x + EXIT.w - 0.3, y: FRONT - 0.15, w: 0.3, d: 0.4, h: 1.9, color: EXIT_FRAME, decals: [{ plane: "y", at: FRONT + 0.25, from: EXIT.x + EXIT.w - 0.18, to: EXIT.x + EXIT.w - 0.12, z1: 0, z2: 1.9, color: NEON, glow: true }] },
  {
    x: EXIT.x,
    y: FRONT - 0.15,
    z: 1.9,
    w: EXIT.w,
    d: 0.4,
    h: 0.75,
    color: EXIT_FRAME,
    sign: { plane: "y", at: FRONT + 0.27, from: EXIT.x + 0.15, to: EXIT.x + EXIT.w - 0.15, z1: 1.97, z2: 2.58, color: "#c9ecff", text: "← 메인화면으로 가기", textColor: "#17336b" },
  },
];

export const FIRST_FLOOR: OfficeFloor = {
  id: "1f",
  name: "제1 사무실",
  badge: "1F · 실무 / 오퍼레이션",
  ground: { color: "#e6ebf4", line: "#b9c6dc", side: "#a9bddf", plank: false },
  walls: [
    { x: -0.35, y: -0.35, w: 0.35, d: FLOOR_SIZE + 0.35, h: WALL_H, color: WALL },
    { x: 0, y: -0.35, w: FLOOR_SIZE, d: 0.35, h: WALL_H, color: WALL },
  ],
  wallDecals: [
    { plane: "x", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.14, color: TRIM },
    { plane: "y", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.14, color: TRIM },
    ...windowDecals("x", 9.6, 15.4, 3),
    ...windowDecals("y", 7.6, 15.6, 4),
  ],
  banners: [{ plane: "x", at: 0.02, from: 5.75, to: 9.2, z1: 1.65, z2: 2.4, color: COLORS.banner, text: "제1 사무실", mark: true, textColor: COLORS.bannerText }],
  patches: [
    { x: 7.1, y: 0, w: 8.9, d: 3.75, color: "#a9ccff" },
    { x: 0, y: 5.4, w: 2.8, d: 3.9, color: "#ffd6a3" },
    { x: 0.7, y: 9.6, w: 4.9, d: 4.5, color: "#c9bdf7" },
    { x: 10.7, y: 4.9, w: 2.9, d: 4.65, color: "#f7b9d4" },
    { x: 7.3, y: 12.6, w: 8.4, d: 2.65, color: "#a8e3cd" },
  ],
  rugs: [{ x: 8.9, y: 10.5, radius: 1.6, src: "/office/rug.webp" }],
  doors: [
    { id: "elevator", label: "엘리베이터로 2층 가기", boxes: elevator(0.1, 0.1, "y", "#8fa6cc", "2F ▲") },
    { id: "meeting", label: `${MEETING_ROOM_NAME} 들어가기`, boxes: roomDoor("x", 3.6, MEETING_ROOM_NAME, "인증된 팀원 전용") },
    { id: "agent", label: `${AGENT_ROOM_NAME} 들어가기`, boxes: roomDoor("y", 3.6, AGENT_ROOM_NAME, "누구나 이용") },
    { id: "home", label: "메인화면으로 가기", boxes: EXIT_DOOR, front: true },
  ],
  furniture: sortByDepth(FURNITURE),
  wanderSpots: [
    { x: 4.2, y: 4.2, z: 0 },
    { x: 8.9, y: 4.8, z: 0 },
    { x: 14.2, y: 6.4, z: 0 },
    { x: 8.9, y: 10.4, z: 0 },
    { x: 6.6, y: 12.6, z: 0 },
    { x: 4.6, y: 15.0, z: 0 },
    { x: 12.4, y: 11.4, z: 0 },
    { x: 9.4, y: 7.6, z: 0 },
  ],
};
