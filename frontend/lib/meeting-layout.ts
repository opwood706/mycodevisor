// 제1회의실 정보. 방 모양은 public/office/room-1의 3D 파일이고, 여기에는 자리·스크린·걷는 길이 있다.
// 좌표는 사무실과 같다: x는 오른쪽, y는 앞쪽(3D의 z). 높이는 3D 월드 단위다.

export type Point = { x: number; y: number };
export type Seat = { id: string; label: string; x: number; y: number; facing: Point };

export const ROOM = { w: 12, d: 9.6 };

// ---- 의자와 자리 ----
// id는 백엔드 office_schema.py의 MeetingSeatId와 같아야 한다.

const SIDE_X = [4.2, 6, 7.8];
export const SEATS: Seat[] = [
  ...SIDE_X.map((x, i) => ({ id: `back-${i + 1}`, label: `안쪽 ${i + 1}번 자리`, x, y: 3.05, facing: { x: 0, y: 1 } })),
  { id: "head", label: "스크린 맞은편 상석", x: 9.4, y: 4.7, facing: { x: -1, y: 0 } },
  ...SIDE_X.map((x, i) => ({ id: `front-${i + 1}`, label: `앞쪽 ${i + 1}번 자리`, x, y: 6.35, facing: { x: 0, y: -1 } })),
];

// 왼쪽 벽의 대형 스크린과 천장 레일에 매단 빔프로젝터 렌즈. 스크린 틀과 프로젝터는 3D 파일에 있다.
export const SCREEN = { from: 2.2, to: 7.2, z1: 0.5625, z2: 3.375 };
export const SCREEN_X = 0.07; // 스크린 면(테두리보다 살짝 앞)
export const REFLECTION_DEPTH = 2.4; // 바닥에 비치는 길이
export const LENS = { x: 6.02, y: 4.7, z: 3.17 };

// 서는 자리. 사무실 직원은 최대 25명(기본 18명 + 추가 7명)이다. 모두 통로(AISLE) 바깥이라 가구와 겹치지 않는다.
export const SPOTS: Point[] = [
  ...[6, 4.6, 7.4, 3.2, 8.8].map((x) => ({ x, y: 1.4 })),
  ...[3.4, 4.8, 6.2, 7.6].map((y) => ({ x: 11.2, y })),
  ...[6, 4.6, 7.4, 3.2, 8.8, 1.8, 10.2].map((x) => ({ x, y: 8.2 })),
  { x: 10.2, y: 1.4 },
  ...[5.3, 6.7, 3.9, 8.1, 2.5, 9.5, 10.9].map((x) => ({ x, y: 9.1 })),
  { x: 1.5, y: 7.4 },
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
