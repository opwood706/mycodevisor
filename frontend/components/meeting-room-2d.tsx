"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { AgentSprite, DecalShape, FurnitureBox, SHEET_DRAW_H, SheetSprite, WallBanner } from "@/components/office-2d";
import { CLICK_SLOP } from "@/components/office-3d";
import { LIFT, TILE_H, TILE_W, agentDuty, agentTitle, iso, type Box } from "@/lib/office-layout";
import {
  BACK_FURNITURE,
  BACK_WALL,
  FRONT_FURNITURE,
  GLASS,
  LENS,
  PROJECTOR,
  REFLECTION_DEPTH,
  SCREEN,
  SCREEN_CASE,
  SCREEN_X,
  SEATS,
  SEAT_TOP_Z,
  SHELL,
  SIGN,
  TABLE_BOXES,
  chairBoxes,
  inFrontOfTable,
  type Seat,
} from "@/lib/meeting-layout";
import { useMeetingPoses, type MeetingPose } from "@/lib/meeting-motion";
import { FRAME_MS, spriteCell, useSpriteClock, useSpriteStore } from "@/lib/office-sprites";
import type { MeetingViewProps, Participant } from "@/components/meeting-room";

// 회의실 2D(아이소메트릭) 뷰. 3D와 같은 배치를 사무실 2D 뷰의 부품으로 그린다.

const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;
const VIEW = { x: 30, y: 74, w: 660, h: 410 }; // 방 전체가 들어오는 중심과 크기
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 3;

const CHAIR_BOXES = SEATS.flatMap(chairBoxes);
const middle = (box: Box) => ({ x: box.x + box.w / 2, y: box.y + box.d / 2 });

type Item = { depth: number; z: number; node: ReactNode };
const boxItems = (boxes: Box[], name: string): Item[] =>
  boxes.map((box, index) => {
    const { x, y } = middle(box);
    return { depth: x + y, z: box.z ?? 0, node: <FurnitureBox key={`${name}${index}`} {...box} /> };
  });
const BACK_ITEMS = boxItems([...BACK_FURNITURE, ...CHAIR_BOXES.filter((box) => !inFrontOfTable(middle(box)))], "back");
const FRONT_ITEMS = boxItems([...FRONT_FURNITURE, ...CHAIR_BOXES.filter((box) => inFrontOfTable(middle(box)))], "front");
const byDepth = (a: Item, b: Item) => a.depth - b.depth || a.z - b.z;

// 회로선·키보드처럼 아주 얇은 것은 외곽선에 묻히므로 윗면만 칠한다.
const FLAT = 0.01;
function FlatBox({ x, y, z = 0, w, d, color }: Box) {
  return <path d={`M ${at(x, y, z)} L ${at(x + w, y, z)} L ${at(x + w, y + d, z)} L ${at(x, y + d, z)} Z`} fill={color} stroke={color} strokeWidth={0.8} />;
}

const at = (x: number, y: number, z: number) => iso(x, y, z).join(" ");
const BEAM_CORNERS: [number, number][] = [
  [SCREEN.to, SCREEN.z2],
  [SCREEN.from, SCREEN.z2],
  [SCREEN.from, SCREEN.z1],
  [SCREEN.to, SCREEN.z1],
];
const [LENS_X, LENS_Y] = iso(LENS.x, LENS.y, LENS.z);
const SCREEN_W = SCREEN.to - SCREEN.from;
const SCREEN_H = SCREEN.z2 - SCREEN.z1;

// 벽에 비친 화면과, 바닥에 뒤집혀 흐려지는 반사
function Projection({ slide }: { slide: HTMLCanvasElement }) {
  const href = useMemo(() => slide.toDataURL(), [slide]);
  const [wallX, wallY] = iso(SCREEN_X, SCREEN.to, SCREEN.z2);
  const [floorX, floorY] = iso(0, SCREEN.to, 0);
  return (
    <g className="pointer-events-none">
      <image href={href} width={SCREEN_W} height={SCREEN_H} preserveAspectRatio="none" transform={`matrix(${HALF_W} ${-HALF_H} 0 ${LIFT} ${wallX} ${wallY})`}>
        <animate attributeName="opacity" values="1;0.94;1;0.97;1" dur="2.6s" repeatCount="indefinite" />
      </image>
      <g transform={`matrix(${HALF_W} ${-HALF_H} ${HALF_W} ${HALF_H} ${floorX} ${floorY})`} mask="url(#meeting-reflection)">
        <image href={href} width={SCREEN_W} height={REFLECTION_DEPTH} preserveAspectRatio="none" transform={`matrix(1 0 0 -1 0 ${REFLECTION_DEPTH})`} />
      </g>
    </g>
  );
}

function Beam() {
  return (
    <g className="pointer-events-none">
      {BEAM_CORNERS.map(([y, z], i) => {
        const [nextY, nextZ] = BEAM_CORNERS[(i + 1) % 4];
        return <path key={i} d={`M ${LENS_X} ${LENS_Y} L ${at(SCREEN_X, y, z)} L ${at(SCREEN_X, nextY, nextZ)} Z`} fill="url(#meeting-beam)" />;
      })}
      <circle cx={LENS_X} cy={LENS_Y} r={3} fill="#fff" />
      <circle cx={LENS_X} cy={LENS_Y} r={8} fill="#e0f2fe" fillOpacity={0.45} />
    </g>
  );
}

// 앉으면 그림의 다리 부분을 잘라 내고 엉덩이를 좌판에 맞춘다.
const SIT_CUT = 13;
const SIT_DROP = SIT_CUT - SEAT_TOP_Z * LIFT;
function Person({ participant: { agent }, pose }: { participant: Participant; pose: MeetingPose }) {
  const sheet = useSpriteStore((store) => store.sheets[agent.sprite]);
  const now = useSpriteClock();
  const { position, heading, moving, seated } = pose;
  const [x, y] = iso(position.x, position.y);
  const { col, row } = spriteCell(moving ? "walk" : "idle", Math.floor(now / FRAME_MS / (moving ? 1 : 3)));
  // 시트의 걷기 그림은 화면 오른쪽을 본다.
  const flip = (moving || seated) && heading.x - heading.y < 0 ? "scale(-1 1)" : undefined;
  return (
    <g transform={`translate(${x} ${y})`} className="pointer-events-none">
      {!seated && <ellipse rx={9} ry={3.5} fillOpacity={0.2} />}
      <g transform={seated ? `translate(0 ${SIT_DROP})` : undefined}>
        <g transform={flip} clipPath={seated ? "url(#meeting-seated)" : undefined}>
          {sheet ? <SheetSprite sheet={sheet} col={col} row={row} /> : <AgentSprite agent={agent} robot={agent.robot ?? false} />}
        </g>
      </g>
    </g>
  );
}

// 이름표는 프로젝터와 빛줄기에 가리지 않게 맨 위에 따로 그린다.
function NameTag({ participant: { agent, member }, pose: { position, seated } }: { participant: Participant; pose: MeetingPose }) {
  const [x, y] = iso(position.x, position.y);
  const top = y - SHEET_DRAW_H + 1 + (seated ? SIT_DROP : 0);
  return (
    <text x={x} y={top} textAnchor="middle" fontSize={8} fontWeight={700} fill={member?.is_me ? "#0369a1" : "#334155"} stroke="#fff" strokeWidth={3} paintOrder="stroke" className="pointer-events-none">
      {member ? `${member.display_name} · ${agentTitle(agent)}` : `${agentTitle(agent)} · ${agentDuty(agent)}`}
    </text>
  );
}

function SeatButton({ seat, selected, onSelect }: { seat: Seat; selected: boolean; onSelect: () => void }) {
  const [x, y] = iso(seat.x, seat.y);
  return (
    <g
      transform={`translate(${x} ${y})`}
      role="button"
      tabIndex={0}
      aria-label={`${seat.label} 선택`}
      aria-pressed={selected}
      className="group cursor-pointer outline-none"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onSelect();
      }}
    >
      <rect x={-17} y={-32} width={34} height={42} rx={8} fill="transparent" strokeWidth={2} className={selected ? "stroke-sky-600" : "stroke-transparent group-hover:stroke-amber-400 group-focus-visible:stroke-amber-400"} />
    </g>
  );
}

export function MeetingRoom2D({ participants, slide, selectedSeatId, onSelectSeat }: MeetingViewProps) {
  const poses = useMeetingPoses();
  const [camera, setCamera] = useState({ x: VIEW.x, y: VIEW.y, zoom: 1 });
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number; camera: typeof camera } | null>(null);

  // 휠 줌: 페이지 스크롤을 막아야 하므로 passive가 아닌 리스너를 직접 등록한다.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setCamera((current) => ({ ...current, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1))) }));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, camera };
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const scale = event.currentTarget.getScreenCTM()?.a;
    if (!drag || !scale) return;
    setCamera({ ...drag.camera, x: drag.camera.x - (event.clientX - drag.x) / scale, y: drag.camera.y - (event.clientY - drag.y) / scale });
  };
  // 의자는 pointerdown을 막으므로 여기까지 오면 빈 곳이다. 끌지 않고 누르기만 했으면 선택을 푼다.
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (drag && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= CLICK_SLOP) onSelectSeat(null);
    dragRef.current = null;
  };

  // 화가 알고리즘: 테이블 뒤쪽 → 테이블 → 앞쪽 순서로, 각 묶음 안에서는 뒤에 있는 것부터 그린다.
  const back = [...BACK_ITEMS];
  const front = [...FRONT_ITEMS];
  const people = participants.flatMap((participant) => {
    const pose = poses[participant.agent.id]; // 막 들어온 사람은 아직 위치가 없다.
    return pose ? [{ participant, pose }] : [];
  });
  for (const { participant, pose } of people) {
    const { x, y } = pose.position;
    (inFrontOfTable(pose.position) ? front : back).push({ depth: x + y + 0.02, z: 1, node: <Person key={participant.agent.id} participant={participant} pose={pose} /> });
  }
  const w = VIEW.w / camera.zoom;
  const h = VIEW.h / camera.zoom;
  return (
    <svg
      ref={svgRef}
      viewBox={`${camera.x - w / 2} ${camera.y - h / 2} ${w} ${h}`}
      className="absolute inset-0 size-full cursor-grab touch-none bg-[#e6dfd4] select-none active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      <defs>
        <linearGradient id="office-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5c8e4" />
          <stop offset="1" stopColor="#eef6fc" />
        </linearGradient>
        <radialGradient id="meeting-beam" gradientUnits="userSpaceOnUse" cx={LENS_X} cy={LENS_Y} r={LENS.x * HALF_W * 1.7}>
          <stop offset="0" stopColor="#fff" stopOpacity={0.5} />
          <stop offset="1" stopColor="#bfe6ff" stopOpacity={0.05} />
        </radialGradient>
        <linearGradient id="meeting-reflection-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.5} />
          <stop offset="1" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <mask id="meeting-reflection" maskUnits="userSpaceOnUse" x={0} y={0} width={SCREEN_W} height={REFLECTION_DEPTH}>
          <rect width={SCREEN_W} height={REFLECTION_DEPTH} fill="url(#meeting-reflection-fade)" />
        </mask>
        <clipPath id="meeting-seated">
          <rect x={-40} y={-SHEET_DRAW_H - 10} width={80} height={SHEET_DRAW_H + 10 - SIT_CUT} />
        </clipPath>
      </defs>
      {SHELL.map((box, index) => (
        <FurnitureBox key={index} {...box} />
      ))}
      {BACK_WALL.map((decal, index) => (
        <DecalShape key={index} {...decal} />
      ))}
      <WallBanner {...SIGN} />
      {SCREEN_CASE.map((box, index) => (
        <FurnitureBox key={index} {...box} />
      ))}
      <Projection slide={slide} />
      {back.sort(byDepth).map((item) => item.node)}
      {TABLE_BOXES.map((box, index) => (box.h < FLAT ? <FlatBox key={index} {...box} /> : <FurnitureBox key={index} {...box} />))}
      {front.sort(byDepth).map((item) => item.node)}
      {GLASS.map((box, index) => (
        <FurnitureBox key={index} {...box} />
      ))}
      <Beam />
      {PROJECTOR.map((box, index) => (
        <FurnitureBox key={index} {...box} />
      ))}
      {people.map((person) => (
        <NameTag key={person.participant.agent.id} {...person} />
      ))}
      {SEATS.map((seat) => (
        <SeatButton key={seat.id} seat={seat} selected={seat.id === selectedSeatId} onSelect={() => onSelectSeat(seat.id)} />
      ))}
    </svg>
  );
}
