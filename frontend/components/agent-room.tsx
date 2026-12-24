"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AgentRoom2D } from "@/components/agent-room-2d";
import { AgentRoom3D } from "@/components/agent-room-3d";
import { Button } from "@/components/ui/button";
import { AGENT_ROOM_SEATS, occupantTitle, type Occupant } from "@/lib/agent-room-layout";
import { fetchStaff } from "@/lib/office";
import { AGENT_ROOM_NAME, isInRoom } from "@/lib/office-layout";
import { memberOf, useOfficeStore } from "@/lib/office-store";

// 에이전트실: 관리자가 이 공간에 둔 직원이 자기 자리에 앉아 일한다. 누가 어느 자리에 있는지는 백엔드가 정한다.
// 2D·3D 보기는 사무실과 같은 설정(viewMode)을 쓴다.

export function AgentRoom({ onExit }: { onExit: () => void }) {
  const agents = useOfficeStore((state) => state.agents);
  const members = useOfficeStore((state) => state.members);
  const viewMode = useOfficeStore((state) => state.viewMode);
  const setViewMode = useOfficeStore((state) => state.setViewMode);
  const [error, setError] = useState<string | null>(null);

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
      agents.flatMap((agent): Occupant[] => {
        const seat = agent.roomSeat === undefined ? undefined : AGENT_ROOM_SEATS[agent.roomSeat];
        return isInRoom(agent, "agent_room") && seat ? [{ agent, seat, member: memberOf(members, agent.id) }] : [];
      }),
    [agents, members],
  );

  return (
    <div className="relative size-full overflow-hidden" aria-label={`${AGENT_ROOM_NAME} (드래그로 ${viewMode === "2d" ? "이동" : "회전"}, 휠로 확대)`}>
      {viewMode === "2d" ? <AgentRoom2D occupants={occupants} /> : <AgentRoom3D occupants={occupants} />}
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
          {AGENT_ROOM_NAME} 직원 {occupants.length} / {AGENT_ROOM_SEATS.length}명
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
        {error && (
          <p role="alert" className="mt-1.5 font-medium text-destructive">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
