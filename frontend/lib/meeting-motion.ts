import { useSyncExternalStore } from "react";
import { SEATS, walkPath, type Point } from "@/lib/meeting-layout";

// 회의실 참석자가 의자로 걸어가 앉거나 일어나 돌아오는 움직임(화면 연출 전용). 누가 어디 앉는지는 백엔드가 정한다.
// office-motion처럼 프레임마다 바뀌는 위치는 이 모듈의 스냅샷에 두고, 2D는 구독하고 3D는 useFrame에서 읽는다.

export type MeetingPose = { position: Point; heading: Point; moving: boolean; seated: boolean };
export type MeetingPoses = Record<string, MeetingPose>; // 직원 id별
type Place = { spot: Point; seatId: string | null }; // 서는 자리와 앉은 의자
type Walker = Place & { pose: MeetingPose; path: Point[] };

const SPEED = 1.9; // 초당 바닥 칸 수
const MAX_DT = 0.1;
const EMPTY: MeetingPoses = {};

const seatOf = (seatId: string | null) => SEATS.find((seat) => seat.id === seatId);

let walkers = new Map<string, Walker>();
let poses = EMPTY;
const listeners = new Set<() => void>();
let frame = 0;
let lastTime = 0;

function publish() {
  poses = Object.fromEntries([...walkers].map(([id, walker]) => [id, walker.pose]));
  listeners.forEach((notify) => notify());
}

function place({ spot, seatId }: Place): Walker {
  const seat = seatOf(seatId);
  const pose = seat ? { position: { x: seat.x, y: seat.y }, heading: seat.facing, moving: false, seated: true } : { position: spot, heading: { x: 0, y: 1 }, moving: false, seated: false };
  return { spot, seatId, pose, path: [] };
}

// 참석자가 있어야 할 곳을 알려 준다. 처음 보이는 사람은 그 자리에 두고, 자리가 바뀐 사람은 걸어가게 한다.
export function syncMeeting(places: Record<string, Place>) {
  walkers = new Map(
    Object.entries(places).map(([id, next]) => {
      const walker = walkers.get(id);
      if (!walker) return [id, place(next)];
      const moved = walker.seatId !== next.seatId || (next.seatId === null && walker.spot !== next.spot);
      if (!moved) return [id, { ...walker, spot: next.spot }];
      return [id, { ...next, pose: { ...walker.pose, seated: false }, path: walkPath(walker.pose.position, seatOf(next.seatId) ?? next.spot) }];
    }),
  );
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
  const seat = path.length <= 1 ? seatOf(current.seatId) : undefined;
  if (seat) heading = seat.facing;
  else if (path.length === 0) heading = { x: 0, y: 1 };
  return { ...current, path, pose: { position, heading, moving: !seat && path.length > 0, seated: seat !== undefined } };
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

// 구독하는 동안 프레임 루프가 돈다. 3D 뷰는 구독하지 않고 읽기만 하므로 회의실 화면이 늘 구독한다.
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

// 프레임마다 다시 그린다(2D용).
export const useMeetingPoses = () => useSyncExternalStore(subscribeMeeting, getMeetingPoses, () => EMPTY);
