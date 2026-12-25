"use client";

import { memo } from "react";
import { COLORS, LIFT, SKY, TILE_H, TILE_W, iso, teamOf, type Agent, type Banner, type Box, type Decal } from "@/lib/office-layout";
import { D_MARK_PATH, D_MARK_WIDTH } from "@/lib/brand-mark";
import { CELL_INSET, SHEET_COLS, SHEET_ROWS, type SpriteSheet } from "@/lib/office-sprites";

// 회의실·에이전트실의 2D 뷰가 쓰는 SVG 부품(가구, 벽 장식, 직원 그림). 사무실의 2D 뷰는 office-3d가 그린다.

const TILE_HALF_W = TILE_W / 2;
const TILE_HALF_H = TILE_H / 2;
const LIFT_PX = LIFT;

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

function IsoBox(box: Box) {
  const { x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, leafScale = 1, round = false } = box;
  const leftFace = points([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const rightFace = points([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]);
  const top = points([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]);
  const [leafX, leafY] = iso(x + w / 2, y + d / 2, z + h + 0.7 * leafScale);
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
      {decals.map((decal, index) => (decal.back ? null : <DecalShape key={index} {...decal} />))}
      {leaves && (
        <g fill={COLORS.plant} stroke="#2f5d38" strokeWidth={1.2} transform={`translate(${leafX} ${leafY}) scale(${leafScale})`}>
          <circle cx={-9} cy={6} r={11} />
          <circle cx={9} cy={6} r={11} />
          <circle cx={0} cy={-4} r={13} />
          <circle cx={-4} cy={-8} r={4} fill="#7cc08a" stroke="none" />
        </g>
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
