"use client";

import { Suspense, useEffect, useMemo, type ReactNode } from "react";
import { Canvas, type RootState } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BakedRoom, CharacterLights, WalkFloor, type BakedRoomFiles } from "@/components/baked-room";
import { FLAT_DIRECTION } from "@/components/office-3d";
import { ROOM, type Point } from "@/lib/meeting-layout";

// 두 회의실이 함께 쓰는 화면: 구운 방 + 카메라. 3D는 돌려 보고, 2D(flat)는 고정된 각도로 본다.

const TARGET = new THREE.Vector3(ROOM.w / 2 - 0.2, 0.9, ROOM.d / 2);
const EYE = new THREE.Vector3(15.8, 8.8, 15.4);
const VIEW_ASPECT = 1.6; // 이보다 좁은 화면에서는 방이 잘리지 않게 물러난다.
const FLAT_VIEW = { w: 17.5, h: 13.8 }; // 2D에서 한 화면에 들어오는 범위(월드 단위)

function fitRoom({ camera, size }: RootState) {
  if (camera instanceof THREE.OrthographicCamera) {
    camera.zoom = Math.min(size.width / FLAT_VIEW.w, size.height / FLAT_VIEW.h);
    camera.updateProjectionMatrix();
    return;
  }
  const back = Math.max(1, VIEW_ASPECT / (size.width / size.height));
  camera.position.sub(TARGET).multiplyScalar(back).add(TARGET);
}

export function RoomCanvas({ flat, room, onMove, onPointerMissed, children }: { flat: boolean; room: BakedRoomFiles; onMove: (point: Point) => void; onPointerMissed?: () => void; children: ReactNode }) {
  const eye = flat ? TARGET.clone().add(FLAT_DIRECTION.clone().multiplyScalar(30)) : EYE;
  return (
    <div className="absolute inset-0 bg-linear-to-b from-[#b9d3ff] via-brand-ice to-white">
      <Canvas key={flat ? "2d" : "3d"} dpr={[1, 2]} orthographic={flat} camera={{ position: eye.toArray(), near: 0.1, far: 200, ...(flat ? {} : { fov: 36 }) }} onCreated={fitRoom} onPointerMissed={onPointerMissed}>
        <CharacterLights center={TARGET.toArray()} />
        <Suspense fallback={null}>
          <BakedRoom {...room} />
        </Suspense>
        <WalkFloor width={ROOM.w} depth={ROOM.d} onMove={onMove} onClick={onPointerMissed} />
        {children}
        {/* 벽 뒤로 돌아가 방이 가려지지 않는 각도까지만 돌린다. */}
        <OrbitControls
          target={TARGET}
          enableRotate={!flat}
          mouseButtons={{ LEFT: flat ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
          touches={{ ONE: flat ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          minDistance={5}
          maxDistance={40}
          minZoom={20}
          maxZoom={260}
          minAzimuthAngle={-0.1}
          maxAzimuthAngle={Math.PI / 2 + 0.1}
          maxPolarAngle={Math.PI / 2.15}
        />
      </Canvas>
    </div>
  );
}

// 머리 위 이름표. 카메라 쪽을 보고, 너비는 글자에 맞춘다.
const TAG = { height: 0.26, font: 44, pad: 22, canvas: 72, y: 1.95 };
export function NameTag({ text, highlighted }: { text: string; highlighted: boolean }) {
  const { texture, width } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const font = `700 ${TAG.font}px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
    if (context) {
      context.font = font;
      canvas.width = Math.ceil(context.measureText(text).width) + TAG.pad * 2;
      canvas.height = TAG.canvas;
      context.fillStyle = "rgba(255,255,255,0.93)";
      context.beginPath();
      context.roundRect(0, 0, canvas.width, canvas.height, TAG.canvas / 2);
      context.fill();
      context.font = font; // 캔버스 크기를 바꾸면 글꼴 설정이 지워진다.
      context.fillStyle = highlighted ? "#4267f5" : "#334155";
      context.textBaseline = "middle";
      context.fillText(text, TAG.pad, canvas.height * 0.54);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return { texture: result, width: (TAG.height * canvas.width) / TAG.canvas };
  }, [highlighted, text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, TAG.y, 0]} scale={[width, TAG.height, 1]} renderOrder={3}>
      <spriteMaterial map={texture} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}
