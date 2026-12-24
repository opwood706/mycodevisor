"use client";

import Link from "next/link";
import { Building2, Grip, House, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { FeatureWorkIcon } from "@/components/brand-icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAppStore } from "@/lib/app-store";
import { CHAT_READY } from "@/lib/chat-status";

const APPS = [
  { label: "홈", href: "/", Icon: House, color: "text-blue-600" },
  { label: "채팅", href: "/chat", Icon: MessageCircle, color: "text-emerald-600" },
  { label: "사주풀이", href: "/saju", Icon: Sparkles, color: "text-violet-600" },
  { label: "피처작업", href: "/feature-work", Icon: FeatureWorkIcon, color: "" },
  { label: "제1 사무실", href: "/office", Icon: Building2, color: "text-sky-600", memberOnly: true },
  { label: "관리자모드", href: "/admin", Icon: ShieldCheck, color: "text-amber-600", adminOnly: true },
] as const;

export function AppLauncher() {
  const isAdmin = useAppStore((state) => state.isAdmin);
  const loggedIn = useAppStore((state) => state.loggedIn);
  // 관리자모드는 관리자에게만, 제1 사무실은 로그인한 3팀에게만 보여 준다(관리자는 관리자모드로 같은 사무실에 들어간다).
  // 채팅은 준비되기 전까지 "준비 중"을 함께 보여 준다.
  const apps = APPS.filter((app) =>
    "adminOnly" in app ? isAdmin : "memberOnly" in app ? loggedIn && !isAdmin : true,
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" aria-label="앱 런처" title="앱 런처" className="size-9 rounded-full p-0 text-white hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white dark:hover:bg-white/10">
          <Grip className="size-5" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="앱 런처" className="rounded-2xl p-3">
        <nav aria-label="앱 목록" className="grid grid-cols-3 gap-1">
          {apps.map(({ label, href, Icon, color }) => (
            <PopoverClose key={href} asChild>
              <Link
                href={href}
                className="flex flex-col items-center gap-2 rounded-xl px-1 py-3 text-center text-xs break-keep transition-colors hover:bg-neutral-100"
              >
                <Icon className={`size-6 ${color}`} aria-hidden="true" />
                <span>
                  {label}
                  {href === "/chat" && !CHAT_READY && <span className="block text-[11px] text-muted-foreground">준비 중</span>}
                </span>
              </Link>
            </PopoverClose>
          ))}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
