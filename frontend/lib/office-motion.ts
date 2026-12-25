import { useSyncExternalStore } from "react";
import { FLOORS } from "@/lib/office-floors";
import { AGENTS, FLOOR_SIZE, STAIR_BOTTOM, STAIR_TOP, agentSpot, agentsOnFloor, type Agent, type Box, type FloorId, type Point3 } from "@/lib/office-layout";
import type { OfficeAgentState } from "@/lib/office";

// 사무실 직원 이동 시뮬레이션(화면 연출 전용, 백엔드와 무관).
// 백엔드 상태가 정한 장소(자리·메일·학습)를 따르고, 대기 중에는 가끔 사무실을 산책하고 돌아온다.
// 지금 보는 층의 바닥을 0.5칸 격자로 나눠 가구 칸을 막고 A*로 통로를 찾는다. 덱(2층)은 계단으로 오르내린다.
// 위치는 프레임마다 바뀌므로 Zustand 대신 이 모듈의 스냅샷을 구독한다(2D는 리렌더, 3D는 useFrame에서 직접 읽기).

export type AgentPose = {
  position: Point3;
  heading: { x: number; y: number }; // 마지막 이동 방향(바닥 좌표, 단위 벡터)
  moving: boolean;
  path: Point3[]; // 남은 경유지
  errand: boolean; // 산책 중(가는 길·돌아오는 길)이면 true
};
export type MotionSnapshot = Record<string, AgentPose>;

const CELL = 0.5;
const GRID = Math.round(FLOOR_SIZE / CELL);
const PAD = 0.15; // 가구와 띄우는 간격
const SPEED = 1.5; // 초당 바닥 칸 수
const MAX_DT = 0.1;
const REST_MS: [number, number] = [15000, 40000]; // 자리에서 일하는 시간(참조 이미지처럼 대부분 자리를 지킨다)
const FIRST_REST_MS: [number, number] = [4000, 25000];
const DWELL_MS: [number, number] = [3000, 8000];
const COWORKER_OFFSET = { x: 0.7, y: 0.4 };

// ---- 격자와 길찾기 ----

const clampCell = (value: number) => Math.min(GRID - 1, Math.max(0, Math.floor(value / CELL)));
const cellOf = (point: { x: number; y: number }) => clampCell(point.y) * GRID + clampCell(point.x);
let currentFloor: FloorId = "1f";
let blocked = blockedCells(currentFloor);

// 부채꼴 가구는 띠가 지나는 칸만 막는다(가운데와 트인 쪽은 드나들 수 있다).
function inArc(box: Box, x: number, y: number): boolean {
  if (!box.arc) return false;
  const [dx, dy] = [x - box.x - box.w / 2, y - box.y - box.d / 2];
  const distance = Math.hypot(dx, dy);
  const turn = ((((Math.atan2(dy, dx) * 180) / Math.PI - box.arc.from) % 360) + 360) % 360;
  return distance > box.arc.inner - CELL / 2 && distance < box.w / 2 + CELL / 2 && turn <= box.arc.to - box.arc.from;
}

function blockedCells(floor: FloorId): Uint8Array {
  const cells = new Uint8Array(GRID * GRID);
  const doors = FLOORS[floor].doors.filter((door) => !door.front).flatMap((door) => door.boxes);
  for (const box of [...FLOORS[floor].furniture, ...doors]) {
    if ((box.z ?? 0) >= 0.79 || box.walkable) continue; // 책상 위 소품·의자는 바닥을 막지 않는다
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const overlapX = box.x - PAD < (i + 1) * CELL && box.x + box.w + PAD > i * CELL;
        const overlapY = box.y - PAD < (j + 1) * CELL && box.y + box.d + PAD > j * CELL;
        if (box.arc ? inArc(box, (i + 0.5) * CELL, (j + 0.5) * CELL) : overlapX && overlapY) cells[j * GRID + i] = 1;
      }
    }
  }
  return closePockets(cells, FLOORS[floor].wanderSpots[0]);
}

// 가구에 둘러싸여 걸어서 갈 수 없는 빈칸도 막는다. 목적지로 뽑히면 가구를 뚫고 가게 되기 때문이다.
function closePockets(cells: Uint8Array, open: Point3): Uint8Array {
  const closed = new Uint8Array(GRID * GRID).fill(1);
  const queue = [cellOf(open)];
  closed[queue[0]] = 0;
  while (queue.length > 0) {
    const cell = queue.pop() as number;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [i, j] = [(cell % GRID) + di, Math.floor(cell / GRID) + dj];
      const next = j * GRID + i;
      if (i < 0 || j < 0 || i >= GRID || j >= GRID || cells[next] === 1 || closed[next] === 0) continue;
      closed[next] = 0;
      queue.push(next);
    }
  }
  return closed;
}

const centerOf = (cell: number): Point3 => ({ x: ((cell % GRID) + 0.5) * CELL, y: (Math.floor(cell / GRID) + 0.5) * CELL, z: 0 });
const free = (cell: number) => blocked[cell] === 0;

// 가구 칸에 선 지점(책상 바로 앞 자리 등)에서 가장 가까운 빈칸
function nearestFree(cell: number): number {
  if (free(cell)) return cell;
  const seen = new Set([cell]);
  const queue = [cell];
  while (queue.length > 0) {
    const current = queue.shift() as number;
    if (free(current)) return current;
    const ci = current % GRID;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = ci + di;
      const next = current + dj * GRID + di;
      if (ni < 0 || ni >= GRID || next < 0 || next >= GRID * GRID || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return cell;
}

// 8방향 A*(모서리 가로지르기 금지). 시작·도착 칸을 포함한 칸 번호 목록을 돌려준다.
function aStar(start: number, goal: number): number[] {
  const g = new Float64Array(GRID * GRID).fill(Infinity);
  const came = new Int32Array(GRID * GRID).fill(-1);
  const closed = new Uint8Array(GRID * GRID);
  const gi = goal % GRID;
  const gj = Math.floor(goal / GRID);
  const h = (cell: number) => {
    const dx = Math.abs((cell % GRID) - gi);
    const dy = Math.abs(Math.floor(cell / GRID) - gj);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const open = [start];
  g[start] = 0;
  while (open.length > 0) {
    let best = 0;
    for (let k = 1; k < open.length; k++) if (g[open[k]] + h(open[k]) < g[open[best]] + h(open[best])) best = k;
    const current = open.splice(best, 1)[0];
    if (current === goal) break;
    closed[current] = 1;
    const ci = current % GRID;
    const cj = Math.floor(current / GRID);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (di === 0 && dj === 0) continue;
        const ni = ci + di;
        const nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GRID || nj >= GRID) continue;
        const next = nj * GRID + ni;
        if (closed[next] || !free(next)) continue;
        if (di !== 0 && dj !== 0 && (!free(cj * GRID + ni) || !free(nj * GRID + ci))) continue;
        const cost = g[current] + (di !== 0 && dj !== 0 ? Math.SQRT2 : 1);
        if (cost >= g[next]) continue;
        g[next] = cost;
        came[next] = current;
        if (!open.includes(next)) open.push(next);
      }
    }
  }
  if (start !== goal && came[goal] === -1) return [start, goal];
  const cells = [goal];
  while (cells[0] !== start) cells.unshift(came[cells[0]]);
  return cells;
}

function lineOfSight(a: Point3, b: Point3): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 4));
  for (let k = 1; k < steps; k++) {
    if (!free(cellOf({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }))) return false;
  }
  return true;
}

// 1층 두 지점 사이 경로(시작점 제외, 도착점 포함). 직선으로 보이는 경유지는 건너뛰어 자연스러운 대각선으로 걷는다.
function groundPath(from: Point3, to: Point3): Point3[] {
  const startCell = nearestFree(cellOf(from));
  const goalCell = nearestFree(cellOf(to));
  const corners = aStar(startCell, goalCell).map(centerOf);
  const points = [from, ...corners.slice(1, -1), to];
  const smooth: Point3[] = [];
  let anchor = points[0];
  for (let k = 1; k < points.length; k++) {
    const next = points[k + 1];
    if (next && lineOfSight(anchor, next)) continue;
    smooth.push(points[k]);
    anchor = points[k];
  }
  return smooth;
}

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
    blocked = blockedCells(floor);
    runtimes = [];
  }
  runtimes = agents.map((agent) => runtimes.find((runtime) => runtime.agent.id === agent.id) ?? createRuntime(agent));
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
  const taken = runtimes.filter((other) => other !== self && (other.mode === "wander" || other.mode === "dwell")).map((other) => cellOf(other.goal));
  const candidates = [...FLOORS[currentFloor].wanderSpots, ...coworkers].filter(
    (point) => !taken.includes(cellOf(point)) && Math.hypot(point.x - self.pose.position.x, point.y - self.pose.position.y) > 2,
  );
  const choice = candidates[Math.floor(Math.random() * candidates.length)] ?? FLOORS[currentFloor].wanderSpots[0];
  const jittered = { x: choice.x + (Math.random() - 0.5) * 0.6, y: choice.y + (Math.random() - 0.5) * 0.6 };
  return centerOf(nearestFree(cellOf(jittered)));
}

// errand: 산책(가는 길·돌아오는 길)이면 true. 업무 상태 때문에 움직일 때만 화면에 경로를 그린다.
function setGoal(runtime: Runtime, goal: Point3, mode: Mode, errand: boolean) {
  runtime.goal = goal;
  runtime.mode = mode;
  runtime.pose = { ...runtime.pose, path: plan(runtime.pose.position, goal), errand };
}

function decide(runtime: Runtime, state: OfficeAgentState | undefined, now: number) {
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
