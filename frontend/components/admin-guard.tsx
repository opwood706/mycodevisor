"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";

type SessionResponse = { authenticated: boolean; is_admin: boolean };
type AccessState = "checking" | "allowed" | "denied";

const CHECK_TIMEOUT_MS = 10000;

// /admin 아래 모든 페이지와 /office를 감싼다. 백엔드 /session이 허용할 때만 내용을 그린다.
// 기본은 관리자 전용이고, adminOnly={false}면 로그인이 허용된 3팀도 볼 수 있다.
// 확인 중이거나, 로그인하지 않았거나, 관리자가 아니거나, 백엔드가 실패·무응답이면 내용을 그리지 않는다.
export function AdminGuard({ children, adminOnly = true }: { children: React.ReactNode; adminOnly?: boolean }) {
  const [access, setAccess] = useState<AccessState>("checking");

  useEffect(() => {
    let active = true; // 화면을 벗어나 정리된 확인의 결과는 반영하지 않는다.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS); // 응답이 없으면 거부한다.

    async function checkAdmin() {
      let allowed = false;
      try {
        const response = await fetch(`${API_BASE_URL}/session`, {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        const session: Partial<SessionResponse> = response.ok ? await response.json() : {};
        allowed = session.authenticated === true && (!adminOnly || session.is_admin === true);
      } catch {
        allowed = false;
      } finally {
        clearTimeout(timer);
      }
      if (active) setAccess(allowed ? "allowed" : "denied");
    }
    void checkAdmin();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [adminOnly]);

  if (access === "allowed") return <>{children}</>;

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      {access === "checking" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {adminOnly ? "관리자 권한 확인 중..." : "로그인 확인 중..."}
        </p>
      ) : (
        <>
          <p role="alert" className="text-sm font-medium text-destructive">
            {adminOnly ? "관리자만 볼 수 있는 페이지입니다." : "3팀으로 로그인해야 들어갈 수 있습니다."}
          </p>
          <Button asChild variant="outline">
            <Link href={adminOnly ? "/" : "/login"}>{adminOnly ? "홈으로 가기" : "로그인하기"}</Link>
          </Button>
        </>
      )}
    </main>
  );
}
