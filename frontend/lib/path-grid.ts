// 바닥을 0.25칸 격자로 나눠 가구 칸을 막고 A*로 통로를 찾는다. 사무실 두 층과 회의실 두 곳이 함께 쓴다.

export type GridPoint = { x: number; y: number };
export type PathGrid = {
  cellOf: (point: GridPoint) => number;
  nearestOpen: (point: GridPoint) => GridPoint; // 가장 가까운 빈 바닥(빈 바닥이면 그 칸의 가운데)
  path: (from: GridPoint, to: GridPoint) => GridPoint[]; // 시작점 제외, 도착점 포함
};

// 저장했다 돌아온 의자 좌표가 같은 의자인지 볼 때 쓴다.
export const isSamePoint = (a: GridPoint, b: GridPoint) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

const CELL = 0.25;
const PAD = 0.15; // 가구와 띄우는 간격
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// colliders: 지나갈 수 없는 자리 [x, y, 너비, 깊이]. open: 반드시 빈 바닥인 지점.
export function createPathGrid(width: number, depth: number, colliders: number[][], open: GridPoint): PathGrid {
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(depth / CELL);
  const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(value / CELL)));
  const cellOf = (point: GridPoint) => clamp(point.y, rows) * cols + clamp(point.x, cols);
  const centerOf = (cell: number): GridPoint => ({ x: ((cell % cols) + 0.5) * CELL, y: (Math.floor(cell / cols) + 0.5) * CELL });
  const neighbors = (cell: number) =>
    SIDES.map(([di, dj]) => [(cell % cols) + di, Math.floor(cell / cols) + dj])
      .filter(([i, j]) => i >= 0 && j >= 0 && i < cols && j < rows)
      .map(([i, j]) => j * cols + i);

  const furniture = new Uint8Array(cols * rows);
  for (const [x, y, w, d] of colliders) {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const overlapX = x - PAD < (i + 1) * CELL && x + w + PAD > i * CELL;
        const overlapY = y - PAD < (j + 1) * CELL && y + d + PAD > j * CELL;
        if (overlapX && overlapY) furniture[j * cols + i] = 1;
      }
    }
  }
  // 가구에 둘러싸여 걸어서 갈 수 없는 빈칸도 막는다. 목적지로 뽑히면 가구를 뚫고 가게 되기 때문이다.
  const blocked = new Uint8Array(cols * rows).fill(1);
  const reachable = [cellOf(open)];
  blocked[reachable[0]] = 0;
  while (reachable.length > 0) {
    for (const next of neighbors(reachable.pop() as number)) {
      if (furniture[next] === 1 || blocked[next] === 0) continue;
      blocked[next] = 0;
      reachable.push(next);
    }
  }
  const free = (cell: number) => blocked[cell] === 0;

  // 가구 칸에 선 지점(책상 바로 앞 자리 등)에서 가장 가까운 빈칸
  function nearestFree(cell: number): number {
    const seen = new Set([cell]);
    const queue = [cell];
    while (queue.length > 0) {
      const current = queue.shift() as number;
      if (free(current)) return current;
      for (const next of neighbors(current)) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return cell;
  }

  // 8방향 A*(모서리 가로지르기 금지). 시작·도착 칸을 포함한 칸 번호 목록을 돌려준다.
  function aStar(start: number, goal: number): number[] {
    const g = new Float64Array(cols * rows).fill(Infinity);
    const came = new Int32Array(cols * rows).fill(-1);
    const closed = new Uint8Array(cols * rows);
    const gi = goal % cols;
    const gj = Math.floor(goal / cols);
    const h = (cell: number) => {
      const dx = Math.abs((cell % cols) - gi);
      const dy = Math.abs(Math.floor(cell / cols) - gj);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    const openCells = [start];
    g[start] = 0;
    while (openCells.length > 0) {
      let best = 0;
      for (let k = 1; k < openCells.length; k++) if (g[openCells[k]] + h(openCells[k]) < g[openCells[best]] + h(openCells[best])) best = k;
      const current = openCells.splice(best, 1)[0];
      if (current === goal) break;
      closed[current] = 1;
      const ci = current % cols;
      const cj = Math.floor(current / cols);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
          const next = nj * cols + ni;
          if (closed[next] || !free(next)) continue;
          if (di !== 0 && dj !== 0 && (!free(cj * cols + ni) || !free(nj * cols + ci))) continue;
          const cost = g[current] + (di !== 0 && dj !== 0 ? Math.SQRT2 : 1);
          if (cost >= g[next]) continue;
          g[next] = cost;
          came[next] = current;
          if (!openCells.includes(next)) openCells.push(next);
        }
      }
    }
    if (start !== goal && came[goal] === -1) return [start, goal];
    const cells = [goal];
    while (cells[0] !== start) cells.unshift(came[cells[0]]);
    return cells;
  }

  function lineOfSight(a: GridPoint, b: GridPoint): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 4));
    for (let k = 1; k < steps; k++) {
      if (!free(cellOf({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }))) return false;
    }
    return true;
  }

  return {
    cellOf,
    nearestOpen: (point) => centerOf(nearestFree(cellOf(point))),
    // 직선으로 보이는 경유지는 건너뛰어 자연스러운 대각선으로 걷는다.
    path: (from, to) => {
      const corners = aStar(nearestFree(cellOf(from)), nearestFree(cellOf(to))).map(centerOf);
      const points = [from, ...corners.slice(1, -1), to];
      const smooth: GridPoint[] = [];
      let anchor = points[0];
      for (let k = 1; k < points.length; k++) {
        const next = points[k + 1];
        if (next && lineOfSight(anchor, next)) continue;
        smooth.push(points[k]);
        anchor = points[k];
      }
      return smooth;
    },
  };
}
