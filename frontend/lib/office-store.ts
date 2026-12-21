import { create } from "zustand";
import { AGENTS, DEFAULT_CAMERA, type Point3 } from "@/lib/office-layout";
import { getMotionSnapshot } from "@/lib/office-motion";
import type { OfficeAgentState, OfficeEvent, OfficeSnapshot, OfficeStreamStatus } from "@/lib/office";
import type { StatusChange } from "@/lib/office-sprites";

export type OfficeViewMode = "2d" | "3d";
export type OfficePanel = "skillTree" | "agents" | "minimap" | "console" | "sprites";
export type OfficeCamera = Point3 & { zoom: number };

const MAX_EVENTS = 50;
const EXP_PER_EVENT = 10;
const FOCUS_ZOOM = 1.8;

type OfficeState = {
  viewMode: OfficeViewMode;
  selectedAgentId: string;
  // 선택한 직원 말풍선이 열려 있는지. 직원을 누르면 열리고 빈 곳을 누르면 닫힌다(선택은 HUD 패널용으로 유지).
  bubbleOpen: boolean;
  panels: Record<OfficePanel, boolean>;
  // camera: 두 뷰가 공유하는 카메라(바닥 좌표 중심 + 배율). focusNonce가 바뀌면 3D 뷰가 그 위치로 이동한다.
  camera: OfficeCamera;
  focusNonce: number;
  agentStates: Record<string, OfficeAgentState>;
  statusChanges: Record<string, StatusChange>;
  events: OfficeEvent[];
  exp: number;
  streamStatus: OfficeStreamStatus;
  setViewMode: (viewMode: OfficeViewMode) => void;
  togglePanel: (panel: OfficePanel) => void;
  selectAgent: (agentId: string) => void;
  closeBubble: () => void;
  focusAgent: (agentId: string) => void;
  setCamera: (camera: OfficeCamera) => void;
  focusOn: (camera: OfficeCamera) => void;
  applySnapshot: (snapshot: OfficeSnapshot) => void;
  applyEvent: (event: OfficeEvent) => void;
  setStreamStatus: (streamStatus: OfficeStreamStatus) => void;
};

export const useOfficeStore = create<OfficeState>((set, get) => ({
  viewMode: "3d",
  selectedAgentId: AGENTS[0].id,
  bubbleOpen: false,
  panels: { skillTree: true, agents: true, minimap: true, console: false, sprites: false },
  camera: DEFAULT_CAMERA,
  focusNonce: 0,
  agentStates: {},
  statusChanges: {},
  events: [],
  exp: 0,
  streamStatus: "connecting",
  setViewMode: (viewMode) => set({ viewMode }),
  togglePanel: (panel) => set((state) => ({ panels: { ...state.panels, [panel]: !state.panels[panel] } })),
  selectAgent: (selectedAgentId) => set({ selectedAgentId, bubbleOpen: true }),
  closeBubble: () => set({ bubbleOpen: false }),
  focusAgent: (agentId) => {
    const agent = AGENTS.find((item) => item.id === agentId);
    if (!agent) return;
    set({ selectedAgentId: agentId, bubbleOpen: true });
    const spot = getMotionSnapshot()[agentId].position;
    get().focusOn({ ...spot, zoom: Math.max(get().camera.zoom, FOCUS_ZOOM) });
  },
  setCamera: (camera) => set({ camera }),
  focusOn: (camera) => set((state) => ({ camera, focusNonce: state.focusNonce + 1 })),
  applySnapshot: (snapshot) => set({ agentStates: Object.fromEntries(snapshot.agents.map((agent) => [agent.agent_id, agent])) }),
  applyEvent: (event) =>
    set((state) => {
      const previous = state.agentStates[event.agent_id]?.status;
      return {
        agentStates: { ...state.agentStates, [event.agent_id]: event },
        statusChanges:
          previous === event.status ? state.statusChanges : { ...state.statusChanges, [event.agent_id]: { previous, changedAt: Date.now() } },
        events: [event, ...state.events].slice(0, MAX_EVENTS),
        exp: state.exp + EXP_PER_EVENT,
      };
    }),
  setStreamStatus: (streamStatus) => set({ streamStatus }),
}));
