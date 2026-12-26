import type { Point, Seat } from "@/lib/meeting-layout";
import type { PathGrid } from "@/lib/path-grid";

// 회의실 직원이 의자로 걸어가 앉거나, 일어나거나, 누른 자리로 걸어가는 움직임(화면 연출 전용). 누가 어디 앉는지는 백엔드가 정한다.
// office-motion처럼 프레임마다 바뀌는 위치는 이 모듈의 스냅샷에 두고 화면이 useFrame에서 읽는다.

export type MeetingPose = { position: Point; heading: Point; moving: boolean; seated: boolean };
export type MeetingPoses = Record<string, MeetingPose>; // 직원 id별
export type MeetingPlace = { at: Point; seat: Seat | null }; // 서는 자리와 앉을 의자(있으면 의자가 먼저다)
type Walker = MeetingPlace & { pose: MeetingPose; path: Point[] };

const SPEED = 1.9; // 초당 바닥 칸 수
const MAX_DT = 0.1;
const EMPTY: MeetingPoses = {};

// 의자 등받이를 뚫지 않도록 의자 옆으로 드나든다.
const STEP_ASIDE = 0.75;
const besideSeat = ({ x, y, facing }: Seat): Point => ({ x: x + Math.abs(facing.y) * STEP_ASIDE, y: y + Math.abs(facing.x) * STEP_ASIDE });

// 지금 자리에서 다음 자리까지의 경유지. 의자로 갈 때 마지막 경유지는 의자다.
function walkPath({ pose: { position }, seat }: Walker, to: MeetingPlace, grid: PathGrid): Point[] {
  const leaving = seat && Math.hypot(seat.x - position.x, seat.y - position.y) < STEP_ASIDE ? [besideSeat(seat)] : [];
  const path = [...leaving, ...grid.path(leaving[0] ?? position, to.seat ? besideSeat(to.seat) : to.at)];
  return to.seat ? [...path, { x: to.seat.x, y: to.seat.y }] : path;
}

let walkers = new Map<string, Walker>();
let poses = EMPTY;
const listeners = new Set<() => void>();
let frame = 0;
let lastTime = 0;

function publish() {
  poses = Object.fromEntries([...walkers].map(([id, walker]) => [id, walker.pose]));
  listeners.forEach((notify) => notify());
}

function place({ at, seat }: MeetingPlace): Walker {
  const pose = seat ? { position: { x: seat.x, y: seat.y }, heading: seat.facing, moving: false, seated: true } : { position: at, heading: { x: 0, y: 1 }, moving: false, seated: false };
  return { at, seat, pose, path: [] };
}

// 참석자가 있어야 할 곳을 알려 준다. 처음 보이는 사람은 그 자리에 두고, 자리가 바뀐 사람은 가구를 피해 걸어가게 한다.
export function syncMeeting(places: Record<string, MeetingPlace>, grid: PathGrid) {
  walkers = new Map(
    Object.entries(places).map(([id, next]) => {
      const walker = walkers.get(id);
      if (!walker) return [id, place(next)];
      const from = walker.seat ?? walker.at;
      const to = next.seat ?? next.at;
      if (from.x === to.x && from.y === to.y) return [id, { ...walker, ...next }];
      return [id, { ...next, pose: { ...walker.pose, seated: false }, path: walkPath(walker, next, grid) }];
    }),
  );
  publish();
}

// 회의실 화면을 나갈 때 부른다. 다시 들어오면 모두 제자리에서 시작한다.
export function clearMeeting() {
  walkers = new Map();
  publish();
}

function advance(current: Walker, dt: number): Walker {
  let { position, heading } = current.pose;
  const path = [...current.path];
  let budget = SPEED * dt;
  while (budget > 0 && path.length > 0) {
    const dx = path[0].x - position.x;
    const dy = path[0].y - position.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1e-6) heading = { x: dx / distance, y: dy / distance };
    if (distance <= budget) {
      position = path[0];
      path.shift();
    } else {
      position = { x: position.x + (dx * budget) / distance, y: position.y + (dy * budget) / distance };
    }
    budget -= distance;
  }
  // 의자 바로 옆에 닿으면 테이블 쪽으로 돌아 의자로 옮겨 앉는다. 돌아와 서면 앞을 본다.
  const seat = path.length <= 1 ? current.seat : null;
  if (seat) heading = seat.facing;
  else if (path.length === 0) heading = { x: 0, y: 1 };
  return { ...current, path, pose: { position, heading, moving: !seat && path.length > 0, seated: seat !== null } };
}

function tick(time: number) {
  const dt = lastTime === 0 ? 0 : Math.min(MAX_DT, (time - lastTime) / 1000);
  lastTime = time;
  if ([...walkers.values()].some((walker) => walker.path.length > 0)) {
    walkers = new Map([...walkers].map(([id, walker]) => [id, walker.path.length > 0 ? advance(walker, dt) : walker]));
    publish();
  }
  frame = requestAnimationFrame(tick);
}

// 구독하는 동안 프레임 루프가 돈다. 3D 화면은 읽기만 하므로 회의실 화면이 늘 구독한다.
export function subscribeMeeting(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    lastTime = 0;
    frame = requestAnimationFrame(tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) cancelAnimationFrame(frame);
  };
}

export const getMeetingPoses = () => poses;
