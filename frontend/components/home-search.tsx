"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/lib/app-store";
import { CHAT_READY } from "@/lib/chat-status";

export function HomeSearch() {
  const router = useRouter();
  const loggedIn = useAppStore((state) => state.loggedIn);
  const setChatQuestion = useAppStore((state) => state.setChatQuestion);
  const [query, setQuery] = useState("");

  if (!loggedIn || !CHAT_READY) return null; // 질문을 받을 채팅이 준비되기 전에는 숨긴다.

  return (
    <div className="mb-6 flex w-full max-w-2xl items-center gap-3 rounded-full border border-neutral-300 bg-background px-4 py-2 shadow-xs">
      <Input
        type="text"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          const text = query.trim();
          if (!text) return;
          setChatQuestion(text);
          setQuery("");
          router.push("/chat");
        }}
        placeholder="Mycodevisor 에게 물어보기"
        aria-label="Mycodevisor 에게 물어보기"
        className="h-auto min-w-0 flex-1 border-0 bg-transparent px-2 shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="rounded-full border-neutral-300 bg-muted/70 px-3.5 text-xs font-medium hover:bg-muted"
      >
        AI 모드
      </Button>
    </div>
  );
}
