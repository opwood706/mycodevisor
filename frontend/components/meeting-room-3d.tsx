"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type RootState } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { BannerMesh, BoxMesh, CLICK_SLOP, DecalMesh, HEIGHT_SCALE, MeetingAgent, usePointerCursor } from "@/components/office-3d";
import { agentDuty, agentTitle } from "@/lib/office-layout";
import {
  BACK_FURNITURE,
  BACK_WALL,
  FRONT_FURNITURE,
  GLASS,
  LENS,
  PROJECTOR,
  REFLECTION_DEPTH,
  ROOM,
  SCREEN,
  SCREEN_CASE,
  SCREEN_X,
  SEATS,
  SHELL,
  SIGN,
  TABLE_BOXES,
  chairBoxes,
  type Seat,
} from "@/lib/meeting-layout";
import { getMeetingPoses } from "@/lib/meeting-motion";
import type { MeetingViewProps, Participant } from "@/components/meeting-room";

const STATIC_BOXES = [...SHELL, ...SCREEN_CASE, ...BACK_FURNITURE, ...TABLE_BOXES, ...FRONT_FURNITURE, ...PROJECTOR, ...GLASS];
const SCREEN_MIDDLE = { y: ((SCREEN.z1 + SCREEN.z2) / 2) * HEIGHT_SCALE, z: (SCREEN.from + SCREEN.to) / 2 };
const SCREEN_SIZE = { w: SCREEN.to - SCREEN.from, h: (SCREEN.z2 - SCREEN.z1) * HEIGHT_SCALE };
const SCREEN_CORNERS: [number, number, number][] = [
  [SCREEN_X, SCREEN.z2 * HEIGHT_SCALE, SCREEN.to],
  [SCREEN_X, SCREEN.z2 * HEIGHT_SCALE, SCREEN.from],
  [SCREEN_X, SCREEN.z1 * HEIGHT_SCALE, SCREEN.from],
  [SCREEN_X, SCREEN.z1 * HEIGHT_SCALE, SCREEN.to],
];
const LENS_POINT: [number, number, number] = [LENS.x, LENS.z * HEIGHT_SCALE, LENS.y];

function Chair({ seat, selected, onSelect }: { seat: Seat; selected: boolean; onSelect: () => void }) {
  const [hovered, setHovered] = useState(false);
  usePointerCursor(hovered);
  const boxes = useMemo(() => chairBoxes(seat), [seat]);
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= CLICK_SLOP) onSelect();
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
      {(selected || hovered) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[seat.x, 0.03, seat.y]}>
          <ringGeometry args={[0.48, 0.58, 40]} />
          <meshBasicMaterial color={selected ? "#0284c7" : "#fbbf24"} />
        </mesh>
      )}
    </group>
  );
}

// 카메라 쪽을 보는 이름표. 너비는 글자 수에 맞춘다.
function Attendee({ participant: { agent, member } }: { participant: Participant }) {
  const title = member ? `${member.display_name} · ${agentTitle(agent)}` : `${agentTitle(agent)} · ${agentDuty(agent)}`;
  const half = title.length * 0.08 + 0.15;
  return (
    <MeetingAgent agent={agent} getPose={() => getMeetingPoses()[agent.id] ?? null}>
      <Billboard lockX lockZ>
        <BannerMesh plane="y" at={0} from={-half} to={half} z1={2.2} z2={2.52} color="#ffffff" text={title} textColor={member?.is_me ? "#0369a1" : "#334155"} />
      </Billboard>
    </MeetingAgent>
  );
}

// 렌즈에서 스크린으로 퍼지는 빛줄기. 렌즈 쪽이 진하고 스크린으로 갈수록 옅다.
function Beam() {
  const geometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    SCREEN_CORNERS.forEach((corner, i) => {
      positions.push(...LENS_POINT, ...corner, ...SCREEN_CORNERS[(i + 1) % 4]);
      colors.push(1, 1, 1, 0.34, 0.75, 0.9, 1, 0.05, 0.75, 0.9, 1, 0.05);
    });
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    result.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    return result;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} renderOrder={2}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

// 스크린 바로 앞 바닥에 뒤집혀 비치는 화면. 벽에서 멀어질수록 사라진다.
function FloorReflection({ map }: { map: THREE.Texture }) {
  const geometry = useMemo(() => {
    const result = new THREE.BufferGeometry();
    const y = 0.025;
    result.setAttribute("position", new THREE.Float32BufferAttribute([0.1, y, SCREEN.to, 0.1, y, SCREEN.from, REFLECTION_DEPTH, y, SCREEN.from, REFLECTION_DEPTH, y, SCREEN.to], 3));
    result.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 0.85, 0, 0.85], 2));
    result.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 0.5, 1, 1, 1, 0.5, 1, 1, 1, 0, 1, 1, 1, 0], 4));
    result.setIndex([0, 2, 1, 0, 3, 2]);
    return result;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} renderOrder={1}>
      <meshBasicMaterial map={map} vertexColors transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}

function Projection({ slide }: { slide: HTMLCanvasElement }) {
  const texture = useMemo(() => {
    const result = new THREE.CanvasTexture(slide);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 8;
    return result;
  }, [slide]);
  useEffect(() => () => texture.dispose(), [texture]);
  const imageRef = useRef<THREE.MeshBasicMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  // 프로젝터 램프처럼 밝기가 아주 조금 흔들린다.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const lamp = 1 + Math.sin(t * 13) * 0.012 + Math.sin(t * 2.3) * 0.02;
    imageRef.current?.color.setScalar(lamp);
    if (lightRef.current) lightRef.current.intensity = 9 * lamp;
  });
  return (
    <>
      <mesh position={[SCREEN_X, SCREEN_MIDDLE.y, SCREEN_MIDDLE.z]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[SCREEN_SIZE.w, SCREEN_SIZE.h]} />
        <meshBasicMaterial ref={imageRef} map={texture} toneMapped={false} />
      </mesh>
      <FloorReflection map={texture} />
      <Beam />
      <Sparkles count={45} position={[2.6, 2.3, SCREEN_MIDDLE.z]} scale={[4, 1.3, 2]} size={1.6} speed={0.25} opacity={0.55} color="#ffffff" />
      {/* 스크린에서 되돌아 나오는 푸른 빛과 렌즈 불빛 */}
      <pointLight ref={lightRef} position={[1.1, SCREEN_MIDDLE.y, SCREEN_MIDDLE.z]} intensity={9} distance={7} decay={1.6} color="#8fd0ff" />
      <mesh position={LENS_POINT}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color="#f0f9ff" toneMapped={false} />
      </mesh>
    </>
  );
}

const VIEW_TARGET = new THREE.Vector3(ROOM.w / 2 - 0.4, 1, 4.6);
const VIEW_ASPECT = 1.6; // 이보다 좁은 화면에서는 방이 잘리지 않게 카메라를 물린다.
function fitRoom({ camera, size }: RootState) {
  const back = Math.max(1, VIEW_ASPECT / (size.width / size.height));
  camera.position.sub(VIEW_TARGET).multiplyScalar(back).add(VIEW_TARGET);
}

export function MeetingRoom3D({ participants, slide, selectedSeatId, onSelectSeat }: MeetingViewProps) {
  return (
    <Canvas shadows="soft" dpr={[1, 2]} camera={{ position: [15.8, 8.6, 15.4], fov: 36 }} onCreated={fitRoom} onPointerMissed={() => onSelectSeat(null)}>
      <color attach="background" args={["#e6dfd4"]} />
      <hemisphereLight args={["#fff7ec", "#9d978c", 1.35]} />
      <directionalLight position={[10, 13, 13]} intensity={1.5} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-normalBias={0.03} />
      {STATIC_BOXES.map((box, index) => (
        <BoxMesh key={index} {...box} />
      ))}
      {BACK_WALL.map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.008 + index * 0.0015} />
      ))}
      <BannerMesh {...SIGN} />
      <Projection slide={slide} />
      {SEATS.map((seat) => (
        <Chair key={seat.id} seat={seat} selected={seat.id === selectedSeatId} onSelect={() => onSelectSeat(seat.id)} />
      ))}
      {participants.map((participant) => (
        <Attendee key={participant.agent.id} participant={participant} />
      ))}
      {/* 벽 뒤로 돌아가 방이 가려지지 않는 각도까지만 돌린다. */}
      <OrbitControls target={VIEW_TARGET} minDistance={5} maxDistance={40} minAzimuthAngle={-0.1} maxAzimuthAngle={Math.PI / 2 + 0.1} maxPolarAngle={Math.PI / 2.15} />
    </Canvas>
  );
}
