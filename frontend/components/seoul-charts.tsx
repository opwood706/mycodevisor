"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { chartImageUrl, fetchCharts, type ChartInfo } from "@/lib/seoul-charts";

type SeoulChartsProps = {
  group: ChartInfo["group"];
};

// 범죄 상관관계·유형별 히트맵 탭: 하위 버튼으로 그래프를 골라 설명과 함께 보여 준다.
export function SeoulCharts({ group }: SeoulChartsProps) {
  const [charts, setCharts] = useState<ChartInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchCharts().then(
      (items) => {
        if (active) setCharts(items.filter((item) => item.group === group));
      },
      () => {
        if (active) setError("그래프를 불러오지 못했습니다. 백엔드 서버를 확인해 주세요.");
      },
    );
    return () => {
      active = false;
    };
  }, [group]);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>;
  if (charts === null) return <p className="text-xs text-muted-foreground">그래프를 불러오는 중입니다.</p>;
  if (charts.length === 0) return <p className="text-xs text-muted-foreground">표시할 그래프가 없습니다.</p>;

  const selected = charts.find((chart) => chart.name === selectedName) ?? charts[0];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {charts.map((chart) => (
          <button
            key={chart.name}
            type="button"
            aria-pressed={chart.name === selected.name}
            onClick={() => setSelectedName(chart.name)}
            className="cursor-pointer rounded-full border bg-background px-4 py-2 text-sm font-medium hover:bg-muted aria-pressed:border-brand-blue aria-pressed:bg-brand-blue aria-pressed:text-white"
          >
            {chart.label}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl bg-brand-ice/50 p-5 dark:bg-brand-navy">
        <p className="text-sm leading-relaxed break-keep">{selected.description}</p>
        <a
          href={chartImageUrl(selected.name)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${selected.label} 그래프 새 탭에서 크게 보기`}
          className="mx-auto mt-3 block max-w-2xl overflow-hidden rounded-xl bg-white p-2"
        >
          <Image
            key={selected.name}
            src={chartImageUrl(selected.name)}
            alt={`2021년 서울 25개 구 ${selected.label}`}
            width={selected.width}
            height={selected.height}
            unoptimized
            className="h-auto w-full"
          />
        </a>
        <p className="mt-2 text-center text-xs text-muted-foreground">그래프를 선택하면 새 탭에서 확대할 수 있습니다.</p>
      </div>
    </div>
  );
}
