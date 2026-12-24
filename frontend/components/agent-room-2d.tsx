"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { AgentSprite, DecalShape, FurnitureBox, SHEET_DRAW_H, SheetSprite, WallBanner } from "@/components/office-2d";
import { BACK_FURNITURE, BACK_WALL, FRONT_FURNITURE, ISLANDS, SHELL, SIGN, agentChair, occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import { SEAT_TOP_Z, type Seat } from "@/lib/meeting-layout";
import { LIFT, iso, type Box } from "@/lib/office-layout";
import { FRAME_MS, spriteCell, useSpriteClock, useSpriteStore } from "@/lib/office-sprites";

// 에이전트실 2D(아이소메트릭) 뷰. 3D와 같은 배치를 사무실 2D 뷰의 부품으로 그린다.

const VIEW = { x: 30, y: 74, w: 660, h: 410 }; // 방 전체가 들어오는 중심과 크기(회의실과 같은 크기의 방)
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 3;
const DRAG_SLOP = 4;

type Item = { depth: number; z: number; node: ReactNode };
const byDepth = (a: Item, b: Item) => a.depth - b.depth || a.z - b.z;
const boxItems = (boxes: Box[], name: string): Item[] =>
  boxes.map((box, index) => ({ depth: box.x + box.w / 2 + box.y + box.d / 2, z: box.z ?? 0, node: <FurnitureBox key={`${name}${index}`} {...box} /> }));

// 빛나는 선처럼 아주 얇은 것은 외곽선에 묻히므로 윗면만 칠한다.
const FLAT = 0.01;
const at = (x: number, y: number, z: number) => iso(x, y, z).join(" ");
function FlatBox({ x, y, z = 0, w, d, color }: Box) {
  return <path d={`M ${at(x, y, z)} L ${at(x + w, y, z)} L ${at(x + w, y + d, z)} L ${at(x, y + d, z)} Z`} fill={color} stroke={color} strokeWidth={0.8} />;
}

// 앉으면 그림의 다리 부분을 잘라 내고 엉덩이를 좌판에 맞춘다(회의실과 같다).
const SIT_CUT = 13;
const SIT_DROP = SIT_CUT - SEAT_TOP_Z * LIFT;
function Person({ occupant: { agent, seat } }: { occupant: Occupant }) {
  const sheet = useSpriteStore((store) => store.sheets[agent.sprite]);
  const now = useSpriteClock();
  const [x, y] = iso(seat.x, seat.y);
  // 자리마다 프레임 위상을 어긋나게 해서 모두 같은 박자로 타이핑하지 않게 한다.
  const { col, row } = spriteCell("work", Math.floor(now / FRAME_MS) + Math.round(seat.x + seat.y));
  const flip = seat.facing.x - seat.facing.y < 0 ? "scale(-1 1)" : undefined;
  return (
    <g transform={`translate(${x} ${y})`} className="pointer-events-none">
      <g transform={`translate(0 ${SIT_DROP})`}>
        <g transform={flip} clipPath="url(#agent-room-seated)">
          {sheet ? <SheetSprite sheet={sheet} col={col} row={row} /> : <AgentSprite agent={agent} robot={agent.robot ?? false} />}
        </g>
      </g>
    </g>
  );
}

// 이름표는 모니터에 가리지 않게 맨 위에 따로 그린다.
function NameTag({ occupant }: { occupant: Occupant }) {
  const [x, y] = iso(occupant.seat.x, occupant.seat.y);
  return (
    <text x={x} y={y - SHEET_DRAW_H + 1 + SIT_DROP} textAnchor="middle" fontSize={8} fontWeight={700} fill={occupant.member?.is_me ? "#0369a1" : "#334155"} stroke="#fff" strokeWidth={3} paintOrder="stroke" className="pointer-events-none">
      {occupantTitle(occupant)}
    </text>
  );
}

// 한 줄의 의자와 그 자리에 앉은 사람
function rowItems(seats: Seat[], occupants: Occupant[], name: string): Item[] {
  return [
    ...boxItems(seats.flatMap(agentChair), name),
    ...occupants.filter((occupant) => seats.includes(occupant.seat)).map((occupant) => ({ depth: occupant.seat.x + occupant.seat.y + 0.02, z: 1, node: <Person key={occupant.agent.id} occupant={occupant} /> })),
  ];
}

export function AgentRoom2D({ occupants }: { occupants: Occupant[] }) {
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
    if (!drag || !scale || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= DRAG_SLOP) return;
    setCamera({ ...drag.camera, x: drag.camera.x - (event.clientX - drag.x) / scale, y: drag.camera.y - (event.clientY - drag.y) / scale });
  };

  const w = VIEW.w / camera.zoom;
  const h = VIEW.h / camera.zoom;
  return (
    <svg
      ref={svgRef}
      viewBox={`${camera.x - w / 2} ${camera.y - h / 2} ${w} ${h}`}
      className="absolute inset-0 size-full cursor-grab touch-none bg-[#e6dfd4] select-none active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      <defs>
        <clipPath id="agent-room-seated">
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
      {/* 화가 알고리즘: 뒤쪽 가구 → 섬마다 안쪽 줄 → 책상 → 앞쪽 줄 → 앞쪽 가구. 묶음 안에서는 뒤에 있는 것부터 그린다. */}
      {boxItems(BACK_FURNITURE, "back").sort(byDepth).map((item) => item.node)}
      {ISLANDS.map((island, index) => (
        <g key={index}>
          {rowItems(island.backSeats, occupants, `back${index}-`).sort(byDepth).map((item) => item.node)}
          {island.table.map((box, boxIndex) => (box.h < FLAT ? <FlatBox key={boxIndex} {...box} /> : <FurnitureBox key={boxIndex} {...box} />))}
          {rowItems(island.frontSeats, occupants, `front${index}-`).sort(byDepth).map((item) => item.node)}
        </g>
      ))}
      {boxItems(FRONT_FURNITURE, "front").sort(byDepth).map((item) => item.node)}
      {occupants.map((occupant) => (
        <NameTag key={occupant.agent.id} occupant={occupant} />
      ))}
    </svg>
  );
}
