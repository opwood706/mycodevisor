import { useEffect, useRef, useState } from "react";
import type { Point } from "@/lib/meeting-layout";
import { fetchRoomPositions, saveMyPosition, type OfficePosition, type OfficeRoomId } from "@/lib/office";

// 공간 하나에서 오른쪽 클릭으로 옮긴 직원들의 위치. 들어올 때마다 내 직원은 원래 자리에서 시작한다.
// 다른 사람의 위치는 백엔드에서 받고, 내 위치는 누르는 즉시 반영했다가 저장에 실패하면 되돌린다.

type RoomPositions = { roomId: OfficeRoomId | null; others: OfficePosition[]; mine: Point | null; error: string | null };

const REFRESH_MS = 3000;
const NOBODY: OfficePosition[] = [];
const emptyRoom = (roomId: OfficeRoomId | null): RoomPositions => ({ roomId, others: NOBODY, mine: null, error: null });
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "위치를 처리하지 못했습니다.");

// 늦게 처리된 요청이 새 위치나 새 공간을 덮어쓰지 않게 한 줄로 세워 보낸다.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

// roomId가 null이면 아무것도 하지 않는다(다른 화면이 그 공간을 맡는다).
export function useRoomPositions(roomId: OfficeRoomId | null) {
  const [state, setState] = useState(() => emptyRoom(roomId));
  const savedRef = useRef<{ entered: boolean; point: Point | null }>({ entered: false, point: null });

  useEffect(() => {
    if (!roomId) return;
    const room = roomId;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    savedRef.current = { entered: false, point: null };
    const update = (change: Partial<RoomPositions>) => {
      if (active) setState((current) => ({ ...(current.roomId === room ? current : emptyRoom(room)), ...change }));
    };
    async function refresh() {
      if (!active) return;
      try {
        const { positions } = await (savedRef.current.entered ? fetchRoomPositions(room) : saveMyPosition(room, null));
        if (active) savedRef.current.entered = true;
        update({ others: positions.filter((position) => !position.is_me), error: null });
      } catch (error) {
        update({ error: messageOf(error) });
      }
      if (active) timer = setTimeout(() => void enqueue(refresh), REFRESH_MS);
    }
    void enqueue(refresh);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [roomId]);

  // 내 직원을 옮긴다. 의자에 앉힐 때는 의자 좌표와 isSeated를 넘긴다. 실패하면 보여 줄 문구를, 성공하면 null을 돌려준다.
  const moveTo = async (point: Point, isSeated = false): Promise<string | null> => {
    if (!roomId) return null;
    setState((current) => ({ ...(current.roomId === roomId ? current : emptyRoom(roomId)), mine: point }));
    try {
      await enqueue(() => saveMyPosition(roomId, point, isSeated));
      savedRef.current = { entered: true, point };
      return null;
    } catch (error) {
      const { point: saved } = savedRef.current;
      setState((current) => (current.roomId === roomId && current.mine === point ? { ...current, mine: saved } : current));
      return messageOf(error);
    }
  };

  const { others, mine, error } = state.roomId === roomId ? state : emptyRoom(roomId);
  return { others, mine, error, moveTo };
}
