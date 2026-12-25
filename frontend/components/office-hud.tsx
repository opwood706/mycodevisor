"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Bot,
  BrainCircuit,
  Calculator,
  ChartLine,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clapperboard,
  Cpu,
  Database,
  Images,
  Layers,
  Mail,
  Map as MapIcon,
  MapPinned,
  Menu,
  MousePointerClick,
  Radio,
  RefreshCw,
  SquareTerminal,
  UserRound,
  UserRoundCheck,
  UserRoundPlus,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import { OfficeMemberDialog } from "@/components/office-member-dialog";
import { OfficeMoveDialog } from "@/components/office-move-dialog";
import { OfficeStaffDialog } from "@/components/office-staff-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import {
  COLORS,
  FLOOR_SIZE,
  SKILL_TRACKS,
  STATUS_COLORS,
  STATUS_LABELS,
  TEAMS,
  agentById,
  agentDuty,
  agentTitle,
  cameraRect,
  fromIso,
  iso,
  teamOf,
  type Agent,
  type FloorId,
} from "@/lib/office-layout";
import { FLOORS } from "@/lib/office-floors";
import type { OfficeStreamStatus } from "@/lib/office";
import { useOfficeStore, type OfficePanel } from "@/lib/office-store";
import { useAppStore } from "@/lib/app-store";
import { useMotion } from "@/lib/office-motion";
import { SPRITE_ROLES, useSpriteStore, type SpriteLoadStatus } from "@/lib/office-sprites";

const PANEL_CLASS = "rounded-lg border border-slate-300 bg-white/95 text-slate-800 shadow-sm";
const TOOL_CLASS =
  "flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 aria-pressed:border-slate-500 aria-pressed:bg-slate-100 aria-pressed:font-semibold";
const EXP_PER_LEVEL = 100;
const YOUTUBE_CHANNEL = "https://www.youtube.com/channel/UCCNiLhEU9knClOQhV4C1gSQ";

const SKILL_ICONS: Record<string, LucideIcon> = {
  collector: Database,
  analyst: ChartLine,
  planner: Calculator,
  cartographer: MapPinned,
  engineer: WandSparkles,
  modeler: BrainCircuit,
};

const STREAM_LABELS: Record<OfficeStreamStatus, { text: string; color: string }> = {
  live: { text: "LIVE", color: "text-emerald-600" },
  connecting: { text: "연결 중", color: "text-amber-600" },
  offline: { text: "오프라인", color: "text-red-600" },
};

function AgentAvatar({ agent }: { agent: Agent }) {
  const Icon = agent.robot ? Bot : UserRound;
  const color = teamOf(agent.team).color;
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 bg-slate-50" style={{ borderColor: color, color }}>
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

function PanelHeader({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-1.5">
      <h2 className="text-[11px] font-extrabold tracking-wide uppercase">{title}</h2>
      <div className="flex items-center gap-0.5">
        {children}
        <button type="button" onClick={onClose} aria-label={`${title} 닫기`} className="cursor-pointer rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function TopLeftHud() {
  const isAdmin = useAppStore((state) => state.isAdmin);
  const exp = useOfficeStore((state) => state.exp);
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const agents = useOfficeStore((state) => state.agents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const connected = agents.filter((agent) => agentStates[agent.id]?.status === "connected").length;
  const level = Math.floor(exp / EXP_PER_LEVEL) + 1;
  return (
    <div className={`${PANEL_CLASS} absolute top-3 left-3 z-[1000] px-3 py-2`}>
      <p className="text-[13px] font-extrabold tracking-wide">
        NAJOMDOWA / MULTI-AGENT ORCHESTRATION PLATFORM{isAdmin && <span className="text-sky-700"> [ADMIN MODE]</span>}
        <span className="ml-2 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">{floor.badge}</span>
      </p>
      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-600">
        <span className="rounded border border-slate-300 bg-slate-50 px-1.5 py-px font-bold text-slate-800">LVL {level}</span>
        <span>
          EXP {exp % EXP_PER_LEVEL} / {EXP_PER_LEVEL}
        </span>
        <Progress value={exp % EXP_PER_LEVEL} className="h-1.5 w-24 bg-slate-200 *:data-[slot=progress-indicator]:bg-sky-500" aria-label="경험치" />
        <span className="font-semibold text-emerald-700">
          업무 연결 {connected} / {agents.length}
        </span>
      </div>
    </div>
  );
}

function MiniMap() {
  const camera = useOfficeStore((state) => state.camera);
  const focusOn = useOfficeStore((state) => state.focusOn);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.officeAgents);
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const poses = useMotion();
  const frustum = cameraRect(camera);

  // 클릭한 바닥 위치로 카메라를 옮긴다.
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const floor = fromIso(point.x, point.y);
    const clamp = (value: number) => Math.min(FLOOR_SIZE, Math.max(0, value));
    focusOn({ x: clamp(floor.x), y: clamp(floor.y), z: 0, zoom: camera.zoom });
  };

  return (
    <svg viewBox="-410 -40 820 470" className="block w-40 cursor-crosshair" onClick={onClick} role="img" aria-label="미니맵 (클릭하면 카메라 이동)">
      <defs>
        <clipPath id="minimap-clip">
          <rect x={-410} y={-40} width={820} height={470} />
        </clipPath>
      </defs>
      <polygon points={[iso(0, 0), iso(FLOOR_SIZE, 0), iso(FLOOR_SIZE, FLOOR_SIZE), iso(0, FLOOR_SIZE)].map((p) => p.join(",")).join(" ")} fill={floor.ground.color} stroke={COLORS.outline} strokeWidth={4} />
      {floor.patches.map((patch) => (
        <polygon
          key={`${patch.x}-${patch.y}`}
          points={[iso(patch.x, patch.y), iso(patch.x + patch.w, patch.y), iso(patch.x + patch.w, patch.y + patch.d), iso(patch.x, patch.y + patch.d)].map((p) => p.join(",")).join(" ")}
          fill={patch.color}
        />
      ))}
      {/* 책상·책장 등 바닥을 차지하는 가구의 윤곽 */}
      {floor.furniture.filter((box) => (box.z ?? 0) === 0 && !box.walkable && !box.round && !box.arc).map((box, index) => (
        <polygon
          key={index}
          points={[iso(box.x, box.y), iso(box.x + box.w, box.y), iso(box.x + box.w, box.y + box.d), iso(box.x, box.y + box.d)].map((p) => p.join(",")).join(" ")}
          fill={COLORS.woodDark}
          fillOpacity={0.55}
        />
      ))}
      {agents.map((agent) => {
        const { x, y } = poses[agent.id].position;
        const [cx, cy] = iso(x, y);
        const selected = agent.id === selectedAgentId;
        return <circle key={agent.id} cx={cx} cy={cy} r={selected ? 20 : 12} fill={selected ? "#facc15" : teamOf(agent.team).color} stroke="#fff" strokeWidth={4} />;
      })}
      <rect
        x={frustum.x}
        y={frustum.y}
        width={frustum.w}
        height={frustum.h}
        fill="#0ea5e9"
        fillOpacity={0.08}
        stroke="#0284c7"
        strokeWidth={6}
        strokeDasharray="18 10"
        clipPath="url(#minimap-clip)"
      />
    </svg>
  );
}

export function TopRightHud() {
  const agents = useOfficeStore((state) => state.agents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const streamStatus = useOfficeStore((state) => state.streamStatus);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const showMiniMap = useOfficeStore((state) => state.panels.minimap);
  const active = agents.filter((agent) => {
    const status = agentStates[agent.id]?.status;
    return status !== undefined && status !== "idle";
  }).length;
  const training = agents.filter((agent) => agentStates[agent.id]?.status === "training").length;
  const stream = STREAM_LABELS[streamStatus];
  return (
    <div className="absolute top-3 right-3 z-[1000] flex items-start gap-2">
      <dl className={`${PANEL_CLASS} grid grid-cols-[auto_auto] gap-x-5 gap-y-1.5 px-3 py-2 text-[11px]`}>
        <div className="flex items-center gap-1.5">
          <Bot className="size-3.5 text-slate-500" aria-hidden="true" />
          <dt>활성 에이전트</dt>
          <dd className="font-bold">
            {active} / {agents.length}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Users className="size-3.5 text-slate-500" aria-hidden="true" />
          <dt>팀</dt>
          <dd className="font-bold">{TEAMS.length}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Cpu className="size-3.5 text-slate-500" aria-hidden="true" />
          <dt>컴퓨트</dt>
          <dd className="font-bold text-violet-600">학습 {training}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Radio className="size-3.5 text-slate-500" aria-hidden="true" />
          <dt>스트림</dt>
          <dd className={`font-bold ${stream.color}`}>{stream.text}</dd>
        </div>
        <div className="col-span-2 flex items-center gap-1.5">
          <MousePointerClick className="size-3.5 text-slate-500" aria-hidden="true" />
          <dt>선택</dt>
          <dd className="font-bold">{titleOf(agents, selectedAgentId)}</dd>
        </div>
      </dl>
      {showMiniMap && (
        <div className={`${PANEL_CLASS} p-1`}>
          <MiniMap />
        </div>
      )}
    </div>
  );
}

export function SkillTreePanel() {
  const togglePanel = useOfficeStore((state) => state.togglePanel);
  const focusAgent = useOfficeStore((state) => state.focusAgent);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.agents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section aria-label="AI 에이전트 스킬 트리" className={`${PANEL_CLASS} absolute top-24 left-3 z-[1000] w-80`}>
      <PanelHeader title="AI 에이전트 스킬 & 오케스트레이션 트리" onClose={() => togglePanel("skillTree")}>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "스킬 트리 펼치기" : "스킬 트리 접기"}
          className="cursor-pointer rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          {collapsed ? <ChevronDown className="size-3.5" aria-hidden="true" /> : <ChevronUp className="size-3.5" aria-hidden="true" />}
        </button>
      </PanelHeader>
      {!collapsed && (
        <div className="grid gap-3 px-3 py-3">
          {SKILL_TRACKS.map((track) => (
            <div key={track.title}>
              <p className="text-[10px] font-semibold text-slate-500">{track.title}</p>
              <ol className="mt-1.5 flex items-start">
                {track.agentIds.map((agentId, index) => {
                  const agent = agentById(agents, agentId);
                  if (!agent) return null;
                  const state = agentStates[agentId];
                  const color = teamOf(agent.team).color;
                  const Icon = SKILL_ICONS[agentId] ?? Bot;
                  const nextId = track.agentIds[index + 1];
                  const flowing = state?.status === "connected" && state.target_agent_id === nextId;
                  return (
                    <li key={agentId} className="flex flex-1 items-start last:flex-none">
                      <button
                        type="button"
                        aria-pressed={agentId === selectedAgentId}
                        onClick={() => focusAgent(agentId)}
                        className="flex w-16 cursor-pointer flex-col items-center gap-1 text-[10px] leading-tight text-slate-700"
                      >
                        <span
                          className={`relative flex size-9 items-center justify-center rounded-md border-2 ${agentId === selectedAgentId ? "ring-2 ring-amber-400 ring-offset-1" : ""}`}
                          style={{ borderColor: color, backgroundColor: `${color}1a`, color }}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                          {state && (
                            <span
                              className="absolute -top-1 -right-1 size-2.5 rounded-full border border-white"
                              style={{ backgroundColor: STATUS_COLORS[state.status] }}
                              title={STATUS_LABELS[state.status]}
                            />
                          )}
                        </span>
                        {agentDuty(agent)}
                      </button>
                      {nextId && (
                        <span className={`mt-3.5 flex flex-1 items-center ${flowing ? "text-emerald-500" : "text-slate-300"}`} aria-hidden="true">
                          <span className={`h-0.5 flex-1 ${flowing ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />
                          <ChevronRight className="-ml-2 size-4" />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AgentsPanel() {
  const togglePanel = useOfficeStore((state) => state.togglePanel);
  const focusAgent = useOfficeStore((state) => state.focusAgent);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.agents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const host = agentById(agents, selectedAgentId) ?? agents[0];
  if (!host) return null; // 직원을 모두 뺐을 때
  const hostTeam = teamOf(host.team);
  const teammates = agents.filter((agent) => agent.team === host.team);
  return (
    <section aria-label="에이전트와 업무" className={`${PANEL_CLASS} absolute right-3 bottom-16 z-[1000] w-64`}>
      <PanelHeader title={`${hostTeam.title} 에이전트 & 업무`} onClose={() => togglePanel("agents")} />
      <ul className="grid max-h-72 gap-1.5 overflow-y-auto p-2">
        {teammates.map((agent) => {
          const state = agentStates[agent.id];
          return (
            <li key={agent.id}>
              <button
                type="button"
                aria-pressed={agent.id === selectedAgentId}
                onClick={() => focusAgent(agent.id)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-left hover:bg-slate-50 aria-pressed:border-slate-500"
              >
                <AgentAvatar agent={agent} />
                <span className="text-[11px] leading-tight">
                  <span className="block font-bold">{agentTitle(agent)}:</span>
                  {agentDuty(agent)}
                  <span className="block text-[10px]" style={{ color: state ? STATUS_COLORS[state.status] : "#94a3b8" }}>
                    ({state ? `${STATUS_LABELS[state.status]} · ${state.task}` : "상태 없음"})
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function titleOf(agents: Agent[], id: string) {
  const agent = agentById(agents, id);
  return agent && agentTitle(agent);
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("ko-KR", { hour12: false });
}

export function ConsolePanel() {
  const togglePanel = useOfficeStore((state) => state.togglePanel);
  const agents = useOfficeStore((state) => state.agents);
  const allEvents = useOfficeStore((state) => state.events);
  const events = allEvents.filter((event) => agentById(agents, event.agent_id)); // 뺀 직원의 이벤트는 숨긴다
  const streamStatus = useOfficeStore((state) => state.streamStatus);
  return (
    <section aria-label="이벤트 콘솔" className={`${PANEL_CLASS} absolute bottom-16 left-3 z-[1000] w-96`}>
      <PanelHeader title="에이전트 이벤트 콘솔" onClose={() => togglePanel("console")} />
      <ol className="max-h-40 overflow-y-auto px-3 py-2 font-mono text-[10px] leading-relaxed" aria-live="polite">
        {streamStatus === "offline" && <li className="text-red-600">백엔드(/office) 연결에 실패했습니다. 백엔드를 실행한 뒤 새로고침하세요.</li>}
        {streamStatus !== "offline" && events.length === 0 && <li className="text-slate-400">이벤트를 기다리는 중…</li>}
        {events.map((event) => (
          <li key={event.event_id} className="flex gap-2">
            <span className="text-slate-400">{formatTime(event.updated_at)}</span>
            <span className="font-bold">{titleOf(agents, event.agent_id) ?? event.agent_id}</span>
            <span style={{ color: STATUS_COLORS[event.status] }}>[{STATUS_LABELS[event.status]}]</span>
            <span className="truncate text-slate-600">
              {event.task}
              {event.target_agent_id && ` → ${titleOf(agents, event.target_agent_id) ?? event.target_agent_id}`}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const SPRITE_STATUS_LABELS: Record<SpriteLoadStatus, { text: string; color: string }> = {
  idle: { text: "대기", color: "text-slate-500" },
  loading: { text: "로딩 중", color: "text-amber-600" },
  ready: { text: "로드됨", color: "text-emerald-600" },
  error: { text: "폴백", color: "text-red-600" },
};

// 스프라이트 시트 상태 확인(로드됨/폴백)과 캐시 버스팅 재로드
export function SpritesPanel() {
  const togglePanel = useOfficeStore((state) => state.togglePanel);
  const agents = useOfficeStore((state) => state.agents);
  const status = useSpriteStore((state) => state.status);
  const loadSprites = useSpriteStore((state) => state.loadSprites);
  return (
    <section aria-label="스프라이트 시트 상태" className={`${PANEL_CLASS} absolute bottom-24 left-1/2 z-[1000] w-96 -translate-x-1/2`}>
      <PanelHeader title="스프라이트 시트 상태" onClose={() => togglePanel("sprites")} />
      <ul className="grid gap-1.5 px-3 py-2 text-[11px]">
        {SPRITE_ROLES.map(({ role, label, path }) => {
          const badge = SPRITE_STATUS_LABELS[status[role]];
          const members = agents.filter((agent) => agent.sprite === role).map(agentTitle);
          return (
            <li key={role} className="flex items-start justify-between gap-2">
              <span className="leading-tight">
                <span className="block font-bold">{label}</span>
                <span className="block font-mono text-[10px] text-slate-500">{path}</span>
                <span className="block text-[10px] text-slate-500">{members.join(", ")}</span>
              </span>
              <span className={`shrink-0 font-bold ${badge.color}`}>{badge.text}</span>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-slate-200 px-3 py-2">
        <button type="button" onClick={() => loadSprites(true)} className={TOOL_CLASS}>
          <RefreshCw className="size-4" aria-hidden="true" />
          에셋 경로 새로고침
        </button>
      </div>
    </section>
  );
}

const PANEL_TOOLS: { panel: OfficePanel; label: string; Icon: LucideIcon }[] = [
  { panel: "skillTree", label: "스킬 트리", Icon: Layers },
  { panel: "agents", label: "에이전트", Icon: Users },
  { panel: "minimap", label: "미니맵", Icon: MapIcon },
  { panel: "console", label: "콘솔", Icon: SquareTerminal },
  { panel: "sprites", label: "스프라이트", Icon: Images },
];

// 층 전환 버튼. 엘리베이터를 눌러도 똑같이 바뀐다.
const FLOOR_IDS = Object.keys(FLOORS) as FloorId[];
export function FloorSwitch() {
  const floor = useOfficeStore((state) => state.floor);
  const setFloor = useOfficeStore((state) => state.setFloor);
  return (
    <div role="group" aria-label="층 전환" className="absolute bottom-16 left-1/2 z-[1000] flex -translate-x-1/2 rounded-full border border-white/70 bg-white/80 p-1 shadow-sm backdrop-blur-sm">
      {FLOOR_IDS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={floor === id}
          title={FLOORS[id].name}
          onClick={() => setFloor(id)}
          className="cursor-pointer rounded-full px-4 py-1 text-xs font-bold text-slate-600 uppercase aria-pressed:bg-brand-blue aria-pressed:text-white"
        >
          {id}
        </button>
      ))}
    </div>
  );
}

// 사무실 메뉴: 햄버거 버튼을 누르면 위로 펼쳐지고, 항목을 고르거나 바깥을 누르면 접힌다.
export function Dock() {
  const isAdmin = useAppStore((state) => state.isAdmin);
  const viewMode = useOfficeStore((state) => state.viewMode);
  const setViewMode = useOfficeStore((state) => state.setViewMode);
  const panels = useOfficeStore((state) => state.panels);
  const togglePanel = useOfficeStore((state) => state.togglePanel);
  const [menuOpen, setMenuOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const memberDialogOpen = useOfficeStore((state) => state.memberDialogOpen);
  const setMemberDialogOpen = useOfficeStore((state) => state.setMemberDialogOpen);
  const pick = (action: () => void) => () => {
    action();
    setMenuOpen(false);
  };
  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={menuOpen ? "사무실 메뉴 닫기" : "사무실 메뉴 열기"}
            title="사무실 메뉴"
            className={`${PANEL_CLASS} absolute bottom-3 left-1/2 z-[1000] flex size-10 -translate-x-1/2 cursor-pointer items-center justify-center hover:bg-slate-50`}
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" sideOffset={8} aria-label="사무실 메뉴" className={`${PANEL_CLASS} z-[1100] p-2`}>
          <nav aria-label="사무실 메뉴" className="grid grid-cols-2 gap-1.5">
            <div className="col-span-2 flex rounded-md border border-slate-300 bg-slate-100 p-0.5" role="group" aria-label="뷰 전환">
              {(["2d", "3d"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={pick(() => setViewMode(mode))}
                  className="flex-1 cursor-pointer rounded px-2.5 py-1 text-xs font-semibold text-slate-500 aria-pressed:bg-slate-800 aria-pressed:text-white"
                >
                  {mode.toUpperCase()} View
                </button>
              ))}
            </div>
            <button type="button" onClick={pick(() => setMemberDialogOpen(true))} className={TOOL_CLASS}>
              <UserRoundCheck className="size-4" aria-hidden="true" />
              직원 선택
            </button>
            {isAdmin && (
              <button type="button" onClick={pick(() => setStaffOpen(true))} className={TOOL_CLASS}>
                <UserRoundPlus className="size-4" aria-hidden="true" />
                직원 관리
              </button>
            )}
            {isAdmin && (
              <button type="button" onClick={pick(() => setMoveOpen(true))} className={TOOL_CLASS}>
                <ArrowLeftRight className="size-4" aria-hidden="true" />
                직원 위치 옮기기
              </button>
            )}
            {PANEL_TOOLS.map(({ panel, label, Icon }) => (
              <button key={panel} type="button" aria-pressed={panels[panel]} onClick={pick(() => togglePanel(panel))} className={TOOL_CLASS}>
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
            {isAdmin && (
              <Link href="/admin/mail" className={TOOL_CLASS}>
                <Mail className="size-4" aria-hidden="true" />
                메일관리
              </Link>
            )}
            <a href={YOUTUBE_CHANNEL} target="_blank" rel="noopener noreferrer" onClick={pick(() => {})} className={TOOL_CLASS}>
              <Clapperboard className="size-4" aria-hidden="true" />
              유튜브
            </a>
          </nav>
        </PopoverContent>
      </Popover>
      <OfficeMemberDialog open={memberDialogOpen} onClose={() => setMemberDialogOpen(false)} />
      {isAdmin && <OfficeStaffDialog open={staffOpen} onClose={() => setStaffOpen(false)} />}
      {isAdmin && <OfficeMoveDialog open={moveOpen} onClose={() => setMoveOpen(false)} />}
    </>
  );
}
