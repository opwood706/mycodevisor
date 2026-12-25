"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FileSpreadsheet, House, MessageCircle, Moon, Sparkles, Sun } from "lucide-react";
import { AppLauncher } from "@/components/app-launcher";
import { BrandName } from "@/components/brand-name";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import logo from "@/public/brand-logo.png";
import { officePath, useAppStore } from "@/lib/app-store";
import { CHAT_READY } from "@/lib/chat-status";
import { leaveOffice } from "@/lib/office";

// 넓은 화면에서만 보인다. 좁은 화면에서는 같은 메뉴를 앱 런처로 연다.
const NAV_ITEMS = [
  { label: "홈", href: "/", Icon: House },
  { label: "채팅", href: "/chat", Icon: MessageCircle },
  { label: "사주풀이", href: "/saju", Icon: Sparkles },
  { label: "피처작업", href: "/feature-work", Icon: FileSpreadsheet },
] as const;

const HEADER_BUTTON_CLASS =
  "h-9 rounded-full border-white/30 bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20 hover:text-white dark:border-white/30 dark:bg-white/10 dark:hover:bg-white/20";

type SessionResponse = { authenticated: boolean; is_admin: boolean };

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = useAppStore((state) => state.isAdmin);
  const loggedIn = useAppStore((state) => state.loggedIn);
  const login = useAppStore((state) => state.login);
  const logout = useAppStore((state) => state.logout);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  // 새로고침하면 화면 상태가 사라지므로 백엔드에 로그인 여부를 다시 확인한다.
  useEffect(() => {
    async function restoreSession() {
      try {
        const response = await fetch(`${API_BASE_URL}/session`, { credentials: "include" });
        if (!response.ok) return;
        const session: SessionResponse = await response.json();
        if (session.authenticated) login(session.is_admin === true);
      } catch {
        // 백엔드에 연결할 수 없으면 로그아웃 상태로 둔다.
      }
    }
    void restoreSession();
  }, [login]);

  if (pathname === "/login") return null;

  async function handleLogout() {
    setLogoutError(null);
    // 로그아웃하면 권한이 없어 보낼 수 없으므로, 사무실 이용 표시를 먼저 끈다.
    if (pathname === officePath(isAdmin)) await leaveOffice();
    try {
      const response = await fetch(`${API_BASE_URL}/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error();
    } catch {
      setLogoutError("로그아웃하지 못했습니다. 다시 시도해 주세요.");
      return;
    }
    logout();
    router.push("/");
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center gap-2 bg-brand-navy px-4 py-5 text-white sm:gap-3 sm:px-6">
      <Link href="/" aria-label="Najomdowa 홈" className="flex h-9 shrink-0 items-center gap-2 rounded-md">
        <Image src={logo} alt="" width={36} height={36} loading="eager" />
        <span className="hidden text-lg font-semibold tracking-tight sm:inline"><BrandName onDark />.com</span>
      </Link>
      <nav aria-label="주요 메뉴" className="ml-8 hidden gap-1 min-[1200px]:flex">
        {NAV_ITEMS.map(({ label, href, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors hover:bg-white/10 aria-[current=page]:bg-brand-sky aria-[current=page]:text-brand-navy"
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
            {href === "/chat" && !CHAT_READY && <span className="text-xs opacity-80">준비 중</span>}
          </Link>
        ))}
      </nav>
      <span aria-hidden="true" className="flex-1" />
      {logoutError && (
        <p role="alert" className="text-sm font-medium text-red-300">
          {logoutError}
        </p>
      )}
      {pathname !== "/" && (
        <Button asChild variant="outline" className={`${HEADER_BUTTON_CLASS} min-[1200px]:hidden`}>
          <Link href="/">Home</Link>
        </Button>
      )}
      {loggedIn ? (
        <Button
          type="button"
          variant="outline"
          className={HEADER_BUTTON_CLASS}
          onClick={handleLogout}
        >
          log-out
        </Button>
      ) : (
        <Button
          asChild
          className="h-9 rounded-full bg-brand-blue px-5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Link href="/login">log-in</Link>
        </Button>
      )}
      <AppLauncher />
      <Button
        type="button"
        variant="ghost"
        aria-label="라이트/다크 모드 전환"
        title="라이트/다크 모드 전환"
        className="size-9 rounded-full p-0 text-white hover:bg-white/10 hover:text-white dark:text-[#FBBF24] dark:hover:bg-white/10 dark:hover:text-[#FBBF24]"
        onClick={toggleTheme}
      >
        <Moon className="size-5 dark:hidden" aria-hidden="true" />
        <Sun className="hidden size-5 dark:block" aria-hidden="true" />
      </Button>
    </header>
  );
}
