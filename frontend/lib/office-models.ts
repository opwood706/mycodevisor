import { create } from "zustand";
import type { SpriteRole } from "@/lib/office-sprites";

// 3D 뷰 직원의 .glb 모델 목록. public/assets/characters/models/manifest.json에서 읽는다.
// 역할 값이 null이거나 파일을 못 읽으면 office-3d가 코드로 만든 기본 캐릭터를 그린다.
//
// manifest.json 예시:
// {
//   "secretary": {
//     "model": "secretary.glb",                      // 리깅된 모델(필수)
//     "animations": {                                // 선택: 동작별 애니메이션 파일(같은 리그)
//       "idle": "secretary_idle.glb", "walk": "secretary_walk.glb", "sit": "secretary_sit.glb",
//       "report": "secretary_report.glb", "cheer": "secretary_cheer.glb"
//     },
//     "yaw": 0                                       // 선택: 모델이 정면(+z)을 보지 않을 때 돌릴 각도(도)
//   },
//   ...
// }
// model 파일 안에 이미 애니메이션 클립이 있으면 이름(walk, idle, sit/typing, wave/talk, cheer/jump…)으로 찾아 쓴다.

export type ModelAction = "idle" | "walk" | "sit" | "report" | "cheer";
export const MODEL_ACTIONS: ModelAction[] = ["idle", "walk", "sit", "report", "cheer"];

export type CharacterModelEntry = {
  model: string; // 전체 URL
  animations: Partial<Record<ModelAction, string>>; // 전체 URL
  yaw: number; // 라디안
};

type RawEntry = { model?: unknown; animations?: unknown; yaw?: unknown } | null;

const MODELS_DIR = "/assets/characters/models/";
const ROLES: SpriteRole[] = ["secretary", "marketing", "eng_qa", "hr"];

function parseEntry(raw: RawEntry): CharacterModelEntry | null {
  if (!raw || typeof raw.model !== "string" || raw.model.length === 0) return null;
  const animations: Partial<Record<ModelAction, string>> = {};
  if (raw.animations && typeof raw.animations === "object") {
    for (const action of MODEL_ACTIONS) {
      const file = (raw.animations as Record<string, unknown>)[action];
      if (typeof file === "string" && file.length > 0) animations[action] = MODELS_DIR + file;
    }
  }
  const yaw = typeof raw.yaw === "number" ? (raw.yaw * Math.PI) / 180 : 0;
  return { model: MODELS_DIR + raw.model, animations, yaw };
}

type ModelStoreState = {
  entries: Partial<Record<SpriteRole, CharacterModelEntry>>;
  loaded: boolean;
  // 이 역할의 모델을 읽다가 실패하면 기본 캐릭터로 되돌린다.
  failed: Partial<Record<SpriteRole, boolean>>;
  loadManifest: () => void;
  markFailed: (role: SpriteRole) => void;
};

export const useModelStore = create<ModelStoreState>((set, get) => ({
  entries: {},
  loaded: false,
  failed: {},
  loadManifest: () => {
    if (get().loaded) return;
    set({ loaded: true });
    fetch(`${MODELS_DIR}manifest.json`, { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Record<string, RawEntry>>) : {}))
      .then(async (manifest: Record<string, RawEntry>) => {
        // 없거나 깨진 파일을 로더에 넘기면 3D 캔버스가 멈추거나 개발 오류 화면이 뜨므로,
        // 실제로 있고 glTF 바이너리 헤더("glTF")로 시작하는 파일만 남긴다.
        const exists = (url: string) =>
          fetch(url, { cache: "no-store", headers: { Range: "bytes=0-3" } })
            .then(async (response) => {
              if (!response.ok) return false;
              const head = new Uint8Array(await response.arrayBuffer()).slice(0, 4);
              return String.fromCharCode(...head) === "glTF";
            })
            .catch(() => false);
        const entries: Partial<Record<SpriteRole, CharacterModelEntry>> = {};
        for (const role of ROLES) {
          const entry = parseEntry(manifest[role] ?? null);
          if (!entry) continue;
          if (!(await exists(entry.model))) {
            console.warn(`[office-models] ${entry.model} 파일이 없거나 .glb 형식이 아니어서 ${role}은(는) 기본 3D 캐릭터로 표시합니다.`);
            continue;
          }
          for (const action of MODEL_ACTIONS) {
            const url = entry.animations[action];
            if (url && !(await exists(url))) {
              console.warn(`[office-models] ${url} 파일이 없거나 .glb 형식이 아니어서 ${action} 동작을 건너뜁니다.`);
              delete entry.animations[action];
            }
          }
          entries[role] = entry;
        }
        set({ entries });
      })
      .catch(() => {
        console.warn("[office-models] manifest.json을 읽지 못해 기본 3D 캐릭터로 표시합니다.");
      });
  },
  markFailed: (role) => {
    console.warn(`[office-models] ${role} 모델을 불러오지 못해 기본 3D 캐릭터로 표시합니다.`);
    set((state) => ({ failed: { ...state.failed, [role]: true } }));
  },
}));

// 모델 파일 안 클립 이름으로 동작을 추정한다(Mixamo 등 흔한 클립 이름 대응).
const CLIP_KEYWORDS: Record<ModelAction, RegExp> = {
  walk: /walk|run|stroll/i,
  idle: /idle|stand|breath/i,
  sit: /sit|typing|type|seat/i,
  report: /wave|talk|report|point|present/i,
  cheer: /cheer|jump|victory|celebrat|clap|happy/i,
};

export function actionOfClip(name: string): ModelAction | null {
  for (const action of MODEL_ACTIONS) if (CLIP_KEYWORDS[action].test(name)) return action;
  return null;
}
