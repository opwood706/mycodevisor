import { useSyncExternalStore } from "react";
import { create } from "zustand";
import type { OfficeAgentStatus } from "@/lib/office";

// 역할별 4열 x 2행 스프라이트 시트(public/assets/sprites/*.png). 로드 전·실패 시에는 기존 도형 캐릭터로 폴백한다.

export type SpriteRole = "secretary" | "eng_qa" | "marketing" | "hr";
export type SpriteState = "idle" | "walk" | "work" | "report" | "approve";
export type SpriteLoadStatus = "idle" | "loading" | "ready" | "error";
// 에이전트별 마지막 상태 변경 기록(클라이언트 전용). 걷기·승인 프레임 전환에 쓴다.
export type StatusChange = { previous: OfficeAgentStatus | undefined; changedAt: number };
export type SpriteSheet = { url: string; canvas: HTMLCanvasElement; width: number; height: number };

export const SPRITE_ROLES: { role: SpriteRole; label: string; path: string }[] = [
  { role: "secretary", label: "비서 / Executive Secretary", path: "/assets/sprites/secretary_sheet.png" },
  { role: "eng_qa", label: "개발·QA / Engineering & QA", path: "/assets/sprites/eng_qa_sheet.png" },
  { role: "marketing", label: "마케팅 / Marketing & Growth", path: "/assets/sprites/marketing_sheet.png" },
  { role: "hr", label: "HR·채용 / HR & Recruitment", path: "/assets/sprites/hr_sheet.png" },
];

export const SHEET_COLS = 4;
export const SHEET_ROWS = 2;
// 프레임 인덱스 0~7: row = Math.floor(idx / 4), col = idx % 4
export const SPRITE_FRAMES: Record<SpriteState, number[]> = {
  idle: [0, 1],
  walk: [2, 3],
  work: [4, 5],
  report: [6],
  approve: [7],
};
export const FRAME_MS = 280;
// 이웃 프레임 여백이 비치지 않도록 셀 가장자리를 잘라 내는 비율
export const CELL_INSET = 0.01;
const APPROVE_MS = 3000;
const WHITE_THRESHOLD = 236;

export function spriteCell(state: SpriteState, tick: number): { col: number; row: number } {
  const frames = SPRITE_FRAMES[state];
  const index = frames[tick % frames.length];
  return { col: index % SHEET_COLS, row: Math.floor(index / SHEET_COLS) };
}

// 백엔드 상태 + 이동 여부 → 스프라이트 상태
// 이동 중 walk, 작업·학습 중 work, 업무 연결·메일 전달 중 report(보고 대기), 업무를 마치고 대기로 돌아온 직후 approve
// atDesk: 자기 책상 자리에 있으면 대기 중이어도 일하는 모션(타이핑·태블릿)을 보여 준다. 산책 중 들른 곳에서는 대기 모션.
export function spriteStateOf(status: OfficeAgentStatus | undefined, change: StatusChange | undefined, now: number, moving: boolean, atDesk = false): SpriteState {
  if (moving) return "walk";
  if (status === "working" || status === "training") return "work";
  if (status === "connected" || status === "mail") return "report";
  const elapsed = change ? now - change.changedAt : Infinity;
  if (status === "idle" && change?.previous && change.previous !== "idle" && elapsed >= 0 && elapsed < APPROVE_MS) return "approve";
  return atDesk ? "work" : "idle";
}

// ---- 애니메이션 시계: 구독자가 있을 때만 FRAME_MS마다 한 번 갱신한다 ----

const clock = { now: 0, timer: 0, listeners: new Set<() => void>() };

function subscribeClock(listener: () => void) {
  clock.listeners.add(listener);
  if (clock.listeners.size === 1) {
    clock.now = Date.now();
    clock.timer = window.setInterval(() => {
      clock.now = Date.now();
      clock.listeners.forEach((notify) => notify());
    }, FRAME_MS);
  }
  return () => {
    clock.listeners.delete(listener);
    if (clock.listeners.size === 0) window.clearInterval(clock.timer);
  };
}

export function useSpriteClock(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => clock.now,
    () => 0,
  );
}

// ---- 로더 ----

const warnedPaths = new Set<string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`sprite load failed: ${src}`));
    image.src = src;
  });
}

// 흰 배경 시트: 각 셀 테두리에서 이어지는 흰색 영역만 투명하게 만든다(캐릭터 안쪽 흰색은 유지).
function keyOutBackground(image: HTMLImageElement): HTMLCanvasElement {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return canvas;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let top = 0;
  const isBackground = (index: number) =>
    data[index * 4 + 3] < 16 || (data[index * 4] >= WHITE_THRESHOLD && data[index * 4 + 1] >= WHITE_THRESHOLD && data[index * 4 + 2] >= WHITE_THRESHOLD);
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const index = y * width + x;
    if (visited[index] || !isBackground(index)) return;
    visited[index] = 1;
    stack[top++] = index;
  };
  const seedCols = Array.from({ length: SHEET_COLS + 1 }, (_, col) => Math.round((col * width) / SHEET_COLS));
  const seedRows = Array.from({ length: SHEET_ROWS + 1 }, (_, row) => Math.round((row * height) / SHEET_ROWS));
  for (const x of seedCols) for (let y = 0; y < height; y++) [x - 1, x].forEach((sx) => push(sx, y));
  for (const y of seedRows) for (let x = 0; x < width; x++) [y - 1, y].forEach((sy) => push(x, sy));
  while (top > 0) {
    const index = stack[--top];
    data[index * 4 + 3] = 0;
    const x = index % width;
    const y = (index - x) / width;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

async function loadSpriteSheet(src: string): Promise<SpriteSheet> {
  const image = await loadImage(src);
  const canvas = keyOutBackground(image);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  if (!blob) throw new Error(`sprite encode failed: ${src}`);
  return { url: URL.createObjectURL(blob), canvas, width: canvas.width, height: canvas.height };
}

type SpriteStoreState = {
  sheets: Partial<Record<SpriteRole, SpriteSheet>>;
  status: Record<SpriteRole, SpriteLoadStatus>;
  // bust: true면 캐시 버스팅 쿼리를 붙여 다시 받는다(에셋 경로 새로고침).
  loadSprites: (bust: boolean) => void;
};

export const useSpriteStore = create<SpriteStoreState>((set, get) => ({
  sheets: {},
  status: { secretary: "idle", eng_qa: "idle", marketing: "idle", hr: "idle" },
  loadSprites: (bust) => {
    const version = Date.now();
    for (const { role, path } of SPRITE_ROLES) {
      if (get().status[role] === "loading") continue;
      set((state) => ({ status: { ...state.status, [role]: "loading" } }));
      loadSpriteSheet(bust ? `${path}?v=${version}` : path)
        .then((sheet) => {
          const old = get().sheets[role];
          if (old) URL.revokeObjectURL(old.url);
          warnedPaths.delete(path);
          set((state) => ({ sheets: { ...state.sheets, [role]: sheet }, status: { ...state.status, [role]: "ready" } }));
        })
        .catch(() => {
          if (!warnedPaths.has(path)) {
            warnedPaths.add(path);
            console.warn(`[office-sprites] 스프라이트 시트를 찾지 못해 기본 캐릭터로 표시합니다: ${path}`);
          }
          const old = get().sheets[role];
          if (old) URL.revokeObjectURL(old.url);
          set((state) => {
            const sheets = { ...state.sheets };
            delete sheets[role];
            return { sheets, status: { ...state.status, [role]: "error" } };
          });
        });
    }
  },
}));
