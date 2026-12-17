import { API_BASE_URL } from "@/lib/api";

// 백엔드 Shortcut 모델과 같아야 한다. url이 null이면 빈 페이지로 연결한다.
export type Shortcut = { id: string; name: string; url: string | null };
type ShortcutList = { shortcuts: Shortcut[] };

// 실패하면 화면에 보여줄 문구를 담은 Error를 던진다.
async function requestShortcuts<T>(path: string, init: RequestInit, fallbackError: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/shortcuts${path}`, { credentials: "include", ...init });
  } catch {
    throw new Error("백엔드 서버에 연결할 수 없습니다.");
  }
  if (!response.ok) {
    const { detail }: { detail?: unknown } = await response.json().catch(() => ({}));
    throw new Error(typeof detail === "string" ? detail : fallbackError);
  }
  return response.json();
}

export async function fetchShortcuts(): Promise<Shortcut[]> {
  const { shortcuts } = await requestShortcuts<ShortcutList>("", {}, "바로가기를 불러오지 못했습니다.");
  return shortcuts;
}

// id가 없으면 새로 추가하고, 있으면 그 바로가기를 수정한다.
export function saveShortcut(id: string | undefined, name: string, url: string): Promise<Shortcut> {
  return requestShortcuts<Shortcut>(
    id ? `/${id}` : "",
    {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url: url || null }),
    },
    "바로가기를 저장하지 못했습니다."
  );
}

export function deleteShortcut(id: string): Promise<Shortcut> {
  return requestShortcuts<Shortcut>(`/${id}`, { method: "DELETE" }, "바로가기를 삭제하지 못했습니다.");
}
