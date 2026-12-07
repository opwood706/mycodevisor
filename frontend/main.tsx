import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { LoginForm } from "@/components/login-form";
import Chat from "./Chat";

type LoginErrorResponse = { detail?: string };
type LoginSuccessResponse = { authenticated?: boolean };

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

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

  if (!loggedIn) {
    return (
      <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm md:max-w-4xl">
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
    <main style={{ display: "flex", flexDirection: "column", height: "calc(100dvh - 16px)", maxWidth: 760, marginInline: "auto", paddingInline: 12, boxSizing: "border-box", fontFamily: "system-ui, sans-serif" }}>
      <h1>내비서</h1>
      <Chat />
    </main>
  );
}

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
