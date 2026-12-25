"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { fetchStaff, moveStaff, type OfficeRoomId } from "@/lib/office";
import { ROOM_NAMES, agentDuty, agentTitle, roomOf } from "@/lib/office-layout";
import { useOfficeStore } from "@/lib/office-store";

const ROOM_IDS = Object.keys(ROOM_NAMES) as OfficeRoomId[];

// 직원 위치 옮기기 창(관리자 전용): 직원마다 있을 공간을 고른다. 자리는 백엔드가 그 공간의 빈자리로 정한다.
// 백엔드가 성공으로 답한 뒤에만 화면에 반영한다.
export function OfficeMoveDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className="z-[1200] max-h-[85svh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <DialogTitle>직원 위치 옮기기</DialogTitle>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="직원 위치 옮기기 닫기">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <StaffMover />
      </DialogContent>
    </Dialog>
  );
}

function StaffMover() {
  const agents = useOfficeStore((state) => state.agents);
  const applyStaff = useOfficeStore((state) => state.applyStaff);
  const [loaded, setLoaded] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 창을 열 때마다 저장된 배치를 새로 불러온다. 불러오지 못하면 옮길 수 없게 둔다.
  useEffect(() => {
    let active = true;
    fetchStaff().then(
      (staff) => {
        applyStaff(staff);
        if (active) setLoaded(true);
      },
      (requestError: Error) => {
        if (active) setError(requestError.message);
      },
    );
    return () => {
      active = false;
    };
  }, [applyStaff]);

  async function move(agentId: string, roomId: OfficeRoomId) {
    setPendingId(agentId);
    setError(null);
    try {
      applyStaff(await moveStaff(agentId, roomId));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "직원을 옮기지 못했습니다.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <>
      <DialogDescription className="text-xs">
        공간을 고르면 그 공간의 빈자리로 옮겨집니다. 원래 있던 층으로 옮기면 자기 자리로 돌아갑니다.
      </DialogDescription>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <ul className="mt-2 divide-y">
        {agents.map((agent) => {
          const id = `staff-room-${agent.id}`;
          return (
            <li key={agent.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <label htmlFor={id} className="min-w-0 truncate">
                <span className="font-semibold">{agentTitle(agent)}</span> <span className="text-muted-foreground">· {agentDuty(agent)}</span>
              </label>
              <NativeSelect
                id={id}
                size="sm"
                value={roomOf(agent)}
                disabled={!loaded || pendingId !== null}
                onChange={(event) => void move(agent.id, event.target.value as OfficeRoomId)}
              >
                {/* 모든 층에 상주하는 직원은 층을 고르지 않는다. */}
                {ROOM_IDS.filter((roomId) => !agent.seats || roomId !== "office_2f").map((roomId) => (
                  <NativeSelectOption key={roomId} value={roomId}>
                    {agent.seats && roomId === "office_1f" ? "사무실 : 모든 층" : ROOM_NAMES[roomId]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </li>
          );
        })}
      </ul>
    </>
  );
}
