"use client";

import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Billboard, OrbitControls } from "@react-three/drei";
import { ArrowLeft } from "lucide-react";
import { BannerMesh, BoxMesh, StandingAgent } from "@/components/office-3d";
import { Button } from "@/components/ui/button";
import { COLORS, MEETING_ROOM_NAME, agentById, agentTitle, chair, plant, type Agent, type Banner, type Box } from "@/lib/office-layout";
import { enterMeeting, fetchStaff, leaveMeeting, type OfficeMember } from "@/lib/office";
import { useOfficeStore } from "@/lib/office-store";

// 다목적 회의실(임시 디자인): 회의 테이블과 의자, 화분이 있고, 지금 들어와 있는 계정들의 직원이 선다.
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

const REFRESH_MS = 5000; // 백엔드 MEETING_TIMEOUT(15초)보다 충분히 짧아야 한다.

// 서는 자리(x, y). 처음 화면에서 잘 보이는 테이블 뒤쪽부터 채운다. 사무실 직원은 최대 17명(기본 10명 + 추가 7명)이다.
const SPOTS: [number, number][] = [
  ...[5.5, 3.7, 7.3, 1.9, 9.1].map((x): [number, number] => [x, 3]),
  ...[4.6, 6.4, 2.8, 8.2].map((x): [number, number] => [x, 1.4]),
  [1.9, 4.9],
  [9.1, 4.9],
  ...[5.5, 3.7, 7.3, 9.1, 1.9].map((x): [number, number] => [x, 7.9]),
  [1.9, 6.4],
];

// 들어와 있는 동안 5초마다 백엔드에 알리고, 지금 회의실에 있는 사람을 받는다. 화면을 벗어나면 퇴장을 알린다.
function useMeeting() {
  const [attendees, setAttendees] = useState<OfficeMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      try {
        const { members } = await enterMeeting();
        const { agents, applyStaff } = useOfficeStore.getState();
        // 내가 사무실을 연 뒤 관리자가 추가한 직원으로 들어온 사람이 있으면 직원 목록을 다시 받는다.
        if (members.some((member) => !agentById(agents, member.agent_id))) applyStaff(await fetchStaff());
        if (active) {
          setAttendees(members);
          setError(null);
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : "회의실에 연결하지 못했습니다.");
      }
      if (active) timer = setTimeout(() => (request = refresh()), REFRESH_MS);
    }
    let request = refresh();
    return () => {
      active = false;
      clearTimeout(timer);
      // 보내던 입장 신호가 퇴장보다 늦게 처리되지 않게 기다린다. 퇴장 알림이 실패해도 15초 뒤에는 사라진다.
      void request.then(leaveMeeting).catch(() => {});
    };
  }, []);
  return { attendees, error };
}

// 카메라 쪽을 보고 선다. 이름표 너비는 글자 수에 맞춘다.
function Attendee({ agent, member, spot: [x, y] }: { agent: Agent; member: OfficeMember; spot: [number, number] }) {
  const title = `${member.display_name} · ${agentTitle(agent)}`;
  const half = title.length * 0.08 + 0.15;
  return (
    <group position={[x, 0, y]}>
      <StandingAgent agent={agent} />
      <Billboard lockX lockZ>
        <BannerMesh plane="y" at={0} from={-half} to={half} z1={2.2} z2={2.52} color="#ffffff" text={title} textColor={member.is_me ? "#0369a1" : "#334155"} />
      </Billboard>
    </group>
  );
}

export function MeetingRoom({ onExit }: { onExit: () => void }) {
  const agents = useOfficeStore((state) => state.agents);
  const { attendees, error } = useMeeting();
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
        {/* 자리는 직원 목록 순서로 정해 누가 드나들어도 남은 사람은 움직이지 않는다. */}
        {agents.map((agent, index) => {
          const member = attendees.find((item) => item.agent_id === agent.id);
          return member && <Attendee key={agent.id} agent={agent} member={member} spot={SPOTS[index]} />;
        })}
        <OrbitControls target={[ROOM.w / 2, 1, 4]} minDistance={5} maxDistance={22} maxPolarAngle={Math.PI / 2.15} />
      </Canvas>
      <Button type="button" variant="outline" className="absolute top-4 left-4" onClick={onExit}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        사무실로 돌아가기
      </Button>
      <section aria-label="회의실 참석자" className="absolute top-4 right-4 w-48 rounded-lg border bg-background/95 p-3 text-xs shadow-sm">
        <h2 className="font-bold">참석자 {attendees.length}명</h2>
        <ul className="mt-1.5 grid gap-1">
          {attendees.map((member) => (
            <li key={member.agent_id} className="truncate">
              {member.display_name}
              {member.is_me && " (나)"}
            </li>
          ))}
        </ul>
        {error && (
          <p role="alert" className="mt-1.5 font-medium text-destructive">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
