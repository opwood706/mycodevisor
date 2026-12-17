"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/app-store";
import { deleteShortcut, saveShortcut, type Shortcut } from "@/lib/shortcuts";

const FIELD_CLASS =
  "mt-2 h-9 rounded-b-none border-0 border-b-2 border-neutral-500 bg-neutral-200 focus-visible:border-blue-600 focus-visible:ring-0 dark:bg-neutral-200 dark:focus-visible:border-blue-400";
const ACTION_CLASS = "h-9 rounded-full px-5";
const PRIMARY_CLASS = `${ACTION_CLASS} bg-blue-600 text-white hover:bg-blue-700`;

export type ShortcutAction =
  | { type: "add" }
  | { type: "edit"; shortcut: Shortcut }
  | { type: "delete"; shortcut: Shortcut };

type ShortcutDialogProps = {
  action: ShortcutAction | null;
  onClose: () => void;
  onSaved: (shortcut: Shortcut) => void;
  onDeleted: (id: string) => void;
};

const TITLES = { add: "바로가기 추가", edit: "바로가기 수정", delete: "바로가기 삭제" };

export function ShortcutDialog({ action, onClose, onSaved, onDeleted }: ShortcutDialogProps) {
  const loggedIn = useAppStore((state) => state.loggedIn);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setError(null);
    onClose();
  }

  async function run(request: () => Promise<void>) {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await request();
      close();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "요청을 처리하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  const cancelButton = (
    <DialogClose asChild>
      <Button type="button" variant="outline" disabled={pending} className={ACTION_CLASS}>취소</Button>
    </DialogClose>
  );
  const errorMessage = error && (
    <p role="alert" className="mt-3 text-sm font-medium text-destructive">{error}</p>
  );

  return (
    <Dialog open={action !== null} onOpenChange={(open) => !open && !pending && close()}>
      {action && (
        <DialogContent>
          <DialogTitle>{TITLES[action.type]}</DialogTitle>
          {!loggedIn ? (
            <>
              <DialogDescription className="mt-4">바로가기를 추가하려면 로그인이 필요합니다.</DialogDescription>
              <div className="mt-6 flex justify-end gap-2">
                {cancelButton}
                <Button asChild className={PRIMARY_CLASS}>
                  <Link href="/login">로그인</Link>
                </Button>
              </div>
            </>
          ) : action.type === "delete" ? (
            <>
              <DialogDescription className="mt-4 break-words">
                &lsquo;{action.shortcut.name}&rsquo; 바로가기를 삭제할까요? 삭제하면 되돌릴 수 없습니다.
              </DialogDescription>
              {errorMessage}
              <div className="mt-6 flex justify-end gap-2">
                {cancelButton}
                <Button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(async () => onDeleted((await deleteShortcut(action.shortcut.id)).id))
                  }
                  className={`${ACTION_CLASS} bg-red-600 text-white hover:bg-red-700`}
                >
                  {pending ? "삭제 중..." : "삭제"}
                </Button>
              </div>
            </>
          ) : (
            <ShortcutForm
              shortcut={action.type === "edit" ? action.shortcut : undefined}
              pending={pending}
              errorMessage={errorMessage}
              cancelButton={cancelButton}
              onSubmit={(id, name, url) => run(async () => onSaved(await saveShortcut(id, name, url)))}
            />
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

type ShortcutFormProps = {
  shortcut?: Shortcut;
  pending: boolean;
  errorMessage: ReactNode;
  cancelButton: ReactNode;
  onSubmit: (id: string | undefined, name: string, url: string) => void;
};

function ShortcutForm({ shortcut, pending, errorMessage, cancelButton, onSubmit }: ShortcutFormProps) {
  const [name, setName] = useState(shortcut?.name ?? "");
  const [url, setUrl] = useState(shortcut?.url ?? "");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim()) onSubmit(shortcut?.id, name.trim(), url.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5">
      <Label htmlFor="shortcut-name" className="text-xs">이름</Label>
      <Input
        id="shortcut-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={30}
        autoComplete="off"
        className={FIELD_CLASS}
      />
      <Label htmlFor="shortcut-url" className="mt-5 text-xs">URL</Label>
      <Input
        id="shortcut-url"
        inputMode="url"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        maxLength={2000}
        autoComplete="off"
        className={FIELD_CLASS}
      />
      <DialogDescription className="mt-2 text-xs">URL을 비워 두면 빈 페이지로 연결됩니다.</DialogDescription>
      {errorMessage}
      <div className="mt-6 flex justify-end gap-2">
        {cancelButton}
        <Button type="submit" disabled={pending || !name.trim()} className={PRIMARY_CLASS}>
          {pending ? "저장 중..." : "완료"}
        </Button>
      </div>
    </form>
  );
}
