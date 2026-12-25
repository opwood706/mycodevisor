import { AGENT_ROOM_NAME, COLORS, agentDuty, agentTitle, plant, type Agent, type Banner, type Box, type Decal } from "@/lib/office-layout";
import { seatBox, type Seat } from "@/lib/meeting-layout";
import type { OfficeMember } from "@/lib/office";

// 에이전트실 배치. 제1 사무실 왼쪽 벽 문으로 들어오는 방으로, 2D(agent-room-2d)와 3D(agent-room-3d)가 같은 데이터를 그린다.
// 좌표는 사무실·회의실과 같다: x는 오른쪽, y는 앞쪽(3D의 z), z는 높이. 크기는 다목적 회의실과 같다.

export const ROOM = { w: 12, d: 9.6, wallH: 4.8 };
const TABLE_TOP = 0.78;
const TABLE = { x: 2.4, w: 7.2, d: 1.4 };
const ISLAND_Y = [2.6, 6.2];
const SEAT_X = [3.6, 6, 8.4];
const SEAT_GAP = 0.55; // 의자 중심에서 책상 가장자리까지

const WOOD = "#e3c99c";
const LEG = "#ecebe8";
const GLOW = "#a5b4fc";

// 자리에 앉은 직원. member는 이 직원을 고른 계정이다.
export type Occupant = { agent: Agent; seat: Seat; member: OfficeMember | undefined };

// 이름표: 고른 계정이 있으면 계정 이름 · 직원 이름, 없으면 직원 이름 · 담당 업무
export const occupantTitle = ({ agent, member }: Occupant) => (member ? `${member.display_name} · ${agentTitle(agent)}` : `${agentTitle(agent)} · ${agentDuty(agent)}`);

// ---- 자리 ----
// 순서가 자리 번호다. 개수는 백엔드 office_staff_interactors.py의 AGENT_ROOM_SEAT_COUNT와 같아야 한다.
// 책상 섬마다 안쪽 줄(카메라를 보고 앉음) 3자리, 앞쪽 줄(등을 보이고 앉음) 3자리다.
export const AGENT_ROOM_SEATS: Seat[] = ISLAND_Y.flatMap((y, island) => [
  ...SEAT_X.map((x, i) => ({ id: `${island}-back-${i}`, label: `${island + 1}번 섬 안쪽 ${i + 1}번 자리`, x, y: y - SEAT_GAP, facing: { x: 0, y: 1 } })),
  ...SEAT_X.map((x, i) => ({ id: `${island}-front-${i}`, label: `${island + 1}번 섬 앞쪽 ${i + 1}번 자리`, x, y: y + TABLE.d + SEAT_GAP, facing: { x: 0, y: -1 } })),
]);

// 사무실과 같은 회색 메시 의자(좌판 높이는 회의실 의자와 같다)
export function agentChair(seat: Seat): Box[] {
  return [
    seatBox(seat, 0, 0, 0.14, 0.14, { h: 0.32, color: COLORS.chairDark, round: true }),
    seatBox(seat, 0, 0, 0.66, 0.66, { z: 0.32, h: 0.1, color: COLORS.chair }),
    seatBox(seat, -0.32, 0, 0.09, 0.6, { z: 0.42, h: 0.75, color: COLORS.chair }),
  ];
}

// 자리마다 놓인 모니터와 키보드. 화면은 앉은 사람 쪽을 본다.
function workstation(seat: Seat): Box[] {
  const { facing } = seat;
  const z = TABLE_TOP + 0.12;
  const screen = seatBox(seat, 0.95, 0, 0.06, 0.86, { z, h: 0.55, color: COLORS.monitor });
  const plane = facing.x !== 0 ? "x" : "y";
  const back = facing.x + facing.y > 0; // 화면이 카메라 반대쪽(-y/-x)을 보면 2D에서는 그리지 않는다.
  const at = plane === "x" ? (back ? screen.x : screen.x + screen.w) : back ? screen.y : screen.y + screen.d;
  const from = plane === "x" ? screen.y : screen.x;
  screen.decals = [
    { plane, at, from: from + 0.05, to: from + 0.81, z1: z + 0.05, z2: z + 0.5, color: "#1e1b4b", glow: true, back },
    { plane, at, from: from + 0.12, to: from + 0.48, z1: z + 0.36, z2: z + 0.42, color: "#818cf8", glow: true, back },
    { plane, at, from: from + 0.12, to: from + 0.68, z1: z + 0.25, z2: z + 0.3, color: "#94a3b8", glow: true, back },
    { plane, at, from: from + 0.12, to: from + 0.56, z1: z + 0.14, z2: z + 0.19, color: "#4ade80", glow: true, back },
  ];
  return [
    seatBox(seat, 0.98, 0, 0.12, 0.14, { z: TABLE_TOP, h: 0.12, color: COLORS.monitor }),
    screen,
    seatBox(seat, 0.7, 0, 0.22, 0.62, { z: TABLE_TOP, h: 0.03, color: COLORS.keyboard }),
  ];
}

// ---- 공간 ----

export const SHELL: Box[] = [
  { x: -0.3, y: -0.3, w: 0.3, d: ROOM.d + 0.3, h: ROOM.wallH, color: COLORS.wall },
  { x: 0, y: -0.3, w: ROOM.w, d: 0.3, h: ROOM.wallH, color: COLORS.wall },
  { x: 0, y: 0, z: -0.3, w: ROOM.w, d: ROOM.d, h: 0.3, color: "#c9ccd3" },
];

const wall = (from: number, to: number, z1: number, z2: number, color: string, glow = false): Decal => ({ plane: "y", at: 0, from, to, z1, z2, color, glow });

// 뒤쪽 벽: 걸레받이와 에이전트 상태를 띄우는 큰 벽 화면
const DISPLAY = { from: 3.6, to: 8.4, z1: 1.3, z2: 3.1 };
export const BACK_WALL: Decal[] = [
  wall(0, ROOM.w, 0, 0.16, COLORS.wallTrim),
  { plane: "x", at: 0, from: 0, to: ROOM.d, z1: 0, z2: 0.16, color: COLORS.wallTrim },
  wall(DISPLAY.from - 0.08, DISPLAY.to + 0.08, DISPLAY.z1 - 0.08, DISPLAY.z2 + 0.08, "#30353c"),
  wall(DISPLAY.from, DISPLAY.to, DISPLAY.z1, DISPLAY.z2, "#1e1b4b", true),
  ...[0, 1, 2].flatMap((row) => {
    const z = DISPLAY.z2 - 0.45 - row * 0.5;
    return [
      wall(DISPLAY.from + 0.3, DISPLAY.from + 0.6, z, z + 0.3, ["#4ade80", "#facc15", "#38bdf8"][row], true),
      wall(DISPLAY.from + 0.8, DISPLAY.to - 0.9 - row * 0.6, z + 0.1, z + 0.2, "#c7d2fe", true),
    ];
  }),
];

export const SIGN: Banner = { plane: "y", at: 0, from: 4.4, to: 7.6, z1: 3.4, z2: 4.1, color: COLORS.banner, text: AGENT_ROOM_NAME, textColor: COLORS.bannerText };

// 왼쪽 벽 앞 서버 랙(불빛이 반짝이는 앞면)
const RACKS = [1.0, 2.4];
const rack = (y: number): Box => ({
  x: 0.05,
  y,
  w: 0.8,
  d: 1.1,
  h: 2.2,
  color: "#374151",
  decals: Array.from({ length: 8 }, (_, i) => ({ plane: "x" as const, at: 0.85, from: y + 0.12, to: y + 0.98, z1: 0.25 + i * 0.24, z2: 0.4 + i * 0.24, color: i % 3 === 0 ? "#4ade80" : "#1f2937", glow: i % 3 === 0 })),
});

// 책상 섬보다 뒤(BACK), 섬마다 [안쪽 줄 의자, 책상, 앞쪽 줄 의자], 앞(FRONT) 순서로 그리면 2D에서 앞뒤가 맞는다.
export const BACK_FURNITURE: Box[] = [...RACKS.map(rack), plant(10.9, 0.35, 0, 0.9)];

export type Island = { backSeats: Seat[]; frontSeats: Seat[]; table: Box[] };
export const ISLANDS: Island[] = ISLAND_Y.map((y, island) => {
  const seats = AGENT_ROOM_SEATS.slice(island * 6, island * 6 + 6);
  const onTable = seats.flatMap(workstation);
  return {
    backSeats: seats.slice(0, 3),
    frontSeats: seats.slice(3),
    table: [
      { x: TABLE.x, y, w: 0.08, d: TABLE.d, h: TABLE_TOP - 0.08, color: LEG },
      { x: TABLE.x + TABLE.w - 0.08, y, w: 0.08, d: TABLE.d, h: TABLE_TOP - 0.08, color: LEG },
      { x: TABLE.x, y, z: TABLE_TOP - 0.08, w: TABLE.w, d: TABLE.d, h: 0.08, color: WOOD },
      { x: TABLE.x + 0.3, y: y + TABLE.d / 2 - 0.015, z: TABLE_TOP, w: TABLE.w - 0.6, d: 0.03, h: 0.006, color: GLOW }, // 자리를 잇는 빛나는 선
      ...onTable.sort((a, b) => a.y + a.d / 2 - (b.y + b.d / 2) || (a.z ?? 0) - (b.z ?? 0)),
    ],
  };
});

export const FRONT_FURNITURE: Box[] = [plant(0.35, 8.65, 0, 0.75), plant(11.0, 8.6, 0, 0.8)];
