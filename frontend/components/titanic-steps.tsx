"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { TitanicPassengerTable } from "@/components/titanic-passenger-table";
import { API_BASE_URL } from "@/lib/api";

const PROJECT_STEPS = ["데이터 탐색", "전처리", "모델 학습", "생존 예측"];
// key는 백엔드 TitanicService.extract_train_data()의 summary 키와 반드시 같아야 한다.
const DATA_SUMMARY = [
  { label: "학습 데이터", key: "count", unit: "명", href: null },
  { label: "테스트 데이터", key: "test_count", unit: "명", href: "/titanic/test" },
  { label: "학습 데이터 생존자", key: "survivor_count", unit: "명", href: "/titanic/survivors" },
  { label: "학습 데이터 생존율", key: "survival_rate", unit: "%", href: null },
] as const;
type TitanicSummary = Record<(typeof DATA_SUMMARY)[number]["key"], number>;

export function TitanicSteps() {
  const [summary, setSummary] = useState<TitanicSummary | null>(null);
  const [trainOpen, setTrainOpen] = useState(false);
  const [stepsError, setStepsError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/titanic/train`)
      .then((response) => {
        if (!response.ok) throw new Error("요청 실패");
        return response.json() as Promise<TitanicSummary>;
      })
      .then((data) => {
        const missing = DATA_SUMMARY.filter(({ key }) => typeof data[key] !== "number");
        if (missing.length > 0) {
          setStepsError(`백엔드 응답에 없는 키: ${missing.map(({ key }) => key).join(", ")}`);
          return;
        }
        setSummary(data);
      })
      .catch(() => setStepsError("백엔드에서 데이터를 불러올 수 없습니다."));
  }, []);

  const TrainIcon = trainOpen ? ChevronUp : ChevronDown;

  return (
    <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stepsError && <p className="col-span-full text-xs text-red-500">{stepsError}</p>}
      {summary &&
        DATA_SUMMARY.map(({ label, key, unit, href }, index) => (
          <div key={key} className="rounded-md border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="mb-2 text-xs font-semibold text-neutral-700">
              {index + 1}. {PROJECT_STEPS[index]}
            </p>
            {key === "count" ? (
              <button
                type="button"
                aria-expanded={trainOpen}
                onClick={() => setTrainOpen(!trainOpen)}
                className="relative block w-full cursor-pointer rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-emerald-400 aria-expanded:border-neutral-900"
              >
                <span className="block text-[11px] text-neutral-500">{label}</span>
                <span className="mt-0.5 block text-lg font-bold">
                  {summary[key]}
                  <span className="ml-0.5 text-xs font-normal text-neutral-500">{unit}</span>
                </span>
                <TrainIcon className="absolute top-2.5 right-2.5 size-3.5 text-neutral-500" aria-hidden="true" />
              </button>
            ) : href ? (
              <Link
                href={href}
                className="block rounded-md border border-neutral-200 bg-white px-3 py-2.5 transition-colors hover:border-emerald-400"
              >
                <p className="text-[11px] text-neutral-500">{label}</p>
                <p className="mt-0.5 text-lg font-bold">
                  {summary[key]}
                  <span className="ml-0.5 text-xs font-normal text-neutral-500">{unit}</span>
                </p>
              </Link>
            ) : (
              <div className="rounded-md border border-neutral-200 bg-white px-3 py-2.5">
                <p className="text-[11px] text-neutral-500">{label}</p>
                <p className="mt-0.5 text-lg font-bold">
                  {summary[key]}
                  <span className="ml-0.5 text-xs font-normal text-neutral-500">{unit}</span>
                </p>
              </div>
            )}
          </div>
        ))}
      {trainOpen && (
        <div className="col-span-full min-w-0">
          <TitanicPassengerTable />
        </div>
      )}
      <Link
        href="/titanic/features"
        className="col-span-full rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-center text-xs font-semibold transition-colors hover:border-emerald-400"
      >
        피처 엔지니어링 →
      </Link>
    </section>
  );
}
