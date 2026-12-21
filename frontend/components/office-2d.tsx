"use client";

import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import {
  AGENTS,
  COLORS,
  FLOOR_SIZE,
  FURNITURE,
  HOLO_CORE,
  PATCHES,
  SKY,
  STATUS_COLORS,
  STATUS_LABELS,
  WALL_DECALS,
  WALLS,
  ZONES,
  agentById,
  agentPath,
  agentSpot,
  cameraRect,
  fromIso,
  iso,
  teamOf,
  type Agent,
  type Box,
  type Decal,
  type Patch,
  type Point3,
} from "@/lib/office-layout";
import type { OfficeAgentState } from "@/lib/office";
import { useOfficeStore, type OfficeCamera } from "@/lib/office-store";

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const MOVE_TRANSITION = "transform 1.4s ease-in-out";

function points(corners: [number, number, number][]): string {
  return corners.map(([x, y, z]) => iso(x, y, z).join(",")).join(" ");
}

function fillOf(color: string) {
  return color === SKY ? "url(#office-sky)" : color;
}

// ---- 정적 공간 (카메라가 바뀌어도 다시 그리지 않는다) ----

function DecalShape({ plane, at, from, to, z1, z2, color }: Decal) {
  const corners: [number, number, number][] =
    plane === "y"
      ? [[from, at, z1], [to, at, z1], [to, at, z2], [from, at, z2]]
      : [[at, from, z1], [at, to, z1], [at, to, z2], [at, from, z2]];
  return <polygon points={points(corners)} fill={fillOf(color)} stroke={COLORS.outline} strokeWidth={1} strokeLinejoin="round" />;
}

// 바닥 위 원(지름 w)을 아이소메트릭으로 그린 원기둥: 옆면 + 윗면 타원
function IsoCylinder({ x, y, z = 0, w, h, color }: Box) {
  const r = w / 2;
  const [cx, bottom] = iso(x + r, y + r, z);
  const top = bottom - (iso(0, 0, 0)[1] - iso(0, 0, h)[1]);
  const rx = iso(r * Math.SQRT1_2, -r * Math.SQRT1_2)[0];
  const ry = iso(r * Math.SQRT1_2, r * Math.SQRT1_2)[1];
  return (
    <g stroke={COLORS.outline} strokeWidth={1.2}>
      <path d={`M ${cx - rx} ${top} L ${cx - rx} ${bottom} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bottom} L ${cx + rx} ${top} Z`} fill={color} />
      <path d={`M ${cx - rx} ${top} L ${cx - rx} ${bottom} A ${rx} ${ry} 0 0 0 ${cx + rx} ${bottom} L ${cx + rx} ${top} Z`} fill="#000" fillOpacity={0.1} stroke="none" />
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} fill={color} />
    </g>
  );
}

function IsoBox(box: Box) {
  const { x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, round = false } = box;
  const leftFace = points([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const rightFace = points([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]);
  const top = points([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const [leafX, leafY] = iso(x + w / 2, y + d / 2, z + h + 0.7);
  return (
    <g opacity={opacity}>
      {round ? (
        <IsoCylinder {...box} />
      ) : (
        <g stroke={COLORS.outline} strokeWidth={1.5} strokeLinejoin="round">
          <polygon points={leftFace} fill={color} stroke="none" />
          <polygon points={leftFace} fill="#000" fillOpacity={0.06} />
          <polygon points={rightFace} fill={color} stroke="none" />
          <polygon points={rightFace} fill="#000" fillOpacity={0.12} />
          <polygon points={top} fill={color} />
        </g>
      )}
      {decals.map((decal, index) => (
        <DecalShape key={index} {...decal} />
      ))}
      {leaves && (
        <g fill={COLORS.plant} stroke="#2f5d38" strokeWidth={1.2}>
          <circle cx={leafX - 9} cy={leafY + 6} r={11} />
          <circle cx={leafX + 9} cy={leafY + 6} r={11} />
          <circle cx={leafX} cy={leafY - 4} r={13} />
        </g>
      )}
    </g>
  );
}

function FloorPatch({ x, y, w, d, color }: Patch) {
  return <polygon points={points([[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]])} fill={color} />;
}

const OfficeScene = memo(function OfficeScene() {
  const lines = Array.from({ length: FLOOR_SIZE * 2 + 1 }, (_, i) => i / 2);
  const [holoX, holoY] = iso(HOLO_CORE.x, HOLO_CORE.y, HOLO_CORE.z);
  return (
    <g>
      {WALLS.map((wall) => (
        <IsoBox key={`${wall.x}-${wall.y}`} {...wall} />
      ))}
      <IsoBox x={0} y={0} z={-0.4} w={FLOOR_SIZE} d={FLOOR_SIZE} h={0.4} color={COLORS.floor} />
      {PATCHES.map((patch) => (
        <FloorPatch key={`${patch.x}-${patch.y}`} {...patch} />
      ))}
      {lines.map((i) => (
        <polygon key={i} points={points([[0, i, 0], [FLOOR_SIZE, i, 0]])} stroke="#94a3b8" strokeOpacity={0.08} />
      ))}
      {WALL_DECALS.map((decal, index) => (
        <DecalShape key={index} {...decal} />
      ))}
      {FURNITURE.map((box, index) => (
        <IsoBox key={index} {...box} />
      ))}
      {/* 데이터 랩 발광 코어와 회전 링 */}
      <g transform={`translate(${holoX} ${holoY})`}>
        <circle r={34} fill="url(#office-holo)">
          <animate attributeName="r" values="30;38;30" dur="2.4s" repeatCount="indefinite" />
        </circle>
        <ellipse rx={22} ry={9} fill="none" stroke={COLORS.core} strokeWidth={2} strokeDasharray="10 6">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="6s" repeatCount="indefinite" />
        </ellipse>
        <circle r={6} fill="#0891b2" />
      </g>
    </g>
  );
});

// ---- 에이전트 ----

const ROBOT_WHITE = "#f8fafc";
const ROBOT_SILVER = "#dbe3ec";
const ROBOT_MINT = "#7dd3b0";
const ROBOT_VISOR = "#1e293b";
const ROBOT_GLOW = "#5ee7f7";
const HUMAN_SKIN = "#fbdcc4";
const HUMAN_PANTS = "#3f5249";

function AgentSprite({ agent, robot }: { agent: Agent; robot: boolean }) {
  const color = teamOf(agent.team).color;
  if (robot) {
    // 참조 이미지의 치비 로봇: 둥근 헬멧, 어두운 바이저와 하늘색 눈, 민트 포인트, 가슴의 홀로그램 코어.
    return (
      <g stroke={COLORS.outline} strokeWidth={1} strokeLinejoin="round">
        {/* 다리와 발 */}
        <rect x={-4.6} y={-8} width={3.4} height={6.5} rx={1.5} fill={ROBOT_SILVER} />
        <rect x={1.2} y={-8} width={3.4} height={6.5} rx={1.5} fill={ROBOT_SILVER} />
        <rect x={-4.6} y={-5.6} width={3.4} height={1.4} fill={ROBOT_MINT} stroke="none" />
        <rect x={1.2} y={-5.6} width={3.4} height={1.4} fill={ROBOT_MINT} stroke="none" />
        <rect x={-6} y={-2.4} width={5} height={2.6} rx={1.3} fill={ROBOT_WHITE} />
        <rect x={1} y={-2.4} width={5} height={2.6} rx={1.3} fill={ROBOT_WHITE} />
        {/* 팔 */}
        <rect x={-10} y={-16.5} width={3.6} height={8.5} rx={1.8} fill={ROBOT_SILVER} transform="rotate(12 -8.2 -16)" />
        <rect x={6.4} y={-16.5} width={3.6} height={8.5} rx={1.8} fill={ROBOT_SILVER} transform="rotate(-12 8.2 -16)" />
        <circle cx={-7.4} cy={-15.4} r={2.2} fill={ROBOT_MINT} />
        <circle cx={7.4} cy={-15.4} r={2.2} fill={ROBOT_MINT} />
        {/* 몸통과 가슴 코어 */}
        <rect x={-6.5} y={-17.5} width={13} height={10.5} rx={4} fill={ROBOT_SILVER} />
        <rect x={-4.6} y={-16.3} width={9.2} height={7.4} rx={2.6} fill={ROBOT_WHITE} stroke="none" />
        <path d="M -6.2 -9.4 L 6.2 -9.4" stroke={ROBOT_MINT} strokeWidth={1.4} />
        <circle cx={0} cy={-12.8} r={3.4} fill={ROBOT_GLOW} fillOpacity={0.3} stroke="none" />
        <path d="M 0 -15.2 L 2 -12.8 L 0 -10.4 L -2 -12.8 Z" fill={ROBOT_GLOW} stroke={color} strokeWidth={0.7} />
        {/* 귀 핀과 안테나 */}
        <path d="M 7.6 -27 L 10.6 -35 L 11.4 -34.4 L 9.6 -25.8 Z" fill={ROBOT_MINT} />
        <path d="M -7.6 -27 L -10.6 -35 L -11.4 -34.4 L -9.6 -25.8 Z" fill={ROBOT_MINT} />
        <line x1={0} y1={-34} x2={0} y2={-38} />
        <circle cx={0} cy={-38.8} r={1.7} fill={ROBOT_SILVER} />
        {/* 헬멧 머리 */}
        <circle cx={0} cy={-25} r={9.6} fill={ROBOT_WHITE} />
        <path d="M -2.2 -34.4 Q 0 -34.9 2.2 -34.4 L 1.6 -30.6 Q 0 -30.9 -1.6 -30.6 Z" fill={ROBOT_MINT} stroke="none" />
        <ellipse cx={-4.4} cy={-30.6} rx={2.6} ry={1.3} fill="#fff" stroke="none" transform="rotate(-30 -4.4 -30.6)" />
        {/* 귀 장치 */}
        <circle cx={-9.6} cy={-24.6} r={2.8} fill={ROBOT_SILVER} />
        <circle cx={-9.6} cy={-24.6} r={1.3} fill={ROBOT_GLOW} stroke="none" />
        <circle cx={9.6} cy={-24.6} r={2.8} fill={ROBOT_SILVER} />
        <circle cx={9.6} cy={-24.6} r={1.3} fill={ROBOT_GLOW} stroke="none" />
        {/* 바이저와 눈 */}
        <rect x={-6.8} y={-28.4} width={13.6} height={7.8} rx={3.6} fill={ROBOT_VISOR} stroke={ROBOT_MINT} strokeWidth={1.1} />
        <ellipse cx={-3} cy={-24.5} rx={1.5} ry={2} fill={ROBOT_GLOW} stroke="none" />
        <ellipse cx={3} cy={-24.5} rx={1.5} ry={2} fill={ROBOT_GLOW} stroke="none" />
      </g>
    );
  }
  // 참조 이미지의 치비 직원: 큰 단발 머리, 둥근 얼굴, 흰 셔츠 위 팀 색 조끼
  const hair = agent.hair ?? "#5b4636";
  return (
    <g stroke={COLORS.outline} strokeWidth={1} strokeLinejoin="round">
      {/* 다리와 신발 */}
      <rect x={-4.2} y={-8} width={3.2} height={7} rx={1.4} fill={HUMAN_PANTS} />
      <rect x={1} y={-8} width={3.2} height={7} rx={1.4} fill={HUMAN_PANTS} />
      <ellipse cx={-2.8} cy={-0.9} rx={2.8} ry={1.4} fill="#fff" />
      <ellipse cx={2.8} cy={-0.9} rx={2.8} ry={1.4} fill="#fff" />
      {/* 뒷머리(단발) */}
      <path d="M -10 -25 Q -10.5 -15 -6 -14.5 L 6 -14.5 Q 10.5 -15 10 -25 Z" fill={hair} />
      {/* 팔, 셔츠, 조끼 */}
      <rect x={-9} y={-17} width={3.4} height={8} rx={1.7} fill="#fff" transform="rotate(10 -7.3 -17)" />
      <rect x={5.6} y={-17} width={3.4} height={8} rx={1.7} fill="#fff" transform="rotate(-10 7.3 -17)" />
      <circle cx={-8} cy={-9.4} r={1.6} fill={HUMAN_SKIN} />
      <circle cx={8} cy={-9.4} r={1.6} fill={HUMAN_SKIN} />
      <rect x={-6.2} y={-18} width={12.4} height={11} rx={4} fill="#fff" />
      <path d="M -6.2 -14.5 Q -6.2 -18 -3.4 -18 L 0 -12 L 3.4 -18 Q 6.2 -18 6.2 -14.5 L 6.2 -9 Q 6.2 -7 4 -7 L -4 -7 Q -6.2 -7 -6.2 -9 Z" fill={color} />
      {/* 얼굴 */}
      <circle cx={0} cy={-25} r={8} fill={HUMAN_SKIN} />
      <circle cx={-4.6} cy={-22.2} r={1.3} fill="#f9a8b8" fillOpacity={0.7} stroke="none" />
      <circle cx={4.6} cy={-22.2} r={1.3} fill="#f9a8b8" fillOpacity={0.7} stroke="none" />
      <ellipse cx={-2.7} cy={-24.2} rx={1} ry={1.3} fill="#2b2b33" stroke="none" />
      <ellipse cx={2.7} cy={-24.2} rx={1} ry={1.3} fill="#2b2b33" stroke="none" />
      {agent.glasses && (
        <g fill="none" stroke="#3f3f46" strokeWidth={0.9}>
          <circle cx={-2.8} cy={-24.2} r={2.4} />
          <circle cx={2.8} cy={-24.2} r={2.4} />
          <path d="M -0.4 -24.4 L 0.4 -24.4" />
        </g>
      )}
      {/* 앞머리와 정수리 */}
      <path d="M -9.4 -24 Q -10 -35.5 0 -35.5 Q 10 -35.5 9.4 -24 Q 8 -28.4 3.4 -29.4 Q 1 -27.4 -2.6 -28.8 Q -7 -28.6 -9.4 -24 Z" fill={hair} />
      <ellipse cx={-3.6} cy={-32.6} rx={2.6} ry={1.1} fill="#fff" fillOpacity={0.35} stroke="none" transform="rotate(-20 -3.6 -32.6)" />
    </g>
  );
}

function AgentNode({
  agent,
  state,
  selected,
  onSelect,
  onHover,
}: {
  agent: Agent;
  state: OfficeAgentState | undefined;
  selected: boolean;
  onSelect: (agentId: string) => void;
  onHover: (agentId: string | null) => void;
}) {
  const spot = agentSpot(agent, state?.status);
  const [sx, sy] = iso(spot.x, spot.y, spot.z);
  const busy = state?.status === "working" || state?.status === "connected";
  return (
    <g style={{ transform: `translate(${sx}px, ${sy}px)`, transition: MOVE_TRANSITION }}>
      <g
        role="button"
        tabIndex={0}
        aria-label={`${agent.role} · ${agent.desk}`}
        aria-pressed={selected}
        className="cursor-pointer outline-none"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onSelect(agent.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") onSelect(agent.id);
        }}
        onPointerEnter={() => onHover(agent.id)}
        onPointerLeave={() => onHover(null)}
      >
        <ellipse rx={selected ? 13 : 9} ry={selected ? 5 : 3.5} fill={selected ? "#fbbf24" : "#000"} fillOpacity={selected ? 0.8 : 0.2} />
        {state?.status === "training" && (
          <ellipse rx={14} ry={6} fill="none" stroke={STATUS_COLORS.training} strokeWidth={2}>
            <animate attributeName="stroke-opacity" values="1;0.2;1" dur="1.2s" repeatCount="indefinite" />
          </ellipse>
        )}
        <g>
          {busy && <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="0.9s" repeatCount="indefinite" />}
          <AgentSprite agent={agent} robot={agent.robot ?? false} />
          {state && <circle cx={agent.robot ? 13 : 10} cy={agent.robot ? -38 : -35} r={3.5} fill={STATUS_COLORS[state.status]} stroke="#fff" strokeWidth={1.2} />}
        </g>
        <rect x={-14} y={-44} width={28} height={48} fill="transparent" />
      </g>
    </g>
  );
}

function AgentBubble({ agent, state, selected, zoom }: { agent: Agent; state: OfficeAgentState | undefined; selected: boolean; zoom: number }) {
  const spot = agentSpot(agent, state?.status);
  const [sx, sy] = iso(spot.x, spot.y, spot.z);
  const team = teamOf(agent.team);
  return (
    <g style={{ transform: `translate(${sx}px, ${sy}px)`, transition: MOVE_TRANSITION }}>
      <g transform={`scale(${1 / zoom}) translate(0 ${-44 * zoom})`}>
        <foreignObject x={-120} y={-130} width={240} height={130} className={selected ? "" : "pointer-events-none"}>
          <div className="flex h-full flex-col items-center justify-end">
            <div onPointerDown={(event) => event.stopPropagation()} className="relative w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-800 shadow-md" aria-live="polite">
              <p className="font-bold" style={{ color: team.color }}>
                {agent.role} · {agent.desk}
              </p>
              <p className="mt-1 leading-snug">“{selected ? agent.greeting : (state?.task ?? agent.greeting)}”</p>
              {state && (
                <p className="mt-1 text-[10px]" style={{ color: STATUS_COLORS[state.status] }}>
                  ● {STATUS_LABELS[state.status]} · {state.task}
                </p>
              )}
              {selected && agent.href && (
                <Link href={agent.href} className="mt-1.5 inline-block font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-600">
                  {agent.desk} 열기 →
                </Link>
              )}
              <span className="absolute top-full left-1/2 -mt-1.5 size-3 -translate-x-1/2 rotate-45 border-r border-b border-slate-300 bg-white" aria-hidden="true" />
            </div>
          </div>
        </foreignObject>
      </g>
    </g>
  );
}

function ZoneLabel({ en, ko, label, zoom }: { en: string; ko: string; label: Point3; zoom: number }) {
  const [sx, sy] = iso(label.x, label.y, label.z);
  return (
    <g transform={`translate(${sx} ${sy}) scale(${1 / zoom})`} className="pointer-events-none">
      <foreignObject x={-130} y={-22} width={260} height={44}>
        <div className="flex h-full items-center justify-center">
          <span className="rounded border border-slate-400 bg-white px-1.5 py-0.5 text-center leading-tight whitespace-nowrap text-slate-800 shadow-sm">
            <span className="block text-[10px] font-extrabold tracking-wide">{en}</span>
            <span className="block text-[9px] text-slate-500">{ko}</span>
          </span>
        </div>
      </foreignObject>
    </g>
  );
}

// 업무 연결(데이터 파이프라인): 두 에이전트 사이를 흐르는 점선 + 이동하는 데이터 점
function PipelineLine({ from, to }: { from: Point3; to: Point3 }) {
  const [x1, y1] = iso(from.x, from.y, from.z + 1.2);
  const [x2, y2] = iso(to.x, to.y, to.z + 1.2);
  const path = `M ${x1} ${y1} Q ${(x1 + x2) / 2} ${Math.min(y1, y2) - 50} ${x2} ${y2}`;
  return (
    <g className="pointer-events-none">
      <path d={path} fill="none" stroke={STATUS_COLORS.connected} strokeWidth={3} strokeDasharray="8 6" strokeLinecap="round">
        <animate attributeName="stroke-dashoffset" values="28;0" dur="0.8s" repeatCount="indefinite" />
      </path>
      <circle r={4} fill="#fff" stroke={STATUS_COLORS.connected} strokeWidth={2}>
        <animateMotion path={path} dur="1.6s" repeatCount="indefinite" />
      </circle>
    </g>
  );
}

function MovePath({ path, color }: { path: Point3[]; color: string }) {
  return (
    <polyline
      points={path.map((point) => iso(point.x, point.y, point.z).join(",")).join(" ")}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeDasharray="4 5"
      strokeOpacity={0.7}
      className="pointer-events-none"
    />
  );
}

export function Office2D() {
  const camera = useOfficeStore((state) => state.camera);
  const setCamera = useOfficeStore((state) => state.setCamera);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const selectAgent = useOfficeStore((state) => state.selectAgent);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number; camera: OfficeCamera } | null>(null);

  // 휠 줌: 페이지 스크롤을 막아야 하므로 passive가 아닌 리스너를 직접 등록한다.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { camera: current, setCamera: update } = useOfficeStore.getState();
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
      update({ ...current, zoom });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const rect = cameraRect(camera);

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, camera };
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const scale = rect.w / event.currentTarget.clientWidth;
    const delta = fromIso((event.clientX - drag.x) * scale, (event.clientY - drag.y) * scale);
    setCamera({ ...drag.camera, x: drag.camera.x - delta.x, y: drag.camera.y - delta.y });
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const ordered = [...AGENTS].sort((a, b) => {
    const spotA = agentSpot(a, agentStates[a.id]?.status);
    const spotB = agentSpot(b, agentStates[b.id]?.status);
    return spotA.x + spotA.y + spotA.z - (spotB.x + spotB.y + spotB.z);
  });
  const bubbleIds = [...new Set([selectedAgentId, hoveredId].filter((id): id is string => id !== null))];

  return (
    <svg
      ref={svgRef}
      viewBox={`${rect.x} ${rect.y} ${rect.w} ${rect.h}`}
      className="absolute inset-0 size-full cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      aria-label="관리자 사무실 2D 뷰 (드래그로 이동, 휠로 확대)"
    >
      <defs>
        <linearGradient id="office-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5c8e4" />
          <stop offset="1" stopColor="#eef6fc" />
        </linearGradient>
        <radialGradient id="office-holo">
          <stop offset="0" stopColor="#a5f3fc" stopOpacity={0.95} />
          <stop offset="1" stopColor={COLORS.core} stopOpacity={0} />
        </radialGradient>
      </defs>
      <OfficeScene />
      {AGENTS.map((agent) => {
        const path = agentPath(agent, agentStates[agent.id]?.status);
        return path.length > 0 ? <MovePath key={agent.id} path={path} color={teamOf(agent.team).color} /> : null;
      })}
      {ZONES.map((zone) => (
        <ZoneLabel key={zone.id} {...zone} zoom={camera.zoom} />
      ))}
      {AGENTS.map((agent) => {
        const state = agentStates[agent.id];
        const target = state?.status === "connected" && state.target_agent_id ? agentById(state.target_agent_id) : undefined;
        if (!target) return null;
        return <PipelineLine key={agent.id} from={agentSpot(agent, state?.status)} to={agentSpot(target, agentStates[target.id]?.status)} />;
      })}
      {ordered.map((agent) => (
        <AgentNode
          key={agent.id}
          agent={agent}
          state={agentStates[agent.id]}
          selected={agent.id === selectedAgentId}
          onSelect={selectAgent}
          onHover={setHoveredId}
        />
      ))}
      {bubbleIds.map((id) => {
        const agent = agentById(id);
        return agent ? <AgentBubble key={id} agent={agent} state={agentStates[id]} selected={id === selectedAgentId} zoom={camera.zoom} /> : null;
      })}
    </svg>
  );
}
