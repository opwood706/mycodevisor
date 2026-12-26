"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { FoxFigure } from "@/lib/office-floors";

// 사무실 두 층과 회의실 두 곳이 함께 쓰는 3D 방 부품. 방 모양은 Blender에서 빛까지 구운 파일이다.

// 그림 한 장을 읽어 색이 바뀌지 않게 붙이는 재질. 조명·톤매핑을 받지 않아 홈페이지의 그림과 같은 색으로 보인다.
function PictureMaterial({ src, cutout = false }: { src: string; cutout?: boolean }) {
  const texture = useTexture(src, (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
  });
  return <meshBasicMaterial map={texture} toneMapped={false} transparent alphaTest={cutout ? 0.35 : 0} side={cutout ? THREE.DoubleSide : THREE.FrontSide} />;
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
export function BlobShadow({ radius }: { radius: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
      <planeGeometry args={[radius * 2, radius * 2]} />
      <meshBasicMaterial map={blobMap()} transparent depthWrite={false} toneMapped={false} />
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

// 누를 수 있는 의자. 의자 모양은 방에 들어 있고, 여기서는 보이지 않는 상자로 클릭만 받는다.
// isMine: 내 직원이 지금 그 의자에 있는지. 그렇다면 클릭을 뒤의 직원이나 바닥으로 넘긴다.
type ChairTargetProps = { x: number; y: number; selected?: boolean; isMine?: () => boolean; onSelect: () => void; onSit: () => void };
export function ChairTarget({ x, y, selected = false, isMine, onSelect, onSit }: ChairTargetProps) {
  const [hovered, setHovered] = useState(false);
  usePointerCursor(hovered);
  const press = (action: () => void) => (event: ThreeEvent<MouseEvent>) => {
    if (isMine?.()) return;
    event.stopPropagation();
    if (event.delta <= CLICK_SLOP) action();
  };
  return (
    <group position={[x, 0, y]}>
      <mesh
        position={[0, 0.55, 0]}
        onClick={press(onSelect)}
        onContextMenu={press(onSit)}
        onPointerOver={(event) => {
          if (isMine?.()) return;
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <boxGeometry args={[0.8, 1.1, 0.8]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      {(selected || hovered) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.48, 0.58, 40]} />
          <meshBasicMaterial color={selected ? "#4267f5" : "#fbbf24"} />
        </mesh>
      )}
    </group>
  );
}

// 보이지 않는 바닥. 오른쪽 클릭한 지점(바닥 좌표)을 알려 준다. 오른쪽 드래그는 화면 이동이라 무시한다.
// 바닥이 클릭을 받으면 Canvas의 onPointerMissed가 불리지 않으므로, 빈 바닥을 눌렀을 때 할 일을 onClick으로 받는다.
export function WalkFloor({ width, depth, onMove, onClick }: { width: number; depth: number; onMove: (point: { x: number; y: number }) => void; onClick?: () => void }) {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[width / 2, 0, depth / 2]}
      onContextMenu={(event) => {
        if (event.delta <= CLICK_SLOP) onMove({ x: event.point.x, y: event.point.z });
      }}
      onClick={(event) => {
        if (event.delta <= CLICK_SLOP) onClick?.();
      }}
    >
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

// 직원에게만 닿는 조명(방은 빛이 구워져 있다)
export function CharacterLights({ center }: { center: [number, number, number] }) {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#aebbdc", 1.7]} />
      <directionalLight position={[center[0] + 6, 14, center[2] + 9]} target-position={center} intensity={1.7} color="#fff8ee" />
      <Environment resolution={128} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={2.4} position={[center[0], 9, center[2]]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.6} position={[center[0], 3, center[2] + 16]} rotation={[0, Math.PI, 0]} scale={[20, 6, 1]} color="#ffffff" />
      </Environment>
    </>
  );
}

// Blender가 재질에 적어 둔 값: glow(스스로 빛나는 세기), alpha(1: 불투명, 1보다 작으면 유리, 2: 그림의 투명도 사용)
type BakedInfo = { glow?: number; alpha?: number };
const LIGHT_RANGE = 2; // 빛 지도는 밝기를 절반으로 줄여 저장했다.
const MAX_GLOW = 1.25;

// 방: 색·무늬에 구운 빛 지도를 곱한다. 조명 계산이 없어 가볍고, 계산된 그림자와 반사광이 그대로 보인다.
export type BakedRoomFiles = { model: string; lightMap: string; figures: FoxFigure[] };
export function BakedRoom({ model, lightMap, figures }: BakedRoomFiles) {
  const { scene } = useGLTF(model);
  const light = useTexture(lightMap, (map) => {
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
      {figures.map((figure) => (
        <FigureMesh key={figure.src} {...figure} />
      ))}
    </group>
  );
}
