"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AgentRoom3D } from "@/components/agent-room-3d";
import { RoomChat } from "@/components/room-chat";
import { Button } from "@/components/ui/button";
import { AGENT_ROOM_GRID, AGENT_ROOM_SEATS, AGENT_ROOM_SPOTS, occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import type { Point, Seat } from "@/lib/meeting-layout";
import { clearMeeting, subscribeMeeting, syncMeeting } from "@/lib/meeting-motion";
import { fetchStaff } from "@/lib/office";
import { AGENT_ROOM_NAME, isInRoom } from "@/lib/office-layout";
import { memberOf, useOfficeStore } from "@/lib/office-store";
import { isSamePoint } from "@/lib/path-grid";
import { useRoomPositions } from "@/lib/use-room-positions";

// 제2회의실: 누구나 들어올 수 있다. 관리자가 이 공간에 둔 직원이 자기 자리에 앉아 일한다. 누가 어느 자리에 있는지는 백엔드가 정한다.
// 들어온 이용자가 고른 직원도 함께 보이고, 바닥을 오른쪽 클릭하면 내 직원이 그 자리로 걸어가고 빈 의자를 누르면 앉는다.
// 2D·3D 보기는 사무실과 같은 설정(viewMode)을 쓴다.

export function AgentRoom({ onExit }: { onExit: () => void }) {
  const agents = useOfficeStore((state) => state.agents);
  const members = useOfficeStore((state) => state.members);
  const viewMode = useOfficeStore((state) => state.viewMode);
  const setViewMode = useOfficeStore((state) => state.setViewMode);
  const { others, mine, error: positionError, moveTo } = useRoomPositions("agent_room");
  const [error, setError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  // 들어올 때 관리자가 바꾼 최신 배치를 받는다. 실패하면 이유를 보여 주고 마지막으로 받은 배치를 그린다.
  useEffect(() => {
    let active = true;
    fetchStaff().then(useOfficeStore.getState().applyStaff, (requestError: Error) => {
      if (active) setError(requestError.message);
    });
    return () => {
      active = false;
    };
  }, []);

  const occupants = useMemo(
    () =>
      agents.flatMap((agent, index): Occupant[] => {
        const member = memberOf(members, agent.id);
        const visitor = others.find((item) => item.agent_id === agent.id);
        const seat = isInRoom(agent, "agent_room") && agent.roomSeat !== undefined ? AGENT_ROOM_SEATS[agent.roomSeat] : null;
        if (!seat && !visitor && !member?.is_me) return [];
        const point = member?.is_me ? mine : visitor && visitor.x !== null && visitor.y !== null ? { x: visitor.x, y: visitor.y } : null;
        const chair = point && AGENT_ROOM_SEATS.find((item) => isSamePoint(item, point)); // 의자 좌표로 옮겼으면 앉은 것이다.
        return [{ agent, member, seat: point ? (chair ?? null) : seat, at: point ?? AGENT_ROOM_SPOTS[index % AGENT_ROOM_SPOTS.length] }];
      }),
    [agents, members, others, mine],
  );
  useEffect(() => {
    syncMeeting(Object.fromEntries(occupants.map(({ agent, seat, at }) => [agent.id, { seat, at }])), AGENT_ROOM_GRID);
  }, [occupants]);
  useEffect(() => {
    const unsubscribe = subscribeMeeting(() => {});
    return () => {
      unsubscribe();
      clearMeeting();
    };
  }, []);

  // 관리자가 정해 준 다른 직원의 자리는 주인이 잠깐 비워도 남겨 둔다.
  const freeSeats = useMemo(
    () => AGENT_ROOM_SEATS.filter((seat, index) => !occupants.some((item) => item.seat === seat || (!item.member?.is_me && isInRoom(item.agent, "agent_room") && item.agent.roomSeat === index))),
    [occupants],
  );

  const hasAgent = occupants.some(({ member }) => member?.is_me);
  const moveMe = async (point: Point, isSeated = false) => {
    if (!hasAgent) {
      setMoveError("사무실의 직원 선택에서 내 직원을 고르면 움직일 수 있습니다.");
      return;
    }
    setMoveError(null);
    setMoveError(await moveTo(isSeated ? { x: point.x, y: point.y } : AGENT_ROOM_GRID.nearestOpen(point), isSeated));
  };
  const problem = moveError ?? error ?? positionError;

  return (
    <div className="relative size-full overflow-hidden" aria-label={`${AGENT_ROOM_NAME} (드래그로 ${viewMode === "2d" ? "이동" : "회전"}, 휠로 확대)`}>
      <AgentRoom3D flat={viewMode === "2d"} occupants={occupants} freeSeats={freeSeats} onSit={(seat: Seat) => void moveMe(seat, true)} onMove={(point) => void moveMe(point)} />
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
      <section aria-label={`${AGENT_ROOM_NAME} 직원`} className="absolute top-4 right-4 w-56 rounded-lg border bg-background/95 p-3 text-xs shadow-sm">
        <h2 className="font-bold">
          {AGENT_ROOM_NAME} 직원 {occupants.length}명
        </h2>
        {occupants.length === 0 ? (
          <p className="mt-1.5 text-muted-foreground">아직 이 방에 있는 직원이 없습니다.</p>
        ) : (
          <ul className="mt-1.5 grid gap-1">
            {occupants.map((occupant) => (
              <li key={occupant.agent.id} className="truncate">
                {occupantTitle(occupant)}
              </li>
            ))}
          </ul>
        )}
        {problem && (
          <p role="alert" className="mt-1.5 font-medium text-destructive">
            {problem}
          </p>
        )}
      </section>
      <RoomChat roomId="agent_room" roomName={AGENT_ROOM_NAME} />
      {hasAgent && <p className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-background/90 px-4 py-1.5 text-xs font-medium whitespace-nowrap shadow-sm">의자를 누르면 앉고, 바닥을 오른쪽 클릭하면 걸어가요</p>}
    </div>
  );
}
