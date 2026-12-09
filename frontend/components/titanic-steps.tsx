"use client";

import { useEffect, useState } from "react";
import { API_BASE_URL } from "@/lib/api";

type Step = { step: string; label: string; value: number };

export function TitanicSteps() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [stepsError, setStepsError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/titanic`)
      .then((response) => {
        if (!response.ok) throw new Error("요청 실패");
        return response.json() as Promise<{ steps: Step[] }>;
      })
      .then((data) => setSteps(data.steps))
      .catch(() => setStepsError("백엔드에서 데이터를 불러올 수 없습니다."));
  }, []);

  return (
    <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stepsError && <p className="col-span-full text-xs text-red-500">{stepsError}</p>}
      {steps.map(({ step, label, value }) => (
        <div key={step} className="rounded-md border border-neutral-200 bg-neutral-50 p-2.5">
          <p className="mb-2 text-xs font-semibold text-neutral-700">{step}</p>
          <div className="rounded-md border border-neutral-200 bg-white px-3 py-2.5">
            <p className="text-[11px] text-neutral-500">{label}</p>
            <p className="mt-0.5 text-lg font-bold">{value}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
