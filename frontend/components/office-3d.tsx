"use client";

import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import {
  AGENTS,
  COLORS,
  FLOOR_SIZE,
  FURNITURE,
  HOLO_CORE,
  PATCHES,
  SKY,
  STATUS_COLORS,
  STATUS_LABELS,
  VIEW,
  WALL_DECALS,
  WALLS,
  ZONES,
  agentById,
  agentSpot,
  teamOf,
  type Agent,
  type Box,
  type Decal,
  type Point3,
} from "@/lib/office-layout";
import type { OfficeAgentState } from "@/lib/office";
import { useOfficeStore } from "@/lib/office-store";

// 레이아웃 z 1칸의 3D 높이. 2D 아이소메트릭(LIFT 22px)과 같은 비율이 되도록 맞춘 값이다.
const HEIGHT_SCALE = 0.75;
// 2D 배율 1일 때 바닥 1칸이 화면에 차지하는 크기(viewBox 단위). 3D 직교 카메라 zoom 계산에 쓴다.
const UNITS_PER_TILE = 33.94;
// 아이소메트릭 프리셋: 대각선 방향, 고도 30도
const ISO_OFFSET = new THREE.Vector3(30, 24.5, 30);
const SKY_3D = "#bcd8ee";

function toWorld(point: Point3): THREE.Vector3 {
  return new THREE.Vector3(point.x, point.z * HEIGHT_SCALE, point.y);
}

function DecalMesh({ plane, at, from, to, z1, z2, color, glow, offset }: Decal & { offset: number }) {
  const width = to - from;
  const height = (z2 - z1) * HEIGHT_SCALE;
  const middle = ((z1 + z2) / 2) * HEIGHT_SCALE;
  const position: [number, number, number] = plane === "y" ? [(from + to) / 2, middle, at + offset] : [at + offset, middle, (from + to) / 2];
  const fill = color === SKY ? SKY_3D : color;
  return (
    <mesh position={position} rotation={plane === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial color={fill} emissive={glow ? fill : "#000"} emissiveIntensity={glow ? 0.9 : 0} />
    </mesh>
  );
}

function BoxMesh({ x, y, z = 0, w, d, h, color, opacity = 1, decals = [], leaves = false, round = false }: Box) {
  const transparent = opacity < 1;
  const height = h * HEIGHT_SCALE;
  const position: [number, number, number] = [x + w / 2, (z + h / 2) * HEIGHT_SCALE, y + d / 2];
  const material = <meshStandardMaterial color={color} transparent={transparent} opacity={opacity} roughness={0.55} />;
  return (
    <group>
      {round ? (
        <mesh position={position} castShadow={!transparent} receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2, height, 32]} />
          {material}
        </mesh>
      ) : (
        // 클레이 느낌을 위해 모서리를 둥글린 상자
        <RoundedBox args={[w, height, d]} radius={Math.min(0.1, w / 2, height / 2, d / 2) * 0.9} smoothness={3} position={position} castShadow={!transparent} receiveShadow>
          {material}
        </RoundedBox>
      )}
      {decals.map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.01 + index * 0.003} />
      ))}
      {leaves &&
        [
          [-0.25, 0.55, 0],
          [0.25, 0.55, 0.1],
          [0, 0.85, -0.1],
        ].map(([dx, dy, dz], index) => (
          <mesh key={index} position={[x + w / 2 + dx, (z + h) * HEIGHT_SCALE + dy, y + d / 2 + dz]} castShadow>
            <icosahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color={COLORS.plant} flatShading />
          </mesh>
        ))}
    </group>
  );
}

function HoloCore() {
  const ringRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  useFrame((state, delta) => {
    if (ringRef.current) ringRef.current.rotation.z += delta * 1.2;
    if (coreRef.current) coreRef.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 2.6) * 0.12);
  });
  return (
    <group position={toWorld(HOLO_CORE)}>
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.35, 1]} />
        <meshStandardMaterial color={COLORS.core} emissive={COLORS.core} emissiveIntensity={1.4} flatShading />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[0.75, 0.05, 6, 32]} />
        <meshStandardMaterial color={COLORS.core} emissive={COLORS.core} emissiveIntensity={1.2} />
      </mesh>
      <pointLight color={COLORS.core} intensity={6} distance={6} />
    </group>
  );
}

function OfficeModel() {
  return (
    <group>
      {WALLS.map((wall) => (
        <BoxMesh key={`${wall.x}-${wall.y}`} {...wall} />
      ))}
      <BoxMesh x={0} y={0} z={-0.4} w={FLOOR_SIZE} d={FLOOR_SIZE} h={0.4} color={COLORS.floor} />
      {PATCHES.map((patch) => (
        <mesh key={`${patch.x}-${patch.y}`} position={[patch.x + patch.w / 2, 0.005, patch.y + patch.d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[patch.w, patch.d]} />
          <meshStandardMaterial color={patch.color} />
        </mesh>
      ))}
      {WALL_DECALS.map((decal, index) => (
        <DecalMesh key={index} {...decal} offset={0.01 + index * 0.003} />
      ))}
      {FURNITURE.map((box, index) => (
        <BoxMesh key={index} {...box} />
      ))}
      <HoloCore />
    </group>
  );
}

// ---- 에이전트 (로우폴리 사람 / 로봇) ----

const ROBOT_WHITE = "#f8fafc";
const ROBOT_SILVER = "#dbe3ec";
const ROBOT_MINT = "#7dd3b0";
const ROBOT_VISOR = "#1e293b";
const ROBOT_GLOW = "#5ee7f7";
const HUMAN_SKIN = "#fbdcc4";
const HUMAN_PANTS = "#3f5249";

function AgentBody({ agent }: { agent: Agent }) {
  const color = teamOf(agent.team).color;
  if (agent.robot) {
    // 참조 이미지의 치비 로봇: 둥근 헬멧, 어두운 바이저와 하늘색 눈, 민트 포인트, 가슴의 홀로그램 코어.
    return (
      <group>
        {[-1, 1].map((side) => (
          <group key={side}>
            {/* 다리와 발 */}
            <mesh position={[side * 0.08, 0.17, 0]} castShadow>
              <capsuleGeometry args={[0.055, 0.12, 4, 10]} />
              <meshStandardMaterial color={ROBOT_SILVER} metalness={0.3} roughness={0.4} />
            </mesh>
            <mesh position={[side * 0.08, 0.17, 0]}>
              <torusGeometry args={[0.058, 0.014, 6, 16]} />
              <meshStandardMaterial color={ROBOT_MINT} />
            </mesh>
            <mesh position={[side * 0.08, 0.05, 0.03]} scale={[1, 0.55, 1.35]} castShadow>
              <sphereGeometry args={[0.08, 14, 10]} />
              <meshStandardMaterial color={ROBOT_WHITE} roughness={0.35} />
            </mesh>
            {/* 팔과 어깨 */}
            <mesh position={[side * 0.22, 0.42, 0.02]} rotation={[0.25, 0, side * 0.28]} castShadow>
              <capsuleGeometry args={[0.045, 0.14, 4, 10]} />
              <meshStandardMaterial color={ROBOT_SILVER} metalness={0.3} roughness={0.4} />
            </mesh>
            <mesh position={[side * 0.19, 0.52, 0]}>
              <sphereGeometry args={[0.065, 12, 10]} />
              <meshStandardMaterial color={ROBOT_MINT} roughness={0.4} />
            </mesh>
            {/* 귀 장치와 민트 핀 */}
            <mesh position={[side * 0.265, 0.86, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.075, 0.075, 0.07, 18]} />
              <meshStandardMaterial color={ROBOT_SILVER} metalness={0.3} roughness={0.4} />
            </mesh>
            <mesh position={[side * 0.302, 0.86, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.04, 0.04, 0.01, 16]} />
              <meshStandardMaterial color={ROBOT_GLOW} emissive={ROBOT_GLOW} emissiveIntensity={1.4} />
            </mesh>
            <mesh position={[side * 0.29, 1.0, -0.03]} rotation={[-0.15, 0, -side * 0.3]}>
              <boxGeometry args={[0.035, 0.2, 0.06]} />
              <meshStandardMaterial color={ROBOT_MINT} roughness={0.4} />
            </mesh>
            {/* 하늘색 눈 */}
            <mesh position={[side * 0.068, 0.855, 0.288]} scale={[0.75, 1, 0.4]}>
              <sphereGeometry args={[0.04, 12, 10]} />
              <meshStandardMaterial color={ROBOT_GLOW} emissive={ROBOT_GLOW} emissiveIntensity={1.8} />
            </mesh>
          </group>
        ))}
        {/* 몸통, 허리 띠, 가슴 코어 */}
        <mesh position={[0, 0.44, 0]} scale={[1, 1, 0.82]} castShadow>
          <capsuleGeometry args={[0.15, 0.12, 6, 16]} />
          <meshStandardMaterial color={ROBOT_WHITE} metalness={0.15} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
          <torusGeometry args={[0.15, 0.018, 6, 24]} />
          <meshStandardMaterial color={ROBOT_MINT} />
        </mesh>
        <mesh position={[0, 0.47, 0.135]}>
          <octahedronGeometry args={[0.05]} />
          <meshStandardMaterial color={ROBOT_GLOW} emissive={ROBOT_GLOW} emissiveIntensity={1.6} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.47, 0.135]}>
          <octahedronGeometry args={[0.07]} />
          <meshStandardMaterial color={color} wireframe />
        </mesh>
        {/* 헬멧 머리와 위쪽 민트 줄 */}
        <mesh position={[0, 0.86, 0]} castShadow>
          <sphereGeometry args={[0.26, 24, 18]} />
          <meshStandardMaterial color={ROBOT_WHITE} metalness={0.15} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.86, 0]} rotation={[0, Math.PI / 2, Math.PI * 0.15]}>
          <torusGeometry args={[0.262, 0.02, 6, 24, Math.PI * 0.7]} />
          <meshStandardMaterial color={ROBOT_MINT} />
        </mesh>
        {/* 어두운 바이저와 민트 테두리 */}
        <mesh position={[0, 0.85, 0.235]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}>
          <capsuleGeometry args={[0.085, 0.15, 6, 16]} />
          <meshStandardMaterial color={ROBOT_MINT} />
        </mesh>
        <mesh position={[0, 0.85, 0.25]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}>
          <capsuleGeometry args={[0.072, 0.14, 6, 16]} />
          <meshStandardMaterial color={ROBOT_VISOR} metalness={0.4} roughness={0.2} />
        </mesh>
        {/* 안테나 */}
        <mesh position={[0, 1.16, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.12, 6]} />
          <meshStandardMaterial color={ROBOT_SILVER} />
        </mesh>
        <mesh position={[0, 1.235, 0]}>
          <sphereGeometry args={[0.035, 10, 8]} />
          <meshStandardMaterial color={ROBOT_SILVER} metalness={0.4} roughness={0.3} />
        </mesh>
      </group>
    );
  }
  // 참조 이미지의 치비 직원: 큰 단발 머리, 둥근 얼굴, 흰 셔츠 위 팀 색 조끼
  const hair = agent.hair ?? "#5b4636";
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* 다리와 신발 */}
          <mesh position={[side * 0.075, 0.17, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.14, 4, 10]} />
            <meshStandardMaterial color={HUMAN_PANTS} roughness={0.7} />
          </mesh>
          <mesh position={[side * 0.075, 0.05, 0.03]} scale={[1, 0.55, 1.35]} castShadow>
            <sphereGeometry args={[0.07, 14, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.5} />
          </mesh>
          {/* 팔(흰 소매)과 손 */}
          <mesh position={[side * 0.2, 0.45, 0.01]} rotation={[0.15, 0, side * 0.22]} castShadow>
            <capsuleGeometry args={[0.045, 0.14, 4, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.6} />
          </mesh>
          <mesh position={[side * 0.225, 0.31, 0.03]}>
            <sphereGeometry args={[0.042, 12, 10]} />
            <meshStandardMaterial color={HUMAN_SKIN} roughness={0.6} />
          </mesh>
          {/* 눈, 볼터치, 안경 */}
          <mesh position={[side * 0.075, 0.885, 0.2]} scale={[0.8, 1, 0.5]}>
            <sphereGeometry args={[0.03, 12, 10]} />
            <meshStandardMaterial color="#2b2b33" roughness={0.3} />
          </mesh>
          <mesh position={[side * 0.13, 0.83, 0.16]} scale={[1, 0.6, 0.3]}>
            <sphereGeometry args={[0.035, 12, 8]} />
            <meshStandardMaterial color="#f9a8b8" roughness={0.8} />
          </mesh>
          {agent.glasses && (
            <mesh position={[side * 0.075, 0.885, 0.225]}>
              <torusGeometry args={[0.048, 0.007, 6, 20]} />
              <meshStandardMaterial color="#3f3f46" />
            </mesh>
          )}
        </group>
      ))}
      {/* 흰 셔츠, 팀 색 조끼, V넥 깃 */}
      <mesh position={[0, 0.45, 0]} scale={[1, 1, 0.82]} castShadow>
        <capsuleGeometry args={[0.15, 0.12, 6, 16]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.43, 0]} scale={[1, 1, 0.84]} castShadow>
        <capsuleGeometry args={[0.155, 0.1, 6, 16]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.57, 0.12]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.09, 0.09, 0.03]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* 둥근 얼굴 */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <sphereGeometry args={[0.22, 24, 18]} />
        <meshStandardMaterial color={HUMAN_SKIN} roughness={0.6} />
      </mesh>
      {/* 머리: 정수리·앞머리 + 어깨까지 내려오는 뒷머리 */}
      <mesh position={[0, 0.92, -0.01]} castShadow>
        <sphereGeometry args={[0.265, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
        <meshStandardMaterial color={hair} roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.92, -0.01]} castShadow>
        <sphereGeometry args={[0.265, 24, 18, Math.PI, Math.PI, 0, Math.PI * 0.78]} />
        <meshStandardMaterial color={hair} roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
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
  const bodyRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  // 같은 객체를 유지해야 다시 그릴 때 위치가 자리로 되돌아가지 않는다.
  const [initialPosition] = useState(() => toWorld(agent.home));
  const focusAgent = useOfficeStore((store) => store.focusAgent);
  const goal = useMemo(() => toWorld(agentSpot(agent, state?.status)), [agent, state?.status]);
  const busy = state?.status === "working" || state?.status === "connected";

  // 자리 ↔ 상태 장소 사이를 부드럽게 걸어가고, 작업 중에는 위아래로 흔들린다.
  useFrame((frame, delta) => {
    const group = groupRef.current;
    if (!group) return;
    group.position.lerp(goal, 1 - Math.exp(-delta * 2.5));
    const moving = group.position.distanceTo(goal) > 0.05;
    if (moving) group.lookAt(goal.x, group.position.y, goal.z);
    if (bodyRef.current) bodyRef.current.position.y = busy || moving ? Math.abs(Math.sin(frame.clock.elapsedTime * (moving ? 9 : 5))) * 0.08 : 0;
    if (ringRef.current) ringRef.current.rotation.z += delta * 2;
  });

  return (
    <group
      ref={(group) => {
        // 오버레이 말풍선이 이 그룹의 현재 위치를 따라가도록 등록한다.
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[selected ? 0.42 : 0.3, 16]} />
        <meshBasicMaterial color={selected ? "#fbbf24" : "#000"} transparent opacity={selected ? 0.8 : 0.2} />
      </mesh>
      {state?.status === "training" && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <torusGeometry args={[0.5, 0.04, 4, 24]} />
          <meshStandardMaterial color={STATUS_COLORS.training} emissive={STATUS_COLORS.training} emissiveIntensity={1} />
        </mesh>
      )}
      <group ref={bodyRef}>
        <AgentBody agent={agent} />
        {state && (
          <mesh position={[0.28, 1.25, 0]}>
            <sphereGeometry args={[0.07, 8, 6]} />
            <meshStandardMaterial color={STATUS_COLORS[state.status]} emissive={STATUS_COLORS[state.status]} emissiveIntensity={0.8} />
          </mesh>
        )}
      </group>
    </group>
  );
}

// 업무 연결(데이터 파이프라인): 흐르는 점선 + 이동하는 데이터 점
function Pipeline3D({ from, to }: { from: Point3; to: Point3 }) {
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const dotRef = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => {
    const start = toWorld({ ...from, z: from.z + 1.3 });
    const end = toWorld({ ...to, z: to.z + 1.3 });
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

// 공유 카메라와 OrbitControls를 잇는다. focusNonce가 바뀌면 그 위치로 부드럽게 이동하고, 사용자가 돌리면 스토어에 반영한다.
function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const goalRef = useRef<{ target: THREE.Vector3; zoom: number } | null>(null);
  const focusNonce = useOfficeStore((state) => state.focusNonce);
  const setCamera = useOfficeStore((state) => state.setCamera);
  const width = useThree((state) => state.size.width);
  const camera = useThree((state) => state.camera);
  const baseZoom = (UNITS_PER_TILE * width) / VIEW.w;

  useEffect(() => {
    const { camera } = useOfficeStore.getState();
    goalRef.current = { target: toWorld(camera), zoom: camera.zoom };
  }, [focusNonce]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    const goal = goalRef.current;
    if (!controls || !goal) return;
    const t = 1 - Math.exp(-delta * 6);
    const offset = state.camera.position.clone().sub(controls.target);
    controls.target.lerp(goal.target, t);
    state.camera.position.copy(controls.target).add(offset);
    const zoom = baseZoom * goal.zoom;
    state.camera.zoom += (zoom - state.camera.zoom) * t;
    state.camera.updateProjectionMatrix();
    controls.update();
    if (controls.target.distanceTo(goal.target) < 0.01 && Math.abs(state.camera.zoom - zoom) < 0.05) goalRef.current = null;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      minZoom={baseZoom * 0.5}
      maxZoom={baseZoom * 4}
      maxPolarAngle={Math.PI / 2.2}
      onStart={() => {
        goalRef.current = null;
      }}
      onEnd={() => {
        const controls = controlsRef.current;
        if (!controls) return;
        const { x, y, z } = controls.target;
        setCamera({ x, y: z, z: y / HEIGHT_SCALE, zoom: camera.zoom / baseZoom });
      }}
    />
  );
}

function Scene({
  registerAgent,
  projectOverlay,
  onHover,
}: {
  registerAgent: RegisterAgent;
  projectOverlay: ProjectOverlay;
  onHover: (agentId: string | null) => void;
}) {
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agentStates = useOfficeStore((state) => state.agentStates);
  return (
    <>
      <color attach="background" args={["#f8fafc"]} />
      <ambientLight intensity={1.6} />
      <hemisphereLight args={["#ffffff", "#e5e7eb", 0.8]} />
      <directionalLight
        position={[22, 30, 26]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0005}
      />
      <OfficeModel />
      {AGENTS.map((agent) => {
        const state = agentStates[agent.id];
        const target = state?.status === "connected" && state.target_agent_id ? agentById(state.target_agent_id) : undefined;
        if (!target) return null;
        return <Pipeline3D key={agent.id} from={agentSpot(agent, state?.status)} to={agentSpot(target, agentStates[target.id]?.status)} />;
      })}
      {AGENTS.map((agent) => (
        <Agent3D
          key={agent.id}
          agent={agent}
          state={agentStates[agent.id]}
          selected={agent.id === selectedAgentId}
          registerAgent={registerAgent}
          onHover={onHover}
        />
      ))}
      <CameraRig />
      <OverlayProjector projectOverlay={projectOverlay} />
    </>
  );
}

// ---- HTML 오버레이 (구역 라벨, 말풍선) ----
// drei <Html>은 라벨마다 별도 React 루트를 만들어 마운트/해제 중 경합 오류가 생긴다.
// 대신 캔버스 밖 일반 DOM에 그리고, 매 프레임 3D 위치를 화면 좌표로 투영해 transform만 바꾼다.

type Anchors = { elements: Map<string, HTMLElement>; agents: Map<string, THREE.Group> };
type AnchorsRef = RefObject<Anchors>;

const BUBBLE_HEIGHT = 1.45;
const HIDDEN_STYLE = { transform: "translate(-9999px, -9999px)" };
const ZONE_POINTS = new Map(ZONES.map((zone) => [`zone:${zone.id}`, toWorld(zone.label)]));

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

function AgentBubble({ agent, selected, anchorsRef }: { agent: Agent; selected: boolean; anchorsRef: AnchorsRef }) {
  const state = useOfficeStore((store) => store.agentStates[agent.id]);
  const team = teamOf(agent.team);
  return (
    <div ref={anchorRef(anchorsRef, `agent:${agent.id}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
      <div
        className={`relative mb-2 w-56 -translate-x-1/2 -translate-y-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-800 shadow-md ${selected ? "pointer-events-auto" : ""}`}
        aria-live="polite"
      >
        <p className="font-bold" style={{ color: team.color }}>
          {agent.role} · {agent.desk}
        </p>
        <p className="mt-1 leading-snug">“{selected ? agent.greeting : (state?.task ?? agent.greeting)}”</p>
        {state && (
          <p className="mt-1 text-[10px]" style={{ color: STATUS_COLORS[state.status] }}>
            ● {STATUS_LABELS[state.status]} · {state.task}
          </p>
        )}
        {selected && agent.href && (
          <Link href={agent.href} className="mt-1.5 inline-block font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-600">
            {agent.desk} 열기 →
          </Link>
        )}
        <span className="absolute top-full left-1/2 -mt-1.5 size-3 -translate-x-1/2 rotate-45 border-r border-b border-slate-300 bg-white" aria-hidden="true" />
      </div>
    </div>
  );
}

// 카메라는 원점(OrbitControls 기본 목표)을 아이소메트릭 방향에서 보고 시작하고, CameraRig가 공유 카메라 위치로 옮긴다.
export function Office3D() {
  const anchorsRef = useRef<Anchors>({ elements: new Map(), agents: new Map() });
  const registerAgent: RegisterAgent = (agentId, group) => {
    if (group) anchorsRef.current.agents.set(agentId, group);
    else anchorsRef.current.agents.delete(agentId);
  };
  // 매 프레임 라벨·말풍선의 3D 위치를 화면 좌표로 투영해 transform만 바꾼다 (React 렌더 없음).
  const projectOverlay: ProjectOverlay = (camera, width, height) => {
    const { elements, agents } = anchorsRef.current;
    for (const [key, element] of elements) {
      const agentGroup = key.startsWith("agent:") ? agents.get(key.slice("agent:".length)) : undefined;
      const point = agentGroup ? agentGroup.position.clone().setY(agentGroup.position.y + BUBBLE_HEIGHT) : ZONE_POINTS.get(key)?.clone();
      if (!point) continue;
      point.project(camera);
      element.style.transform = `translate(${((point.x + 1) / 2) * width}px, ${((1 - point.y) / 2) * height}px)`;
    }
  };
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const bubbleIds = [...new Set([selectedAgentId, hoveredId].filter((id): id is string => id !== null))];
  return (
    <div className="absolute inset-0" aria-label="관리자 사무실 3D 뷰 (드래그로 회전, 휠로 확대)">
      <Canvas orthographic shadows dpr={[1, 2]} camera={{ position: ISO_OFFSET.toArray(), zoom: 30, near: 0.1, far: 500 }}>
        <Scene registerAgent={registerAgent} projectOverlay={projectOverlay} onHover={setHoveredId} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ZONES.map((zone) => (
          <div key={zone.id} ref={anchorRef(anchorsRef, `zone:${zone.id}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
            <span className="block -translate-x-1/2 -translate-y-1/2 rounded border border-slate-400 bg-white px-1.5 py-0.5 text-center leading-tight whitespace-nowrap text-slate-800 shadow-sm">
              <span className="block text-[10px] font-extrabold tracking-wide">{zone.en}</span>
              <span className="block text-[9px] text-slate-500">{zone.ko}</span>
            </span>
          </div>
        ))}
        {bubbleIds.map((id) => {
          const agent = agentById(id);
          return agent ? <AgentBubble key={id} agent={agent} selected={id === selectedAgentId} anchorsRef={anchorsRef} /> : null;
        })}
      </div>
    </div>
  );
}
