import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import "./index.css";
import { Button } from "@/components/ui/button";
import { LoginForm } from "@/components/login-form";
import Chat from "./Chat";

type Page = "home" | "login";
type LoginErrorResponse = { detail?: string };
type LoginSuccessResponse = { authenticated?: boolean };

function getPageFromPath(pathname: string): Page {
  return pathname === "/login" ? "login" : "home";
}

function App() {
  const [page, setPage] = useState<Page>(() =>
    getPageFromPath(window.location.pathname)
  );
  const [query, setQuery] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    function handlePopState() {
      setPage(getPageFromPath(window.location.pathname));
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigate(nextPage: Page) {
    const nextPath = nextPage === "login" ? "/login" : "/";
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
    setPage(nextPage);
  }

  async function handleLogin(credentials: { email: string; password: string }) {
    setLoginError(null);
    setLoggingIn(true);

    try {
      const response = await fetch("http://127.0.0.1:8080/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      const payload: LoginSuccessResponse & LoginErrorResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok || payload.authenticated !== true) {
        setLoginError(payload.detail || "로그인에 실패했습니다.");
        return;
      }

      setLoggedIn(true);
    } catch {
      setLoginError("백엔드 로그인 서버에 연결할 수 없습니다.");
    } finally {
      setLoggingIn(false);
    }
  }

  if (loggedIn) {
    return (
      <main style={{ display: "flex", flexDirection: "column", height: "calc(100dvh - 16px)", maxWidth: 760, marginInline: "auto", paddingInline: 12, boxSizing: "border-box", fontFamily: "system-ui, sans-serif" }}>
        <h1>mycodevisor</h1>
        <Chat />
      </main>
    );
  }

  if (page === "login") {
    return (
      <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm md:max-w-4xl">
          <div className="mb-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate("home")}
            >
              <ArrowLeft />
              메인으로
            </Button>
          </div>
          <LoginForm
            onLogin={handleLogin}
            error={loginError}
            loading={loggingIn}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-svh flex-col bg-background px-6 py-5 text-foreground">
      <header className="flex items-center justify-end gap-3">
        <Button
          type="button"
          className="h-9 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700"
          onClick={() => navigate("login")}
        >
          log-in
        </Button>
        <div
          aria-label="사용자 프로필"
          className="flex size-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white select-none"
        >
          N
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center pt-10 pb-4">
        <section
          aria-label="배너 영역"
          className="relative mb-7 h-44 w-full max-w-md border border-neutral-500 bg-neutral-300"
        >
          <span
            aria-hidden="true"
            className="absolute right-3 bottom-3 size-7 rounded-full bg-white"
          />
        </section>

        <div className="mb-6 flex w-full max-w-2xl items-center gap-3 rounded-full border border-neutral-300 bg-background px-4 py-2 shadow-xs">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Mycodevisor 에게 물어보기"
            aria-label="Mycodevisor 에게 물어보기"
            className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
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

        <div className="mb-6 grid w-full grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_auto_1fr]">
          <section
            aria-label="좌측 영역"
            className="min-h-72 w-full border border-neutral-800 bg-background p-4"
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h1 style={{ margin: 0 }}>Quiz 01. 타이타닉호에 탄 승객은 총 몇 명인가요?</h1>

              <button
                type="button"
                style={{
                  background: "transparent",
                  border: "1px solid currentColor",
                  color: "inherit",
                  padding: "4px 8px",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                정답 확인
              </button>
            </div>
          </section>


          <div className="flex flex-col items-center">
            <section
              aria-label="추천 작업"
              className="mb-9 flex w-full flex-wrap items-center justify-center gap-4"
            >
              <button
                type="button"
                className="flex w-64 items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-left transition-colors hover:bg-neutral-200/70"
              >
                <span
                  aria-hidden="true"
                  className="size-8 shrink-0 rounded-full bg-blue-100"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-foreground">
                    AI 모드로 더 많은 작업 수행
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    생성, 요약, 계획
                  </span>
                </span>
              </button>

              <button
                type="button"
                className="flex w-64 items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-left transition-colors hover:bg-neutral-200/70"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600"
                >
                  <ImageIcon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-foreground">
                    이미지 만들기
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    재구성, 삽화 추가, 수정
                  </span>
                </span>
              </button>
            </section>

            <nav
              aria-label="바로가기"
              className="flex items-start justify-center gap-10"
            >
              <button
                type="button"
                onClick={() => navigate("login")}
                className="flex flex-col items-center gap-2 text-xs text-foreground hover:opacity-80"
              >
                <span
                  aria-hidden="true"
                  className="size-12 rounded-full bg-blue-100"
                />
                <span>로그인</span>
              </button>

              <button
                type="button"
                className="flex flex-col items-center gap-2 text-xs text-foreground hover:opacity-80"
              >
                <span
                  aria-hidden="true"
                  className="size-12 rounded-full bg-amber-100"
                />
                <span>웹 스토어</span>
              </button>

              <button
                type="button"
                className="flex flex-col items-center gap-2 text-xs text-foreground hover:opacity-80"
              >
                <span
                  aria-hidden="true"
                  className="size-12 rounded-full bg-neutral-100"
                />
                <span>바로가기 추가</span>
              </button>
            </nav>
          </div>

          <div className="hidden lg:block" aria-hidden="true" />
        </div>

        <aside className="mt-auto flex w-full max-w-2xl items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span
            aria-hidden="true"
            className="size-7 shrink-0 rounded-md bg-blue-100"
          />
          <p className="text-xs text-foreground/80">
            정리된 상태를 유지하고, 작업을 간소화하고, 브라우징 환경을 향상시키려면 확장 프로그램을 추가하세요.
          </p>
        </aside>
      </main>
    </div>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
