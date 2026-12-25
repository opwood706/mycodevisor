"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canOpenPage, useAppStore } from "@/lib/app-store";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, Line, OrbitControls, RoundedBox, useAnimations, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { FLOORS } from "@/lib/office-floors";
import {
  COLORS,
  FLOOR_EDGE,
  FLOOR_SIZE,
  MEETING_ROOM_NAME,
  SKY,
  STATUS_COLORS,
  STATUS_LABELS,
  agentById,
  agentDuty,
  agentSpot,
  agentTitle,
  teamOf,
  type Agent,
  type Arc,
  type Banner,
  type Box,
  type Decal,
  type DoorId,
  type Figure,
  type OfficeFloor,
  type Point3,
} from "@/lib/office-layout";
import { D_MARK_PATH, D_MARK_WIDTH } from "@/lib/brand-mark";
import type { OfficeAgentState } from "@/lib/office";
import { memberOf, useOfficeStore } from "@/lib/office-store";
import { getMotionSnapshot } from "@/lib/office-motion";
import { SEAT_TOP_Z } from "@/lib/meeting-layout";
import type { MeetingPose } from "@/lib/meeting-motion";
import { spriteStateOf, type SpriteRole } from "@/lib/office-sprites";
import { MODEL_ACTIONS, actionOfClip, useModelStore, type CharacterModelEntry, type ModelAction } from "@/lib/office-models";

// 실시간 3D 사무실: 원근 카메라, 환경광 + 부드러운 그림자, 코드로 만든 치비 3D 직원(걷기·앉아서 타이핑·보고·환호).
// 배치는 2D 뷰와 같은 office-layout 데이터를 쓰고, 직원 위치는 office-motion 시뮬레이션을 따른다.

// 레이아웃 z 1칸의 3D 높이
export const HEIGHT_SCALE = 0.75;
const SKY_3D = "#dceaff";
// 원근 카메라: 공유 카메라의 zoom 1일 때 목표점까지 거리, 그리고 참조 사진처럼 방 앞쪽 위에서 안쪽 모서리를 보는 방향
const BASE_DISTANCE = 30;
const VIEW_DIRECTION = new THREE.Vector3(0.62, 0.5, 0.95).normalize();
const ROOM_CENTER = new THREE.Vector3(FLOOR_SIZE / 2, 0, FLOOR_SIZE / 2);

function toWorld(point: Point3): THREE.Vector3 {
  return new THREE.Vector3(point.x, point.z * HEIGHT_SCALE, point.y);
}

// ---- 공간 ----

// 그림 한 장을 읽어 색이 바뀌지 않게 붙이는 재질. 조명·톤매핑을 받지 않아 홈페이지의 그림과 같은 색으로 보인다.
function PictureMaterial({ src, cutout = false }: { src: string; cutout?: boolean }) {
  const texture = useTexture(src, (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
  });
  return <meshBasicMaterial map={texture} toneMapped={false} transparent alphaTest={cutout ? 0.35 : 0} side={cutout ? THREE.DoubleSide : THREE.FrontSide} />;
}

export function DecalMesh({ plane, at, from, to, z1, z2, color, glow, back, src, offset }: Decal & { offset: number }) {
  const width = to - from;
  const height = (z2 - z1) * HEIGHT_SCALE;
  const middle = ((z1 + z2) / 2) * HEIGHT_SCALE;
  const shift = back ? -offset : offset;
  const position: [number, number, number] = plane === "y" ? [(from + to) / 2, middle, at + shift] : [at + shift, middle, (from + to) / 2];
  const turn = back ? Math.PI : 0;
  const fill = color === SKY ? SKY_3D : color;
  return (
    <mesh position={position} rotation={plane === "x" ? [0, Math.PI / 2 + turn, 0] : [0, turn, 0]}>
      <planeGeometry args={[width, height]} />
      {src ? (
        <Suspense fallback={<meshStandardMaterial color={fill} />}>
          <PictureMaterial src={src} />
        </Suspense>
      ) : (
        <meshStandardMaterial color={fill} emissive={glow ? fill : "#000"} emissiveIntensity={glow ? 0.55 : 0} roughness={0.6} />
      )}
    </mesh>
  );
}

// 세워 둔 여우 그림. 어느 쪽에서 보아도 정면이 보이도록 세로축으로만 카메라를 따라 돈다.
function FigureMesh({ x, y, z, figure }: Point3 & { figure: Figure }) {
  const ref = useRef<THREE.Mesh>(null);
  const height = figure.height * HEIGHT_SCALE;
  useFrame(({ camera }) => {
    if (ref.current) ref.current.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - y);
  });
  return (
    <mesh ref={ref} position={[x, z * HEIGHT_SCALE + height / 2 - 0.02, y]} castShadow>
      <planeGeometry args={[height * figure.ratio, height]} />
      <PictureMaterial src={figure.src} cutout />
    </mesh>
  );
}

const LEAF_BLOBS: [number, number, number, number][] = [
  [-0.24, 0.5, 0.05, 0.34],
  [0.24, 0.55, -0.05, 0.32],
  [0, 0.82, 0, 0.36],
  [0.05, 0.6, 0.26, 0.3],
  [-0.05, 0.62, -0.26, 0.3],
  [0, 1.08, 0.02, 0.24],
];

// 부채꼴 띠: 위에서 본 모양을 h만큼 밀어 올린다.
function ArcGeometry({ radius, height, arc }: { radius: number; height: number; arc: Arc }) {
  const geometry = useMemo(() => {
    const [from, to] = [(arc.from * Math.PI) / 180, (arc.to * Math.PI) / 180];
    const shape = new THREE.Shape();
    shape.absarc(0, 0, radius, from, to, false);
    shape.absarc(0, 0, arc.inner, to, from, true);
    const result = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 32 });
    result.rotateX(Math.PI / 2); // 모양의 y가 바닥 y(월드 z)가 되고, 두께는 아래로 향한다.
    result.translate(0, height / 2, 0);
    return result;
  }, [arc, height, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}

export function BoxMesh({ x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, leafScale = 1, round = false, figure, arc, glow = false, sign }: Box) {
  const transparent = opacity < 1;
  const height = h * HEIGHT_SCALE;
  const position: [number, number, number] = [x + w / 2, (z + h / 2) * HEIGHT_SCALE, y + d / 2];
  const material = <meshStandardMaterial color={color} transparent={transparent} opacity={opacity} roughness={0.62} emissive={glow ? color : "#000"} emissiveIntensity={glow ? 0.75 : 0} depthWrite={!transparent} />;
  return (
    <group>
      {arc ? (
        <mesh position={position} castShadow={!glow} receiveShadow>
          <ArcGeometry radius={w / 2} height={height} arc={arc} />
          {material}
        </mesh>
      ) : round ? (
        <mesh position={position} castShadow={!transparent} receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2.25, height, 28]} />
          {material}
        </mesh>
      ) : (
        <RoundedBox
          args={[w, height, d]}
          radius={Math.min(0.06, w / 2, height / 2, d / 2) * 0.9}
          smoothness={3}
          position={position}
          castShadow={!transparent}
          receiveShadow
        >
          {material}
        </RoundedBox>
      )}
      {decals.map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.008 + index * 0.002} />
      ))}
      {figure && (
        <Suspense fallback={null}>
          <FigureMesh x={x + w / 2} y={y + d / 2} z={z + h} figure={figure} />
        </Suspense>
      )}
      {sign && <BannerMesh {...sign} />}
      {leaves &&
        LEAF_BLOBS.map(([dx, dy, dz, r], index) => (
          <mesh
            key={index}
            position={[x + w / 2 + dx * leafScale, (z + h) * HEIGHT_SCALE + dy * leafScale, y + d / 2 + dz * leafScale]}
            scale={leafScale}
            castShadow
          >
            <icosahedronGeometry args={[r, 1]} />
            <meshStandardMaterial color={index % 2 === 0 ? COLORS.plant : "#5fae6b"} roughness={0.8} flatShading />
          </mesh>
        ))}
    </group>
  );
}

// 바닥: 캔버스로 만든 타일(잔결 + 줄눈) 또는 원목 마루(판자마다 조금씩 다른 색)
function useGroundTexture(ground: OfficeFloor["ground"]) {
  const texture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = ground.color;
      context.fillRect(0, 0, size, size);
      // 결정적인 잔결(같은 화면이 매번 같게 보이도록 간단한 해시 사용)
      for (let i = 0; i < 9000; i++) {
        const hash = Math.sin(i * 12.9898) * 43758.5453;
        const px = (hash - Math.floor(hash)) * size;
        const hash2 = Math.sin(i * 78.233) * 12543.123;
        const py = (hash2 - Math.floor(hash2)) * size;
        context.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.14)" : "rgba(45,67,115,0.07)";
        context.fillRect(px, py, 1.5, 1.5);
      }
      context.strokeStyle = ground.line;
      if (ground.plank) {
        const plank = size / 8;
        for (let row = 0; row < 8; row++) {
          const joint = ((row * 3) % 8) * plank;
          context.fillStyle = `rgba(60,28,8,${((row * 5) % 4) * 0.06})`;
          context.fillRect(0, row * plank, size, plank);
          context.lineWidth = 1.2;
          context.strokeRect(-2, row * plank, size + 4, plank);
          context.strokeRect(joint, row * plank, size, plank);
        }
      } else {
        context.lineWidth = 2;
        context.strokeRect(0, 0, size, size);
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(FLOOR_SIZE / (ground.plank ? 4 : 2), FLOOR_SIZE / (ground.plank ? 4 : 2));
    map.anisotropy = 4;
    return map;
  }, [ground]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// 벽 현수막: 캔버스에 글자를 그려 텍스처로 붙인다(외부 폰트 파일 없이 시스템 한글 글꼴 사용).
export function BannerMesh({ plane, at, from, to, z1, z2, color, text, textColor, mark, sub }: Banner) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = Math.round((1024 * (z2 - z1) * HEIGHT_SCALE) / (to - from));
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = color;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = COLORS.bannerLine;
      context.lineWidth = 6;
      context.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
      context.fillStyle = textColor;
      const font = (size: number) => `800 ${Math.round(canvas.height * size)}px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
      // 글자가 판보다 길면 줄인다.
      const size = sub ? 0.44 : 0.62;
      context.font = font(size);
      const room = canvas.width * (mark ? 0.74 : 0.88);
      const fitted = size * Math.min(1, room / context.measureText(text).width);
      context.font = font(fitted);
      context.textAlign = "center";
      context.textBaseline = "middle";
      const shift = mark ? canvas.height * 0.36 : 0;
      context.fillText(text, canvas.width / 2 + shift, canvas.height * (sub ? 0.38 : 0.54));
      if (sub) {
        context.font = font(0.24);
        context.fillText(sub, canvas.width / 2, canvas.height * 0.76);
        context.font = font(fitted);
      }
      if (mark) {
        const scale = (canvas.height * 0.5) / 100;
        const left = canvas.width / 2 + shift - context.measureText(text).width / 2 - canvas.height * 0.25 - D_MARK_WIDTH * scale;
        context.setTransform(scale, 0, 0, scale, left, canvas.height * 0.25);
        context.fillStyle = COLORS.bannerLine;
        context.fill(new Path2D(D_MARK_PATH));
      }
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [color, from, mark, sub, text, textColor, to, z1, z2]);
  useEffect(() => () => texture.dispose(), [texture]);
  const width = to - from;
  const height = (z2 - z1) * HEIGHT_SCALE;
  const middle = ((z1 + z2) / 2) * HEIGHT_SCALE;
  // 벽 장식(그림자 띠 등)보다 앞에 오도록 벽에서 조금 더 띄운다.
  const lift = 0.08;
  const position: [number, number, number] = plane === "y" ? [(from + to) / 2, middle, at + lift] : [at + lift, middle, (from + to) / 2];
  return (
    <mesh position={position} rotation={plane === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]} receiveShadow>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={texture} roughness={0.9} />
    </mesh>
  );
}

// 화면을 돌리려고 끈 경우(CLICK_SLOP 초과)는 클릭으로 보지 않는다.
export const CLICK_SLOP = 4;
export function usePointerCursor(hovered: boolean) {
  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = "pointer";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);
}

// 누르면 다른 공간으로 가는 문(회의실, 엘리베이터, 메인화면)
function Door({ boxes, onEnter }: { boxes: Box[]; onEnter: () => void }) {
  const [hovered, setHovered] = useState(false);
  usePointerCursor(hovered);
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= CLICK_SLOP) onEnter();
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {boxes.map((box, index) => (
        <BoxMesh key={index} {...box} />
      ))}
    </group>
  );
}

function OfficeModel({ floor }: { floor: OfficeFloor }) {
  const carpet = useGroundTexture(floor.ground);
  return (
    <group>
      {floor.walls.map((wall) => (
        <BoxMesh key={`${wall.x}-${wall.y}`} {...wall} />
      ))}
      <mesh position={[FLOOR_SIZE / 2, -0.2, FLOOR_SIZE / 2]} receiveShadow>
        <boxGeometry args={[FLOOR_SIZE, 0.4, FLOOR_SIZE]} />
        <meshStandardMaterial color={floor.ground.side} />
      </mesh>
      <mesh position={[FLOOR_SIZE / 2, 0.002, FLOOR_SIZE / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        <meshStandardMaterial map={carpet} roughness={0.95} />
      </mesh>
      {floor.patches.map(({ x, y, w, d, color }) => (
        <mesh key={`${x}-${y}`} position={[x + w / 2, 0.008, y + d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color={color} roughness={0.95} />
        </mesh>
      ))}
      {floor.rugs.map((rug) => (
        <mesh key={rug.src} position={[rug.x, 0.014, rug.y]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
          <circleGeometry args={[rug.radius, 64]} />
          <Suspense fallback={<meshStandardMaterial color={COLORS.banner} />}>
            <PictureMaterial src={rug.src} />
          </Suspense>
        </mesh>
      ))}
      {[...FLOOR_EDGE, ...floor.wallDecals].map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.01 + index * 0.002} />
      ))}
      {floor.furniture.map((box, index) => (
        <BoxMesh key={index} {...box} />
      ))}
      {floor.banners.map((banner) => (
        <BannerMesh key={banner.text} {...banner} />
      ))}
    </group>
  );
}

// ---- 3D 직원 (4개 역할 캐릭터를 도형으로 재현) ----

type HairStyle = "bob" | "wavy" | "messy" | "bun";
type Look = {
  hair: string;
  hairStyle: HairStyle;
  torso: string; // 조끼·가디건·후드·재킷
  sleeve: string;
  collar: string; // 안에 입은 셔츠
  bottom: string; // 치마 또는 바지
  skirt: boolean;
  socks: string; // 치마일 때 종아리 색
  shoes: string;
  glasses?: boolean;
  headband?: string;
  clip?: string;
  lanyard?: string;
};

// 첨부 캐릭터 시트의 색과 차림새
const LOOKS: Record<SpriteRole, Look> = {
  // 비서: 남색 단발 + 금색 핀, 크림 셔츠, 회색 조끼, 버건디 치마
  secretary: { hair: "#262b40", hairStyle: "bob", torso: "#4b4d55", sleeve: "#f1e8d6", collar: "#f6efe2", bottom: "#7b2c3b", skirt: true, socks: "#f0d3c2", shoes: "#2d2d33", clip: "#d9b44a" },
  // 마케팅: 코랄 웨이브 + 민트 머리띠, 겨자색 가디건, 하늘색 셔츠, 초록 플리츠 치마
  marketing: { hair: "#ee8270", hairStyle: "wavy", torso: "#e2a63c", sleeve: "#e2a63c", collar: "#a9cdea", bottom: "#3f9a7a", skirt: true, socks: "#f8f8f6", shoes: "#c98d52", headband: "#8fd3c1" },
  // 개발·QA: 파란 곱슬 + 동그란 안경, 파란 후드, 남색 바지
  eng_qa: { hair: "#3a5fc4", hairStyle: "messy", torso: "#5f86c2", sleeve: "#5f86c2", collar: "#f8fafc", bottom: "#2c3550", skirt: false, socks: "#2c3550", shoes: "#eef0f3", glasses: true },
  // HR·채용: 라벤더 똥머리, 세이지 재킷, 크림 니트, 베이지 바지, 사원증 목걸이
  hr: { hair: "#b39ddb", hairStyle: "bun", torso: "#8fbfa3", sleeve: "#8fbfa3", collar: "#f3ecdf", bottom: "#d8c3a0", skirt: false, socks: "#d8c3a0", shoes: "#8a5a35", lanyard: "#5b8fd8" },
};

const SKIN = "#f9dcc8";
const CHARACTER_SCALE = 1.15;
const HIP_Y = 0.3;
const SEAT_TOP = 0.52 * HEIGHT_SCALE; // 의자 좌판 윗면(월드)
const FACING_YAW: Record<Agent["facing"], number> = { "+x": Math.PI / 2, "+y": 0, "-y": Math.PI };
const SEAT_BACK = 0.35; // 자리(home)에서 의자 가운데까지 뒤로 물러나는 거리
const SIT_LIFT = SEAT_TOP + 0.065 - HIP_Y * CHARACTER_SCALE;

function Std({ color, roughness = 0.7 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} />;
}

type Rig = {
  body: THREE.Group | null;
  head: THREE.Group | null;
  hips: (THREE.Group | null)[];
  knees: (THREE.Group | null)[];
  arms: (THREE.Group | null)[];
};

function Hair({ look }: { look: Look }) {
  const { hair, hairStyle } = look;
  const material = <meshStandardMaterial color={hair} roughness={0.55} side={THREE.DoubleSide} />;
  const backReach = hairStyle === "messy" ? 0.62 : hairStyle === "bun" ? 0.72 : hairStyle === "bob" ? 0.8 : 0.88;
  return (
    <group position={[0, 0.3, 0]}>
      {/* 정수리와 앞머리 */}
      <mesh castShadow scale={[1.04, 1, 1.02]}>
        <sphereGeometry args={[0.31, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.37]} />
        {material}
      </mesh>
      {/* 뒷머리 */}
      <mesh castShadow scale={[1.06, 1, 1.04]}>
        <sphereGeometry args={[0.31, 28, 20, Math.PI, Math.PI, 0, Math.PI * backReach]} />
        {material}
      </mesh>
      {/* 얼굴 옆 머리 */}
      {hairStyle !== "messy" &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.27, hairStyle === "wavy" ? -0.08 : -0.02, 0]} scale={[0.4, hairStyle === "wavy" ? 1.35 : 1, 0.7]} castShadow>
            <sphereGeometry args={[0.17, 16, 12]} />
            {material}
          </mesh>
        ))}
      {hairStyle === "wavy" &&
        [
          [-0.2, -0.24, -0.1],
          [0.2, -0.24, -0.1],
          [-0.08, -0.27, -0.2],
          [0.08, -0.27, -0.2],
          [-0.27, -0.3, 0.02],
          [0.27, -0.3, 0.02],
        ].map(([px, py, pz], index) => (
          <mesh key={index} position={[px, py, pz]} castShadow>
            <sphereGeometry args={[0.1, 14, 10]} />
            {material}
          </mesh>
        ))}
      {hairStyle === "messy" &&
        [
          [0, 0.3, 0.05, 0, 0],
          [0.13, 0.27, 0.08, -0.2, -0.5],
          [-0.13, 0.27, 0.08, -0.2, 0.5],
          [0.2, 0.18, 0.15, -0.5, -0.9],
          [-0.2, 0.18, 0.15, -0.5, 0.9],
          [0.06, 0.24, -0.15, 0.5, -0.2],
          [-0.1, 0.22, -0.18, 0.6, 0.3],
          [0.08, 0.1, 0.27, -1.1, -0.2],
          [-0.08, 0.1, 0.27, -1.1, 0.3],
        ].map(([px, py, pz, rx, rz], index) => (
          <mesh key={index} position={[px, py, pz]} rotation={[rx, 0, rz]} castShadow>
            <coneGeometry args={[0.075, 0.17, 8]} />
            {material}
          </mesh>
        ))}
      {hairStyle === "bun" && (
        <mesh position={[0, 0.33, -0.06]} castShadow>
          <sphereGeometry args={[0.13, 18, 14]} />
          {material}
        </mesh>
      )}
      {look.headband && (
        <mesh rotation={[-0.3, 0, 0]}>
          <torusGeometry args={[0.322, 0.028, 8, 32, Math.PI]} />
          <Std color={look.headband} roughness={0.5} />
        </mesh>
      )}
      {look.clip && (
        <mesh position={[-0.17, 0.13, 0.25]} rotation={[0, 0, 0.5]}>
          <boxGeometry args={[0.1, 0.025, 0.02]} />
          <meshStandardMaterial color={look.clip} metalness={0.6} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
}

function Face({ look }: { look: Look }) {
  return (
    <group position={[0, 0.3, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.29, 32, 24]} />
        <Std color={SKIN} roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* 큰 눈 + 하이라이트 */}
          <mesh position={[side * 0.105, -0.01, 0.258]} scale={[0.8, 1.15, 0.45]}>
            <sphereGeometry args={[0.062, 16, 12]} />
            <meshStandardMaterial color="#2a2324" roughness={0.25} />
          </mesh>
          <mesh position={[side * 0.105 + 0.018, 0.015, 0.285]}>
            <sphereGeometry args={[0.016, 8, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          {/* 볼터치 */}
          <mesh position={[side * 0.17, -0.1, 0.22]} scale={[1, 0.55, 0.35]}>
            <sphereGeometry args={[0.05, 12, 8]} />
            <meshStandardMaterial color="#f7a3a8" roughness={0.9} transparent opacity={0.75} />
          </mesh>
          {/* 귀 */}
          <mesh position={[side * 0.285, -0.02, 0]} scale={[0.5, 0.9, 0.7]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <Std color={SKIN} />
          </mesh>
          {look.glasses && (
            <mesh position={[side * 0.105, -0.01, 0.29]}>
              <torusGeometry args={[0.08, 0.012, 8, 24]} />
              <meshStandardMaterial color="#2b2b30" roughness={0.4} />
            </mesh>
          )}
        </group>
      ))}
      {look.glasses && (
        <mesh position={[0, -0.02, 0.3]}>
          <boxGeometry args={[0.06, 0.012, 0.012]} />
          <meshStandardMaterial color="#2b2b30" />
        </mesh>
      )}
      {/* 웃는 입 */}
      <mesh position={[0, -0.12, 0.262]} rotation={[0.25, 0, Math.PI]}>
        <torusGeometry args={[0.035, 0.008, 6, 14, Math.PI]} />
        <meshStandardMaterial color="#9b4a4a" />
      </mesh>
    </group>
  );
}

type PartKey = "body" | "head" | "hips" | "knees" | "arms";
type SetPart = (key: PartKey, index?: number) => (group: THREE.Group | null) => void;

// setPart로 관절 그룹(몸통·머리·엉덩이·무릎·팔)을 부모의 리그에 등록한다. 애니메이션은 Agent3D의 useFrame이 돌린다.
function CharacterModel({ look, setPart }: { look: Look; setPart: SetPart }) {
  return (
    <group ref={setPart("body")}>
      {/* 다리: 엉덩이(허벅지) → 무릎(종아리·신발) 두 마디 */}
      {[-1, 1].map((side, index) => (
        <group key={side} ref={setPart("hips", index)} position={[side * 0.075, HIP_Y, 0]}>
          <mesh position={[0, -0.075, 0]} castShadow>
            <capsuleGeometry args={[0.058, 0.08, 4, 10]} />
            <Std color={look.skirt ? SKIN : look.bottom} />
          </mesh>
          <group ref={setPart("knees", index)} position={[0, -0.15, 0]}>
            <mesh position={[0, -0.055, 0]} castShadow>
              <capsuleGeometry args={[0.052, 0.06, 4, 10]} />
              <Std color={look.socks} />
            </mesh>
            <mesh position={[0, -0.125, 0.035]} scale={[1, 0.6, 1.45]} castShadow>
              <sphereGeometry args={[0.065, 14, 10]} />
              <Std color={look.shoes} roughness={0.45} />
            </mesh>
          </group>
        </group>
      ))}
      {/* 치마 또는 바지 허리 */}
      {look.skirt ? (
        <mesh position={[0, 0.29, 0]} castShadow>
          <cylinderGeometry args={[0.135, 0.2, 0.17, 20]} />
          <Std color={look.bottom} />
        </mesh>
      ) : (
        <mesh position={[0, 0.32, 0]} scale={[1, 0.7, 0.85]} castShadow>
          <sphereGeometry args={[0.15, 18, 12]} />
          <Std color={look.bottom} />
        </mesh>
      )}
      {/* 몸통과 셔츠 깃 */}
      <mesh position={[0, 0.46, 0]} scale={[1, 1, 0.82]} castShadow>
        <capsuleGeometry args={[0.15, 0.12, 8, 18]} />
        <Std color={look.torso} />
      </mesh>
      <mesh position={[0, 0.55, 0.1]} rotation={[0.35, 0, Math.PI / 4]} scale={[1, 1, 0.4]}>
        <boxGeometry args={[0.11, 0.11, 0.08]} />
        <Std color={look.collar} />
      </mesh>
      {look.lanyard && (
        <>
          <mesh position={[0, 0.56, 0.02]} rotation={[1.25, 0, 0]}>
            <torusGeometry args={[0.13, 0.009, 6, 24, Math.PI]} />
            <Std color={look.lanyard} />
          </mesh>
          <mesh position={[0, 0.43, 0.135]}>
            <boxGeometry args={[0.08, 0.1, 0.012]} />
            <Std color="#ffffff" roughness={0.4} />
          </mesh>
        </>
      )}
      {look.hairStyle === "bob" && (
        <mesh position={[0.08, 0.5, 0.125]}>
          <boxGeometry args={[0.06, 0.04, 0.01]} />
          <Std color="#ffffff" roughness={0.4} />
        </mesh>
      )}
      {/* 팔: 어깨에서 돈다 */}
      {[-1, 1].map((side, index) => (
        <group key={side} ref={setPart("arms", index)} position={[side * 0.19, 0.57, 0]}>
          <mesh position={[0, -0.1, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.13, 4, 10]} />
            <Std color={look.sleeve} />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <sphereGeometry args={[0.046, 12, 10]} />
            <Std color={SKIN} />
          </mesh>
        </group>
      ))}
      {/* 머리 */}
      <group ref={setPart("head")} position={[0, 0.62, 0]}>
        <Face look={look} />
        <Hair look={look} />
      </group>
    </group>
  );
}

// ---- .glb 캐릭터 (TripoSR로 만든 모델, 또는 Mixamo 등으로 리깅한 모델) ----

const GLB_HEIGHT = 1.5; // 월드 단위 키. 기본 캐릭터(약 1.45)와 비슷하게 맞춘다.
const GLB_SIT_LIFT = 0; // 앉기 애니메이션의 엉덩이 높이가 의자와 안 맞으면 조정
const FADE = 0.25;
// 원하는 동작의 클립이 없을 때 대신 쓸 동작
const ACTION_FALLBACK: Record<ModelAction, ModelAction[]> = {
  idle: ["idle", "sit", "walk"],
  walk: ["walk", "idle"],
  sit: ["sit", "idle"],
  report: ["report", "idle", "sit"],
  cheer: ["cheer", "report", "idle"],
};

type GlbInfo = { canSit: boolean };

// 뼈대가 없는 모델을 의자에 앉히기 위한 변형: 다리를 엉덩이에서 앞으로, 무릎에서 다시 아래로 접은 모양을 모프 타깃으로 만든다.
// 값은 모두 키에 대한 비율이다.
const SIT_HIP = 0.27;
const SIT_THIGH = 0.14;
const SIT_SOFTNESS = 0.045; // 관절이 둥글게 휘는 범위
const SIT_STEPS = 80;
function addSitMorph(mesh: THREE.Mesh, box: THREE.Box3, yaw: number) {
  const height = box.max.y - box.min.y;
  const center = box.getCenter(new THREE.Vector3());
  const front = { x: -Math.sin(yaw), z: Math.cos(yaw) }; // 모델 좌표에서 얼굴이 향하는 쪽
  // 엉덩이 위에서 발끝까지 내려가며 다리 중심선의 기울기와 위치를 쌓는다.
  const step = (SIT_HIP + SIT_SOFTNESS) / SIT_STEPS;
  const line = [{ angle: 0, ahead: 0, up: SIT_HIP + SIT_SOFTNESS }];
  for (let i = 1; i <= SIT_STEPS; i++) {
    const down = i * step - SIT_SOFTNESS;
    const bend = THREE.MathUtils.smoothstep(down, -SIT_SOFTNESS, SIT_SOFTNESS) - THREE.MathUtils.smoothstep(down, SIT_THIGH - SIT_SOFTNESS, SIT_THIGH + SIT_SOFTNESS);
    const angle = (bend * Math.PI) / 2;
    const last = line[i - 1];
    line.push({ angle, ahead: last.ahead + Math.sin(angle) * step, up: last.up - Math.cos(angle) * step });
  }
  const geometry = mesh.geometry.clone(); // 사무실 화면과 함께 쓰는 원본은 바꾸지 않는다.
  const source = geometry.getAttribute("position");
  const seated = new Float32Array(source.count * 3);
  for (let i = 0; i < source.count; i++) {
    const x = source.getX(i);
    const y = source.getY(i);
    const z = source.getZ(i);
    const down = SIT_HIP + SIT_SOFTNESS - (y - box.min.y) / height;
    const depth = (x - center.x) * front.x + (z - center.z) * front.z;
    const { angle, ahead, up } = line[THREE.MathUtils.clamp(Math.round(down / step), 0, SIT_STEPS)];
    const shift = down > 0 ? ahead * height + depth * (Math.cos(angle) - 1) : 0;
    seated[i * 3] = x + front.x * shift;
    seated[i * 3 + 1] = down > 0 ? box.min.y + up * height + depth * Math.sin(angle) : y;
    seated[i * 3 + 2] = z + front.z * shift;
  }
  geometry.morphAttributes.position = [new THREE.BufferAttribute(seated, 3)];
  mesh.geometry = geometry;
  mesh.updateMorphTargets();
}

function GlbCharacter({
  entry,
  actionRef,
  infoRef,
  phaseOffset,
  sitRef,
}: {
  entry: CharacterModelEntry;
  actionRef: RefObject<ModelAction>;
  infoRef: RefObject<GlbInfo>;
  phaseOffset: number;
  sitRef?: RefObject<number>; // 주면 뼈대 없는 모델도 다리를 접어 앉는다(0: 서기, 1: 앉기)
}) {
  const animationActions = useMemo(() => MODEL_ACTIONS.filter((action) => entry.animations[action]), [entry]);
  const urls = useMemo(() => [entry.model, ...animationActions.map((action) => entry.animations[action] as string)], [animationActions, entry]);
  const gltfs = useGLTF(urls);
  const rootRef = useRef<THREE.Group>(null);

  // 같은 역할 직원이 여럿이라 뼈대까지 복제하고, 키·바닥·중심을 맞춘다.
  const bendable = sitRef !== undefined;
  const { scene, scale, offset } = useMemo(() => {
    const copy = cloneSkinned(gltfs[0].scene);
    copy.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(copy);
    if (bendable) {
      copy.traverse((object) => {
        if (object instanceof THREE.Mesh && !(object instanceof THREE.SkinnedMesh)) addSitMorph(object, box, entry.yaw);
      });
    }
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const factor = size.y > 0 ? GLB_HEIGHT / size.y : 1;
    return { scene: copy, scale: factor, offset: new THREE.Vector3(-center.x * factor, -box.min.y * factor, -center.z * factor) };
  }, [bendable, entry.yaw, gltfs]);
  useEffect(() => {
    if (!bendable) return;
    return () =>
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh && object.morphTargetInfluences) object.geometry.dispose();
      });
  }, [bendable, scene]);

  // 동작 이름 → 클립. 동작별 파일은 첫 클립을, 모델 파일 안 클립은 이름으로 찾는다.
  const clips = useMemo(() => {
    const byAction = new Map<ModelAction, THREE.AnimationClip>();
    animationActions.forEach((action, index) => {
      const clip = gltfs[index + 1].animations[0];
      if (clip) byAction.set(action, clip);
    });
    for (const clip of gltfs[0].animations) {
      const action = actionOfClip(clip.name);
      if (action && !byAction.has(action)) byAction.set(action, clip);
    }
    return [...byAction].map(([action, clip]) => {
      const named = clip.clone();
      named.name = action;
      return named;
    });
  }, [animationActions, gltfs]);
  const { actions } = useAnimations(clips, rootRef);

  useEffect(() => {
    infoRef.current.canSit = clips.some((clip) => clip.name === "sit");
  }, [clips, infoRef]);

  const playingRef = useRef<string | null>(null);
  const puppetRef = useRef<THREE.Group>(null);
  const puppet = useRef({ walk: 0, lean: 0, hop: 0 });
  useFrame((frame, delta) => {
    // 뼈대·애니메이션이 없는 모델(TripoSR 등)은 몸 전체를 흔들어 걷기·타이핑·보고·환호를 표현한다.
    const body = puppetRef.current;
    if (body && sitRef) {
      body.traverse((object) => {
        if (object instanceof THREE.Mesh && object.morphTargetInfluences) object.morphTargetInfluences[0] = sitRef.current;
      });
    }
    if (body && clips.length === 0) {
      const action = actionRef.current;
      const p = puppet.current;
      const ease = 1 - Math.exp(-delta * 8);
      p.walk += ((action === "walk" ? 1 : 0) - p.walk) * ease;
      p.lean += ((action === "sit" ? 1 : 0) - p.lean) * ease;
      p.hop += ((action === "cheer" ? 1 : action === "report" ? 0.4 : 0) - p.hop) * ease;
      const t = frame.clock.elapsedTime + phaseOffset;
      const step = Math.sin(t * 9);
      body.position.y = Math.abs(step) * 0.05 * p.walk + Math.abs(Math.sin(t * 6)) * 0.12 * p.hop + Math.sin(t * 2) * 0.006;
      body.rotation.z = step * 0.09 * p.walk + Math.sin(t * 5) * 0.06 * p.hop;
      body.rotation.x = 0.08 * p.walk + (0.1 + Math.sin(t * 14) * 0.012) * p.lean;
      body.rotation.y = Math.sin(t * 0.6) * 0.12 * (1 - p.walk) * (1 - p.lean);
      body.scale.y = 1 + Math.sin(t * 2) * 0.012;
    }
    const wanted = ACTION_FALLBACK[actionRef.current].find((action) => actions[action]);
    if (!wanted || wanted === playingRef.current) return;
    const previous = playingRef.current ? actions[playingRef.current] : null;
    previous?.fadeOut(FADE);
    actions[wanted]?.reset().fadeIn(FADE).play();
    playingRef.current = wanted;
  });

  return (
    <group ref={puppetRef}>
      <group ref={rootRef} rotation={[0, entry.yaw, 0]}>
        <group position={offset} scale={scale}>
          <primitive object={scene} />
        </group>
      </group>
    </group>
  );
}

// 모델 파일이 깨졌거나 없으면 기본 캐릭터로 되돌린다.
class ModelBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function angleLerp(from: number, to: number, t: number) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

function Agent3D({
  agent,
  state,
  selected,
  registerAgent,
  onHover,
}: {
  agent: Agent;
  state: OfficeAgentState | undefined;
  selected: boolean;
  registerAgent: RegisterAgent;
  onHover: (agentId: string | null) => void;
}) {
  const groupRef = useRef<THREE.Group | null>(null);
  const modelRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const rig = useRef<Rig>({ body: null, head: null, hips: [null, null], knees: [null, null], arms: [null, null] });
  const setPart: SetPart = (key, index = 0) => (group) => {
    if (key === "body" || key === "head") rig.current[key] = group;
    else rig.current[key][index] = group;
  };
  const motion = useRef({ sit: 0, yaw: FACING_YAW[agent.facing] });
  const change = useOfficeStore((store) => store.statusChanges[agent.id]);
  // 같은 객체를 유지해야 다시 그릴 때 위치가 자리로 되돌아가지 않는다.
  const [initialPosition] = useState(() => toWorld(agent.home));
  const focusAgent = useOfficeStore((store) => store.focusAgent);
  const look = LOOKS[agent.sprite];
  const entry = useModelStore((store) => (store.failed[agent.sprite] ? undefined : store.entries[agent.sprite]));
  const markFailed = useModelStore((store) => store.markFailed);
  const actionRef = useRef<ModelAction>("idle");
  const glbInfo = useRef<GlbInfo>({ canSit: false });
  const usesGlb = entry !== undefined;
  const phase = (agent.home.x + agent.home.y) * 1.7;

  useFrame((frame, delta) => {
    const group = groupRef.current;
    const model = modelRef.current;
    if (!group || !model) return;
    const { position, heading, moving } = getMotionSnapshot()[agent.id];
    const atDesk = !moving && Math.hypot(position.x - agent.home.x, position.y - agent.home.y) < 0.05;
    const pose = spriteStateOf(state?.status, change, Date.now(), moving, atDesk);
    // .glb 모델은 앉기 애니메이션이 있을 때만 의자에 앉힌다(없으면 자리 앞에 서서 일한다).
    const seated = atDesk && (pose === "work" || pose === "report") && (!usesGlb || glbInfo.current.canSit);
    actionRef.current = moving ? "walk" : seated || (atDesk && pose === "work") ? "sit" : pose === "report" ? "report" : pose === "approve" ? "cheer" : "idle";
    const m = motion.current;
    const ease = 1 - Math.exp(-delta * 7);
    m.sit += ((seated ? 1 : 0) - m.sit) * ease;

    // 바라보는 방향: 걸을 때는 진행 방향, 앉으면 책상 쪽
    const facingYaw = FACING_YAW[agent.facing];
    const targetYaw = moving ? Math.atan2(heading.x, heading.y) : atDesk ? facingYaw : m.yaw;
    m.yaw = angleLerp(m.yaw, targetYaw, 1 - Math.exp(-delta * 10));

    // 앉을 때는 의자 쪽으로 물러나 좌판 높이에 앉는다.
    const back = agent.facing === "+x" ? { x: -SEAT_BACK, y: 0 } : { x: 0, y: agent.facing === "-y" ? SEAT_BACK : -SEAT_BACK };
    group.position.copy(toWorld(position));
    group.position.x += back.x * m.sit;
    group.position.z += back.y * m.sit;
    model.position.y = (usesGlb ? GLB_SIT_LIFT : SIT_LIFT) * m.sit;
    model.rotation.y = m.yaw;

    const t = frame.clock.elapsedTime + phase;
    const { body, head, hips, knees, arms } = rig.current;
    const walk = moving ? Math.sin(t * 9) : 0;
    const sit = m.sit;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const hip = hips[i];
      const knee = knees[i];
      const arm = arms[i];
      if (hip) hip.rotation.x = -Math.PI / 2 * sit + walk * 0.6 * side;
      if (knee) knee.rotation.x = (Math.PI / 2) * sit + (moving ? Math.max(0, -walk * side) * 0.7 : 0);
      if (!arm) continue;
      let ax = -walk * 0.55 * side;
      let az = (i === 0 ? -1 : 1) * 0.12;
      if (seated && pose === "work") {
        // 키보드 타이핑
        ax = -1.15 + Math.sin(t * 16 + i * 2) * 0.07;
        az = (i === 0 ? 1 : -1) * 0.18;
      } else if (pose === "report") {
        // 손 들고 보고
        if (i === 1) {
          ax = -2.6 + Math.sin(t * 5) * 0.15;
          az = -0.2;
        } else ax = seated ? -1.0 : 0;
      } else if (pose === "approve") {
        // 만세
        ax = -0.3;
        az = (i === 0 ? -1 : 1) * (2.5 + Math.sin(t * 8) * 0.2);
      } else if (!moving) {
        ax = Math.sin(t * 1.6 + i) * 0.05;
      }
      arm.rotation.x += (ax - arm.rotation.x) * Math.min(1, ease * 2);
      arm.rotation.z += (az - arm.rotation.z) * Math.min(1, ease * 2);
    }
    if (body) {
      const bob = moving ? Math.abs(Math.sin(t * 9)) * 0.03 : pose === "approve" ? Math.abs(Math.sin(t * 6)) * 0.08 : Math.sin(t * 2) * 0.006;
      body.position.y = bob;
    }
    if (head) {
      head.rotation.x = seated && pose === "work" ? 0.12 + Math.sin(t * 0.9) * 0.03 : 0;
      head.rotation.y = !moving && !seated ? Math.sin(t * 0.6) * 0.35 : seated ? Math.sin(t * 0.4) * 0.12 : 0;
      head.rotation.z = Math.sin(t * 1.1) * 0.03;
    }
    if (ringRef.current) ringRef.current.rotation.z += delta * 2;
  });

  return (
    <group
      ref={(group) => {
        // 오버레이 말풍선·이름표가 이 그룹의 현재 위치를 따라가도록 등록한다.
        groupRef.current = group;
        registerAgent(agent.id, group);
      }}
      position={initialPosition}
      onClick={(event) => {
        event.stopPropagation();
        focusAgent(agent.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(agent.id);
      }}
      onPointerOut={() => onHover(null)}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[0.36, 0.46, 32]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.9} />
        </mesh>
      )}
      {state?.status === "training" && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <torusGeometry args={[0.5, 0.04, 4, 24]} />
          <meshStandardMaterial color={STATUS_COLORS.training} emissive={STATUS_COLORS.training} emissiveIntensity={1} />
        </mesh>
      )}
      <group ref={modelRef} scale={usesGlb ? 1 : CHARACTER_SCALE}>
        {entry ? (
          <ModelBoundary fallback={<CharacterModel look={look} setPart={setPart} />} onError={() => markFailed(agent.sprite)}>
            <Suspense fallback={null}>
              <GlbCharacter entry={entry} actionRef={actionRef} infoRef={glbInfo} phaseOffset={phase} />
            </Suspense>
          </ModelBoundary>
        ) : (
          <CharacterModel look={look} setPart={setPart} />
        )}
        {state && (
          <mesh position={[0, usesGlb ? GLB_HEIGHT + 0.12 : 1.42, 0]}>
            <octahedronGeometry args={[0.07]} />
            <meshStandardMaterial color={STATUS_COLORS[state.status]} emissive={STATUS_COLORS[state.status]} emissiveIntensity={0.9} />
          </mesh>
        )}
      </group>
    </group>
  );
}

// 회의실 직원. 사무실과 같은 모델을 쓰고, getPose가 알려 주는 대로 서고 걷고 의자에 앉는다. children은 머리 위 이름표다.
const MEETING_SEAT_TOP = SEAT_TOP_Z * HEIGHT_SCALE;
const MEETING_SIT_BACK = 0.1;
const GLB_SIT_BOTTOM = 0.26; // 다리를 접은 모델의 엉덩이 아랫면 높이
const BASIC_SIT_BOTTOM = HIP_Y * CHARACTER_SCALE - 0.065;
export function MeetingAgent({ agent, getPose, children }: { agent: Agent; getPose: () => MeetingPose | null; children: ReactNode }) {
  const entry = useModelStore((store) => (store.failed[agent.sprite] ? undefined : store.entries[agent.sprite]));
  const { markFailed, loadManifest } = useModelStore.getState();
  useEffect(() => loadManifest(), [loadManifest]); // 2D 뷰에서 바로 들어오면 아직 모델 목록을 읽지 않았다.
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const actionRef = useRef<ModelAction>("idle");
  const infoRef = useRef<GlbInfo>({ canSit: false });
  const sitRef = useRef(0);
  const rig = useRef<Rig>({ body: null, head: null, hips: [null, null], knees: [null, null], arms: [null, null] });
  const setPart: SetPart = (key, index = 0) => (group) => {
    if (key === "body" || key === "head") rig.current[key] = group;
    else rig.current[key][index] = group;
  };

  useFrame((frame, delta) => {
    const group = groupRef.current;
    const model = modelRef.current;
    const pose = getPose();
    if (!group || !model || !pose) return;
    const { position, heading, moving, seated } = pose;
    actionRef.current = moving ? "walk" : seated ? "sit" : "idle";
    sitRef.current += ((seated ? 1 : 0) - sitRef.current) * (1 - Math.exp(-delta * 7));
    const sit = sitRef.current;
    const back = MEETING_SIT_BACK * sit; // 앉으면 등받이 쪽으로 붙는다.
    group.position.set(position.x - heading.x * back, 0, position.y - heading.y * back);
    model.position.y = (MEETING_SEAT_TOP - (entry ? GLB_SIT_BOTTOM : BASIC_SIT_BOTTOM)) * sit;
    model.rotation.y = angleLerp(model.rotation.y, Math.atan2(heading.x, heading.y), 1 - Math.exp(-delta * 10));
    // 기본 캐릭터는 관절을 직접 움직인다. .glb 모델이면 관절이 없어 건너뛴다.
    const t = frame.clock.elapsedTime;
    const walk = moving ? Math.sin(t * 9) : 0;
    const { body, hips, knees, arms } = rig.current;
    if (body) body.position.y = Math.abs(walk) * 0.03;
    [1, -1].forEach((side, i) => {
      const [hip, knee, arm] = [hips[i], knees[i], arms[i]];
      if (hip) hip.rotation.x = (-Math.PI / 2) * sit + walk * 0.6 * side;
      if (knee) knee.rotation.x = (Math.PI / 2) * sit + Math.max(0, -walk * side) * 0.7;
      if (arm) arm.rotation.x = -walk * 0.55 * side - 0.9 * sit;
    });
  });

  const basic = (
    <group scale={CHARACTER_SCALE}>
      <CharacterModel look={LOOKS[agent.sprite]} setPart={setPart} />
    </group>
  );
  return (
    <group ref={groupRef}>
      <group ref={modelRef}>
        {entry ? (
          <ModelBoundary fallback={basic} onError={() => markFailed(agent.sprite)}>
            <Suspense fallback={null}>
              <GlbCharacter entry={entry} actionRef={actionRef} infoRef={infoRef} phaseOffset={0} sitRef={sitRef} />
            </Suspense>
          </ModelBoundary>
        ) : (
          basic
        )}
      </group>
      {children}
    </group>
  );
}

// 업무 연결(데이터 파이프라인): 흐르는 점선 + 이동하는 데이터 점
function Pipeline3D({ from, to }: { from: Point3; to: Point3 }) {
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const dotRef = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => {
    const start = toWorld({ ...from, z: from.z + 2.2 });
    const end = toWorld({ ...to, z: to.z + 2.2 });
    const middle = start.clone().add(end).multiplyScalar(0.5).add(new THREE.Vector3(0, 1.5, 0));
    return new THREE.QuadraticBezierCurve3(start, middle, end);
  }, [from, to]);
  const curvePoints = useMemo(() => curve.getPoints(32), [curve]);

  useFrame((state, delta) => {
    if (lineRef.current) lineRef.current.material.dashOffset -= delta * 1.5;
    if (dotRef.current) dotRef.current.position.copy(curve.getPoint((state.clock.elapsedTime / 1.6) % 1));
  });

  return (
    <group>
      <Line ref={lineRef} points={curvePoints} color={STATUS_COLORS.connected} lineWidth={3} dashed dashSize={0.3} gapSize={0.2} />
      <mesh ref={dotRef}>
        <sphereGeometry args={[0.1, 8, 6]} />
        <meshStandardMaterial color="#fff" emissive={STATUS_COLORS.connected} emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

// 공유 카메라(바닥 좌표 목표점 + zoom)와 원근 카메라·OrbitControls를 잇는다.
// zoom은 목표점까지 거리로 바꾼다(BASE_DISTANCE / zoom). focusNonce가 바뀌면 그 위치로 부드럽게 날아간다.
function CameraRig({ initialTarget }: { initialTarget: THREE.Vector3 }) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goalRef = useRef<{ target: THREE.Vector3; distance: number } | null>(null);
  const focusNonce = useOfficeStore((state) => state.focusNonce);
  const setCamera = useOfficeStore((state) => state.setCamera);
  const firstRef = useRef(true);

  useEffect(() => {
    // 처음 열 때는 Canvas가 이미 그 자리에서 시작하므로 이동하지 않는다.
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    const { camera } = useOfficeStore.getState();
    goalRef.current = { target: toWorld(camera), distance: BASE_DISTANCE / camera.zoom };
  }, [focusNonce]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    const goal = goalRef.current;
    if (!controls || !goal) return;
    const t = 1 - Math.exp(-delta * 5);
    const direction = state.camera.position.clone().sub(controls.target).normalize();
    const distance = state.camera.position.distanceTo(controls.target);
    controls.target.lerp(goal.target, t);
    state.camera.position.copy(controls.target).add(direction.multiplyScalar(distance + (goal.distance - distance) * t));
    controls.update();
    if (controls.target.distanceTo(goal.target) < 0.01 && Math.abs(distance - goal.distance) < 0.05) goalRef.current = null;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      target={initialTarget}
      minDistance={5}
      maxDistance={48}
      maxPolarAngle={Math.PI / 2.15}
      onStart={() => {
        goalRef.current = null;
      }}
      onEnd={() => {
        const controls = controlsRef.current;
        if (!controls) return;
        const { x, y, z } = controls.target;
        const distance = controls.object.position.distanceTo(controls.target);
        setCamera({ x, y: z, z: y / HEIGHT_SCALE, zoom: BASE_DISTANCE / distance });
      }}
    />
  );
}

function Lights() {
  const target = useMemo(() => {
    const object = new THREE.Object3D();
    object.position.copy(ROOM_CENTER);
    return object;
  }, []);
  return (
    <>
      <hemisphereLight args={["#f4f8ff", "#8ea6d6", 0.95]} />
      <primitive object={target} />
      {/* 앞쪽 위에서 비추는 주광: 책상·직원 그림자 */}
      <directionalLight
        position={[ROOM_CENTER.x + 10, 20, ROOM_CENTER.z + 14]}
        target={target}
        intensity={2.3}
        color="#ffffff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {/* 창가에서 들어오는 부드러운 낮빛 */}
      <pointLight position={[12, 2.4, 1.2]} intensity={10} distance={12} decay={1.6} color="#eaf4ff" />
      {/* 천장 조명·창문·벽 반사광을 흉내 낸 환경광(외부 HDR 파일 없이 라이트포머로 만든다) */}
      <Environment resolution={256} environmentIntensity={0.85}>
        <Lightformer form="rect" intensity={2.4} position={[8, 9, 8]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={3.2} position={[12, 2.5, -3]} rotation={[0, 0, 0]} scale={[9, 3, 1]} color="#eef6ff" />
        <Lightformer form="rect" intensity={1.2} position={[-4, 3, 8]} rotation={[0, Math.PI / 2, 0]} scale={[14, 4, 1]} color="#dbe8ff" />
        <Lightformer form="rect" intensity={0.8} position={[8, 3, 24]} rotation={[0, Math.PI, 0]} scale={[20, 6, 1]} color="#ffffff" />
      </Environment>
    </>
  );
}

function Scene({
  registerAgent,
  projectOverlay,
  onHover,
  onEnter,
  initialTarget,
}: {
  registerAgent: RegisterAgent;
  projectOverlay: ProjectOverlay;
  onHover: (agentId: string | null) => void;
  onEnter: (door: DoorId) => void;
  initialTarget: THREE.Vector3;
}) {
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.officeAgents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  return (
    <>
      <Lights />
      {/* 층이 바뀌면 방과 직원을 모두 새로 만든다(key). */}
      <OfficeModel key={floor.id} floor={floor} />
      {floor.doors.map((door) => (
        <Door key={`${floor.id}-${door.id}`} boxes={door.boxes} onEnter={() => onEnter(door.id)} />
      ))}
      {agents.map((agent) => {
        const state = agentStates[agent.id];
        const target = state?.status === "connected" && state.target_agent_id ? agentById(agents, state.target_agent_id) : undefined;
        if (!target) return null;
        return <Pipeline3D key={agent.id} from={agentSpot(agent, state?.status)} to={agentSpot(target, agentStates[target.id]?.status)} />;
      })}
      {agents.map((agent) => (
        <Agent3D
          key={`${floor.id}-${agent.id}`}
          agent={agent}
          state={agentStates[agent.id]}
          selected={agent.id === selectedAgentId}
          registerAgent={registerAgent}
          onHover={onHover}
        />
      ))}
      <CameraRig initialTarget={initialTarget} />
      <OverlayProjector projectOverlay={projectOverlay} />
    </>
  );
}

// ---- HTML 오버레이 (이름표, 말풍선) ----
// drei <Html>은 라벨마다 별도 React 루트를 만들어 마운트/해제 중 경합 오류가 생긴다.
// 대신 캔버스 밖 일반 DOM에 그리고, 매 프레임 3D 위치를 화면 좌표로 투영해 transform만 바꾼다.

type Anchors = { elements: Map<string, HTMLElement>; agents: Map<string, THREE.Group> };
type AnchorsRef = RefObject<Anchors>;

const BUBBLE_HEIGHT = 2.05;
const TAG_HEIGHT = 1.78;
const HIDDEN_STYLE = { transform: "translate(-9999px, -9999px)" };

type ProjectOverlay = (camera: THREE.Camera, width: number, height: number) => void;
type RegisterAgent = (agentId: string, group: THREE.Group | null) => void;

function OverlayProjector({ projectOverlay }: { projectOverlay: ProjectOverlay }) {
  useFrame((state) => projectOverlay(state.camera, state.size.width, state.size.height));
  return null;
}

function anchorRef(anchorsRef: AnchorsRef, key: string) {
  return (element: HTMLElement | null) => {
    if (element) anchorsRef.current.elements.set(key, element);
    else anchorsRef.current.elements.delete(key);
  };
}

// 영상 속 AI 오피스처럼 머리 위에 항상 떠 있는 작은 이름표(역할 · 상태). 고른 계정이 있으면 계정 이름 · 직원 이름이다.
function AgentTag({ agent, anchorsRef }: { agent: Agent; anchorsRef: AnchorsRef }) {
  const state = useOfficeStore((store) => store.agentStates[agent.id]);
  const member = useOfficeStore((store) => memberOf(store.members, agent.id));
  const color = state ? STATUS_COLORS[state.status] : STATUS_COLORS.idle;
  return (
    <div ref={anchorRef(anchorsRef, `tag:${agent.id}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
      <span className="flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full border border-white/70 bg-white/85 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-slate-700 shadow-sm backdrop-blur-sm">
        <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
        {member ? <span className={member.is_me ? "text-sky-700" : ""}>{member.display_name}</span> : agentTitle(agent)}
        <span className="font-normal text-slate-500">· {member ? agentTitle(agent) : state ? STATUS_LABELS[state.status] : agentDuty(agent)}</span>
      </span>
    </div>
  );
}

function AgentBubble({
  agent,
  selected,
  anchorsRef,
  onEnterMeetingRoom,
}: {
  agent: Agent;
  selected: boolean;
  anchorsRef: AnchorsRef;
  onEnterMeetingRoom: () => void;
}) {
  const state = useOfficeStore((store) => store.agentStates[agent.id]);
  const member = useOfficeStore((store) => memberOf(store.members, agent.id));
  const isAdmin = useAppStore((state) => state.isAdmin);
  const team = teamOf(agent.team);
  return (
    <div ref={anchorRef(anchorsRef, `agent:${agent.id}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
      <div
        className={`relative mb-2 w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-800 shadow-md ${selected ? "pointer-events-auto" : ""}`}
        aria-live="polite"
      >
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
  );
}

// 원근 카메라는 공유 카메라(목표점 + zoom)에서 VIEW_DIRECTION 방향으로 떨어진 곳에서 시작한다.
export function Office3D({ onEnter }: { onEnter: (door: DoorId) => void }) {
  // .glb 직원 모델 목록을 한 번 읽는다(없으면 기본 캐릭터).
  useEffect(() => {
    useModelStore.getState().loadManifest();
  }, []);
  const anchorsRef = useRef<Anchors>({ elements: new Map(), agents: new Map() });
  const [start] = useState(() => {
    const { camera } = useOfficeStore.getState();
    const target = toWorld(camera);
    const position = target.clone().add(VIEW_DIRECTION.clone().multiplyScalar(BASE_DISTANCE / camera.zoom));
    return { target, position: position.toArray() as [number, number, number] };
  });
  const registerAgent: RegisterAgent = (agentId, group) => {
    if (group) anchorsRef.current.agents.set(agentId, group);
    else anchorsRef.current.agents.delete(agentId);
  };
  // 매 프레임 이름표·말풍선의 3D 위치를 화면 좌표로 투영해 transform만 바꾼다 (React 렌더 없음).
  const projectOverlay: ProjectOverlay = (camera, width, height) => {
    const { elements, agents } = anchorsRef.current;
    for (const [key, element] of elements) {
      const [kind, agentId] = key.split(":");
      const agentGroup = agents.get(agentId);
      if (!agentGroup) continue;
      const point = agentGroup.position.clone();
      point.y += kind === "tag" ? TAG_HEIGHT : BUBBLE_HEIGHT;
      point.project(camera);
      const behind = point.z > 1;
      element.style.transform = behind ? HIDDEN_STYLE.transform : `translate(${((point.x + 1) / 2) * width}px, ${((1 - point.y) / 2) * height}px)`;
    }
  };
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const bubbleOpen = useOfficeStore((state) => state.bubbleOpen);
  const agents = useOfficeStore((state) => state.officeAgents);
  const closeBubble = useOfficeStore((state) => state.closeBubble);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const bubbleIds = [...new Set([bubbleOpen ? selectedAgentId : null, hoveredId].filter((id): id is string => id !== null))];
  return (
    <div className="absolute inset-0 bg-linear-to-b from-[#b9d3ff] via-brand-ice to-white" aria-label="관리자 사무실 3D 뷰 (드래그로 회전, 휠로 확대)">
      {/* 직원이 아닌 곳을 클릭하면(회전 드래그 제외) 말풍선을 닫는다. */}
      <Canvas shadows="soft" dpr={[1, 2]} camera={{ position: start.position, fov: 36, near: 0.1, far: 200 }} onPointerMissed={closeBubble}>
        <Scene registerAgent={registerAgent} projectOverlay={projectOverlay} onHover={setHoveredId} onEnter={onEnter} initialTarget={start.target} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {agents.filter((agent) => !bubbleIds.includes(agent.id)).map((agent) => (
          <AgentTag key={agent.id} agent={agent} anchorsRef={anchorsRef} />
        ))}
        {bubbleIds.map((id) => {
          const agent = agentById(agents, id);
          return agent ? <AgentBubble key={id} agent={agent} selected={id === selectedAgentId} anchorsRef={anchorsRef} onEnterMeetingRoom={() => onEnter("meeting")} /> : null;
        })}
      </div>
    </div>
  );
}
