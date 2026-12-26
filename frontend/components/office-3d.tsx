"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canOpenPage, useAppStore } from "@/lib/app-store";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BakedRoom, BlobShadow, CLICK_SLOP, ChairTarget, CharacterLights, WalkFloor, usePointerCursor } from "@/components/baked-room";
import { FoxCharacter } from "@/components/fox-character";
import { CharacterModel, HIP_Y, lookOf, type Rig, type SetPart } from "@/components/office-character";
import { FLOORS, type DoorId, type FloorLabel, type OfficeDoor, type WallSign } from "@/lib/office-floors";
import {
  FLOOR_SIZE,
  MEETING_ROOM_NAME,
  SEAT_BACK,
  STATUS_COLORS,
  STATUS_LABELS,
  TILE_W,
  VIEW,
  agentById,
  agentDuty,
  agentSpot,
  agentTitle,
  chairAt,
  foxRoleOf,
  teamOf,
  type Agent,
  type OfficeSeat,
  type Point3,
} from "@/lib/office-layout";
import type { OfficeAgentState } from "@/lib/office";
import { memberOf, useOfficeStore } from "@/lib/office-store";
import { getMotionSnapshot, isPosted } from "@/lib/office-motion";
import type { MeetingPose } from "@/lib/meeting-motion";
import { spriteStateOf } from "@/lib/office-sprites";
import { isSamePoint } from "@/lib/path-grid";

// 사무실 화면. 방과 가구는 Blender에서 빛까지 구운 3D 파일이고, 그 위에서 도형으로 만든 직원이 걷고 앉아 일한다.
// 3D는 원근 카메라로 돌려 보고, 2D(flat)는 같은 방을 원근 없이 고정된 각도로 본다. 직원 위치는 office-motion 시뮬레이션을 따른다.

// 레이아웃 z 1칸의 3D 높이
const HEIGHT_SCALE = 0.75;
// 원근 카메라: 공유 카메라의 zoom 1일 때 목표점까지 거리, 그리고 참조 사진처럼 방 앞쪽 위에서 안쪽 모서리를 보는 방향
const BASE_DISTANCE = 30;
const VIEW_DIRECTION = new THREE.Vector3(0.62, 0.5, 0.95).normalize();
// 2D: 아이소메트릭 각도(45도에서 30도 아래로)
export const FLAT_DIRECTION = new THREE.Vector3(Math.sqrt(0.375), 0.5, Math.sqrt(0.375));
const ROOM_CENTER = new THREE.Vector3(FLOOR_SIZE / 2, 0, FLOOR_SIZE / 2);

function toWorld(point: Point3): THREE.Vector3 {
  return new THREE.Vector3(point.x, point.z * HEIGHT_SCALE, point.y);
}

// ---- 공간 ----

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

// 벽에 거는 명패: 은색 테두리 안에 남색 판과 글자. 글자는 캔버스에 한 번 그려 붙인다.
const SIGN_FRAME = 0.04;
function drawSign({ title, sub, width, height }: WallSign): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = Math.round((canvas.width * height) / width);
  const context = canvas.getContext("2d");
  if (context) {
    const [w, h] = [canvas.width, canvas.height];
    const font = "'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
    context.fillStyle = "#1c3166";
    context.fillRect(0, 0, w, h);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#ffffff";
    context.font = `800 ${h * 0.44}px ${font}`;
    context.fillText(title, w / 2, h * 0.36, w * 0.9);
    context.fillStyle = "#7fe3ff";
    context.font = `700 ${h * 0.21}px ${font}`;
    context.fillText(sub, w / 2, h * 0.77, w * 0.9);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function NamePlate({ sign }: { sign: WallSign }) {
  const texture = useMemo(() => drawSign(sign), [sign]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[sign.at.x, sign.at.z, sign.at.y]}>
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[sign.width + SIGN_FRAME * 2, sign.height + SIGN_FRAME * 2, 0.06]} />
        <meshBasicMaterial color="#9fb2d6" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[sign.width, sign.height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---- 3D 직원 ----

const CHARACTER_SCALE = 1.15;
const SEAT_TOP = 0.41; // 의자·소파 좌판 윗면(월드). 구운 3D 파일과 같아야 한다.
const FACING_YAW: Record<Agent["facing"], number> = { "+x": Math.PI / 2, "-x": -Math.PI / 2, "+y": 0, "-y": Math.PI };
// 자리(home)에서 의자 가운데까지 뒤로 물러나는 방향과 거리(바닥 좌표)
const seatBack = (facing: Agent["facing"]) => ({ x: -Math.sin(FACING_YAW[facing]) * SEAT_BACK, y: -Math.cos(FACING_YAW[facing]) * SEAT_BACK });
const SIT_LIFT = SEAT_TOP + 0.065 - HIP_Y * CHARACTER_SCALE;

function angleLerp(from: number, to: number, t: number) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

// 기본 직원은 여우 마스코트이고, 추가한 직원은 도형으로 만든 캐릭터다. 여우 파일을 읽는 동안에는 여우만 비워 둔다.
function AgentModel({ agent, setPart }: { agent: Agent; setPart: SetPart }) {
  const role = foxRoleOf(agent);
  if (!role) return <CharacterModel look={lookOf(agent)} setPart={setPart} />;
  return (
    <Suspense fallback={null}>
      <FoxCharacter agentId={agent.id} role={role} setPart={setPart} />
    </Suspense>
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
  const modelRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const rig = useRef<Rig>({ body: null, head: null, hips: [null, null], knees: [null, null], arms: [null, null] });
  const setPart: SetPart = (key, index = 0) => (group) => {
    if (key === "body" || key === "head") rig.current[key] = group;
    else rig.current[key][index] = group;
  };
  const motion = useRef({ sit: 0, yaw: FACING_YAW[agent.facing], facing: agent.facing });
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
    // 이용자가 다른 의자에 앉혔으면 그 의자의 방향으로 앉는다.
    const posted = isPosted(agent.id);
    const chair = posted && !moving ? chairAt(agent.floor ?? "1f", position) : undefined;
    const atDesk = chair !== undefined || (!moving && Math.hypot(position.x - agent.home.x, position.y - agent.home.y) < 0.05);
    const pose = spriteStateOf(state?.status, change, Date.now(), moving, atDesk);
    const seated = atDesk && (posted || pose === "work" || pose === "report" || agent.floor === "2f" || state?.status === "idle");
    const m = motion.current;
    if (atDesk) m.facing = chair?.facing ?? agent.facing; // 일어나는 동안에는 앉았던 의자의 방향을 유지한다.
    const ease = 1 - Math.exp(-delta * 7);
    m.sit += ((seated ? 1 : 0) - m.sit) * ease;

    // 바라보는 방향: 걸을 때는 진행 방향, 앉으면 책상 쪽
    const facingYaw = FACING_YAW[m.facing];
    const targetYaw = moving ? Math.atan2(heading.x, heading.y) : atDesk ? facingYaw : m.yaw;
    m.yaw = angleLerp(m.yaw, targetYaw, 1 - Math.exp(-delta * 10));

    // 앉을 때는 의자 쪽으로 물러나 좌판 높이에 앉는다.
    const back = seatBack(m.facing);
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
        <AgentModel agent={agent} setPart={setPart} />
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

// 회의실 직원. 사무실과 같은 캐릭터를 쓰고, getPose가 알려 주는 대로 서고 걷고 의자에 앉는다. children은 머리 위 이름표다.
const MEETING_SIT_BACK = 0.1;
export function MeetingAgent({ agent, getPose, children }: { agent: Agent; getPose: () => MeetingPose | null; children: ReactNode }) {
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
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
    sitRef.current += ((seated ? 1 : 0) - sitRef.current) * (1 - Math.exp(-delta * 7));
    const sit = sitRef.current;
    const back = MEETING_SIT_BACK * sit; // 앉으면 등받이 쪽으로 붙는다.
    group.position.set(position.x - heading.x * back, 0, position.y - heading.y * back);
    model.position.y = SIT_LIFT * sit;
    model.rotation.y = angleLerp(model.rotation.y, Math.atan2(heading.x, heading.y), 1 - Math.exp(-delta * 10));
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

  return (
    <group ref={groupRef}>
      <BlobShadow radius={0.55} />
      <group ref={modelRef} scale={CHARACTER_SCALE}>
        <AgentModel agent={agent} setPart={setPart} />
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

// 내 직원이 앉을 수 있는 의자. 왼쪽·오른쪽 클릭 모두 앉는다.
function FreeChair({ seat, myAgentId, onSit }: { seat: OfficeSeat; myAgentId: string | undefined; onSit: (seat: OfficeSeat) => void }) {
  const back = seatBack(seat.facing);
  const isMine = () => {
    const pose = myAgentId === undefined ? undefined : getMotionSnapshot()[myAgentId];
    return pose !== undefined && !pose.moving && isSamePoint(pose.position, seat.home);
  };
  return <ChairTarget x={seat.home.x + back.x} y={seat.home.y + back.y} isMine={isMine} onSelect={() => onSit(seat)} onSit={() => onSit(seat)} />;
}

function Scene({
  registerAgent,
  projectOverlay,
  onHover,
  onEnter,
  onMove,
  freeSeats,
  onSit,
  initialTarget,
  flat,
}: {
  registerAgent: RegisterAgent;
  projectOverlay: ProjectOverlay;
  onHover: (agentId: string | null) => void;
  onEnter: (door: DoorId) => void;
  onMove: (point: { x: number; y: number }) => void;
  freeSeats: OfficeSeat[];
  onSit: (seat: OfficeSeat) => void;
  initialTarget: THREE.Vector3;
  flat: boolean;
}) {
  const floor = useOfficeStore((state) => FLOORS[state.floor]);
  const selectedAgentId = useOfficeStore((state) => state.selectedAgentId);
  const agents = useOfficeStore((state) => state.officeAgents);
  const agentStates = useOfficeStore((state) => state.agentStates);
  const closeBubble = useOfficeStore((state) => state.closeBubble);
  const myAgentId = useOfficeStore((state) => state.members.find((member) => member.is_me)?.agent_id);
  return (
    <>
      <CharacterLights center={ROOM_CENTER.toArray()} />
      {/* 층이 바뀌면 방과 직원을 모두 새로 만든다(key). */}
      <Suspense fallback={null}>
        <BakedRoom key={floor.id} model={floor.model} lightMap={floor.lightMap} figures={floor.figures} />
      </Suspense>
      <WalkFloor width={FLOOR_SIZE} depth={FLOOR_SIZE} onMove={onMove} onClick={closeBubble} />
      {freeSeats.map((seat) => (
        <FreeChair key={`${floor.id}-${seat.home.x}-${seat.home.y}`} seat={seat} myAgentId={myAgentId} onSit={onSit} />
      ))}
      {floor.sign && <NamePlate sign={floor.sign} />}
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

// 영상 속 AI 오피스처럼 머리 위에 항상 떠 있는 작은 이름표(역할 · 상태). 고른 계정이 있으면 계정 이름 · 직원 이름이고,
// 점은 업무 상태 대신 그 사람이 지금 사무실을 이용 중인지(초록불) 알려 준다.
const ONLINE_COLOR = "#22c55e";
function AgentTag({ agent, anchorsRef }: { agent: Agent; anchorsRef: AnchorsRef }) {
  const state = useOfficeStore((store) => store.agentStates[agent.id]);
  const member = useOfficeStore((store) => memberOf(store.members, agent.id));
  const online = member?.is_online ?? false;
  const color = online ? ONLINE_COLOR : state && !member ? STATUS_COLORS[state.status] : STATUS_COLORS.idle;
  return (
    <div ref={anchorRef(anchorsRef, `tag:${agent.id}`)} className="absolute top-0 left-0" style={HIDDEN_STYLE}>
      <span className="flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full border border-white/70 bg-white/85 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-slate-700 shadow-sm backdrop-blur-sm">
        <span className={online ? "size-2 rounded-full" : "size-1.5 rounded-full"} style={{ backgroundColor: color, boxShadow: online ? `0 0 5px ${ONLINE_COLOR}` : undefined }} aria-hidden="true" />
        {member ? <span className={member.is_me ? "text-sky-700" : ""}>{member.display_name}</span> : agentTitle(agent)}
        <span className="font-normal text-slate-500">· {member ? agentTitle(agent) : state ? STATUS_LABELS[state.status] : agentDuty(agent)}</span>
        {online && <span className="text-emerald-700">· 이용 중</span>}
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
type Office3DProps = {
  flat: boolean;
  onEnter: (door: DoorId) => void;
  onMove: (point: { x: number; y: number }) => void; // 바닥을 오른쪽 클릭한 지점
  freeSeats: OfficeSeat[]; // 내 직원이 앉을 수 있는 의자
  onSit: (seat: OfficeSeat) => void;
};
export function Office3D({ flat, onEnter, onMove, freeSeats, onSit }: Office3DProps) {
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
        <Scene registerAgent={registerAgent} projectOverlay={projectOverlay} onHover={setHoveredId} onEnter={onEnter} onMove={onMove} freeSeats={freeSeats} onSit={onSit} initialTarget={start.target} flat={flat} />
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
