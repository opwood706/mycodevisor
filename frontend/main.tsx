import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Bot, ChevronRight, CodeXml, Globe, House, Image as ImageIcon, Sparkles } from "lucide-react";
import { FaAws, FaYoutube } from "react-icons/fa";
import { RiClaudeFill, RiGeminiFill, RiGrokAiFill, RiOpenaiFill } from "react-icons/ri";
import {
  SiCloudflare,
  SiDocker,
  SiGithub,
  SiHuggingface,
  SiKubernetes,
  SiNeon,
  SiOllama,
  SiVercel,
  SiX,
} from "react-icons/si";
import "./index.css";
import { Button } from "@/components/ui/button";
import { LoginForm } from "@/components/login-form";
import Titanic from "./Titanic";
import Chat from "./Chat";

type Page = "home" | "login" | "titanic" | "saju" | "chat";
type LoginErrorResponse = { detail?: string };
type LoginSuccessResponse = { authenticated?: boolean };

const REMOTE_LINKS = [
  {
    label: "유튜브",
    href: "https://www.youtube.com/channel/UCCNiLhEU9knClOQhV4C1gSQ",
    Icon: FaYoutube,
  },
  {
    label: "나좀도와 사이트",
    href: "https://www.najomdowa.com/",
    Icon: Globe,
  },
  {
    label: "X",
    href: "https://x.com/opwood98",
    Icon: SiX,
  },
] as const;

const AI_TOOL_LINKS = [
  { label: "ChatGPT", href: "https://chatgpt.com/", Icon: RiOpenaiFill, color: "text-black" },
  { label: "Claude", href: "https://claude.ai/", Icon: RiClaudeFill, color: "text-[#D97757]" },
  { label: "Gemini", href: "https://gemini.google.com/", Icon: RiGeminiFill, color: "text-[#4285F4]" },
  { label: "Grok", href: "https://grok.com/", Icon: RiGrokAiFill, color: "text-black" },
  { label: "Hugging Face", href: "https://huggingface.co/", Icon: SiHuggingface, color: "text-[#FFB000]" },
  { label: "Higgsfield", href: "https://higgsfield.ai/", Icon: Sparkles, color: "text-lime-500" },
  { label: "Ollama", href: "https://ollama.com/", Icon: SiOllama, color: "text-black" },
] as const;

const DEV_TOOL_LINKS = [
  { label: "GitHub", href: "https://github.com/", Icon: SiGithub, color: "text-black" },
  { label: "Cloudflare", href: "https://www.cloudflare.com/", Icon: SiCloudflare, color: "text-[#F38020]" },
  { label: "Vercel", href: "https://vercel.com/", Icon: SiVercel, color: "text-black" },
  { label: "Neon", href: "https://neon.com/", Icon: SiNeon, color: "text-[#00E599]" },
  { label: "Docker", href: "https://www.docker.com/", Icon: SiDocker, color: "text-[#2496ED]" },
  { label: "Kubernetes", href: "https://kubernetes.io/", Icon: SiKubernetes, color: "text-[#326CE5]" },
  { label: "AWS", href: "https://aws.amazon.com/", Icon: FaAws, color: "text-black" },
] as const;

const REMOTE_MENUS = [
  { label: "AI 도구", Icon: Bot, links: AI_TOOL_LINKS },
  { label: "개발 도구", Icon: CodeXml, links: DEV_TOOL_LINKS },
] as const;

const PAGE_PATHS: Record<Page, string> = {
  home: "/",
  login: "/login",
  titanic: "/titanic",
  saju: "/saju",
  chat: "/chat",
};

function getPageFromPath(pathname: string): Page {
  if (pathname === "/login") return "login";
  if (pathname === "/titanic") return "titanic";
  if (pathname === "/saju") return "saju";
  if (pathname === "/chat") return "chat";
  return "home";
}

function App() {
  const [page, setPage] = useState<Page>(() =>
    getPageFromPath(window.location.pathname)
  );
  const [query, setQuery] = useState("");
  const [chatQuestion, setChatQuestion] = useState("");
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
    const nextPath = PAGE_PATHS[nextPage];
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
      navigate("home");
    } catch {
      setLoginError("백엔드 로그인 서버에 연결할 수 없습니다.");
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    setLoggedIn(false);
    setQuery("");
    setChatQuestion("");
    navigate("home");
  }

  let content: React.ReactNode;

  if (page === "login") {
    content = (
      <div className="bg-muted flex min-h-svh flex-col items-center justify-center py-6 pl-22 pr-6 md:py-10 md:pl-24 md:pr-10">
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
  } else if (page === "chat") {
    content = (
      <main style={{ display: "flex", flexDirection: "column", height: "100dvh", maxWidth: 760, marginInline: "auto", paddingTop: 76, paddingBottom: 8, paddingLeft: 84, paddingRight: 12, boxSizing: "border-box", fontFamily: "system-ui, sans-serif" }}>
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("home")}
          >
            <House />
            홈
          </Button>
        </div>
        <h1>mycodevisor</h1>
        <Chat key={chatQuestion} initialQuestion={chatQuestion} />
      </main>
    );
  } else if (page === "titanic") {
    content = (
      <div className="min-h-svh bg-background pt-19 pb-5 pl-22 pr-6">
        <Titanic />
      </div>
    );
  } else if (page === "saju") {
    content = <div className="min-h-svh bg-background" />; // 사주풀이 빈 페이지
  } else {
    content = (
      <div className="flex min-h-svh flex-col bg-background pt-19 pb-5 pl-22 pr-6 text-foreground">
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center pt-10 pb-4">
          <section
            aria-label="배너 영역"
            className="mb-7 w-full max-w-2xl overflow-hidden rounded-2xl"
          >
            <img
              src="/najomdowa-banner.png"
              alt="Najomdowa - 나의 AI 비서"
              className="block aspect-[4/1] w-full object-cover"
            />
          </section>

          {loggedIn && (
            <div className="mb-6 flex w-full max-w-2xl items-center gap-3 rounded-full border border-neutral-300 bg-background px-4 py-2 shadow-xs">
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                  const text = query.trim();
                  if (!text) return;
                  setChatQuestion(text);
                  setQuery("");
                  navigate("chat");
                }}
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
          )}

          <div className="mb-6 flex flex-col items-center">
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
                onClick={() => navigate("titanic")}
                aria-label="타이타닉 페이지로 이동"
                className="flex cursor-pointer flex-col items-center gap-2 text-xs text-foreground hover:opacity-80"
              >
                <img
                  src="/titanic.jpg"
                  alt="TITANIC"
                  className="size-12 rounded-full border border-border bg-white object-contain p-0.5"
                />
                <span>타이타닉</span>
              </button>

              <button
                type="button"
                onClick={() => navigate("saju")}
                aria-label="사주풀이 페이지로 이동"
                className="flex cursor-pointer flex-col items-center gap-2 text-xs text-foreground hover:opacity-80"
              >
                <img
                  src="/saju.png"
                  alt="현대사주"
                  className="size-12 rounded-full border border-border bg-white object-contain p-0.5"
                />
                <span>사주풀이</span>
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

  return (
    <>
      {page !== "login" && (
      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-end gap-3 bg-background py-5 pl-22 pr-6">
        {page !== "home" && (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-md px-4 text-sm font-medium"
            onClick={() => navigate("home")}
          >
            Home
          </Button>
        )}
        {!loggedIn && (
          <Button
            type="button"
            className="h-9 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700"
            onClick={() => navigate("login")}
          >
            log-in
          </Button>
        )}
        {loggedIn && (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-md px-4 text-sm font-medium"
            onClick={handleLogout}
          >
            log-out
          </Button>
        )}
        <div
          aria-label="사용자 프로필"
          className="flex size-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white select-none"
        >
          N
        </div>
      </header>
      )}
      <aside
        aria-label="리모컨"
        className="fixed inset-y-3 left-3 z-50 flex w-14 flex-col items-center rounded-[28px] border border-neutral-200 bg-white py-3 shadow-sm"
      >
        <nav aria-label="리모컨 링크" className="flex flex-col items-center gap-2">
          {REMOTE_LINKS.map(({ label, href, Icon }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              title={label}
              className="flex size-10 items-center justify-center rounded-2xl text-slate-600 transition-colors hover:bg-neutral-100 hover:text-foreground"
            >
              <Icon className="size-5" aria-hidden="true" />
            </a>
          ))}

          {REMOTE_MENUS.map(({ label: menuLabel, Icon: MenuIcon, links }) => (
          <div key={menuLabel} className="group relative">
            <button
              type="button"
              aria-label={menuLabel}
              aria-haspopup="true"
              className="flex size-10 items-center justify-center rounded-2xl text-slate-600 transition-colors hover:bg-neutral-100 hover:text-foreground group-focus-within:bg-neutral-100 group-hover:bg-neutral-100"
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </button>

            <div className="invisible absolute top-0 left-full pl-3 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="w-52 rounded-2xl border border-neutral-200 bg-white p-2 shadow-lg">
                <p className="px-3 pt-1 pb-2 text-xs font-semibold text-muted-foreground">
                  {menuLabel}
                </p>
                <ul className="flex flex-col">
                  {links.map(({ label, href, Icon, color }) => (
                    <li key={href}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-foreground transition-colors hover:bg-neutral-100"
                      >
                        <Icon className={`size-5 shrink-0 ${color}`} aria-hidden="true" />
                        <span>{label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          ))}
        </nav>
      </aside>
      {content}
    </>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
