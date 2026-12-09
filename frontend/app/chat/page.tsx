import Link from "next/link";
import { House } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chat } from "@/components/chat";

export default function ChatPage() {
  return (
    <main className="mx-auto box-border flex h-dvh max-w-[760px] flex-col pt-19 pr-3 pb-2 pl-21">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <House />
            홈
          </Link>
        </Button>
      </div>
      <h1 className="my-4 text-2xl font-bold">mycodevisor</h1>
      <Chat />
    </main>
  );
}
