"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppLauncher } from "@/components/app-launcher";
import { AssistantIcon } from "@/components/brand-icons";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import { useAppStore } from "@/lib/app-store";

type SessionResponse = { authenticated: boolean; is_admin: boolean };

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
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
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-end gap-3 bg-background py-5 px-6">
      {logoutError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {logoutError}
        </p>
      )}
      {pathname !== "/" && (
        <Button asChild variant="outline" className="h-9 rounded-md px-4 text-sm font-medium">
          <Link href="/">Home</Link>
        </Button>
      )}
      {loggedIn ? (
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-md px-4 text-sm font-medium"
          onClick={handleLogout}
        >
          log-out
        </Button>
      ) : (
        <Button
          asChild
          className="h-9 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700"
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
        className="size-9 p-0 text-[#3F6BF2] hover:bg-transparent hover:text-[#3F6BF2] hover:opacity-80 dark:text-[#FBBF24] dark:hover:bg-transparent dark:hover:text-[#FBBF24]"
        onClick={toggleTheme}
      >
        <AssistantIcon className="size-9" aria-hidden="true" />
      </Button>
    </header>
  );
}
