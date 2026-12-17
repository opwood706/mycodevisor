"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EllipsisVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { ShortcutDialog, type ShortcutAction } from "@/components/shortcut-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAppStore } from "@/lib/app-store";
import { fetchShortcuts, type Shortcut } from "@/lib/shortcuts";

const TILE_CLASS =
  "flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-950 dark:bg-blue-950 dark:text-blue-100";

// 사용자가 추가한 바로가기와 추가 버튼
export function HomeShortcuts({ itemClassName }: { itemClassName: string }) {
  const loggedIn = useAppStore((state) => state.loggedIn);
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<ShortcutAction | null>(null);

  useEffect(() => {
    if (!loggedIn) return;
    let active = true;
    fetchShortcuts().then(
      (loaded) => {
        if (!active) return;
        setShortcuts(loaded);
        setError(null);
      },
      (loadError: Error) => {
        if (active) setError(loadError.message);
      }
    );
    return () => {
      active = false;
    };
  }, [loggedIn]);

  function handleSaved(saved: Shortcut) {
    setShortcuts((current) =>
      current.some(({ id }) => id === saved.id)
        ? current.map((shortcut) => (shortcut.id === saved.id ? saved : shortcut))
        : [...current, saved]
    );
  }

  return (
    <>
      {loggedIn &&
        shortcuts.map((shortcut) => (
          <div key={shortcut.id} className="relative shrink-0">
            <ShortcutLink shortcut={shortcut} className={itemClassName} />
            <ShortcutMenu
              name={shortcut.name}
              onEdit={() => setAction({ type: "edit", shortcut })}
              onDelete={() => setAction({ type: "delete", shortcut })}
            />
          </div>
        ))}

      <button type="button" className={itemClassName} onClick={() => setAction({ type: "add" })}>
        <span aria-hidden="true" className={TILE_CLASS}>
          <Plus className="size-5" strokeWidth={2.5} />
        </span>
        <span>바로가기 추가</span>
      </button>

      {loggedIn && error && (
        <p role="alert" className="basis-full text-center text-sm font-medium text-destructive">{error}</p>
      )}

      <ShortcutDialog
        action={action}
        onClose={() => setAction(null)}
        onSaved={handleSaved}
        onDeleted={(deletedId) => setShortcuts((current) => current.filter(({ id }) => id !== deletedId))}
      />
    </>
  );
}

function ShortcutLink({ shortcut: { id, name, url }, className }: { shortcut: Shortcut; className: string }) {
  const content = (
    <>
      <span aria-hidden="true" className={`${TILE_CLASS} text-lg font-bold`}>
        {Array.from(name)[0].toUpperCase()}
      </span>
      <span className="max-w-20 truncate">{name}</span>
    </>
  );
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" title={name} className={className}>
      {content}
    </a>
  ) : (
    <Link href={`/shortcuts/${id}`} title={name} className={className}>
      {content}
    </Link>
  );
}

type ShortcutMenuProps = { name: string; onEdit: () => void; onDelete: () => void };

function ShortcutMenu({ name, onEdit, onDelete }: ShortcutMenuProps) {
  return (
    <Popover>
      <div className="absolute -top-2 left-[calc(50%+1rem)]">
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={`${name} 메뉴`}
            className="size-6 rounded-full bg-card p-0 dark:bg-card"
          >
            <EllipsisVertical className="size-3.5" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
      </div>
      <PopoverContent align="start" aria-label={`${name} 메뉴`} className="w-28 p-1">
        <PopoverClose asChild>
          <Button type="button" variant="ghost" onClick={onEdit} className="w-full justify-start font-normal">
            <Pencil aria-hidden="true" />
            수정
          </Button>
        </PopoverClose>
        <PopoverClose asChild>
          <Button
            type="button"
            variant="ghost"
            onClick={onDelete}
            className="w-full justify-start font-normal text-destructive hover:text-destructive"
          >
            <Trash2 aria-hidden="true" />
            삭제
          </Button>
        </PopoverClose>
      </PopoverContent>
    </Popover>
  );
}
