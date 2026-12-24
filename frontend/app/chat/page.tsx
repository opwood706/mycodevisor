import Link from "next/link";
import { House } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chat } from "@/components/chat";
import { ChatNotice } from "@/components/chat-notice";
import { CHAT_READY } from "@/lib/chat-status";

export default function ChatPage() {
  return (
    <main className="mx-auto box-border flex h-dvh max-w-[760px] flex-col px-3 pt-19 pb-2">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <House />
            홈
          </Link>
        </Button>
      </div>
      <h1 className="my-4 text-2xl font-bold">mycodevisor</h1>
      {CHAT_READY ? <Chat /> : <ChatNotice />}
    </main>
  );
}
