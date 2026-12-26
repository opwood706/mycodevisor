import { useSyncExternalStore } from "react";
import { FLOORS } from "@/lib/office-floors";
import { createPathGrid } from "@/lib/path-grid";
import { AGENTS, FLOOR_SIZE, STAIR_BOTTOM, STAIR_TOP, agentSpot, agentsOnFloor, type Agent, type FloorId, type Point3 } from "@/lib/office-layout";
import type { OfficeAgentState } from "@/lib/office";

// 사무실 직원 이동 시뮬레이션(화면 연출 전용, 백엔드와 무관).
// 백엔드 상태가 정한 장소(자리·메일·학습)를 따르고, 대기 중에는 가끔 사무실을 산책하고 돌아온다.
// 이용자가 오른쪽 클릭으로 옮긴 직원은 업무·산책 대신 그 자리에 머문다.
// 지금 보는 층의 가구를 피해 통로를 찾는다(path-grid). 덱(2층)은 계단으로 오르내린다.
// 위치는 프레임마다 바뀌므로 Zustand 대신 이 모듈의 스냅샷을 구독한다(2D는 리렌더, 3D는 useFrame에서 직접 읽기).

export type AgentPose = {
  position: Point3;
  heading: { x: number; y: number }; // 마지막 이동 방향(바닥 좌표, 단위 벡터)
  moving: boolean;
  path: Point3[]; // 남은 경유지
  errand: boolean; // 산책 중(가는 길·돌아오는 길)이면 true
};
export type MotionSnapshot = Record<string, AgentPose>;

const SPEED = 1.5; // 초당 바닥 칸 수
const MAX_DT = 0.1;
const REST_MS: [number, number] = [15000, 40000]; // 자리에서 일하는 시간(참조 이미지처럼 대부분 자리를 지킨다)
const FIRST_REST_MS: [number, number] = [4000, 25000];
const DWELL_MS: [number, number] = [3000, 8000];
const COWORKER_OFFSET = { x: 0.7, y: 0.4 };

// ---- 격자와 길찾기 ----

const gridOf = (floor: FloorId) => createPathGrid(FLOOR_SIZE, FLOOR_SIZE, FLOORS[floor].colliders, FLOORS[floor].wanderSpots[0]);
let currentFloor: FloorId = "1f";
let grid = gridOf(currentFloor);

const groundPath = (from: Point3, to: Point3): Point3[] => grid.path(from, to).map((point) => ({ ...point, z: 0 }));

// 누른 바닥에서 가장 가까운, 걸어갈 수 있는 지점
export const nearestOpenPoint = (point: { x: number; y: number }) => grid.nearestOpen(point);

// 덱(2층)이 끼면 계단 위·아래를 경유한다.
function plan(from: Point3, to: Point3): Point3[] {
  const fromDeck = from.z > 0.5;
  const toDeck = to.z > 0.5;
  if (fromDeck && toDeck) return [to];
  const head = fromDeck ? [STAIR_TOP, STAIR_BOTTOM] : [];
  const ground = groundPath(fromDeck ? STAIR_BOTTOM : from, toDeck ? STAIR_BOTTOM : to);
  return [...head, ...ground, ...(toDeck ? [STAIR_TOP, to] : [])];
}

// ---- 직원별 행동 ----

type Mode = "anchor" | "rest" | "wander" | "dwell";
type Runtime = { agent: Agent; pose: AgentPose; mode: Mode; goal: Point3; until: number };

const randomBetween = ([min, max]: [number, number]) => min + Math.random() * (max - min);
const samePoint = (a: Point3, b: Point3) => a.x === b.x && a.y === b.y && a.z === b.z;

function initialPose(agent: Agent): AgentPose {
  return { position: agent.home, heading: { x: 1, y: 0 }, moving: false, path: [], errand: false };
}

const createRuntime = (agent: Agent): Runtime => ({ agent, pose: initialPose(agent), mode: "rest", goal: agent.home, until: 0 });
let runtimes: Runtime[] = agentsOnFloor(AGENTS, currentFloor).map(createRuntime);
const INITIAL_SNAPSHOT: MotionSnapshot = Object.fromEntries(runtimes.map((runtime) => [runtime.agent.id, runtime.pose]));
let snapshot = INITIAL_SNAPSHOT;

// 직원 목록이 바뀌면 부른다. 남은 직원은 하던 움직임을 이어 간다.
// 빠진 직원의 마지막 위치는 스냅샷에 남겨 두어, 화면에서 사라지기 직전의 렌더가 위치를 읽어도 문제없게 한다.
// 층이 바뀌면 그 층의 가구로 길을 다시 막고, 모두 자기 자리에서 새로 시작한다.
export function setMotionAgents(agents: Agent[], floor: FloorId) {
  if (floor !== currentFloor) {
    currentFloor = floor;
    grid = gridOf(floor);
    runtimes = [];
  }
  runtimes = agents.map((agent) => runtimes.find((runtime) => runtime.agent.id === agent.id) ?? createRuntime(agent));
  mergeSnapshot();
}

// 이용자가 옮긴 직원의 자리(직원 id별). 빠진 직원은 자기 자리로 걸어 돌아간다.
let posts: Record<string, Point3> = {};
export function setMotionPosts(next: Record<string, Point3>) {
  posts = next;
}

export const isPosted = (agentId: string) => posts[agentId] !== undefined;

// 사무실을 나갈 때 부른다. 다시 들어왔을 때 옮겼던 직원이 처음부터 자기 자리에 있게 한다.
export function resetMotionPosts() {
  runtimes = runtimes.map((runtime) => (posts[runtime.agent.id] ? createRuntime(runtime.agent) : runtime));
  posts = {};
  mergeSnapshot();
}

function mergeSnapshot() {
  snapshot = { ...snapshot, ...Object.fromEntries(runtimes.map((runtime) => [runtime.agent.id, runtime.pose])) };
}

// 다른 직원이 가고 있거나 머무는 장소는 피해서 고른다.
function pickWanderSpot(self: Runtime): Point3 {
  const coworkers = runtimes.map(({ agent }) => agent).filter((agent) => agent.id !== self.agent.id && agent.home.z === 0).map((agent) => ({
    x: agent.home.x + COWORKER_OFFSET.x,
    y: agent.home.y + COWORKER_OFFSET.y,
    z: 0,
  }));
  const taken = runtimes.filter((other) => other !== self && (other.mode === "wander" || other.mode === "dwell")).map((other) => grid.cellOf(other.goal));
  const candidates = [...FLOORS[currentFloor].wanderSpots, ...coworkers].filter(
    (point) => !taken.includes(grid.cellOf(point)) && Math.hypot(point.x - self.pose.position.x, point.y - self.pose.position.y) > 2,
  );
  const choice = candidates[Math.floor(Math.random() * candidates.length)] ?? FLOORS[currentFloor].wanderSpots[0];
  const jittered = { x: choice.x + (Math.random() - 0.5) * 0.6, y: choice.y + (Math.random() - 0.5) * 0.6 };
  return { ...grid.nearestOpen(jittered), z: 0 };
}

// errand: 산책(가는 길·돌아오는 길)이면 true. 업무 상태 때문에 움직일 때만 화면에 경로를 그린다.
function setGoal(runtime: Runtime, goal: Point3, mode: Mode, errand: boolean) {
  runtime.goal = goal;
  runtime.mode = mode;
  runtime.pose = { ...runtime.pose, path: plan(runtime.pose.position, goal), errand };
}

function decide(runtime: Runtime, state: OfficeAgentState | undefined, now: number) {
  const post = posts[runtime.agent.id];
  if (post) {
    if (!samePoint(runtime.goal, post)) setGoal(runtime, post, "anchor", false);
    return;
  }
  const status = state?.status;
  const anchor = agentSpot(runtime.agent, status);
  const arrived = runtime.pose.path.length === 0;
  if (status !== undefined && status !== "idle") {
    // 업무 상태: 산책을 멈추고 정해진 장소로 간다.
    if (!samePoint(runtime.goal, anchor)) setGoal(runtime, anchor, "anchor", false);
    else runtime.mode = "anchor"; // 업무가 끝나 대기로 돌아오면 쉬는 시간부터 새로 센다
    return;
  }
  if (runtime.mode === "anchor") {
    if (!samePoint(runtime.goal, anchor)) setGoal(runtime, anchor, "anchor", false);
    else if (arrived) {
      runtime.mode = "rest";
      runtime.until = now + randomBetween(REST_MS);
    }
  } else if (runtime.mode === "rest") {
    if (runtime.until === 0) runtime.until = now + randomBetween(FIRST_REST_MS);
    else if (now >= runtime.until) setGoal(runtime, pickWanderSpot(runtime), "wander", true);
  } else if (runtime.mode === "wander") {
    if (arrived) {
      runtime.mode = "dwell";
      runtime.until = now + randomBetween(DWELL_MS);
    }
  } else if (now >= runtime.until) {
    setGoal(runtime, anchor, "anchor", true);
  }
}

// 경유지를 따라 dt초만큼 걷는다. 바뀐 게 있으면 true.
function walk(runtime: Runtime, dt: number): boolean {
  const pose = runtime.pose;
  if (pose.path.length === 0) {
    if (!pose.moving) return false;
    runtime.pose = { ...pose, moving: false };
    return true;
  }
  let budget = SPEED * dt;
  let position = pose.position;
  let heading = pose.heading;
  const path = [...pose.path];
  while (budget > 0 && path.length > 0) {
    const target = path[0];
    const dx = target.x - position.x;
    const dy = target.y - position.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1e-6) heading = { x: dx / distance, y: dy / distance };
    if (distance <= budget) {
      position = target;
      path.shift();
      budget -= distance;
    } else {
      const t = budget / distance;
      position = { x: position.x + dx * t, y: position.y + dy * t, z: position.z + (target.z - position.z) * t };
      budget = 0;
    }
  }
  runtime.pose = { ...pose, position, heading, path, moving: true };
  return true;
}

// ---- 프레임 루프와 구독 ----

const listeners = new Set<() => void>();
let frame = 0;
let lastTime = 0;
let statusSource: () => Record<string, OfficeAgentState> = () => ({});

function tick(time: number) {
  const dt = lastTime === 0 ? 0 : Math.min(MAX_DT, (time - lastTime) / 1000);
  lastTime = time;
  const states = statusSource();
  const now = Date.now();
  let changed = false;
  for (const runtime of runtimes) {
    const before = runtime.pose;
    decide(runtime, states[runtime.agent.id], now);
    changed = walk(runtime, dt) || runtime.pose !== before || changed;
  }
  if (changed) {
    mergeSnapshot();
    listeners.forEach((notify) => notify());
  }
  frame = requestAnimationFrame(tick);
}

export function subscribeMotion(listener: () => void): () => void {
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

// 직원이 따라야 할 백엔드 상태를 연결한다(관리자 사무실 화면이 한 번 호출).
export function setMotionStatusSource(source: () => Record<string, OfficeAgentState>) {
  statusSource = source;
}

export function getMotionSnapshot(): MotionSnapshot {
  return snapshot;
}

export function useMotion(): MotionSnapshot {
  return useSyncExternalStore(subscribeMotion, getMotionSnapshot, () => INITIAL_SNAPSHOT);
}
