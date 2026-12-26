"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { Minus, Plus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchRoomMessages, sendRoomMessage, type OfficeChatRoomId, type OfficeMessage } from "@/lib/office";

// 회의실 채팅창. 위쪽 막대를 끌어 옮기고 - 버튼으로 줄인다.
// 위치와 크기를 따로 저장하지 않으므로 회의실을 나갔다 들어오면 처음 자리(왼쪽 아래)로 돌아온다.

const REFRESH_MS = 3000;
const MAX_LENGTH = 500; // 백엔드 OfficeMessageInput과 같아야 한다.
const WIDTH = 320;
const HEIGHT = 340;
const HEADER = 40;

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "채팅을 처리하지 못했습니다.");
const lastId = (messages: OfficeMessage[]) => messages.at(-1)?.message_id ?? 0;
const timeOf = (createdAt: string) => new Date(createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });

function useRoomMessages(roomId: OfficeChatRoomId) {
  const [messages, setMessages] = useState<OfficeMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  // 메시지는 지워지지 않으므로, 방금 보낸 결과보다 오래된 목록이 늦게 오면 버린다.
  const apply = (next: OfficeMessage[]) => setMessages((current) => (lastId(next) > lastId(current) ? next : current));

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh() {
      try {
        const { messages: next } = await fetchRoomMessages(roomId);
        if (!active) return;
        apply(next);
        setError(null);
      } catch (requestError) {
        if (active) setError(messageOf(requestError));
      }
      if (active) timer = setTimeout(() => void refresh(), REFRESH_MS);
    }
    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [roomId]);

  const send = async (content: string) => apply((await sendRoomMessage(roomId, content)).messages);
  return { messages, error, send };
}

export function RoomChat({ roomId, roomName }: { roomId: OfficeChatRoomId; roomName: string }) {
  const { messages, error, send } = useRoomMessages(roomId);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null); // null: 처음 자리
  const windowRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const newest = lastId(messages);

  // 새 메시지가 오거나 다시 펼치면 맨 아래를 보여 준다.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [newest, minimized]);

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !windowRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, left: windowRef.current.offsetLeft, top: windowRef.current.offsetTop };
  };
  const drag = (event: PointerEvent<HTMLElement>) => {
    const start = dragRef.current;
    const box = windowRef.current;
    const area = box?.offsetParent;
    if (!start || !box || !area) return;
    // 회의실 화면 밖으로 나가지 않게 한다.
    const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
    setPosition({
      left: clamp(start.left + event.clientX - start.x, area.clientWidth - box.offsetWidth),
      top: clamp(start.top + event.clientY - start.y, area.clientHeight - box.offsetHeight),
    });
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await send(content);
      setDraft("");
    } catch (requestError) {
      setSendError(messageOf(requestError));
    } finally {
      setSending(false);
    }
  };

  const height = minimized ? HEADER : HEIGHT;
  // 옮긴 뒤 다시 펼치거나 창 크기가 바뀌어도 화면 안에 남게 한다.
  const place = position
    ? { left: `max(0px, min(${position.left}px, 100% - ${WIDTH}px))`, top: `max(0px, min(${position.top}px, 100% - ${height}px))` }
    : { left: 16, bottom: 24 };
  const problem = sendError ?? error;
  return (
    <section ref={windowRef} aria-label={`${roomName} 채팅`} className="absolute z-10 flex max-w-full flex-col overflow-hidden rounded-xl border bg-background/95 shadow-lg" style={{ width: WIDTH, height, ...place }}>
      <header
        className="flex shrink-0 cursor-move touch-none items-center justify-between border-b bg-muted px-3 select-none"
        style={{ height: HEADER }}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <h2 className="text-xs font-bold">{roomName} 채팅</h2>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={minimized ? "채팅창 펼치기" : "채팅창 줄이기"} aria-expanded={!minimized} onPointerDown={(event) => event.stopPropagation()} onClick={() => setMinimized(!minimized)}>
          {minimized ? <Plus aria-hidden="true" /> : <Minus aria-hidden="true" />}
        </Button>
      </header>
      {!minimized && (
        <>
          <ul ref={listRef} aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3 text-xs">
            {messages.length === 0 && !error && <li className="text-muted-foreground">아직 대화가 없습니다. 먼저 인사해 보세요.</li>}
            {messages.map((message) => (
              <li key={message.message_id} className={message.is_me ? "max-w-[85%] self-end text-right" : "max-w-[85%] self-start"}>
                <p className="text-[10px] text-muted-foreground">
                  {message.is_me ? "나" : message.display_name} · {timeOf(message.created_at)}
                </p>
                <p className={`mt-0.5 inline-block rounded-lg px-2.5 py-1.5 text-left break-words whitespace-pre-wrap ${message.is_me ? "bg-primary text-primary-foreground" : "bg-muted"}`} style={{ overflowWrap: "anywhere" }}>
                  {message.content}
                </p>
              </li>
            ))}
          </ul>
          {problem && (
            <p role="alert" className="px-3 pb-1 text-xs font-medium text-destructive">
              {problem}
            </p>
          )}
          <form onSubmit={(event) => void submit(event)} className="flex shrink-0 gap-2 border-t p-2">
            <Input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={MAX_LENGTH} placeholder="메시지 입력" aria-label="메시지" autoComplete="off" className="text-xs" />
            <Button type="submit" size="icon" aria-label="보내기" disabled={sending || !draft.trim()}>
              <Send aria-hidden="true" />
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
