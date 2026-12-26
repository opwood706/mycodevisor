// 제1회의실 정보. 방 모양은 public/office/room-1의 3D 파일이고, 여기에는 자리·스크린·걷는 길이 있다.
// 좌표는 사무실과 같다: x는 오른쪽, y는 앞쪽(3D의 z). 높이는 3D 월드 단위다.

import { createPathGrid } from "@/lib/path-grid";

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

// 서는 자리. 직원이 더 많으면 앞에서부터 다시 쓴다. 가구와 겹치지 않는다.
export const SPOTS: Point[] = [
  ...[6, 4.6, 7.4, 3.2, 8.8].map((x) => ({ x, y: 1.4 })),
  ...[3.4, 4.8, 6.2, 7.6].map((y) => ({ x: 11.2, y })),
  ...[6, 4.6, 7.4, 3.2, 8.8, 1.8, 10.2].map((x) => ({ x, y: 8.2 })),
  { x: 10.2, y: 1.4 },
  ...[5.3, 6.7, 3.9, 8.1, 2.5, 9.5, 10.9].map((x) => ({ x, y: 9.1 })),
  { x: 1.5, y: 7.4 },
];

// ---- 걷는 길 ----

// 의자가 차지하는 자리. 더 넓히면 제2회의실의 두 책상 섬 사이 통로가 막힌다.
export const chairCollider = ({ x, y }: Seat) => [x - 0.24, y - 0.24, 0.48, 0.48];
// 두 회의실의 왼쪽 벽과 안쪽 벽. 벽에 몸이 묻히지 않게 한 칸 띄운다.
export const WALL_COLLIDERS = [[0, 0, 0.1, ROOM.d], [0, 0, ROOM.w, 0.1]];

// 지나갈 수 없는 가구 자리. tools/office-3d/rooms.py의 제1회의실과 같아야 한다.
export const MEETING_GRID = createPathGrid(
  ROOM.w,
  ROOM.d,
  [
    ...WALL_COLLIDERS,
    [3.2, 3.6, 5.6, 2.2], // 회의 탁자
    [4.57, 0, 2.86, 0.65], // 안쪽 벽 수납장
    [0.35, 0.35, 0.55, 0.6], // 화분
    [11.1, 0.3, 0.6, 0.6],
    [0.25, 8.75, 0.6, 0.6],
    ...SEATS.map(chairCollider),
  ],
  SPOTS[0],
);
