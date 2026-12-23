"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { officePath, useAppStore } from "@/lib/app-store";
import { finishGoogleLogin } from "@/lib/google-login";

export function GoogleLoginCallback() {
  const router = useRouter();
  const login = useAppStore((state) => state.login);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // 구글 코드는 한 번만 쓸 수 있으므로 개발 모드에서 effect가 두 번 실행돼도 한 번만 보낸다.
    if (started.current) return;
    started.current = true;

    finishGoogleLogin(new URLSearchParams(window.location.search)).then((outcome) => {
      if (outcome.error) {
        setError(outcome.error);
        return;
      }
      login(outcome.is_admin);
      router.replace(officePath(outcome.is_admin));
    });
  }, [login, router]);

  return (
    <Card className="w-full max-w-sm">
      <CardContent className="flex flex-col items-center gap-4 text-center">
        {error ? (
          <>
            <p role="alert" className="text-sm font-medium text-destructive">{error}</p>
            <Button asChild>
              <Link href="/login">로그인으로 돌아가기</Link>
            </Button>
          </>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">구글 로그인 확인 중...</p>
        )}
      </CardContent>
    </Card>
  );
}
