import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Home, Search, User } from "lucide-react";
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
  const [searchQuery, setSearchQuery] = useState("");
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
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-6 py-5">
        <header className="flex items-center justify-between gap-4 py-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="홈"
            onClick={() => navigate("home")}
          >
            <Home className="size-6" />코드바이저
          </Button>

          <div className="relative flex-1 max-w-2xl">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="search"
              aria-label="search"
              className="h-10 w-full rounded-full border border-foreground/40 bg-background pl-10 pr-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          <div className="flex items-center gap-3">
            <User className="size-6 text-foreground" aria-hidden="true" />
            <Button
              type="button"
              variant="outline"
              className="rounded-lg border-foreground/40 px-4 shadow-xs"
              onClick={() => navigate("login")}
            >
              로그인
            </Button>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-5">
          <section
            aria-label="배너 영역"
            className="relative h-32 w-full overflow-hidden rounded-xs border border-foreground/40 bg-card md:h-40"
          >
            <svg
              aria-hidden="true"
              className="h-full w-full text-foreground/30"
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              <line
                x1="0"
                y1="0"
                x2="100"
                y2="100"
                stroke="currentColor"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="100"
                y1="0"
                x2="0"
                y2="100"
                stroke="currentColor"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </section>

          <div className="grid flex-1 grid-cols-1 gap-5 md:grid-cols-[2fr_1fr]">
            <section
              aria-label="콘텐츠 영역"
              className="min-h-80 rounded-xs border border-foreground/40 bg-card p-6"
            />
            <fieldset className="min-h-80 min-w-0 rounded-xs border border-foreground/40 bg-card px-5 pb-6 pt-3">
              <legend className="px-1.5 text-sm font-medium text-foreground">
                Group Name
              </legend>
            </fieldset>
          </div>
        </main>
      </div>
    </div>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
