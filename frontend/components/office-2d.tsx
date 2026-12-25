"use client";

import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canOpenPage, useAppStore } from "@/lib/app-store";
import { FLOORS } from "@/lib/office-floors";
import {
  COLORS,
  FLOOR_EDGE,
  FLOOR_SIZE,
  LIFT,
  MEETING_ROOM_NAME,
  SKY,
  STATUS_COLORS,
  STATUS_LABELS,
  TILE_H,
  TILE_W,
  agentById,
  agentDuty,
  agentSpot,
  agentTitle,
  cameraRect,
  fromIso,
  iso,
  teamOf,
  type Agent,
  type Banner,
  type Box,
  type Decal,
  type DoorId,
  type OfficeDoor,
  type OfficeFloor,
  type Patch,
  type Point3,
  type Rug,
} from "@/lib/office-layout";
import { D_MARK_PATH, D_MARK_WIDTH } from "@/lib/brand-mark";
import type { OfficeAgentState } from "@/lib/office";
import { memberOf, useOfficeStore, type OfficeCamera } from "@/lib/office-store";
import {
  CELL_INSET,
  FRAME_MS,
  SHEET_COLS,
  SHEET_ROWS,
  spriteCell,
  spriteStateOf,
  useSpriteClock,
  useSpriteStore,
  type SpriteSheet,
  type StatusChange,
} from "@/lib/office-sprites";
import { useMotion, type AgentPose } from "@/lib/office-motion";

const TILE_HALF_W = TILE_W / 2;
const TILE_HALF_H = TILE_H / 2;
const LIFT_PX = LIFT;

// 직원이 가구보다 앞(카메라 쪽)에 있는지: 가구 바닥 면의 앞쪽 끝(x+w 또는 y+d)을 넘어서 있으면 앞이다.
const EDGE = 0.02;
function inFrontOf(point: Point3, box: Box) {
  if (box.arc) return point.x + point.y >= (box.depth ?? 0); // 부채꼴은 띠가 직원의 앞쪽인지 뒤쪽인지로 정한다
  return point.x >= box.x + box.w - EDGE || point.y >= box.y + box.d - EDGE;
}

// 직원을 끼워 그릴 위치: 직원보다 뒤에 있는 가구 중 가장 나중에 그리는 것의 번호(-1이면 맨 앞)
function drawSlot(furniture: Box[], point: Point3) {
  let slot = -1;
  furniture.forEach((box, index) => {
    if (inFrontOf(point, box)) slot = index;
  });
  return slot;
}

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 3;
const CLICK_SLOP = 4; // 이보다 적게 움직이면 드래그가 아니라 클릭으로 본다(px)

function points(corners: [number, number, number][]): string {
  return corners.map(([x, y, z]) => iso(x, y, z).join(",")).join(" ");
}

function fillOf(color: string) {
  return color === SKY ? "url(#office-sky)" : color;
}

// ---- 정적 공간 (카메라가 바뀌어도 다시 그리지 않는다) ----

// 벽면에 맞춰 기울인 좌표계: 방 안에서 볼 때 왼쪽 위가 원점이고 단위는 바닥 1칸·높이 1이다.
function wallMatrix({ plane, at, from, to, z2 }: Decal) {
  // 방 안에서 보면 x=at 벽은 y가 줄어드는 쪽으로, y=at 벽은 x가 늘어나는 쪽으로 읽는다.
  const [ox, oy] = plane === "x" ? iso(at, to, z2) : iso(from, at, z2);
  const [ux, uy] = plane === "x" ? [TILE_HALF_W, -TILE_HALF_H] : [TILE_HALF_W, TILE_HALF_H];
  return `matrix(${ux} ${uy} 0 ${LIFT_PX} ${ox} ${oy})`;
}

export function DecalShape(decal: Decal) {
  const { plane, at, from, to, z1, z2, color, src } = decal;
  if (src) return <image href={src} transform={wallMatrix(decal)} width={to - from} height={z2 - z1} preserveAspectRatio="none" />;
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

// 색을 amount(0~1)만큼 어둡게 한다. 곡면 조각의 이음매가 보이지 않게 덧칠 대신 색을 직접 계산한다.
function darken(color: string, amount: number) {
  const channels = [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - amount)));
  return `rgb(${channels.join(" ")})`;
}

// 부채꼴 띠: 카메라(+x, +y) 쪽을 보는 안쪽·바깥쪽 옆면과 윗면
const ARC_STEP = 4; // 한 조각의 각도
function IsoArc({ x, y, z = 0, w, h, color, arc }: Box & { arc: NonNullable<Box["arc"]> }) {
  const [cx, cy, outer] = [x + w / 2, y + w / 2, w / 2];
  const count = Math.max(2, Math.round((arc.to - arc.from) / ARC_STEP));
  const angles = Array.from({ length: count + 1 }, (_, i) => ((arc.from + ((arc.to - arc.from) * i) / count) * Math.PI) / 180);
  const at = (radius: number, angle: number, height: number): [number, number, number] => [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), height];
  const side = (radius: number, inward: boolean) =>
    angles.slice(1).map((end, i) => {
      const start = angles[i];
      const facing = Math.cos((start + end) / 2) + Math.sin((start + end) / 2);
      if (inward ? facing >= 0 : facing <= 0) return null;
      const corners = points([at(radius, start, z), at(radius, end, z), at(radius, end, z + h), at(radius, start, z + h)]);
      const shade = darken(color, 0.05 + 0.1 * Math.abs(Math.cos(start)));
      return <polygon key={`${radius}-${i}`} points={corners} fill={shade} stroke={shade} strokeWidth={0.6} />;
    });
  return (
    <g strokeLinejoin="round">
      {side(arc.inner, true)}
      {side(outer, false)}
      <polygon points={points([...angles.map((angle) => at(outer, angle, z + h)), ...[...angles].reverse().map((angle) => at(arc.inner, angle, z + h))])} fill={color} stroke={COLORS.outline} strokeWidth={0.8} />
    </g>
  );
}

function IsoBox(box: Box) {
  const { x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, leafScale = 1, round = false, figure, arc, sign } = box;
  const leftFace = points([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const rightFace = points([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]);
  const top = points([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const [figureX, figureY] = iso(x + w / 2, y + d / 2, z + h);
  const [leafX, leafY] = iso(x + w / 2, y + d / 2, z + h + 0.7 * leafScale);
  return (
    <g opacity={opacity}>
      {arc ? (
        <IsoArc {...box} arc={arc} />
      ) : round ? (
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
      {decals.map((decal, index) => (decal.back ? null : <DecalShape key={index} {...decal} />))}
      {sign && <WallBanner {...sign} />}
      {leaves && (
        <g fill={COLORS.plant} stroke="#2f5d38" strokeWidth={1.2} transform={`translate(${leafX} ${leafY}) scale(${leafScale})`}>
          <circle cx={-9} cy={6} r={11} />
          <circle cx={9} cy={6} r={11} />
          <circle cx={0} cy={-4} r={13} />
          <circle cx={-4} cy={-8} r={4} fill="#7cc08a" stroke="none" />
        </g>
      )}
      {figure && (
        <image
          href={figure.src}
          x={figureX - (figure.height * figure.ratio * LIFT_PX) / 2}
          y={figureY - figure.height * LIFT_PX + 3}
          width={figure.height * figure.ratio * LIFT_PX}
          height={figure.height * LIFT_PX}
        />
      )}
    </g>
  );
}

// 직원과 섞어 그리므로 위치가 바뀌지 않는 가구는 다시 그리지 않게 memo로 감싼다.
export const FurnitureBox = memo(IsoBox);

// 벽에 걸린 현수막: 벽면(x=at 또는 y=at)에 맞춰 기울인 사각형과 글자
export function WallBanner(banner: Banner) {
  const { from, to, z1, z2, color, text, textColor, mark, sub } = banner;
  const width = to - from;
  const height = z2 - z1;
  // D 로고는 글자 높이에 맞춰 왼쪽에 두고, 글자는 그만큼 오른쪽으로 옮긴다.
  const markScale = (height * 0.5) / 100;
  const shift = mark ? height * 0.42 : 0;
  // 글자가 판보다 길면 줄인다. 한글은 1칸, 나머지는 0.6칸 폭으로 어림한다.
  const units = [...text].reduce((sum, letter) => sum + (letter >= "가" ? 1 : 0.6), 0);
  const fontSize = Math.min(height * (sub ? 0.46 : 0.66), (width * 0.86) / units);
  return (
    <g transform={wallMatrix(banner)}>
      <rect x={0} y={0} width={width} height={height} rx={0.06} fill={color} stroke={COLORS.outline} strokeWidth={0.03} />
      <rect x={0.12} y={0.1} width={width - 0.24} height={height - 0.2} fill="none" stroke={COLORS.bannerLine} strokeWidth={0.03} />
      {mark && (
        <path d={D_MARK_PATH} fill={COLORS.bannerLine} transform={`translate(${width / 2 - height * 1.62 - (D_MARK_WIDTH * markScale) / 2} ${height * 0.25}) scale(${markScale})`} />
      )}
      <text x={width / 2 + shift} y={height * (sub ? 0.56 : 0.74)} textAnchor="middle" fontSize={fontSize} fontWeight={800} fill={textColor} style={{ fontFamily: "'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif" }}>
        {text}
      </text>
      {sub && (
        <text x={width / 2} y={height * 0.84} textAnchor="middle" fontSize={height * 0.24} fontWeight={600} fill={textColor} style={{ fontFamily: "'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif" }}>
          {sub}
        </text>
      )}
    </g>
  );
}

function FloorPatch({ x, y, w, d, color }: Patch) {
  return <polygon points={points([[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]])} fill={color} />;
}

// 바닥 러그: 글자 위쪽이 방 안쪽 모서리를 향하게 눕힌다.
function FloorRug({ x, y, radius, src }: Rug) {
  const [cx, cy] = iso(x, y);
  return (
    <image
      href={src}
      x={-radius}
      y={-radius}
      width={radius * 2}
      height={radius * 2}
      transform={`matrix(${TILE_W * Math.SQRT1_2} 0 0 ${TILE_H * Math.SQRT1_2} ${cx} ${cy})`}
    />
  );
}

// 벽·바닥·벽 장식만 정적으로 그린다. 가구는 직원과 앞뒤를 맞춰 Office2D에서 섞어 그린다.
const OfficeScene = memo(function OfficeScene({ floor }: { floor: OfficeFloor }) {
  const { ground } = floor;
  // 타일은 가로세로 줄눈, 마루는 x 방향으로 긴 판자와 어긋난 이음매
  const lines = Array.from({ length: FLOOR_SIZE * (ground.plank ? 2 : 1) + 1 }, (_, i) => (ground.plank ? i / 2 : i));
  return (
    <g>
      {floor.walls.map((wall) => (
        <IsoBox key={`${wall.x}-${wall.y}`} {...wall} />
      ))}
      <IsoBox x={0} y={0} z={-0.4} w={FLOOR_SIZE} d={FLOOR_SIZE} h={0.4} color={ground.color} />
      <g stroke={ground.line} strokeOpacity={0.45} strokeWidth={0.8}>
        {lines.map((i) => (
          <polygon key={`x${i}`} points={points([[0, i, 0], [FLOOR_SIZE, i, 0]])} />
        ))}
        {ground.plank
          ? lines.slice(1).flatMap((i) => [1, 5, 9, 13].map((x) => <polygon key={`j${i}-${x}`} points={points([[x + ((i * 6) % 4), i - 0.5, 0], [x + ((i * 6) % 4), i, 0]])} />))
          : lines.map((i) => <polygon key={`y${i}`} points={points([[i, 0, 0], [i, FLOOR_SIZE, 0]])} />)}
      </g>
      {floor.patches.map((patch) => (
        <FloorPatch key={`${patch.x}-${patch.y}`} {...patch} />
      ))}
      {floor.rugs.map((rug) => (
        <FloorRug key={rug.src} {...rug} />
      ))}
      {[...FLOOR_EDGE, ...floor.wallDecals].map((decal, index) => (
        <DecalShape key={index} {...decal} />
      ))}
      {floor.banners.map((banner) => (
        <WallBanner key={banner.text} {...banner} />
      ))}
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

export function AgentSprite({ agent, robot }: { agent: Agent; robot: boolean }) {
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

// 시트 캐릭터 높이(viewBox 단위). 폭은 셀 비율로 정한다.
export const SHEET_DRAW_H = 56;

// 스프라이트 시트에서 셀 하나만 잘라 그린다. 중첩 svg의 viewBox가 셀 영역이고, 바깥은 잘린다.
export function SheetSprite({ sheet, col, row }: { sheet: SpriteSheet; col: number; row: number }) {
  const cellW = sheet.width / SHEET_COLS;
  const cellH = sheet.height / SHEET_ROWS;
  const insetX = cellW * CELL_INSET;
  const insetY = cellH * CELL_INSET;
  const drawW = (SHEET_DRAW_H * cellW) / cellH;
  return (
    <svg
      x={-drawW / 2}
      y={-SHEET_DRAW_H}
      width={drawW}
      height={SHEET_DRAW_H}
      viewBox={`${col * cellW + insetX} ${row * cellH + insetY} ${cellW - insetX * 2} ${cellH - insetY * 2}`}
      preserveAspectRatio="xMidYMax meet"
      overflow="hidden"
    >
      <image href={sheet.url} width={sheet.width} height={sheet.height} />
    </svg>
  );
}

// 역할별 시트가 준비되면 상태에 맞는 프레임을, 아니면 기존 도형 캐릭터를 그린다.
function AgentFigure({ agent, state, change, pose }: { agent: Agent; state: OfficeAgentState | undefined; change: StatusChange | undefined; pose: AgentPose }) {
  const sheet = useSpriteStore((store) => store.sheets[agent.sprite]);
  const now = useSpriteClock();
  const robot = agent.robot ?? false;
  // 걷기 프레임은 오른쪽을 본다. 화면 왼쪽(바닥 x - y가 줄어드는 쪽)으로 걸을 때만 좌우를 뒤집는다.
  const flip = pose.moving && pose.heading.x - pose.heading.y < 0 ? "scale(-1 1)" : undefined;
  if (!sheet) {
    return (
      <>
        <g transform={flip}>
          <AgentSprite agent={agent} robot={robot} />
        </g>
        {state && <circle cx={robot ? 13 : 10} cy={robot ? -38 : -35} r={3.5} fill={STATUS_COLORS[state.status]} stroke="#fff" strokeWidth={1.2} />}
      </>
    );
  }
  const atDesk = Math.hypot(pose.position.x - agent.home.x, pose.position.y - agent.home.y) < 0.05;
  const spriteState = spriteStateOf(state?.status, change, now, pose.moving, atDesk);
  // 에이전트마다 프레임 위상을 어긋나게 해서 모두 같은 박자로 움직이지 않게 한다.
  const { col, row } = spriteCell(spriteState, Math.floor(now / FRAME_MS) + Math.round(agent.home.x + agent.home.y));
  return (
    <>
      <g transform={flip}>
        <SheetSprite sheet={sheet} col={col} row={row} />
      </g>
      {state && <circle cx={13} cy={-SHEET_DRAW_H + 4} r={3.5} fill={STATUS_COLORS[state.status]} stroke="#fff" strokeWidth={1.2} />}
    </>
  );
}

function AgentNode({
  agent,
  state,
  change,
  pose,
  selected,
  onSelect,
  onHover,
}: {
  agent: Agent;
  state: OfficeAgentState | undefined;
  change: StatusChange | undefined;
  pose: AgentPose;
  selected: boolean;
  onSelect: (agentId: string) => void;
  onHover: (agentId: string | null) => void;
}) {
  const [sx, sy] = iso(pose.position.x, pose.position.y, pose.position.z);
  const member = useOfficeStore((store) => memberOf(store.members, agent.id));
  const busy = state?.status === "working" || state?.status === "connected";
  return (
    <g transform={`translate(${sx} ${sy})`}>
      {member && (
        <text y={-SHEET_DRAW_H - 6} textAnchor="middle" fontSize={10} fontWeight={700} fill={member.is_me ? "#0369a1" : "#334155"} stroke="#fff" strokeWidth={3} paintOrder="stroke" className="pointer-events-none">
          {member.display_name}
        </text>
      )}
      <g
        role="button"
        tabIndex={0}
        aria-label={`${agentTitle(agent)} · ${agentDuty(agent)}`}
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
          <AgentFigure agent={agent} state={state} change={change} pose={pose} />
        </g>
        <rect x={-16} y={-SHEET_DRAW_H} width={32} height={SHEET_DRAW_H + 4} fill="transparent" />
      </g>
    </g>
  );
}

function AgentBubble({
  agent,
  state,
  pose,
  selected,
  zoom,
  onEnterMeetingRoom,
}: {
  agent: Agent;
  state: OfficeAgentState | undefined;
  pose: AgentPose;
  selected: boolean;
  zoom: number;
  onEnterMeetingRoom: () => void;
}) {
  const [sx, sy] = iso(pose.position.x, pose.position.y, pose.position.z);
  const member = useOfficeStore((store) => memberOf(store.members, agent.id));
  const isAdmin = useAppStore((state) => state.isAdmin);
  const team = teamOf(agent.team);
  return (
    <g transform={`translate(${sx} ${sy})`}>
      <g transform={`scale(${1 / zoom}) translate(0 ${-44 * zoom})`}>
        <foreignObject x={-120} y={-220} width={240} height={220} className={selected ? "" : "pointer-events-none"}>
          <div className="flex h-full flex-col items-center justify-end">
            <div onPointerDown={(event) => event.stopPropagation()} className="relative w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-800 shadow-md" aria-live="polite">
              <p className="font-bold" style={{ color: team.color }}>
                {member && `${member.display_name} · `}
                {agentTitle(agent)} · {agentDuty(agent)}
              </p>
              <p className="mt-1 leading-snug">“{selected ? agent.greeting : (state?.task ?? agent.greeting)}”</p>
              {state && (
                <p className="mt-1 text-[10px]" style={{ color: STATUS_COLORS[state.status] }}>
                  ● {STATUS_LABELS[state.status]} · {state.task}
                </p>
              )}
              {selected && agent.href && canOpenPage(agent.href, isAdmin) && (
                <Button asChild size="sm" className="mt-2 w-full">
                  <Link href={agent.href}>
                    작업장 이동
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              )}
              {selected && (
                <Button type="button" size="sm" variant="outline" className="mt-1.5 w-full" onClick={onEnterMeetingRoom}>
                  {MEETING_ROOM_NAME} 이동
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
              <span className="absolute top-full left-1/2 -mt-1.5 size-3 -translate-x-1/2 rotate-45 border-r border-b border-slate-300 bg-white" aria-hidden="true" />
            </div>
          </div>
        </foreignObject>
      </g>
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

// 누르면 다른 공간으로 가는 문(회의실, 엘리베이터, 메인화면)
function Door({ label, boxes, onEnter }: OfficeDoor & { onEnter: () => void }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      className="cursor-pointer"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onEnter}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onEnter();
      }}
    >
      {boxes.map((box, index) => (
        <FurnitureBox key={index} {...box} />
      ))}
    </g>
  );
}

export function Office2D({ onEnter }: { onEnter: (door: DoorId) => void }) {
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const camera = useOfficeStore((state) => state.camera);
  const setCamera = useOfficeStore((state) => state.setCamera);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const selectAgent = useOfficeStore((state) => state.selectAgent);
  const bubbleOpen = useOfficeStore((state) => state.bubbleOpen);
  const closeBubble = useOfficeStore((state) => state.closeBubble);
  const agents = useOfficeStore((state) => state.officeAgents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const statusChanges = useOfficeStore((state) => state.statusChanges);
  const poses = useMotion();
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
  // 직원·말풍선은 pointerdown을 막으므로 여기까지 오면 빈 곳이다. 끌지 않고 누르기만 했으면 말풍선을 닫는다.
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (drag && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < CLICK_SLOP) closeBubble();
    dragRef.current = null;
  };

  // 화가 알고리즘: 직원은 자기보다 뒤에 있는 마지막 가구 바로 다음에 그린다.
  // 그래서 책상 뒤에 앉은 직원은 책상·모니터에 하체가 가려지고, 통로를 걷는 직원은 앞쪽 가구 뒤로 지나간다.
  const depth = (agent: Agent) => {
    const { x, y, z } = poses[agent.id].position;
    return x + y + z;
  };
  const slots = new Map<number, Agent[]>();
  for (const agent of [...agents].sort((a, b) => depth(a) - depth(b))) {
    const slot = drawSlot(floor.furniture, poses[agent.id].position);
    slots.set(slot, [...(slots.get(slot) ?? []), agent]);
  }
  const renderAgent = (agent: Agent) => (
    <AgentNode
      key={agent.id}
      agent={agent}
      state={agentStates[agent.id]}
      change={statusChanges[agent.id]}
      pose={poses[agent.id]}
      selected={agent.id === selectedAgentId}
      onSelect={selectAgent}
      onHover={setHoveredId}
    />
  );
  const bubbleIds = [...new Set([bubbleOpen ? selectedAgentId : null, hoveredId].filter((id): id is string => id !== null))];

  return (
    <svg
      ref={svgRef}
      viewBox={`${rect.x} ${rect.y} ${rect.w} ${rect.h}`}
      className="absolute inset-0 size-full cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      aria-label="관리자 사무실 2D 뷰 (드래그로 이동, 휠로 확대)"
    >
      <defs>
        <linearGradient id="office-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5c8e4" />
          <stop offset="1" stopColor="#eef6fc" />
        </linearGradient>
      </defs>
      <OfficeScene floor={floor} />
      {floor.doors.filter((door) => !door.front).map((door) => (
        <Door key={door.id} {...door} onEnter={() => onEnter(door.id)} />
      ))}
      {agents.map((agent) => {
        // 업무 상태 때문에 이동할 때만 남은 경로를 표시한다(산책은 표시하지 않음).
        const pose = poses[agent.id];
        return pose.moving && !pose.errand ? <MovePath key={agent.id} path={[pose.position, ...pose.path]} color={teamOf(agent.team).color} /> : null;
      })}
      {agents.map((agent) => {
        const state = agentStates[agent.id];
        const target = state?.status === "connected" && state.target_agent_id ? agentById(agents, state.target_agent_id) : undefined;
        if (!target) return null;
        return <PipelineLine key={agent.id} from={agentSpot(agent, state?.status)} to={agentSpot(target, agentStates[target.id]?.status)} />;
      })}
      {(slots.get(-1) ?? []).map(renderAgent)}
      {floor.furniture.map((box, index) => (
        <g key={index}>
          <FurnitureBox {...box} />
          {(slots.get(index) ?? []).map(renderAgent)}
        </g>
      ))}
      {floor.doors.filter((door) => door.front).map((door) => (
        <Door key={door.id} {...door} onEnter={() => onEnter(door.id)} />
      ))}
      {bubbleIds.map((id) => {
        const agent = agentById(agents, id);
        return agent ? <AgentBubble key={id} agent={agent} state={agentStates[id]} pose={poses[id]} selected={id === selectedAgentId} zoom={camera.zoom} onEnterMeetingRoom={() => onEnter("meeting")} /> : null;
      })}
    </svg>
  );
}
