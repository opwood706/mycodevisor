"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { Check, Copy, FileText, Mail, Paperclip, X } from "lucide-react";
import logo from "@/public/brand-logo.png";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_BASE_URL } from "@/lib/api";
import {
  CONTACT_EMAIL,
  FILE_ACCEPT,
  IMAGE_ACCEPT,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  type ContactAttachment,
  type ContactMessage,
} from "@/lib/contact";

type SendState = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("파일을 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });
}

function errorDetail(body: unknown): string | null {
  return typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string" ? body.detail : null;
}

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

// 푸터의 이메일 아이콘: 메일 보내기 창을 열어 주소를 복사하거나 양식으로 바로 보낸다.
export function FooterEmail({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [replyEmail, setReplyEmail] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sendState, setSendState] = useState<SendState>({ kind: "idle" });
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const canSend = EMAIL_PATTERN.test(replyEmail.trim()) && message.trim().length > 0 && sendState.kind !== "sending";

  function reset() {
    setCopied(false);
    setReplyEmail("");
    setMessage("");
    setFiles([]);
    setFileError(null);
    setSendState({ kind: "idle" });
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = ""; // 같은 파일을 다시 고를 수 있게 비운다
    const next = [...files, ...picked];
    if (next.length > MAX_ATTACHMENTS) {
      setFileError(`첨부파일은 최대 ${MAX_ATTACHMENTS}개까지 가능합니다.`);
      return;
    }
    if (next.reduce((sum, file) => sum + file.size, 0) > MAX_ATTACHMENT_BYTES) {
      setFileError("첨부파일은 합계 3MB 이하만 보낼 수 있습니다.");
      return;
    }
    setFileError(null);
    setFiles(next);
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    setSendState({ kind: "sending" });
    try {
      const attachments: ContactAttachment[] = await Promise.all(
        files.map(async (file) => ({
          file_name: file.name,
          content_type: file.type || "application/octet-stream",
          data_base64: await readAsBase64(file),
        })),
      );
      const body: ContactMessage = { reply_email: replyEmail.trim(), message, attachments };
      const response = await fetch(`${API_BASE_URL}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const detail = errorDetail(await response.json().catch(() => null));
        setSendState({
          kind: "error",
          message:
            response.status === 503
              ? "지금은 메일을 보낼 수 없습니다. 위 주소를 복사해 본인 메일함에서 보내 주세요."
              : `메일을 보내지 못했습니다.${detail ? ` (${detail})` : ""}`,
        });
        return;
      }
      setSendState({ kind: "sent" });
      setReplyEmail("");
      setMessage("");
      setFiles([]);
    } catch {
      setSendState({ kind: "error", message: "백엔드 서버에 연결할 수 없습니다." });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger aria-label="이메일" title="이메일" className={`cursor-pointer ${className}`}>
        <Mail className="size-5" aria-hidden="true" />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] max-w-xl overflow-y-auto p-6">
        <DialogClose
          aria-label="닫기"
          className="absolute top-4 right-4 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" aria-hidden="true" />
        </DialogClose>

        <div className="flex items-center gap-3 pr-8">
          <Image src={logo} alt="" width={48} height={48} className="size-12 shrink-0" />
          <div>
            <DialogTitle className="text-lg font-bold">메일 보내기</DialogTitle>
            <DialogDescription className="mt-0.5 text-sm text-muted-foreground">
              아래에서 바로 보내거나, 본인 메일함에서 직접 발송하셔도 됩니다.
            </DialogDescription>
          </div>
        </div>

        <div className="mt-5 rounded-xl border bg-muted/40 p-4">
          <p className="text-xs text-muted-foreground">받는 사람 · 클릭하면 메일 주소가 복사됩니다</p>
          <button
            type="button"
            onClick={copyAddress}
            className="mt-2 flex cursor-pointer items-center gap-2 text-sm font-semibold underline underline-offset-4"
          >
            {CONTACT_EMAIL}
            {copied ? (
              <Check className="size-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
          </button>
          <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
            {copied
              ? "메일 주소를 복사했습니다."
              : "메일 주소를 복사해 본인 메일함에서 발송하셔도 됩니다. 아래 양식을 이용하면 Dowadream에게 바로 전송됩니다."}
          </p>
        </div>

        <form className="mt-5 grid gap-4" onSubmit={send}>
          <div className="grid gap-1.5">
            <Label htmlFor="contact-reply-email" className="text-xs text-muted-foreground">회신받을 이메일</Label>
            <Input
              id="contact-reply-email"
              type="email"
              required
              placeholder="you@example.com"
              value={replyEmail}
              onChange={(event) => setReplyEmail(event.target.value)}
              className="h-10"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="contact-message" className="text-xs text-muted-foreground">내용</Label>
            <textarea
              id="contact-message"
              required
              maxLength={5000}
              placeholder="전달할 내용을 입력하세요"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="min-h-40 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>

          <div>
            <p className="text-xs text-muted-foreground">
              첨부파일 (선택, 최대 {MAX_ATTACHMENTS}개) — 이미지 또는 PDF/TXT/DOC/HWP 첨부 가능 · 합계 3MB 이하
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={files.length >= MAX_ATTACHMENTS}
                onClick={() => imageInputRef.current?.click()}
              >
                <Paperclip aria-hidden="true" />
                이미지 선택
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={files.length >= MAX_ATTACHMENTS}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileText aria-hidden="true" />
                파일 선택
              </Button>
              <input ref={imageInputRef} type="file" accept={IMAGE_ACCEPT} multiple hidden onChange={addFiles} />
              <input ref={fileInputRef} type="file" accept={FILE_ACCEPT} multiple hidden onChange={addFiles} />
            </div>
            {files.length > 0 && (
              <ul className="mt-2 grid gap-1 text-xs">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded-md bg-muted px-2 py-1">
                    <span className="truncate">
                      {file.name} · {(file.size / 1024).toFixed(0)}KB
                    </span>
                    <button
                      type="button"
                      aria-label={`${file.name} 빼기`}
                      onClick={() => setFiles(files.filter((_, fileIndex) => fileIndex !== index))}
                      className="cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
                <li className="text-muted-foreground">합계 {(totalBytes / 1024).toFixed(0)}KB</li>
              </ul>
            )}
            {fileError && <p className="mt-2 text-xs text-red-600">{fileError}</p>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs" aria-live="polite">
              {sendState.kind === "sent" && <span className="text-emerald-700">메일을 보냈습니다. 고맙습니다!</span>}
              {sendState.kind === "error" && <span className="text-red-600">{sendState.message}</span>}
            </p>
            <Button type="submit" disabled={!canSend} className="ml-auto h-10 px-6 bg-emerald-700 text-white hover:bg-emerald-800">
              {sendState.kind === "sending" ? "보내는 중…" : "보내기"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
