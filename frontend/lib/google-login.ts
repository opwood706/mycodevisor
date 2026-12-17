import { API_BASE_URL } from "@/lib/api";

const STATE_KEY = "google_login_state";
const CONNECTION_ERROR = "백엔드 로그인 서버에 연결할 수 없습니다.";

type ErrorResponse = { detail?: string };
type GoogleLoginStart = { authorization_url: string; state: string };
type GoogleLoginResult = {
  authenticated: boolean;
  user: { id: string; email: string };
};

// 두 함수 모두 실패하면 오류 문구를, 성공하면 null을 돌려준다.

export async function startGoogleLogin(): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/login/google/start`, { method: "POST" });
    const payload: Partial<GoogleLoginStart> & ErrorResponse = await response.json().catch(() => ({}));
    if (!response.ok || !payload.authorization_url || !payload.state) {
      return payload.detail || "구글 로그인을 시작하지 못했습니다.";
    }
    sessionStorage.setItem(STATE_KEY, payload.state);
    window.location.assign(payload.authorization_url);
    return null;
  } catch {
    return CONNECTION_ERROR;
  }
}

export async function finishGoogleLogin(params: URLSearchParams): Promise<string | null> {
  // 이 브라우저에서 시작한 로그인인지 확인한다.
  const expectedState = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (!expectedState || params.get("state") !== expectedState) {
    return "로그인 요청을 확인할 수 없습니다. 다시 시도해 주세요.";
  }
  const code = params.get("code");
  if (!code) return "구글 로그인이 취소되었거나 거부되었습니다.";

  try {
    const response = await fetch(`${API_BASE_URL}/login/google`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const payload: Partial<GoogleLoginResult> & ErrorResponse = await response.json().catch(() => ({}));
    if (!response.ok || payload.authenticated !== true) {
      return payload.detail || "구글 로그인에 실패했습니다.";
    }
    return null;
  } catch {
    return CONNECTION_ERROR;
  }
}
