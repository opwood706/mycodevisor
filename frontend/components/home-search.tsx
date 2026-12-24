"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Sparkle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/lib/app-store";
import { CHAT_READY } from "@/lib/chat-status";

export function HomeSearch() {
  const router = useRouter();
  const setChatQuestion = useAppStore((state) => state.setChatQuestion);
  const [query, setQuery] = useState("");

  function openChat() {
    const text = query.trim();
    if (!text) return;
    setChatQuestion(text);
    setQuery("");
    router.push("/chat");
  }

  return (
    <>
      <div className="mt-6 flex w-full items-center gap-2 rounded-full border-2 border-brand-glow bg-white py-1.5 pr-1.5 pl-4 text-brand-navy shadow-[0_0_24px] shadow-brand-glow/60">
        <Sparkle aria-hidden="true" className="size-5 shrink-0 fill-brand-blue text-brand-blue" />
        <Input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            openChat();
          }}
          placeholder="무엇이든 물어보세요"
          aria-label="Dowadream에게 물어보기"
          className="h-11 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none placeholder:text-brand-indigo focus-visible:ring-0 md:text-base dark:bg-transparent"
        />
        <Button
          type="button"
          aria-label="질문 보내기"
          onClick={openChat}
          className="size-11 rounded-full bg-brand-navy p-0 text-white hover:bg-brand-indigo"
        >
          <ArrowUp className="size-5" aria-hidden="true" />
        </Button>
      </div>
      {!CHAT_READY && <p className="mt-4 inline-block rounded-full bg-brand-navy/60 px-3 py-1 text-sm text-white">AI 답변 기능은 준비 중입니다.</p>}
    </>
  );
}
