"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { TITANIC_SECTIONS, TitanicToc } from "@/components/titanic-toc";
import type { TitanicSectionId } from "@/components/titanic-toc";

type TitanicViewProps = {
  steps: ReactNode;
  features: ReactNode;
  algorithms: ReactNode;
  prediction: ReactNode;
};

// 01은 전체 화면, 나머지는 고른 기능만 보여준다. 입력값이 유지되도록 지우지 않고 숨긴다.
export function TitanicView({ steps, features, algorithms, prediction }: TitanicViewProps) {
  const [activeId, setActiveId] = useState<TitanicSectionId>("explore");
  const exploring = activeId === "explore";
  const section = TITANIC_SECTIONS.find(({ id }) => id === activeId);

  return (
    <>
      <div className="flex justify-end">
        <TitanicToc activeId={activeId} onSelect={setActiveId} />
      </div>

      {!exploring && (
        <h2 className="mt-4 flex items-center gap-2 text-xl font-bold">
          <span className="text-brand-blue dark:text-brand-glow">{section?.number}</span>
          {section?.label}
        </h2>
      )}

      <div hidden={!exploring}>{steps}</div>
      <div hidden={activeId !== "preprocess"}>{features}</div>
      <div hidden={activeId === "preprocess"} className={`mt-5 grid gap-5 ${exploring ? "md:grid-cols-2" : ""}`}>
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
