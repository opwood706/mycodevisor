"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { CLICK_SLOP, usePointerCursor, type BakedRoomFiles } from "@/components/baked-room";
import { MeetingAgent } from "@/components/office-3d";
import { NameTag, RoomCanvas } from "@/components/room-canvas";
import { agentDuty, agentTitle } from "@/lib/office-layout";
import { LENS, REFLECTION_DEPTH, SCREEN, SCREEN_X, SEATS, type Seat } from "@/lib/meeting-layout";
import { getMeetingPoses } from "@/lib/meeting-motion";
import type { MeetingViewProps, Participant } from "@/components/meeting-room";

const ROOM_FILES: BakedRoomFiles = {
  model: "/office/room-1.glb",
  lightMap: "/office/room-1-light.webp",
  figures: [{ src: "/office/fox-captain.webp", ratio: 0.67, height: 0.78, at: { x: 6.98, y: 0.33, z: 0.7 } }],
};
const SCREEN_MIDDLE = { y: (SCREEN.z1 + SCREEN.z2) / 2, z: (SCREEN.from + SCREEN.to) / 2 };
const SCREEN_SIZE = { w: SCREEN.to - SCREEN.from, h: SCREEN.z2 - SCREEN.z1 };
const SCREEN_CORNERS: [number, number, number][] = [
  [SCREEN_X, SCREEN.z2, SCREEN.to],
  [SCREEN_X, SCREEN.z2, SCREEN.from],
  [SCREEN_X, SCREEN.z1, SCREEN.from],
  [SCREEN_X, SCREEN.z1, SCREEN.to],
];
const LENS_POINT: [number, number, number] = [LENS.x, LENS.z, LENS.y];

// 의자 모양은 방에 들어 있고, 여기서는 보이지 않는 상자로 클릭만 받는다.
function Chair({ seat, selected, onSelect }: { seat: Seat; selected: boolean; onSelect: () => void }) {
  const [hovered, setHovered] = useState(false);
  usePointerCursor(hovered);
  return (
    <group position={[seat.x, 0, seat.y]}>
      <mesh
        position={[0, 0.55, 0]}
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

function Attendee({ participant: { agent, member } }: { participant: Participant }) {
  const title = member ? `${member.display_name} · ${agentTitle(agent)}` : `${agentTitle(agent)} · ${agentDuty(agent)}`;
  return (
    <MeetingAgent agent={agent} getPose={() => getMeetingPoses()[agent.id] ?? null}>
      <NameTag text={title} highlighted={member?.is_me ?? false} />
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
  // 프로젝터 램프처럼 밝기가 아주 조금 흔들린다.
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const lamp = 1 + Math.sin(t * 13) * 0.012 + Math.sin(t * 2.3) * 0.02;
    imageRef.current?.color.setScalar(lamp);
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
      <mesh position={LENS_POINT}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshBasicMaterial color="#f0f9ff" toneMapped={false} />
      </mesh>
    </>
  );
}

export function MeetingRoom3D({ flat, participants, slide, selectedSeatId, onSelectSeat }: MeetingViewProps) {
  return (
    <RoomCanvas flat={flat} room={ROOM_FILES} onPointerMissed={() => onSelectSeat(null)}>
      <Projection slide={slide} />
      {SEATS.map((seat) => (
        <Chair key={seat.id} seat={seat} selected={seat.id === selectedSeatId} onSelect={() => onSelectSeat(seat.id)} />
      ))}
      {participants.map((participant) => (
        <Attendee key={participant.agent.id} participant={participant} />
      ))}
    </RoomCanvas>
  );
}
