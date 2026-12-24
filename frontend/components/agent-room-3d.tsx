"use client";

import { useMemo } from "react";
import { Canvas, type RootState } from "@react-three/fiber";
import { Billboard, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BannerMesh, BoxMesh, DecalMesh, MeetingAgent } from "@/components/office-3d";
import { AGENT_ROOM_SEATS, BACK_FURNITURE, BACK_WALL, FRONT_FURNITURE, ISLANDS, ROOM, SHELL, SIGN, agentChair, occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import type { MeetingPose } from "@/lib/meeting-motion";

const STATIC_BOXES = [...SHELL, ...BACK_FURNITURE, ...ISLANDS.flatMap((island) => island.table), ...AGENT_ROOM_SEATS.flatMap(agentChair), ...FRONT_FURNITURE];

// 자기 자리에 앉아 있는 직원. 회의실 직원과 같은 모델과 앉는 자세를 쓴다.
function SeatedAgent({ occupant }: { occupant: Occupant }) {
  const { agent, seat, member } = occupant;
  const pose = useMemo<MeetingPose>(() => ({ position: { x: seat.x, y: seat.y }, heading: seat.facing, moving: false, seated: true }), [seat]);
  const title = occupantTitle(occupant);
  const half = title.length * 0.08 + 0.15; // 이름표 너비는 글자 수에 맞춘다.
  return (
    <MeetingAgent agent={agent} getPose={() => pose}>
      <Billboard lockX lockZ>
        <BannerMesh plane="y" at={0} from={-half} to={half} z1={2.2} z2={2.52} color="#ffffff" text={title} textColor={member?.is_me ? "#0369a1" : "#334155"} />
      </Billboard>
    </MeetingAgent>
  );
}

const VIEW_TARGET = new THREE.Vector3(ROOM.w / 2 - 0.4, 1, 4.6);
const VIEW_ASPECT = 1.6; // 이보다 좁은 화면에서는 방이 잘리지 않게 카메라를 물린다.
function fitRoom({ camera, size }: RootState) {
  const back = Math.max(1, VIEW_ASPECT / (size.width / size.height));
  camera.position.sub(VIEW_TARGET).multiplyScalar(back).add(VIEW_TARGET);
}

export function AgentRoom3D({ occupants }: { occupants: Occupant[] }) {
  return (
    <Canvas shadows="soft" dpr={[1, 2]} camera={{ position: [15.8, 8.6, 15.4], fov: 36 }} onCreated={fitRoom}>
      <color attach="background" args={["#e6dfd4"]} />
      <hemisphereLight args={["#fff7ec", "#9d978c", 1.35]} />
      <directionalLight position={[10, 13, 13]} intensity={1.5} color="#fff3e2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-normalBias={0.03} />
      {/* 벽 화면에서 나오는 푸른 빛 */}
      <pointLight position={[6, 2.2, 1.2]} intensity={6} distance={7} decay={1.6} color="#a5b4fc" />
      {STATIC_BOXES.map((box, index) => (
        <BoxMesh key={index} {...box} />
      ))}
      {BACK_WALL.map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.008 + index * 0.0015} />
      ))}
      <BannerMesh {...SIGN} />
      {occupants.map((occupant) => (
        <SeatedAgent key={occupant.agent.id} occupant={occupant} />
      ))}
      {/* 벽 뒤로 돌아가 방이 가려지지 않는 각도까지만 돌린다. */}
      <OrbitControls target={VIEW_TARGET} minDistance={5} maxDistance={40} minAzimuthAngle={-0.1} maxAzimuthAngle={Math.PI / 2 + 0.1} maxPolarAngle={Math.PI / 2.15} />
    </Canvas>
  );
}
