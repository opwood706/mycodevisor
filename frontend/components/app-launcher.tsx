"use client";

import Link from "next/link";
import { Grip, House, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { FeatureWorkIcon } from "@/components/brand-icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const APPS = [
  { label: "홈", href: "/", Icon: House, color: "text-blue-600" },
  { label: "채팅", href: "/chat", Icon: MessageCircle, color: "text-emerald-600" },
  { label: "사주풀이", href: "/saju", Icon: Sparkles, color: "text-violet-600" },
  { label: "피처작업", href: "/feature-work", Icon: FeatureWorkIcon, color: "" },
  { label: "관리자모드", href: "/admin", Icon: ShieldCheck, color: "text-amber-600" },
] as const;

export function AppLauncher() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" aria-label="앱 런처" title="앱 런처" className="size-9 rounded-full p-0">
          <Grip className="size-5 text-neutral-600" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="앱 런처" className="rounded-2xl p-3">
        <nav aria-label="앱 목록" className="grid grid-cols-3 gap-1">
          {APPS.map(({ label, href, Icon, color }) => (
            <PopoverClose key={href} asChild>
              <Link
                href={href}
                className="flex flex-col items-center gap-2 rounded-xl px-1 py-3 text-center text-xs break-keep transition-colors hover:bg-neutral-100"
              >
                <Icon className={`size-6 ${color}`} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            </PopoverClose>
          ))}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
