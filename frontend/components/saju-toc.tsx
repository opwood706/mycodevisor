"use client";

import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const SAJU_GROUPS = [
  {
    title: "사주 입력",
    sections: [{ id: "input", number: "01", label: "생년월일 입력" }],
  },
  {
    title: "사주 풀이",
    sections: [
      { id: "pillars", number: "02", label: "사주 네 기둥" },
      { id: "elements", number: "03", label: "오행 분포" },
      { id: "reading", number: "04", label: "성격과 기운 풀이" },
      { id: "lucky", number: "05", label: "행운의 색과 방향" },
    ],
  },
] as const;

export type SajuSection = (typeof SAJU_GROUPS)[number]["sections"][number];
export type SajuSectionId = SajuSection["id"];

export const SAJU_SECTIONS: readonly SajuSection[] = SAJU_GROUPS.flatMap((group): readonly SajuSection[] => group.sections);

type SajuTocProps = {
  open: boolean;
  activeId: SajuSectionId;
  onOpenChange: (open: boolean) => void;
  onSelect: (id: SajuSectionId) => void;
};

export function SajuToc({ open, activeId, onOpenChange, onSelect }: SajuTocProps) {
  const Icon = open ? X : Menu;

  return (
    <div className="mb-4">
      <div className="flex justify-end">
        <Button
          type="button"
          aria-expanded={open}
          aria-controls="saju-toc"
          onClick={() => onOpenChange(!open)}
          className="h-11 rounded-full bg-brand-navy px-5 font-bold text-white hover:bg-brand-indigo dark:bg-brand-indigo"
        >
          <Icon aria-hidden="true" />
          {open ? "목차 닫기" : "목차"}
        </Button>
      </div>

      <nav
        id="saju-toc"
        aria-label="사주 목차"
        hidden={!open}
        className="mt-3 rounded-3xl border bg-card p-4 shadow-lg shadow-brand-indigo/10"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {SAJU_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="px-2 text-sm font-bold">{group.title}</h2>
              <ul className="mt-2 flex flex-col">
                {group.sections.map(({ id, number, label }) => (
                  <li key={id}>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-current={id === activeId ? "true" : undefined}
                      onClick={() => onSelect(id)}
                      className="h-11 w-full justify-start gap-3 rounded-xl px-2 font-normal text-muted-foreground aria-[current]:bg-brand-ice aria-[current]:font-bold aria-[current]:text-brand-navy dark:aria-[current]:bg-brand-indigo dark:aria-[current]:text-white dark:aria-[current]:hover:bg-brand-indigo"
                    >
                      <span>{number}</span>
                      {label}
                    </Button>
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
