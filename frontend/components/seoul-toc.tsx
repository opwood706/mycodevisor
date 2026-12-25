"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSeoulStore } from "@/lib/seoul-store";

type SeoulTocSection = {
  id: string;
  number: string;
  label: string;
};

type SeoulTocGroup = {
  title: string;
  sections: readonly SeoulTocSection[];
};

type SeoulTocProps = {
  groups: readonly SeoulTocGroup[];
};

export function SeoulToc({ groups }: SeoulTocProps) {
  const [open, setOpen] = useState(false);
  const selectedSectionId = useSeoulStore((state) => state.selectedSectionId);
  const selectSection = useSeoulStore((state) => state.selectSection);
  const Icon = open ? X : Menu;

  return (
    <div className="mt-3">
      <div className="flex justify-end">
        <Button
          type="button"
          aria-expanded={open}
          aria-controls="seoul-toc"
          onClick={() => setOpen(!open)}
          className="h-11 rounded-full bg-brand-navy px-5 font-bold text-white hover:bg-brand-indigo dark:bg-brand-indigo"
        >
          <Icon aria-hidden="true" />
          {open ? "목차 닫기" : "목차 보기"}
        </Button>
      </div>

      <nav
        id="seoul-toc"
        aria-label="서울 CCTV 목차"
        hidden={!open}
        className="mt-3 rounded-3xl border bg-card p-4 shadow-lg shadow-brand-indigo/10"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {groups.map((group) => (
            <div key={group.title}>
              <h2 className="px-2 text-sm font-bold">{group.title}</h2>
              <ul className="mt-2 flex flex-col">
                {group.sections.map(({ id, number, label }) => (
                  <li key={id}>
                    <button
                      type="button"
                      aria-current={id === selectedSectionId ? "true" : undefined}
                      onClick={() => {
                        selectSection(id);
                        setOpen(false);
                        // 클릭으로 바뀐 섹션이 화면에 그려진 다음 프레임에 그 위치로 이동한다.
                        requestAnimationFrame(() => {
                          document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                        });
                      }}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground aria-[current]:bg-brand-ice aria-[current]:font-bold aria-[current]:text-brand-navy dark:aria-[current]:bg-brand-indigo dark:aria-[current]:text-white"
                    >
                      <span>{number}</span>
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}
