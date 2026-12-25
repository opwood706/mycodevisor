"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canOpenPage, useAppStore } from "@/lib/app-store";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Line, OrbitControls, RoundedBox, useAnimations, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CharacterModel, HIP_Y, LOOKS, lookOf, type Rig, type SetPart } from "@/components/office-character";
import { FLOORS, type DoorId, type FloorLabel, type FoxFigure, type OfficeDoor, type OfficeFloor } from "@/lib/office-floors";
import {
  COLORS,
  FLOOR_SIZE,
  MEETING_ROOM_NAME,
  SKY,
  STATUS_COLORS,
  STATUS_LABELS,
  TILE_W,
  VIEW,
  agentById,
  agentDuty,
  agentSpot,
  agentTitle,
  teamOf,
  type Agent,
  type Banner,
  type Box,
  type Decal,
  type Point3,
} from "@/lib/office-layout";
import { D_MARK_PATH, D_MARK_WIDTH } from "@/lib/brand-mark";
import type { OfficeAgentState } from "@/lib/office";
import { memberOf, useOfficeStore } from "@/lib/office-store";
import { getMotionSnapshot } from "@/lib/office-motion";
import { SEAT_TOP_Z } from "@/lib/meeting-layout";
import type { MeetingPose } from "@/lib/meeting-motion";
import { spriteStateOf } from "@/lib/office-sprites";
import { MODEL_ACTIONS, actionOfClip, useModelStore, type CharacterModelEntry, type ModelAction } from "@/lib/office-models";

// 사무실 화면. 방과 가구는 Blender에서 빛까지 구운 3D 파일이고, 그 위에서 도형으로 만든 직원이 걷고 앉아 일한다.
// 3D는 원근 카메라로 돌려 보고, 2D(flat)는 같은 방을 원근 없이 고정된 각도로 본다. 직원 위치는 office-motion 시뮬레이션을 따른다.

// 레이아웃 z 1칸의 3D 높이
export const HEIGHT_SCALE = 0.75;
const SKY_3D = "#dceaff";
// 원근 카메라: 공유 카메라의 zoom 1일 때 목표점까지 거리, 그리고 참조 사진처럼 방 앞쪽 위에서 안쪽 모서리를 보는 방향
const BASE_DISTANCE = 30;
const VIEW_DIRECTION = new THREE.Vector3(0.62, 0.5, 0.95).normalize();
// 2D: 아이소메트릭 각도(45도에서 30도 아래로)
const FLAT_DIRECTION = new THREE.Vector3(Math.sqrt(0.375), 0.5, Math.sqrt(0.375));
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
function FigureMesh({ src, ratio, height, at }: FoxFigure) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.rotation.y = Math.atan2(camera.position.x - at.x, camera.position.z - at.y);
  });
  return (
    <group position={[at.x, at.z, at.y]}>
      <BlobShadow radius={height * 0.33} />
      <mesh ref={ref} position={[0, height / 2 - 0.02, 0]}>
        <planeGeometry args={[height * ratio, height]} />
        <PictureMaterial src={src} cutout />
      </mesh>
    </group>
  );
}

// 발밑의 둥근 그림자
let blobTexture: THREE.CanvasTexture | null = null;
function blobMap() {
  if (blobTexture) return blobTexture;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(20,30,60,0.55)");
    gradient.addColorStop(0.55, "rgba(20,30,60,0.26)");
    gradient.addColorStop(1, "rgba(20,30,60,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  blobTexture = new THREE.CanvasTexture(canvas);
  return blobTexture;
}
function BlobShadow({ radius }: { radius: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial map={blobMap()} transparent depthWrite={false} toneMapped={false} />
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

export function BoxMesh({ x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, leafScale = 1, round = false }: Box) {
  const transparent = opacity < 1;
  const height = h * HEIGHT_SCALE;
  const position: [number, number, number] = [x + w / 2, (z + h / 2) * HEIGHT_SCALE, y + d / 2];
  const material = <meshStandardMaterial color={color} transparent={transparent} opacity={opacity} roughness={0.62} />;
  return (
    <group>
      {round ? (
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

// 누르면 다른 공간으로 가는 문(회의실, 엘리베이터, 메인화면). 문 모양은 방에 들어 있고, 여기서는 보이지 않는 상자로 클릭만 받는다.
function Door({ door, onEnter }: { door: OfficeDoor; onEnter: () => void }) {
  const [hovered, setHovered] = useState(false);
  usePointerCursor(hovered);
  const { x, y, z, w, d, h } = door.hit;
  return (
    <mesh
      position={[x + w / 2, z + h / 2, y + d / 2]}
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
      <boxGeometry args={[w, h, d]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

// Blender가 재질에 적어 둔 값: glow(스스로 빛나는 세기), alpha(1: 불투명, 1보다 작으면 유리, 2: 그림의 투명도 사용)
type BakedInfo = { glow?: number; alpha?: number };
const LIGHT_RANGE = 2; // 빛 지도는 밝기를 절반으로 줄여 저장했다.
const MAX_GLOW = 1.25;

// 방: 색·무늬에 구운 빛 지도를 곱한다. 조명 계산이 없어 가볍고, 계산된 그림자와 반사광이 그대로 보인다.
function OfficeModel({ floor }: { floor: OfficeFloor }) {
  const { scene } = useGLTF(floor.model);
  const light = useTexture(floor.lightMap, (map) => {
    map.flipY = false;
    map.channel = 1;
    map.colorSpace = THREE.SRGBColorSpace;
  });
  const { room, materials } = useMemo(() => {
    const copy = scene.clone();
    const made = new Map<string, THREE.MeshBasicMaterial>();
    copy.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const source = object.material as THREE.MeshStandardMaterial;
      const lit = object.geometry.hasAttribute("uv1");
      const key = `${source.uuid}-${lit}`;
      let material = made.get(key);
      if (!material) {
        const { glow = 0, alpha = 1 } = source.userData as BakedInfo;
        material = new THREE.MeshBasicMaterial({ color: source.color, map: source.map, toneMapped: false });
        if (source.map) source.map.anisotropy = 8;
        if (lit) {
          material.lightMap = light;
          material.lightMapIntensity = LIGHT_RANGE * Math.PI;
        } else {
          material.side = THREE.DoubleSide; // 화면·간판·유리는 얇은 판 한 장이다.
          material.color.multiplyScalar(glow > 1 ? MAX_GLOW : 1);
        }
        if (alpha !== 1) {
          material.transparent = true;
          material.depthWrite = false;
          if (alpha < 1) material.opacity = alpha;
        }
        made.set(key, material);
      }
      object.material = material;
    });
    return { room: copy, materials: [...made.values()] };
  }, [light, scene]);
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);
  return (
    <group>
      <primitive object={room} />
      {floor.figures.map((figure) => (
        <FigureMesh key={figure.src} {...figure} />
      ))}
    </group>
  );
}

// ---- 3D 직원 ----

const CHARACTER_SCALE = 1.15;
const SEAT_TOP = 0.41; // 의자·소파 좌판 윗면(월드). 구운 3D 파일과 같아야 한다.
const FACING_YAW: Record<Agent["facing"], number> = { "+x": Math.PI / 2, "-x": -Math.PI / 2, "+y": 0, "-y": Math.PI };
const SEAT_BACK = 0.35; // 자리(home)에서 의자 가운데까지 뒤로 물러나는 거리
const SIT_LIFT = SEAT_TOP + 0.065 - HIP_Y * CHARACTER_SCALE;

// ---- .glb 캐릭터 (TripoSR로 만든 모델, 또는 Mixamo 등으로 리깅한 모델) ----

const GLB_HEIGHT = 1.5; // 월드 단위 키. 기본 캐릭터(약 1.45)와 비슷하게 맞춘다.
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
  const phase = (agent.home.x + agent.home.y) * 1.7;

  useFrame((frame, delta) => {
    const group = groupRef.current;
    const model = modelRef.current;
    if (!group || !model) return;
    const { position, heading, moving } = getMotionSnapshot()[agent.id];
    const atDesk = !moving && Math.hypot(position.x - agent.home.x, position.y - agent.home.y) < 0.05;
    const pose = spriteStateOf(state?.status, change, Date.now(), moving, atDesk);
    const seated = atDesk && (pose === "work" || pose === "report" || agent.floor === "2f" || state?.status === "idle");
    const m = motion.current;
    const ease = 1 - Math.exp(-delta * 7);
    m.sit += ((seated ? 1 : 0) - m.sit) * ease;

    // 바라보는 방향: 걸을 때는 진행 방향, 앉으면 책상 쪽
    const facingYaw = FACING_YAW[agent.facing];
    const targetYaw = moving ? Math.atan2(heading.x, heading.y) : atDesk ? facingYaw : m.yaw;
    m.yaw = angleLerp(m.yaw, targetYaw, 1 - Math.exp(-delta * 10));

    // 앉을 때는 의자 쪽으로 물러나 좌판 높이에 앉는다.
    const back = { x: -Math.sin(facingYaw) * SEAT_BACK, y: -Math.cos(facingYaw) * SEAT_BACK };
    group.position.copy(toWorld(position));
    group.position.x += back.x * m.sit;
    group.position.z += back.y * m.sit;
    model.position.y = SIT_LIFT * m.sit;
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
      <BlobShadow radius={0.55} />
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
      <group ref={modelRef} scale={CHARACTER_SCALE}>
        <CharacterModel look={lookOf(agent)} setPart={setPart} />
        {state && (
          <mesh position={[0, 1.42, 0]}>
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

// 2D(flat)의 배율: 공유 카메라 zoom 1일 때 VIEW 크기의 아이소메트릭 화면이 들어온다.
const ISO_SCALE = TILE_W / Math.SQRT2; // 월드 1칸의 화면 길이
const FLAT_FIT = 0.88; // 2D에서는 방 전체가 보이게 조금 물러난다.
const flatScale = (width: number, height: number) => Math.min(width / VIEW.w, height / VIEW.h) * ISO_SCALE * FLAT_FIT;

// 공유 카메라(바닥 좌표 목표점 + zoom)와 three.js 카메라·OrbitControls를 잇는다.
// 3D의 zoom은 목표점까지 거리(BASE_DISTANCE / zoom)로, 2D의 zoom은 직교 카메라 배율로 바꾼다. focusNonce가 바뀌면 그 위치로 부드럽게 이동한다.
function CameraRig({ initialTarget, flat }: { initialTarget: THREE.Vector3; flat: boolean }) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goalRef = useRef<{ target: THREE.Vector3; zoom: number } | null>(null);
  const focusNonce = useOfficeStore((state) => state.focusNonce);
  const setCamera = useOfficeStore((state) => state.setCamera);
  const size = useThree((state) => state.size);
  const firstRef = useRef(true);
  const scale = flatScale(size.width, size.height);
  const fittedRef = useRef(0);

  useEffect(() => {
    // 처음 열 때는 Canvas가 이미 그 자리에서 시작하므로 이동하지 않는다.
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    const { camera: shared } = useOfficeStore.getState();
    goalRef.current = { target: toWorld(shared), zoom: shared.zoom };
  }, [focusNonce]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    const goal = goalRef.current;
    // 2D: 처음 열 때와 창 크기가 바뀔 때 같은 범위가 보이게 배율을 맞춘다.
    if (flat && fittedRef.current !== scale) {
      fittedRef.current = scale;
      state.camera.zoom = scale * useOfficeStore.getState().camera.zoom;
      state.camera.updateProjectionMatrix();
    }
    if (!controls || !goal) return;
    const t = 1 - Math.exp(-delta * 5);
    const offset = state.camera.position.clone().sub(controls.target);
    controls.target.lerp(goal.target, t);
    let settled: boolean;
    if (flat) {
      const wanted = goal.zoom * scale;
      state.camera.zoom += (wanted - state.camera.zoom) * t;
      state.camera.updateProjectionMatrix();
      settled = Math.abs(wanted - state.camera.zoom) < 0.05;
    } else {
      const wanted = BASE_DISTANCE / goal.zoom;
      const distance = offset.length();
      offset.setLength(distance + (wanted - distance) * t);
      settled = Math.abs(wanted - distance) < 0.05;
    }
    state.camera.position.copy(controls.target).add(offset);
    controls.update();
    if (settled && controls.target.distanceTo(goal.target) < 0.01) goalRef.current = null;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      enableRotate={!flat}
      mouseButtons={{ LEFT: flat ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
      touches={{ ONE: flat ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      target={initialTarget}
      minDistance={5}
      maxDistance={48}
      minZoom={scale * 0.6}
      maxZoom={scale * 4}
      maxPolarAngle={Math.PI / 2.15}
      onStart={() => {
        goalRef.current = null;
      }}
      onEnd={() => {
        const controls = controlsRef.current;
        if (!controls) return;
        const { x, y, z } = controls.target;
        const zoom = flat ? controls.object.zoom / scale : BASE_DISTANCE / controls.object.position.distanceTo(controls.target);
        setCamera({ x, y: z, z: y / HEIGHT_SCALE, zoom });
      }}
    />
  );
}

// 직원에게만 닿는 조명(방은 빛이 구워져 있다)
function Lights() {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#aebbdc", 1.7]} />
      <directionalLight position={[ROOM_CENTER.x + 6, 14, ROOM_CENTER.z + 9]} target-position={ROOM_CENTER.toArray()} intensity={1.7} color="#fff8ee" />
      <Environment resolution={128} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={2.4} position={[8, 9, 8]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.6} position={[8, 3, 24]} rotation={[0, Math.PI, 0]} scale={[20, 6, 1]} color="#ffffff" />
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
  flat,
}: {
  registerAgent: RegisterAgent;
  projectOverlay: ProjectOverlay;
  onHover: (agentId: string | null) => void;
  onEnter: (door: DoorId) => void;
  initialTarget: THREE.Vector3;
  flat: boolean;
}) {
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.officeAgents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  return (
    <>
      <Lights />
      {/* 층이 바뀌면 방과 직원을 모두 새로 만든다(key). */}
      <Suspense fallback={null}>
        <OfficeModel key={floor.id} floor={floor} />
      </Suspense>
      {floor.doors.map((door) => (
        <Door key={`${floor.id}-${door.id}`} door={door} onEnter={() => onEnter(door.id)} />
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
      <CameraRig initialTarget={initialTarget} flat={flat} />
      <OverlayProjector projectOverlay={projectOverlay} />
    </>
  );
}

// ---- HTML 오버레이 (이름표, 말풍선) ----
// drei <Html>은 라벨마다 별도 React 루트를 만들어 마운트/해제 중 경합 오류가 생긴다.
// 대신 캔버스 밖 일반 DOM에 그리고, 매 프레임 3D 위치를 화면 좌표로 투영해 transform만 바꾼다.

type Anchors = { elements: Map<string, HTMLElement>; agents: Map<string, THREE.Group> };
type AnchorsRef = RefObject<Anchors>;

const BUBBLE_HEIGHT = 2.0;
const TAG_HEIGHT = 1.9;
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

// 문 위에 떠 있는 이름표. 눌러도 들어간다.
function DoorLabel({ label, anchorsRef, onEnter }: { label: FloorLabel; anchorsRef: AnchorsRef; onEnter: () => void }) {
  return (
    <div ref={anchorRef(anchorsRef, `door:${label.door}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
      <button
        type="button"
        onClick={onEnter}
        className="pointer-events-auto -translate-x-1/2 -translate-y-full cursor-pointer rounded-lg border border-white/80 bg-white/90 px-3 py-1 text-center text-xs leading-tight font-bold whitespace-nowrap text-slate-800 shadow-md backdrop-blur-sm hover:bg-white"
      >
        {label.text}
        <span className="block text-[10px] font-medium text-slate-500">({label.sub})</span>
      </button>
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
export function Office3D({ flat, onEnter }: { flat: boolean; onEnter: (door: DoorId) => void }) {
  const anchorsRef = useRef<Anchors>({ elements: new Map(), agents: new Map() });
  const [start] = useState(() => {
    const { camera } = useOfficeStore.getState();
    const target = toWorld(camera);
    const position = target.clone().add((flat ? FLAT_DIRECTION : VIEW_DIRECTION).clone().multiplyScalar(flat ? BASE_DISTANCE : BASE_DISTANCE / camera.zoom));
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
      const [kind, id] = key.split(":");
      const label = kind === "door" ? FLOORS[useOfficeStore.getState().floor].labels.find((item) => item.door === id) : undefined;
      const anchor = label ? new THREE.Vector3(label.at.x, label.at.z, label.at.y) : agents.get(id)?.position;
      if (!anchor) continue;
      const point = anchor.clone();
      if (!label) point.y += kind === "tag" ? TAG_HEIGHT : BUBBLE_HEIGHT;
      point.project(camera);
      const behind = point.z > 1;
      element.style.transform = behind ? HIDDEN_STYLE.transform : `translate(${((point.x + 1) / 2) * width}px, ${((1 - point.y) / 2) * height}px)`;
    }
  };
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const bubbleOpen = useOfficeStore((state) => state.bubbleOpen);
  const agents = useOfficeStore((state) => state.officeAgents);
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const closeBubble = useOfficeStore((state) => state.closeBubble);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const bubbleIds = [...new Set([bubbleOpen ? selectedAgentId : null, hoveredId].filter((id): id is string => id !== null))];
  return (
    <div className="absolute inset-0 bg-linear-to-b from-[#b9d3ff] via-brand-ice to-white" aria-label={`${floor.name} ${flat ? "2D 뷰 (드래그로 이동, 휠로 확대)" : "3D 뷰 (드래그로 회전, 휠로 확대)"}`}>
      {/* 직원이 아닌 곳을 클릭하면(회전 드래그 제외) 말풍선을 닫는다. */}
      <Canvas dpr={[1, 2]} orthographic={flat} camera={{ position: start.position, near: 0.1, far: 200, ...(flat ? { zoom: 40 } : { fov: 36 }) }} onPointerMissed={closeBubble}>
        <Scene registerAgent={registerAgent} projectOverlay={projectOverlay} onHover={setHoveredId} onEnter={onEnter} initialTarget={start.target} flat={flat} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {floor.labels.map((label) => (
          <DoorLabel key={label.door} label={label} anchorsRef={anchorsRef} onEnter={() => onEnter(label.door)} />
        ))}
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
