"use client";

import { useEffect, useState } from "react";
import { fetchShortcuts } from "@/lib/shortcuts";

// 빈 페이지의 제목으로 바로가기 이름을 보여준다.
export function ShortcutTitle({ id }: { id: string }) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchShortcuts().then(
      (shortcuts) => {
        if (!active) return;
        const shortcut = shortcuts.find((item) => item.id === id);
        if (shortcut) setName(shortcut.name);
        else setError("페이지를 찾을 수 없습니다.");
      },
      (loadError: Error) => {
        if (active) setError(loadError.message);
      }
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (error) return <p role="alert" className="text-sm font-medium text-destructive">{error}</p>;
  return <h1 className="text-2xl font-bold break-words">{name}</h1>;
}
