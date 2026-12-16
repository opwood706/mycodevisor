"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { TITANIC_SECTIONS, TitanicToc } from "@/components/titanic-toc";
import type { TitanicSectionId } from "@/components/titanic-toc";

type TitanicViewProps = {
  title: ReactNode;
  steps: ReactNode;
  features: ReactNode;
  algorithms: ReactNode;
  prediction: ReactNode;
};

// 01은 전체 화면, 나머지는 고른 기능만 보여준다. 입력값이 유지되도록 지우지 않고 숨긴다.
export function TitanicView({ title, steps, features, algorithms, prediction }: TitanicViewProps) {
  const [activeId, setActiveId] = useState<TitanicSectionId>("explore");
  const exploring = activeId === "explore";
  const section = TITANIC_SECTIONS.find(({ id }) => id === activeId);

  return (
    <>
      <header className="flex items-start justify-between border-b border-neutral-200 pb-3">
        {title}
        <TitanicToc activeId={activeId} onSelect={setActiveId} />
      </header>

      {!exploring && (
        <h2 className="mt-4 text-base font-bold">
          {section?.number} {section?.label}
        </h2>
      )}

      <div hidden={!exploring}>{steps}</div>
      <div hidden={activeId !== "preprocess"}>{features}</div>
      <div hidden={activeId === "preprocess"} className={`mt-4 grid gap-4 ${exploring ? "sm:grid-cols-2" : ""}`}>
        <div hidden={!exploring && activeId !== "learning"} className="grid">
          {algorithms}
        </div>
        <div hidden={!exploring && activeId !== "prediction"} className="grid">
          {prediction}
        </div>
      </div>
    </>
  );
}
