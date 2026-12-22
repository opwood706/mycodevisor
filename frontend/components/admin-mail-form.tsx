"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { BookUser, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_BASE_URL } from "@/lib/api";
import type { SendEmailRequest, SendEmailResponse } from "@/lib/contact";

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; to: string }
  | { kind: "error"; message: string; needsLogin: boolean };

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function errorDetail(body: unknown): string | null {
  return typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string" ? body.detail : null;
}

// 메일관리 페이지의 메일 작성 양식. 보내기를 누르면 백엔드 /send-email로 보낸다.
export function AdminMailForm() {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<SendState>({ kind: "idle" });

  const canSend =
    EMAIL_PATTERN.test(to.trim()) && subject.trim().length > 0 && message.trim().length > 0 && state.kind !== "sending";

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    const body: SendEmailRequest = { to: to.trim(), subject: subject.trim(), message };
    setState({ kind: "sending" });
    try {
      const response = await fetch(`${API_BASE_URL}/send-email`, {
        method: "POST",
        credentials: "include", // 로그인한 사용자만 보낼 수 있어 세션 쿠키를 함께 보낸다
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const detail = errorDetail(await response.json().catch(() => null));
        setState({
          kind: "error",
          needsLogin: response.status === 401,
          message: detail ?? (response.status === 422 ? "입력값을 확인해 주세요." : "메일을 보내지 못했습니다."),
        });
        return;
      }
      const result = (await response.json()) as SendEmailResponse;
      if (!result.sent) {
        setState({ kind: "error", needsLogin: false, message: "메일을 보내지 못했습니다." });
        return;
      }
      setState({ kind: "sent", to: body.to });
      setSubject("");
      setMessage("");
    } catch {
      setState({ kind: "error", needsLogin: false, message: "백엔드 서버에 연결할 수 없습니다." });
    }
  }

  return (
    <form onSubmit={send} className="mt-6 grid max-w-2xl gap-4 rounded-xl border p-5">
      <div className="flex items-center gap-2">
        <h2 className="font-bold">메일 쓰기</h2>
        <Button asChild variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs">
          <Link href="/admin/mail/address-book">
            <BookUser className="size-3.5" aria-hidden="true" />
            주소록
          </Link>
        </Button>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="admin-mail-to">받는 사람</Label>
        <Input
          id="admin-mail-to"
          type="email"
          required
          placeholder="someone@example.com"
          value={to}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="admin-mail-subject">제목</Label>
        <Input
          id="admin-mail-subject"
          required
          maxLength={200}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="admin-mail-message">내용</Label>
        <textarea
          id="admin-mail-message"
          required
          maxLength={10000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="min-h-48 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs" aria-live="polite">
          {state.kind === "sent" && <span className="text-emerald-700">{state.to}에게 메일을 보냈습니다.</span>}
          {state.kind === "error" && (
            <span className="text-red-600">
              {state.message}
              {state.needsLogin && (
                <>
                  {" "}
                  <Link href="/login" className="underline underline-offset-2">로그인하기</Link>
                </>
              )}
            </span>
          )}
        </p>
        <Button type="submit" disabled={!canSend} className="ml-auto bg-emerald-700 text-white hover:bg-emerald-800">
          <Send aria-hidden="true" />
          {state.kind === "sending" ? "보내는 중…" : "보내기"}
        </Button>
      </div>
    </form>
  );
}
