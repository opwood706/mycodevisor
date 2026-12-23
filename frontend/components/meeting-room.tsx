"use client";

import { Canvas } from "@react-three/fiber";
import { Billboard, OrbitControls } from "@react-three/drei";
import { ArrowLeft } from "lucide-react";
import { BannerMesh, BoxMesh, StandingAgent } from "@/components/office-3d";
import { Button } from "@/components/ui/button";
import { COLORS, MEETING_ROOM_NAME, agentById, agentTitle, chair, plant, type Agent, type Banner, type Box } from "@/lib/office-layout";
import { useOfficeStore } from "@/lib/office-store";

// 다목적 회의실(임시 디자인): 회의 테이블과 의자, 화분이 있고, 말풍선 버튼으로 함께 들어온 직원 한 명만 선다.
// 좌표는 사무실과 같다: x는 오른쪽, y는 앞쪽(3D의 z), z는 높이.

const ROOM = { w: 11, d: 9, wallH: 4 };

const ROOM_BOXES: Box[] = [
  { x: 0, y: 0, z: -0.3, w: ROOM.w, d: ROOM.d, h: 0.3, color: COLORS.floor },
  { x: -0.3, y: -0.3, w: 0.3, d: ROOM.d + 0.3, h: ROOM.wallH, color: COLORS.wall },
  { x: 0, y: -0.3, w: ROOM.w, d: 0.3, h: ROOM.wallH, color: COLORS.wall },
  // 회의 테이블
  { x: 3, y: 3.9, z: 0.72, w: 5, d: 1.9, h: 0.1, color: COLORS.wood },
  { x: 3.6, y: 4.6, w: 0.2, d: 0.5, h: 0.72, color: COLORS.deskLeg },
  { x: 7.2, y: 4.6, w: 0.2, d: 0.5, h: 0.72, color: COLORS.deskLeg },
  // 앞쪽 빈 의자
  ...[3.6, 5.15, 6.7].flatMap((x) => chair(x, 6.1, "+y")),
  plant(0.4, 0.4, 0, 1),
  plant(9.6, 0.4, 0, 1),
];

const SIGN: Banner = {
  plane: "y",
  at: 0,
  from: 3.2,
  to: 7.8,
  z1: 2.75,
  z2: 3.6,
  color: COLORS.banner,
  text: MEETING_ROOM_NAME,
  textColor: "#26231f",
};

// 테이블 뒤에서 카메라 쪽을 보고 선다. 이름표 너비는 글자 수에 맞춘다.
function Attendee({ agent }: { agent: Agent }) {
  const title = agentTitle(agent);
  const half = title.length * 0.08 + 0.15;
  return (
    <group position={[ROOM.w / 2, 0, 3]}>
      <StandingAgent agent={agent} />
      <Billboard lockX lockZ>
        <BannerMesh plane="y" at={0} from={-half} to={half} z1={2.2} z2={2.52} color="#ffffff" text={title} textColor="#334155" />
      </Billboard>
    </group>
  );
}

export function MeetingRoom({ agentId, onExit }: { agentId?: string; onExit: () => void }) {
  const agents = useOfficeStore((state) => state.agents);
  const attendee = agentId ? agentById(agents, agentId) : undefined;
  return (
    <div className="relative size-full overflow-hidden" aria-label={`${MEETING_ROOM_NAME} (드래그로 회전, 휠로 확대)`}>
      <Canvas shadows="soft" dpr={[1, 2]} camera={{ position: [9.5, 6, 15], fov: 38 }}>
        <color attach="background" args={["#ece6dc"]} />
        <hemisphereLight args={["#fff7ec", "#9d978c", 1.6]} />
        <directionalLight position={[9, 12, 13]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={0.03} />
        {ROOM_BOXES.map((box, index) => (
          <BoxMesh key={index} {...box} />
        ))}
        <BannerMesh {...SIGN} />
        {attendee && <Attendee agent={attendee} />}
        <OrbitControls target={[ROOM.w / 2, 1, 4]} minDistance={5} maxDistance={22} maxPolarAngle={Math.PI / 2.15} />
      </Canvas>
      <Button type="button" variant="outline" className="absolute top-4 left-4" onClick={onExit}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        사무실로 돌아가기
      </Button>
    </div>
  );
}
