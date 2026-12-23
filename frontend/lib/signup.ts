import { API_BASE_URL } from "@/lib/api";

// 백엔드 signup_schema(shared/auth)와 필드명이 같아야 한다.
type SignupCodeRequest = { email: string };
type SignupVerifyRequest = { email: string; code: string };
type SignupPasswordRequest = { password: string };
type SignupResponse = { message: string };
type ErrorResponse = { detail?: unknown };

// 성공하면 ok가 true이고, message에는 백엔드가 준 안내 또는 오류 문구가 들어 있다.
export type SignupOutcome = { ok: boolean; message: string };

export function requestSignupCode(body: SignupCodeRequest): Promise<SignupOutcome> {
  return postSignup("code", body);
}

export function verifySignupCode(body: SignupVerifyRequest): Promise<SignupOutcome> {
  return postSignup("verify", body);
}

export function saveSignupPassword(body: SignupPasswordRequest): Promise<SignupOutcome> {
  return postSignup("password", body);
}

async function postSignup(
  path: "code" | "verify" | "password",
  body: SignupCodeRequest | SignupVerifyRequest | SignupPasswordRequest,
): Promise<SignupOutcome> {
  try {
    const response = await fetch(`${API_BASE_URL}/signup/${path}`, {
      method: "POST",
      credentials: "include", // 번호 확인 뒤 받은 HttpOnly 쿠키를 비밀번호 설정 때 함께 보낸다.
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload: Partial<SignupResponse> & ErrorResponse = await response.json().catch(() => ({}));
    if (!response.ok || !payload.message) {
      const detail = typeof payload.detail === "string" ? payload.detail : "";
      return { ok: false, message: detail || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요." };
    }
    return { ok: true, message: payload.message };
  } catch {
    return { ok: false, message: "백엔드 서버에 연결할 수 없습니다." };
  }
}
