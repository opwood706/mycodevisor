"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { MeetingRoom3D } from "@/components/meeting-room-3d";
import { RoomChat } from "@/components/room-chat";
import { Button } from "@/components/ui/button";
import { MEETING_ROOM_NAME, agentById, isInRoom, type Agent } from "@/lib/office-layout";
import { MEETING_GRID, SEATS, SPOTS, type Point } from "@/lib/meeting-layout";
import { clearMeeting, subscribeMeeting, syncMeeting } from "@/lib/meeting-motion";
import { SLIDE_COUNT, drawSlide } from "@/lib/meeting-slides";
import { enterMeeting, fetchStaff, leaveMeeting, leaveMeetingSeat, takeMeetingSeat, type OfficeMember, type OfficeMembers } from "@/lib/office";
import { useOfficeStore } from "@/lib/office-store";
import { useRoomPositions } from "@/lib/use-room-positions";

// 제1회의실: 지금 들어와 있는 계정들의 직원이 서 있고, 의자를 고르면 내 직원이 걸어가 앉고 바닥을 오른쪽 클릭하면 그 자리로 걸어간다.
// 2D·3D 보기는 사무실과 같은 설정(viewMode)을 쓴다. 앉은 자리는 백엔드가 저장해 모든 참석자에게 보인다.

// member: 회의실에 들어온 계정. 없으면 관리자가 회의실에 둔 직원(직원 위치 옮기기)이다.
export type Participant = { agent: Agent; member: OfficeMember | undefined; spot: Point };
export type MeetingViewProps = {
  flat: boolean; // 2D: 고정된 각도
  participants: Participant[];
  slide: HTMLCanvasElement;
  selectedSeatId: string | null;
  onSelectSeat: (seatId: string | null) => void;
  onSit: (seatId: string) => void; // 의자를 오른쪽 클릭하면 묻지 않고 바로 앉는다.
  onMove: (point: Point) => void; // 바닥을 오른쪽 클릭한 지점
};

const SLIDE_MS = 9000;
const REFRESH_MS = 5000; // 백엔드 MEETING_TIMEOUT(15초)보다 충분히 짧아야 한다.

// 들어와 있는 동안 5초마다 백엔드에 알리고, 지금 회의실에 있는 사람과 자리를 받는다. 화면을 벗어나면 퇴장을 알린다.
function useMeeting() {
  const [attendees, setAttendees] = useState<OfficeMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  // 요청을 한 줄로 세워 보낸다. 늦게 온 입장 응답이 방금 바꾼 자리를 되돌리거나, 퇴장 뒤에 처리되지 않게 한다.
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = <T,>(task: () => Promise<T>): Promise<T> => {
    const result = queueRef.current.then(task);
    queueRef.current = result.catch(() => {});
    return result;
  };
  const changeSeat = async (request: () => Promise<OfficeMembers>) => {
    const { members } = await enqueue(request);
    setAttendees(members);
  };
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      if (!active) return;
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
      if (active) timer = setTimeout(() => void enqueue(refresh), REFRESH_MS);
    }
    void enqueue(refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      // 퇴장 알림이 실패해도 15초 뒤에는 사라진다.
      void enqueue(leaveMeeting).catch(() => {});
    };
  }, []);
  return { attendees, error, changeSeat };
}

// 스크린에 비추는 화면. SLIDE_MS마다 넘어간다.
function useSlide(participants: Participant[], agents: Agent[]) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((current) => (current + 1) % SLIDE_COUNT), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);
  // 참석자 목록은 5초마다 새로 받으므로, 이름이 그대로면 다시 그리지 않는다.
  const names = participants.flatMap(({ member }) => (member ? [member.display_name] : [])).join("\n");
  return useMemo(() => drawSlide(index, names ? names.split("\n") : [], agents), [agents, index, names]);
}

// 의자를 고르면 뜨는 선택지: 빈 의자면 앉을지, 내가 앉은 의자면 일어날지 묻고, 남이 앉은 의자면 알려 준다.
// 백엔드가 받아들인 뒤에만 닫고 움직인다.
function SeatChoice({ seatId, me, sitter, changeSeat, onClose }: { seatId: string; me: Participant | undefined; sitter: OfficeMember | undefined; changeSeat: (request: () => Promise<OfficeMembers>) => Promise<void>; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = sitter?.is_me ?? false;
  const taken = sitter !== undefined && !mine;
  const seat = SEATS.find((item) => item.id === seatId);
  const choose = async () => {
    setPending(true);
    setError(null);
    try {
      await changeSeat(mine ? leaveMeetingSeat : () => takeMeetingSeat(seatId));
      onClose();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "자리를 바꾸지 못했습니다.");
      setPending(false);
    }
  };
  return (
    <section aria-label="자리 선택" aria-live="polite" className="absolute bottom-6 left-1/2 w-72 -translate-x-1/2 rounded-xl border bg-background/95 p-4 text-center shadow-lg">
      <p className="text-xs text-muted-foreground">{seat?.label}</p>
      <p className="mt-0.5 text-sm font-bold">{taken ? `${sitter.display_name}님이 앉아 있는 자리입니다` : mine ? "자리에서 일어날까요?" : "이 자리에 앉을까요?"}</p>
      {!me && <p className="mt-1 text-xs text-destructive">회의실에 연결되면 앉을 수 있습니다.</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        {!taken && (
          <Button type="button" className="flex-1" onClick={() => void choose()} disabled={!me || pending}>
            {mine ? "일어나기" : "앉기"}
          </Button>
        )}
        <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
          {taken ? "닫기" : mine ? "계속 앉아 있기" : "앉지 않기"}
        </Button>
      </div>
    </section>
  );
}

export function MeetingRoom({ onExit }: { onExit: () => void }) {
  const agents = useOfficeStore((state) => state.agents);
  const viewMode = useOfficeStore((state) => state.viewMode);
  const setViewMode = useOfficeStore((state) => state.setViewMode);
  const { attendees, error, changeSeat } = useMeeting();
  const { others, mine, error: positionError, moveTo } = useRoomPositions("meeting_room");
  const [moveError, setMoveError] = useState<string | null>(null);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);

  // 오른쪽 클릭으로 옮긴 사람은 그 자리에, 아니면 정해진 자리에 선다. 정해진 자리는 직원 목록 순서로 정해 누가 드나들어도 남은 사람은 움직이지 않는다.
  // 관리자가 회의실에 둔 직원은 들어온 계정이 없어도 서 있다. 그 직원으로 계정이 들어오면 그 계정으로 보인다.
  const participants = useMemo(
    () =>
      agents.flatMap((agent, index): Participant[] => {
        const member = attendees.find((item) => item.agent_id === agent.id);
        if (!member && !isInRoom(agent, "meeting_room")) return [];
        const moved = others.find((item) => item.agent_id === agent.id);
        const point = member?.is_me ? mine : moved && moved.x !== null && moved.y !== null ? { x: moved.x, y: moved.y } : null;
        return [{ agent, member, spot: point ?? SPOTS[index % SPOTS.length] }];
      }),
    [agents, attendees, others, mine],
  );
  const me = participants.find(({ member }) => member?.is_me);
  useEffect(() => {
    const places = participants.map(({ agent, member, spot }) => [agent.id, { at: spot, seat: SEATS.find((seat) => seat.id === member?.meeting_seat_id) ?? null }]);
    syncMeeting(Object.fromEntries(places), MEETING_GRID);
  }, [participants]);
  useEffect(() => {
    const unsubscribe = subscribeMeeting(() => {});
    return () => {
      unsubscribe();
      clearMeeting();
    };
  }, []);

  const moveMe = async (point: Point) => {
    if (!me) {
      setMoveError("회의실에 연결되면 움직일 수 있습니다.");
      return;
    }
    setMoveError(null);
    setSelectedSeatId(null);
    // 앉아 있으면 일어나서 간다.
    const standing = me.member?.meeting_seat_id
      ? changeSeat(leaveMeetingSeat).then(
          () => null,
          (requestError: Error) => requestError.message,
        )
      : null;
    const [moveFailure, seatFailure] = await Promise.all([moveTo(MEETING_GRID.nearestOpen(point)), standing]);
    setMoveError(seatFailure ?? moveFailure);
  };

  const sit = async (seatId: string) => {
    const sitter = attendees.find((member) => member.meeting_seat_id === seatId);
    if (sitter?.is_me) return;
    if (!me || sitter) {
      setSelectedSeatId(seatId); // 앉을 수 없는 이유를 보여 준다.
      return;
    }
    setMoveError(null);
    setSelectedSeatId(null);
    try {
      await changeSeat(() => takeMeetingSeat(seatId));
    } catch (requestError) {
      setMoveError(requestError instanceof Error ? requestError.message : "자리를 바꾸지 못했습니다.");
    }
  };

  const slide = useSlide(participants, agents);
  const problem = moveError ?? error ?? positionError;
  const view: MeetingViewProps = { flat: viewMode === "2d", participants, slide, selectedSeatId, onSelectSeat: setSelectedSeatId, onSit: (seatId) => void sit(seatId), onMove: (point) => void moveMe(point) };
  return (
    <div className="relative size-full overflow-hidden" aria-label={`${MEETING_ROOM_NAME} (드래그로 ${viewMode === "2d" ? "이동" : "회전"}, 휠로 확대)`}>
      <MeetingRoom3D {...view} />
      <div className="absolute top-4 left-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onExit}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          사무실로 돌아가기
        </Button>
        <div className="flex rounded-lg border bg-background p-0.5" role="group" aria-label="뷰 전환">
          {(["2d", "3d"] as const).map((mode) => (
            <Button key={mode} type="button" size="sm" variant={viewMode === mode ? "default" : "ghost"} aria-pressed={viewMode === mode} onClick={() => setViewMode(mode)}>
              {mode.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>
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
        {problem && (
          <p role="alert" className="mt-1.5 font-medium text-destructive">
            {problem}
          </p>
        )}
      </section>
      <RoomChat roomId="meeting_room" roomName={MEETING_ROOM_NAME} />
      {selectedSeatId ? (
        <SeatChoice
          key={selectedSeatId}
          seatId={selectedSeatId}
          me={me}
          sitter={attendees.find((member) => member.meeting_seat_id === selectedSeatId)}
          changeSeat={changeSeat}
          onClose={() => setSelectedSeatId(null)}
        />
      ) : (
        <p className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-background/90 px-4 py-1.5 text-xs font-medium whitespace-nowrap shadow-sm">의자를 누르면 앉고, 바닥을 오른쪽 클릭하면 걸어가요</p>
      )}
    </div>
  );
}
