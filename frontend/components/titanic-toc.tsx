"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type TitanicSectionId = "explore" | "preprocess" | "result" | "learning" | "prediction";

type TitanicSection = { id: TitanicSectionId; number: string; label: string; disabled?: boolean };

const TITANIC_GROUPS: { title: string; sections: TitanicSection[] }[] = [
  {
    title: "데이터 준비",
    sections: [
      { id: "explore", number: "01", label: "데이터 탐색" },
      { id: "preprocess", number: "02", label: "데이터 진단 및 전처리" },
      // 전처리 적용 기능이 아직 없어 선택할 수 없다.
      { id: "result", number: "03", label: "전처리 결과 (적용 후)", disabled: true },
    ],
  },
  {
    title: "모델 학습과 예측",
    sections: [
      { id: "learning", number: "04", label: "모델 학습" },
      { id: "prediction", number: "05", label: "생존 예측" },
    ],
  },
];

export const TITANIC_SECTIONS = TITANIC_GROUPS.flatMap((group) => group.sections);

type TitanicTocProps = {
  activeId: TitanicSectionId;
  onSelect: (id: TitanicSectionId) => void;
};

export function TitanicToc({ activeId, onSelect }: TitanicTocProps) {
  const [open, setOpen] = useState(false);
  const Icon = open ? X : Menu;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Badge asChild className="h-11 cursor-pointer text-sm [&>svg]:size-4! rounded-full bg-brand-navy px-5 font-bold text-white hover:bg-brand-indigo dark:bg-brand-indigo">
          <button type="button">
            <Icon aria-hidden="true" />
            {open ? "목차 닫기" : "목차"}
          </button>
        </Badge>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="타이타닉 목차"
        className="w-[min(40rem,calc(100vw-3rem))] rounded-2xl p-4"
      >
        <nav aria-label="타이타닉 목차" className="grid gap-4 sm:grid-cols-2">
          {TITANIC_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="px-2 text-sm font-bold">{group.title}</h2>
              <ul className="mt-2 flex flex-col">
                {group.sections.map(({ id, number, label, disabled }) => (
                  <li key={id}>
                    <PopoverClose asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={disabled}
                        aria-current={id === activeId ? "true" : undefined}
                        onClick={() => onSelect(id)}
                        className="h-11 w-full justify-start gap-3 rounded-xl px-2 font-normal text-muted-foreground aria-[current]:bg-brand-ice aria-[current]:font-bold aria-[current]:text-brand-navy dark:aria-[current]:bg-brand-indigo dark:aria-[current]:text-white"
                      >
                        <span>{number}</span>
                        {label}
                      </Button>
                    </PopoverClose>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
