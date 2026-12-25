"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, Bot, RotateCcw, Send, SlidersHorizontal } from "lucide-react";
import { SeoulCharts } from "@/components/seoul-charts";
import { SeoulFoliumMap } from "@/components/seoul-folium-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { API_BASE_URL } from "@/lib/api";
import {
  STRATEGIES,
  strategyLabel,
  type AllocationResult,
  type AllocationSession,
  type SimulationConditions,
} from "@/lib/seoul-allocation";

const DEFAULT_CONDITIONS: SimulationConditions = {
  year: "2027",
  target: "1000",
  minimum: "10",
  maximum: "150",
  strategy: "integer_programming",
};

// 프로그래스 바와 숫자 칸으로 함께 고르는 조건과 범위
const SLIDER_FIELDS = [
  { key: "target", label: "신규 설치 목표(대)", min: 100, max: 3000, step: 50 },
  { key: "minimum", label: "자치구별 최소(대)", min: 0, max: 100, step: 1 },
  { key: "maximum", label: "자치구별 최대(대)", min: 1, max: 300, step: 1 },
] as const;

const TABS = [
  { id: "map", label: "자치구 지도" },
  { id: "correlation", label: "범죄 상관관계" },
  { id: "heatmap", label: "유형별 히트맵" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const TABLE_HEAD_CLASS = "sticky top-0 bg-muted px-3 py-2 text-left font-medium whitespace-nowrap";
const TABLE_CELL_CLASS = "px-3 py-2 whitespace-nowrap";

function formatCount(value: string | number) {
  return Number(value).toLocaleString("ko-KR");
}

function formatRate(value: number) {
  return `${value.toFixed(2)}%`;
}

function errorDetail(body: unknown): string | null {
  return typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string" ? body.detail : null;
}

type SeoulFoliumSectionProps = {
  id: string;
  number: string;
  label: string;
};

export function SeoulFoliumSection({ id, number, label }: SeoulFoliumSectionProps) {
  const [draft, setDraft] = useState<SimulationConditions>(DEFAULT_CONDITIONS);
  const [result, setResult] = useState<AllocationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<TabId>("map");

  const rangeInvalid = Number(draft.minimum) > Number(draft.maximum);

  async function send() {
    if (rangeInvalid || sending) return;
    const session: AllocationSession = {
      year: Number(draft.year),
      total_count: Number(draft.target),
      min_per_district: Number(draft.minimum),
      max_per_district: Number(draft.maximum),
      strategy: draft.strategy,
    };

    setSending(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/seoul/allocation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(session),
      });
      if (!response.ok) {
        const detail = errorDetail(await response.json().catch(() => null));
        setResult(null);
        setError(
          response.status === 422 ? `입력값을 확인해 주세요.${detail ? ` (${detail})` : ""}` : "배분을 계산하지 못했습니다.",
        );
        return;
      }
      setResult((await response.json()) as AllocationResult);
    } catch {
      setResult(null);
      setError("백엔드 서버에 연결할 수 없습니다.");
    } finally {
      setSending(false);
    }
  }

  const rateChange = result === null ? 0 : result.expected_arrest_rate - result.current_arrest_rate;

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-4 scroll-mt-20 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-xl font-bold">
        <span className="text-brand-blue dark:text-brand-glow">{number}</span>
        {label}
      </h2>

      <form
        className="mt-5 rounded-2xl bg-brand-ice/50 p-4 md:p-5 dark:bg-brand-navy"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              시뮬레이션 설정
            </h3>
            <Badge variant="secondary">입력 예시</Badge>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(DEFAULT_CONDITIONS);
                setResult(null);
                setError(null);
              }}
            >
              <RotateCcw aria-hidden="true" />
              초기화
            </Button>
            <Button type="submit" size="sm" disabled={rangeInvalid || sending} className="bg-brand-blue text-white hover:bg-blue-700">
              <Send aria-hidden="true" />
              {sending ? "계산 중…" : "전송"}
            </Button>
          </div>
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-[5.5rem_1fr_1fr_1fr_9rem]">
          <div className="grid content-start gap-1.5">
            <Label htmlFor="seoul-year" className="text-xs">배분 연도</Label>
            <Input
              id="seoul-year"
              type="number"
              min={2000}
              max={2100}
              required
              value={draft.year}
              onChange={(event) => setDraft({ ...draft, year: event.target.value })}
              className="h-8 bg-background"
            />
          </div>
          {SLIDER_FIELDS.map((field) => (
            <div key={field.key} className="grid content-start gap-2">
              <Label htmlFor={`seoul-${field.key}`} className="text-xs">{field.label}</Label>
              <input
                type="range"
                aria-label={`${field.label} 막대`}
                min={field.min}
                max={field.max}
                step={field.step}
                value={draft[field.key]}
                onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                className="block h-1.5 w-full cursor-pointer accent-brand-blue"
              />
              <Input
                id={`seoul-${field.key}`}
                type="number"
                min={field.min}
                max={field.max}
                required
                value={draft[field.key]}
                onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                className="h-8 bg-background"
              />
            </div>
          ))}
          <div className="grid content-start gap-1.5">
            <Label htmlFor="seoul-strategy" className="text-xs">배분 전략</Label>
            <NativeSelect
              id="seoul-strategy"
              size="sm"
              className="w-full bg-background"
              value={draft.strategy}
              onChange={(event) => setDraft({ ...draft, strategy: event.target.value })}
            >
              {STRATEGIES.map((strategy) => (
                <NativeSelectOption key={strategy.value} value={strategy.value}>{strategy.label}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed break-keep text-muted-foreground">
          {rangeInvalid
            ? "자치구별 최소 대수가 최대 대수보다 클 수 없습니다."
            : "서울 25개 구 · 전송하면 고른 전략으로 구별 신규 CCTV를 배분해 아래 표와 지도에 표시합니다. 예상 검거율은 미검거 범죄 × log(1 + 신규 CCTV ÷ 기존 CCTV)만큼 검거가 늘어난다고 가정한 실증용 추정치입니다."}
        </p>

        <div aria-live="polite">
          {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
          {result && (
            <div className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <p className="font-bold">
                  {result.year}년 · {strategyLabel(result.strategy)} · {formatCount(result.total_count)}대 (구별{" "}
                  {formatCount(result.min_per_district)}~{formatCount(result.max_per_district)}대)
                </p>
                <p>
                  서울 예상 검거율 {formatRate(result.current_arrest_rate)} → <strong>{formatRate(result.expected_arrest_rate)}</strong>{" "}
                  <span className="text-muted-foreground">
                    ({rateChange >= 0 ? "+" : ""}
                    {rateChange.toFixed(2)}%p)
                  </span>
                </p>
              </div>
              <div className="mt-2 max-h-72 overflow-auto rounded-lg border bg-background">
                <table className="w-full text-xs">
                  <thead>
                    <tr>
                      <th scope="col" className={TABLE_HEAD_CLASS}>순위</th>
                      <th scope="col" className={TABLE_HEAD_CLASS}>자치구</th>
                      <th scope="col" className={TABLE_HEAD_CLASS}>현재 CCTV</th>
                      <th scope="col" className={TABLE_HEAD_CLASS}>신규 배분</th>
                      <th scope="col" className={TABLE_HEAD_CLASS}>예상 검거율</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.allocations.map((allocation, index) => (
                      <tr key={allocation.district} className="border-t">
                        <td className={TABLE_CELL_CLASS}>{index + 1}</td>
                        <td className={TABLE_CELL_CLASS}>{allocation.district}</td>
                        <td className={TABLE_CELL_CLASS}>{formatCount(allocation.current_cctv_count)}대</td>
                        <td className={`${TABLE_CELL_CLASS} font-bold`}>+{formatCount(allocation.new_cctv_count)}대</td>
                        <td className={TABLE_CELL_CLASS}>
                          {formatRate(allocation.current_arrest_rate)} → {formatRate(allocation.expected_arrest_rate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </form>

      <div role="tablist" aria-label="시각화 종류" className="mt-4 flex gap-4 border-b text-sm">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${id}-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`${id}-panel`}
            onClick={() => setTab(item.id)}
            className="-mb-px cursor-pointer border-b-2 border-transparent px-1 py-2 break-keep text-muted-foreground hover:text-foreground aria-selected:border-brand-blue aria-selected:font-bold aria-selected:text-foreground"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} className="mt-3">
        {/* 지도 탭을 떠나도 고른 구가 남도록 숨기기만 한다. */}
        <div hidden={tab !== "map"}>
          <SeoulFoliumMap allocations={result?.allocations ?? null} />
        </div>
        {tab === "correlation" && <SeoulCharts group="correlation" />}
        {tab === "heatmap" && <SeoulCharts group="heatmap" />}
      </div>

      <h3 className="mt-8 text-lg font-bold">서울 CCTV 배분에서 AI 의사결정 에이전트까지</h3>
      <div className="mt-3 rounded-2xl border p-5">
        <div className="flex items-center gap-4">
          <Image
            src="/seoul-smart-policing-banner.png"
            alt=""
            width={1920}
            height={600}
            sizes="112px"
            className="h-16 w-28 shrink-0 rounded-md object-cover object-right"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold">Seoul — 자원 배분 최적화</p>
            <p className="text-xs text-brand-blue dark:text-brand-glow">Strategy · Builder · Chain of Responsibility · Facade</p>
            <p className="mt-1 text-xs text-muted-foreground">총량과 자치구별 한도를 지키면서 배분 목표에 가장 잘 맞는 안을 찾습니다.</p>
          </div>
        </div>
        <ArrowDown className="mx-auto my-2 size-4 text-muted-foreground" aria-hidden="true" />
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-28 shrink-0 items-center justify-center rounded-md bg-brand-navy text-white">
            <Bot className="size-8" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">AI Agent — 자연어 기반 의사결정</p>
            <p className="text-xs text-brand-blue dark:text-brand-glow">Command · Builder · Strategy · Facade</p>
            <p className="mt-1 text-xs text-muted-foreground">사용자의 자연어 질문을 실행 가능한 분석 요청으로 바꿉니다.</p>
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed break-keep text-muted-foreground">
        “2027년에 CCTV 1,000대를 구별로 10~150대씩, 치안 수요에 맞춰 배분해 줘.” 향후 LLM을 연결해 AI 에이전트로
        확장하면 <strong className="text-foreground">Builder</strong>가 요청 조건을 묶고,{" "}
        <strong className="text-foreground">Strategy</strong>가 배분안을 계산하고,{" "}
        <strong className="text-foreground">Handler</strong>가 제약조건을 검증한 뒤{" "}
        <strong className="text-foreground">Folium</strong> 지도에 결과를 표시할 수 있습니다.
      </p>
    </section>
  );
}
