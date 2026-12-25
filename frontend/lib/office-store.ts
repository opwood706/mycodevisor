import { create } from "zustand";
import { AGENTS, DEFAULT_CAMERA, agentsOf, agentsOnFloor, isInOffice, type Agent, type FloorId, type Point3 } from "@/lib/office-layout";
import { getMotionSnapshot, setMotionAgents } from "@/lib/office-motion";
import type { OfficeAgentState, OfficeEvent, OfficeMember, OfficeMembers, OfficePersonalAgent, OfficeSnapshot, OfficeStaff, OfficeStreamStatus } from "@/lib/office";
import type { StatusChange } from "@/lib/office-sprites";

export type OfficeViewMode = "2d" | "3d";
export type OfficePanel = "skillTree" | "agents" | "minimap" | "console" | "title" | "stats";
export type OfficeCamera = Point3 & { zoom: number };

const MAX_EVENTS = 50;
const EXP_PER_EVENT = 10;
const FOCUS_ZOOM = 1.8;

type OfficeState = {
  viewMode: OfficeViewMode;
  // 지금 사무실에 있는 직원(기본 직원에서 뺀 사람을 제외하고 추가한 사람을 더한 목록)
  agents: Agent[];
  staffKey: string; // 마지막으로 반영한 직원 변경. 같은 내용을 다시 받으면 화면을 새로 그리지 않는다.
  floor: FloorId; // 지금 보는 층
  // 그중 지금 층에 있는 직원(사무실 화면·이동 시뮬레이션·미니맵이 그린다)
  officeAgents: Agent[];
  // 계정마다 고른 직원
  members: OfficeMember[];
  personalAgentId: string | null | undefined; // 내가 만든 직원(없으면 null, 아직 불러오지 못했으면 undefined)
  memberDialogOpen: boolean; // 직원 선택 창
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
  setFloor: (floor: FloorId) => void;
  togglePanel: (panel: OfficePanel) => void;
  selectAgent: (agentId: string) => void;
  closeBubble: () => void;
  focusAgent: (agentId: string) => void;
  setCamera: (camera: OfficeCamera) => void;
  focusOn: (camera: OfficeCamera) => void;
  applySnapshot: (snapshot: OfficeSnapshot) => void;
  applyEvent: (event: OfficeEvent) => void;
  applyStaff: (staff: OfficeStaff) => void;
  applyMembers: (members: OfficeMembers) => void;
  applyPersonalAgent: (personalAgent: OfficePersonalAgent) => void;
  setMemberDialogOpen: (memberDialogOpen: boolean) => void;
  setStreamStatus: (streamStatus: OfficeStreamStatus) => void;
};

// 이 직원을 고른 계정. 아무도 고르지 않았으면 undefined다.
export const memberOf = (members: OfficeMember[], agentId: string) => members.find((member) => member.agent_id === agentId);

export const useOfficeStore = create<OfficeState>((set, get) => ({
  viewMode: "3d",
  agents: AGENTS,
  staffKey: "",
  floor: "1f",
  officeAgents: agentsOnFloor(AGENTS, "1f"),
  members: [],
  personalAgentId: undefined,
  memberDialogOpen: false,
  selectedAgentId: AGENTS[0].id,
  bubbleOpen: false,
  panels: { skillTree: true, agents: true, minimap: true, console: false, title: true, stats: true },
  camera: DEFAULT_CAMERA,
  focusNonce: 0,
  agentStates: {},
  statusChanges: {},
  events: [],
  exp: 0,
  streamStatus: "connecting",
  setViewMode: (viewMode) => set({ viewMode }),
  setFloor: (floor) => {
    if (floor === get().floor) return;
    const officeAgents = agentsOnFloor(get().agents, floor);
    setMotionAgents(officeAgents, floor); // 새 층 직원의 위치가 화면보다 먼저 있어야 한다.
    set({ floor, officeAgents, bubbleOpen: false });
    get().focusOn(DEFAULT_CAMERA);
  },
  togglePanel: (panel) => set((state) => ({ panels: { ...state.panels, [panel]: !state.panels[panel] } })),
  selectAgent: (selectedAgentId) => set({ selectedAgentId, bubbleOpen: true }),
  closeBubble: () => set({ bubbleOpen: false }),
  focusAgent: (agentId) => {
    const agent = get().agents.find((item) => item.id === agentId);
    if (!agent) return;
    // 다른 층에 있는 직원이면 그 층으로 간다(총괄 비서는 모든 층에 있다).
    if (isInOffice(agent) && !agent.seats) get().setFloor(agent.floor ?? "1f");
    set({ selectedAgentId: agentId, bubbleOpen: true });
    if (!get().officeAgents.some((item) => item.id === agentId)) return; // 다른 공간에 있는 직원은 선택만 한다.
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
  applyStaff: (staff) => {
    const staffKey = JSON.stringify(staff);
    if (staffKey === get().staffKey) return;
    const agents = agentsOf(staff);
    const { floor } = get();
    const officeAgents = agentsOnFloor(agents, floor);
    setMotionAgents(officeAgents, floor); // 새 직원의 위치가 화면보다 먼저 있어야 한다.
    set((state) =>
      agents.some((agent) => agent.id === state.selectedAgentId)
        ? { staffKey, agents, officeAgents }
        : { staffKey, agents, officeAgents, selectedAgentId: agents[0]?.id ?? "", bubbleOpen: false },
    );
  },
  applyMembers: ({ members }) => set({ members }),
  applyPersonalAgent: ({ personal_agent_id, staff, members }) => {
    get().applyStaff(staff);
    set({ members, personalAgentId: personal_agent_id });
  },
  setMemberDialogOpen: (memberDialogOpen) => set({ memberDialogOpen }),
  setStreamStatus: (streamStatus) => set({ streamStatus }),
}));
