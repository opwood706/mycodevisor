import {
  COLORS,
  DESK_H,
  FLOOR_SIZE,
  NEON,
  arc,
  chair,
  desk,
  elevator,
  foxFigure,
  frame,
  keyboard,
  monitor,
  panels,
  plant,
  sortByDepth,
  type Banner,
  type Box,
  type Decal,
  type OfficeFloor,
} from "@/lib/office-layout";

// 2층 제2 사무실(R&D LOUNGE, 전략/연구): LLM 임원과 매니저의 지정 자리, 총괄 비서가 있다. 남색 벽, 원목, 금색 테두리로 꾸민다.

const NAVY = "#22345f";
const NAVY_DARK = "#182748";
const GOLD = "#c9a262";
const WALNUT = { top: "#8a5a3c", leg: "#6b4229" };
const LEATHER = "#c27541";
const SOFA = "#2f4d8f";
const SEAT = "#3b568f";
const SCREEN = "#7cc6ff";
const WALL_H = 3.2;

// 벽 조명이 달린 원목 기둥
function pillar(plane: "x" | "y", from: number): Box {
  const [w, t] = [0.75, 0.12];
  const lamp: Decal = { plane, at: t, from: from + 0.28, to: from + 0.47, z1: 1.6, z2: 2.25, color: "#ffdf9e", glow: true };
  const decals = [lamp];
  return plane === "x" ? { x: 0, y: from, w: t, d: w, h: WALL_H, color: WALNUT.top, decals } : { x: from, y: 0, w, d: t, h: WALL_H, color: WALNUT.top, decals };
}

// 금색 테두리 유리 칸막이: 남색 하단 + 유리 + 금색 윗선
function partition(x: number, y: number, length: number, along: "x" | "y", text?: string): Box[] {
  const t = 0.1;
  const base = { h: 0.7, color: NAVY };
  // 이름표가 붙는 칸은 나누지 않고 길게 둔다(옆 칸이 글자를 가리지 않게).
  const named = Math.min(length, 3.0);
  const sign: Banner | undefined = text ? { plane: "y", at: y + t + 0.01, from: x + 0.12, to: x + named - 0.12, z1: 0.1, z2: 0.6, color: NAVY_DARK, text, textColor: "#f0d9a8" } : undefined;
  const lower: Box[] = sign
    ? [{ x, y, w: named, d: t, ...base, sign }, ...(length > named ? panels(x + named, y, length - named, "x", t, base) : [])]
    : panels(x, y, length, along, t, base);
  return [
    ...lower,
    ...panels(x, y, length, along, t, { z: 0.7, h: 0.5, color: "#cfe6ff", opacity: 0.28 }),
    ...panels(x, y, length, along, t, { z: 1.2, h: 0.07, color: GOLD }),
  ];
}

// 소파: 등받이가 back 쪽에 있다. 앉는 사람이 있어 직원이 지나갈 수 있는 가구로 둔다.
function sofa(x: number, y: number, w: number, d: number, back: "-x" | "+x" | "-y" | "+y", color: string, pillow: string): Box[] {
  const t = 0.24;
  const alongX = back === "-y" || back === "+y";
  const rest: Box = {
    x: back === "+x" ? x + w - t : x,
    y: back === "+y" ? y + d - t : y,
    w: alongX ? w : t,
    d: alongX ? t : d,
    h: 1.05,
    color,
    walkable: true,
  };
  const arms: Box[] = alongX
    ? [{ x, y, w: 0.2, d, h: 0.72, color, walkable: true }, { x: x + w - 0.2, y, w: 0.2, d, h: 0.72, color, walkable: true }]
    : [{ x, y, w, d: 0.2, h: 0.72, color, walkable: true }, { x, y: y + d - 0.2, w, d: 0.2, h: 0.72, color, walkable: true }];
  const cushion: Box = alongX
    ? { x: x + 0.25, y: back === "-y" ? y + t : y + d - t - 0.16, z: 0.5, w: 0.42, d: 0.16, h: 0.4, color: pillow, walkable: true }
    : { x: back === "-x" ? x + t : x + w - t - 0.16, y: y + 0.25, z: 0.5, w: 0.16, d: 0.42, h: 0.4, color: pillow, walkable: true };
  return [{ x, y, w, d, h: 0.5, color, walkable: true }, rest, ...arms, cushion];
}

// 협탁 위 스탠드
function lamp(x: number, y: number): Box[] {
  return [
    { x, y, w: 0.6, d: 0.6, h: 0.55, color: WALNUT.top, round: true },
    { x: x + 0.24, y: y + 0.24, z: 0.55, w: 0.12, d: 0.12, h: 0.3, color: GOLD, round: true },
    { x: x + 0.12, y: y + 0.12, z: 0.85, w: 0.36, d: 0.36, h: 0.32, color: "#fff0cc", round: true, glow: true },
  ];
}

function coffeeTable(x: number, y: number, w: number, d: number): Box[] {
  return [...desk(x, y, w, d, "x", WALNUT).map((box) => ({ ...box, z: box.z ? 0.42 : 0, h: box.z ? box.h : 0.42 })), { x: x + w / 2 - 0.12, y: y + d / 2 - 0.12, z: 0.5, w: 0.24, d: 0.24, h: 0.16, color: "#ffffff", round: true }];
}

// 원목 책상: 모니터 두 대. facing은 앉은 사람이 보는 쪽이다.
function workDesk(x: number, y: number, facing: "+y" | "-y"): Box[] {
  const w = 2.0;
  const away = facing === "+y";
  return [
    ...desk(x, y, w, 0.95, "x", WALNUT),
    ...monitor(x + 0.08, away ? y + 0.75 : y + 0.1, away ? "-y" : "+y", SCREEN),
    ...monitor(x + 1.02, away ? y + 0.75 : y + 0.1, away ? "-y" : "+y", SCREEN),
    keyboard(x + 0.69, away ? y + 0.15 : y + 0.55),
    ...chair(x + 0.65, away ? y - 1.0 : y + 1.25, away ? "-y" : "+y", SEAT),
  ];
}

const FURNITURE: Box[] = [
  pillar("x", 8.0),
  pillar("y", 5.0),
  pillar("y", 10.9),

  // 디자인·SNS 구역: 제미나이, 뮤즈
  ...workDesk(1.05, 2.0, "+y"),
  ...workDesk(3.15, 2.0, "+y"),
  plant(5.75, 0.2, 0, 0.6),
  ...partition(1.0, 3.6, 4.4, "x", "디자인 · SNS"),

  // 주식·경제·뉴스 구역: 픽클 에이닷올과 빈 책상
  ...workDesk(6.75, 2.0, "+y"),
  ...workDesk(8.85, 2.0, "+y"),
  ...partition(6.7, 3.6, 3.0, "x", "주식·경제·뉴스"),
  ...partition(11.25, 0.2, 3.4, "y"),

  // 전략 회의 라운지
  ...sofa(11.6, 1.1, 0.95, 2.6, "-x", SOFA, LEATHER),
  ...sofa(12.9, 4.1, 2.3, 0.95, "+y", LEATHER, SOFA),
  ...sofa(14.95, 1.1, 0.95, 2.6, "+x", SOFA, LEATHER),
  ...coffeeTable(13.05, 1.9, 1.4, 1.0),
  ...lamp(15.3, 4.3),
  plant(11.55, 0.2, 0, 0.7),
  plant(15.15, 0.2, 0, 0.7),

  // 총괄 비서: 둥근 데스크와 파노라마 화면
  arc(7.6, 7.4, 1.95, 1.3, -25, 125, { h: DESK_H, color: "#f3f6fc" }),
  arc(7.6, 7.4, 1.98, 1.88, -25, 125, { z: 0.28, h: 0.08, color: NEON, glow: true }),
  arc(7.6, 7.4, 1.95, 1.6, 140, 320, { h: 0.9, color: NAVY }),
  ...Array.from({ length: 6 }, (_, i) => arc(7.6, 7.4, 1.92, 1.82, 141 + i * 30, 168 + i * 30, { z: 0.95, h: 0.85, color: i % 2 === 0 ? "#5fb4f5" : "#8fd4ff", glow: true })),
  ...monitor(6.95, 8.75, "-y").map((box) => ({ ...box, depth: 17.2 + (box.z ?? 0) / 10 })),
  ...chair(7.25, 6.7, "-y", SEAT),

  // 여우 홀로그램 발판
  { ...foxFigure(10.15, 5.75, 0, 2.5, "greeting", 0.79, { w: 1.2, h: 0.1, color: NEON }), glow: true },

  // 개발 라운지: 클로드 코드, 클로드 듀엣
  ...sofa(0.45, 10.1, 0.95, 2.6, "-x", SOFA, LEATHER),
  ...sofa(2.1, 9.15, 2.4, 0.95, "-y", LEATHER, SOFA),
  ...sofa(2.0, 13.6, 2.6, 0.95, "+y", SOFA, LEATHER),
  ...coffeeTable(2.45, 11.4, 1.7, 1.1),
  { x: 2.65, y: 11.6, z: 0.5, w: 0.5, d: 0.36, h: 0.04, color: "#cfd8e8" },
  ...lamp(0.65, 9.3),
  ...lamp(0.7, 13.0),
  plant(0.4, 14.8, 0, 0.75),
  ...partition(5.2, 9.3, 3.6, "y"),
  ...partition(1.6, 15.1, 3.7, "x", "개발 라운지"),

  // 코드 검토 구역: 코덱스와 마주 보는 빈자리
  ...workDesk(6.75, 11.8, "+y"),
  ...workDesk(6.75, 12.75, "-y"),
  ...partition(6.3, 15.1, 3.1, "x", "코드 검토"),
  plant(10.0, 15.0, 0, 0.6),

  // 매니저 구역: 타이타닉, 페르소나
  ...workDesk(12.7, 7.5, "-y"),
  ...partition(11.5, 10.1, 4.4, "x", "타이타닉 매니저"),
  ...partition(11.4, 7.0, 3.1, "y"),
  ...workDesk(12.7, 12.4, "-y"),
  ...partition(11.5, 15.1, 4.4, "x", "페르소나 매니저"),
  ...partition(11.4, 12.0, 3.1, "y"),
  plant(15.1, 6.7, 0, 0.6),
  plant(15.1, 11.6, 0, 0.6),
];

const STRATEGY_BOARD: Decal = { plane: "y", at: 0.03, from: 12.2, to: 15.2, z1: 1.15, z2: 2.85, color: NAVY_DARK, src: "/office/strategy-board.webp" };

export const SECOND_FLOOR: OfficeFloor = {
  id: "2f",
  name: "제2 사무실",
  badge: "2F · 전략 / 연구",
  ground: { color: "#a9744f", line: "#7d5035", side: NAVY, plank: true },
  walls: [
    { x: -0.35, y: -0.35, w: 0.35, d: FLOOR_SIZE + 0.35, h: WALL_H, color: NAVY },
    { x: 0, y: -0.35, w: FLOOR_SIZE, d: 0.35, h: WALL_H, color: NAVY },
  ],
  wallDecals: [
    { plane: "x", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.14, color: GOLD },
    { plane: "y", at: 0.005, from: 0, to: FLOOR_SIZE, z1: 0, z2: 0.14, color: GOLD },
    ...frame("x", 0.4, 4.4, 0.5, 2.9, GOLD),
    ...frame("x", 9.1, 12.2, 0.5, 2.9, GOLD),
    ...frame("x", 12.5, 15.6, 0.5, 2.9, GOLD),
    ...frame("y", 6.0, 10.7, 0.5, 2.9, GOLD),
    { plane: "y", at: 0.008, from: 0.7, to: 4.7, z1: 0.65, z2: 2.9, color: "#6c7fa8" },
    { plane: "y", at: 0.012, from: 0.8, to: 4.6, z1: 0.75, z2: 2.8, color: COLORS.screen, src: "/office/window-view.webp" },
    ...[1.75, 2.7, 3.65].map((x): Decal => ({ plane: "y", at: 0.014, from: x - 0.04, to: x + 0.04, z1: 0.75, z2: 2.8, color: "#6c7fa8" })),
    { ...STRATEGY_BOARD, at: 0.02, from: STRATEGY_BOARD.from - 0.08, to: STRATEGY_BOARD.to + 0.08, z1: STRATEGY_BOARD.z1 - 0.08, z2: STRATEGY_BOARD.z2 + 0.08, color: GOLD, src: undefined },
    STRATEGY_BOARD,
  ],
  banners: [{ plane: "y", at: 0.02, from: 6.2, to: 10.5, z1: 1.75, z2: 2.7, color: NAVY_DARK, text: "제2 사무실", sub: "R&D LOUNGE", textColor: "#f0d9a8" }],
  patches: [
    { x: 0.9, y: 0.6, w: 4.6, d: 3.0, color: "#31497f" },
    { x: 11.6, y: 0.9, w: 4.2, d: 4.2, color: "#e4dccd" },
    { x: 1.2, y: 9.9, w: 3.8, d: 4.1, color: "#e4dccd" },
    { x: 6.0, y: 10.5, w: 3.7, d: 4.5, color: "#31497f" },
    { x: 11.5, y: 6.4, w: 4.5, d: 3.7, color: "#2b4174" },
    { x: 11.5, y: 11.3, w: 4.5, d: 3.8, color: "#2b4174" },
  ],
  rugs: [{ x: 10.75, y: 6.35, radius: 1.15, src: "/office/fox-pad.webp" }],
  doors: [{ id: "elevator", label: "엘리베이터로 1층 가기", boxes: elevator(0.1, 5.0, "x", "#7f8ba6", "1F ▼") }],
  furniture: sortByDepth(FURNITURE),
  wanderSpots: [
    { x: 3.6, y: 6.4, z: 0 },
    { x: 5.8, y: 5.2, z: 0 },
    { x: 10.4, y: 5.2, z: 0 },
    { x: 13.7, y: 3.4, z: 0 },
    { x: 10.4, y: 9.6, z: 0 },
    { x: 10.4, y: 12.4, z: 0 },
    { x: 5.8, y: 14.2, z: 0 },
    { x: 3.4, y: 13.0, z: 0 },
  ],
};
