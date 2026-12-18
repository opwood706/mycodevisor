"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, Bot, RotateCcw, Send, SlidersHorizontal } from "lucide-react";
import { SeoulFoliumMap, type SeoulFoliumMapHandle } from "@/components/seoul-folium-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { STRATEGIES, strategyLabel, type SimulationConditions } from "@/lib/seoul-allocation";

const DEFAULT_CONDITIONS: SimulationConditions = {
  year: "2021",
  target: "1000",
  minimum: "10",
  maximum: "143",
  strategy: "integer_programming",
};

// 프로그래스 바로 고르는 조건과 범위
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

type SendStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "done"; conditions: SimulationConditions }
  | { kind: "error" };

function formatCount(value: string) {
  return Number(value).toLocaleString("ko-KR");
}

type SeoulFoliumSectionProps = {
  id: string;
  number: string;
  label: string;
};

export function SeoulFoliumSection({ id, number, label }: SeoulFoliumSectionProps) {
  const mapRef = useRef<SeoulFoliumMapHandle>(null);
  const [draft, setDraft] = useState<SimulationConditions>(DEFAULT_CONDITIONS);
  const [status, setStatus] = useState<SendStatus>({ kind: "idle" });
  const [tab, setTab] = useState<TabId>("map");

  const rangeInvalid = Number(draft.minimum) > Number(draft.maximum);

  async function send() {
    if (rangeInvalid || mapRef.current === null) return;
    const conditions = draft;
    setStatus({ kind: "sending" });
    const ok = await mapRef.current.send(conditions);
    setStatus(ok ? { kind: "done", conditions } : { kind: "error" });
  }

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-4 scroll-mt-20 rounded-xl border p-4">
      <h2 id={`${id}-title`} className="font-bold">
        {number} {label}
      </h2>

      <form
        className="mt-4 rounded-xl border bg-muted/40 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold">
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
                setStatus({ kind: "idle" });
              }}
            >
              <RotateCcw aria-hidden="true" />
              초기화
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={rangeInvalid || status.kind === "sending" || tab !== "map"}
              className="bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <Send aria-hidden="true" />
              {status.kind === "sending" ? "계산 중…" : "전송"}
            </Button>
          </div>
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-[5.5rem_1fr_1fr_1fr_10rem] lg:items-end">
          <div className="grid gap-1.5">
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
            <div key={field.key} className="grid gap-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <Label htmlFor={`seoul-${field.key}`} className="text-xs">{field.label}</Label>
                <span className="font-semibold">{formatCount(draft[field.key])}</span>
              </div>
              <input
                id={`seoul-${field.key}`}
                type="range"
                min={field.min}
                max={field.max}
                step={field.step}
                value={draft[field.key]}
                onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                className="block h-1.5 w-full cursor-pointer accent-emerald-700"
              />
            </div>
          ))}
          <div className="grid gap-1.5">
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

        <p className="mt-3 text-[11px] text-muted-foreground">
          {rangeInvalid
            ? "자치구별 최소 대수가 최대 대수보다 클 수 없습니다."
            : "서울 25개 구 · 조건을 고른 뒤 전송하면 지도에서 고른 구의 값으로 배분을 계산합니다."}
        </p>
        <p className="mt-2 text-xs font-medium" aria-live="polite">
          {status.kind === "done" &&
            `전송 완료 · ${status.conditions.year}년 · ${formatCount(status.conditions.target)}대 · 구별 ${formatCount(
              status.conditions.minimum,
            )}~${formatCount(status.conditions.maximum)}대 · ${strategyLabel(status.conditions.strategy)}`}
          {status.kind === "error" && <span className="text-red-600">전송 실패 · 아래 안내를 확인해 주세요.</span>}
        </p>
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
            className="-mb-px cursor-pointer border-b-2 border-transparent px-1 py-2 text-muted-foreground hover:text-foreground aria-selected:border-foreground aria-selected:font-bold aria-selected:text-foreground"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} className="mt-3">
        {/* 지도 탭을 떠나도 고른 구와 바꾼 값이 남도록 숨기기만 한다. */}
        <div hidden={tab !== "map"}>
          <SeoulFoliumMap ref={mapRef} />
        </div>
        {tab !== "map" && (
          <div className="flex h-60 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
            준비 중입니다.
          </div>
        )}
      </div>

      <h3 className="mt-6 font-bold">서울 CCTV 배분에서 AI 의사결정 에이전트까지</h3>
      <div className="mt-3 rounded-xl border p-4">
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
            <p className="text-[11px] text-blue-600 dark:text-blue-400">Strategy · Builder · Chain of Responsibility · Facade</p>
            <p className="mt-1 text-xs text-muted-foreground">총량과 자치구별 한도를 지키면서 배분 목표에 가장 잘 맞는 안을 찾습니다.</p>
          </div>
        </div>
        <ArrowDown className="mx-auto my-2 size-4 text-muted-foreground" aria-hidden="true" />
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-28 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-white">
            <Bot className="size-8" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">AI Agent — 자연어 기반 의사결정</p>
            <p className="text-[11px] text-blue-600 dark:text-blue-400">Command · Builder · Strategy · Facade</p>
            <p className="mt-1 text-xs text-muted-foreground">사용자의 자연어 질문을 실행 가능한 분석 요청으로 바꿉니다.</p>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        “2027년에 CCTV 1,000대를 구별로 10~150대씩, 치안 수요에 맞춰 배분해 줘.” 향후 LLM을 연결해 AI 에이전트로
        확장하면 <strong className="text-foreground">Builder</strong>가 요청 조건을 묶고,{" "}
        <strong className="text-foreground">Strategy</strong>가 배분안을 계산하고,{" "}
        <strong className="text-foreground">Handler</strong>가 제약조건을 검증한 뒤{" "}
        <strong className="text-foreground">Folium</strong> 지도에 결과를 표시할 수 있습니다.
      </p>
    </section>
  );
}
