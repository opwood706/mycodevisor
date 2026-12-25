import * as THREE from "three";

// 직원 머리 모양. 머리(반지름 HEAD)를 덮는 껍질을 만들고, 결을 따라 홈을 파고 끝을 뾰족하게 다듬는다.
export type HairStyle = "short" | "bob" | "wavy" | "long" | "messy" | "curly" | "bun" | "hood";

type HairShape = {
  fringe: number; // 앞머리가 내려오는 각도(도, 정수리 0 · 눈높이 90)
  side: number; // 옆머리 각도
  back: number; // 뒷머리 각도
  drop: number; // 귀 아래로 늘어지는 길이(옆과 뒤)
  strands: number; // 머리결 수
  groove: number; // 홈 깊이
  swirl: number; // 결이 휘는 정도
  jag: number; // 앞머리 끝 들쭉날쭉한 정도(도)
  curl: number; // 곱슬 크기
};

const SHAPES: Record<HairStyle, HairShape> = {
  short: { fringe: 58, side: 88, back: 118, drop: 0, strands: 8, groove: 0.02, swirl: 0.8, jag: 9, curl: 0 },
  bob: { fringe: 64, side: 98, back: 98, drop: 0.2, strands: 9, groove: 0.014, swirl: 0.25, jag: 5, curl: 0 },
  wavy: { fringe: 62, side: 98, back: 98, drop: 0.27, strands: 7, groove: 0.03, swirl: 0.7, jag: 8, curl: 0.018 },
  long: { fringe: 60, side: 98, back: 98, drop: 0.36, strands: 9, groove: 0.018, swirl: 0.35, jag: 7, curl: 0 },
  messy: { fringe: 64, side: 92, back: 120, drop: 0, strands: 7, groove: 0.055, swirl: 1.1, jag: 13, curl: 0.02 },
  curly: { fringe: 60, side: 100, back: 122, drop: 0.02, strands: 10, groove: 0.03, swirl: 0.6, jag: 6, curl: 0.042 },
  bun: { fringe: 58, side: 92, back: 112, drop: 0, strands: 9, groove: 0.016, swirl: 0, jag: 4, curl: 0 },
  hood: { fringe: 52, side: 100, back: 125, drop: 0.05, strands: 1, groove: 0, swirl: 0, jag: 0, curl: 0 },
};

const HEAD = 0.29;
const SHELL = 0.332;
const AROUND = 96;
const DOWN = 30;
const TIP = 0.14; // 끝에서 안쪽으로 말리는 구간의 비율
const FACE_HALF = 0.95; // 얼굴이 트인 폭의 절반(라디안)
const HANG_FROM = (98 * Math.PI) / 180; // 이 각도부터는 머리를 따라 말리지 않고 아래로 늘어진다.

function build(style: HairStyle): THREE.BufferGeometry {
  const shape = SHAPES[style];
  const rad = Math.PI / 180;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= AROUND; i++) {
    const phi = (i / AROUND) * Math.PI * 2 - Math.PI; // 0이 얼굴 쪽(+z)
    const away = Math.abs(phi);
    const open = THREE.MathUtils.smoothstep(away, FACE_HALF * 0.72, FACE_HALF); // 0: 앞머리, 1: 옆·뒤
    const rear = THREE.MathUtils.smoothstep(away, 1.6, 2.6);
    const jag = shape.jag * Math.abs(Math.sin(phi * 5.2 + 0.9));
    const end = THREE.MathUtils.lerp(shape.fringe + jag, THREE.MathUtils.lerp(shape.side, shape.back, rear), open) * rad;
    const reach = end * SHELL + shape.drop * open;
    for (let j = 0; j <= DOWN; j++) {
      const t = j / DOWN;
      const s = t * reach;
      const theta = Math.min(s / SHELL, HANG_FROM);
      const hang = Math.max(0, s - HANG_FROM * SHELL);
      const wave = phi + shape.swirl * theta;
      const line = 1 - Math.abs(Math.sin(wave * shape.strands * 0.5)); // 1이면 홈의 바닥
      const bumps = shape.curl * Math.sin(wave * 7) * Math.sin(theta * 8 + hang * 22);
      const fade = Math.min(1, theta * 2.2); // 정수리에서는 홈이 모이지 않게 한다.
      const tip = Math.max(0, (t - (1 - TIP)) / TIP);
      const radius = THREE.MathUtils.lerp(SHELL + (shape.groove * (0.35 - line * line) + bumps) * fade + hang * 0.12, HEAD - 0.012 + hang * 0.05, tip * tip);
      positions.push(Math.sin(theta) * Math.sin(phi) * radius, Math.cos(theta) * radius - hang, Math.sin(theta) * Math.cos(phi) * radius);
      if (i < AROUND && j < DOWN) {
        const a = i * (DOWN + 1) + j;
        const b = a + DOWN + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const cache = new Map<HairStyle, THREE.BufferGeometry>();
export function hairGeometry(style: HairStyle): THREE.BufferGeometry {
  const made = cache.get(style) ?? build(style);
  cache.set(style, made);
  return made;
}
