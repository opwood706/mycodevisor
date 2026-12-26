import { agentDuty, agentTitle, type Agent } from "@/lib/office-layout";
import { ROOM, WALL_COLLIDERS, chairCollider, type Point, type Seat } from "@/lib/meeting-layout";
import type { OfficeMember } from "@/lib/office";
import { createPathGrid } from "@/lib/path-grid";

// 제2회의실(백엔드의 agent_room) 정보. 방 모양은 public/office/room-2의 3D 파일이고, 여기에는 자리가 있다.
// 좌표는 사무실·제1회의실과 같다.

const TABLE_DEPTH = 1.4;
const ISLAND_Y = [2.6, 6.2];
const SEAT_X = [3.6, 6, 8.4];
const SEAT_GAP = 0.55; // 의자 중심에서 책상 가장자리까지

// 이 방에 있는 직원. seat가 있으면 그 자리에 앉고, 없으면 at에 선다. member는 이 직원을 고른 계정이다.
export type Occupant = { agent: Agent; seat: Seat | null; at: Point; member: OfficeMember | undefined };

// 이름표: 고른 계정이 있으면 계정 이름 · 직원 이름, 없으면 직원 이름 · 담당 업무
export const occupantTitle = ({ agent, member }: Occupant) => (member ? `${member.display_name} · ${agentTitle(agent)}` : `${agentTitle(agent)} · ${agentDuty(agent)}`);

// ---- 자리 ----
// 순서가 자리 번호다. 개수는 백엔드 office_staff_interactors.py의 AGENT_ROOM_SEAT_COUNT와 같아야 한다.
// 책상 섬마다 안쪽 줄(카메라를 보고 앉음) 3자리, 앞쪽 줄(등을 보이고 앉음) 3자리다.
export const AGENT_ROOM_SEATS: Seat[] = ISLAND_Y.flatMap((y, island) => [
  ...SEAT_X.map((x, i) => ({ id: `${island}-back-${i}`, label: `${island + 1}번 섬 안쪽 ${i + 1}번 자리`, x, y: y - SEAT_GAP, facing: { x: 0, y: 1 } })),
  ...SEAT_X.map((x, i) => ({ id: `${island}-front-${i}`, label: `${island + 1}번 섬 앞쪽 ${i + 1}번 자리`, x, y: y + TABLE_DEPTH + SEAT_GAP, facing: { x: 0, y: -1 } })),
]);

// 자리 없이 들어온 이용자의 직원이 서는 자리. 직원이 더 많으면 앞에서부터 다시 쓴다.
export const AGENT_ROOM_SPOTS: Point[] = [
  ...[6, 4.8, 7.2, 3.6, 8.4, 2.4, 9.6].map((x) => ({ x, y: 9.1 })),
  ...[2.6, 4, 5.4, 6.8, 8.1].map((y) => ({ x: 10.9, y })),
  ...[2.4, 3.8, 5.4, 6.8].map((y) => ({ x: 1.3, y })),
  ...[4.2, 5.4, 6.6, 7.8].map((x) => ({ x, y: 1.1 })),
];

// 지나갈 수 없는 가구 자리. tools/office-3d/rooms.py의 제2회의실과 같아야 한다.
export const AGENT_ROOM_GRID = createPathGrid(
  ROOM.w,
  ROOM.d,
  [
    ...WALL_COLLIDERS,
    ...ISLAND_Y.map((y) => [2.4, y, 7.2, TABLE_DEPTH]),
    ...AGENT_ROOM_SEATS.map(chairCollider),
    [0.9, 0, 2.1, 0.5], // 책장
    [8.92, 0, 2.06, 0.62], // 커피 바
    [0.43, 8.13, 1.24, 1.24], // 여우 받침대
    [0.25, 4.15, 0.6, 0.6], // 화분
    [11.15, 0.25, 0.6, 0.6],
    [11.1, 8.75, 0.6, 0.6],
  ],
  AGENT_ROOM_SPOTS[0],
);
