"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowLeftRight, Bot, ChartNoAxesColumn, RotateCcw, SlidersHorizontal } from "lucide-react";
import { SeoulFoliumMap } from "@/components/seoul-folium-map";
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

const FIELDS = [
  { key: "year", label: "배분 연도" },
  { key: "target", label: "신규 설치 목표(대)" },
  { key: "minimum", label: "자치구별 최소(대)" },
  { key: "maximum", label: "자치구별 최대(대)" },
] as const;

const DARK_CARD_CLASS = "rounded-lg border border-white/10 bg-black p-3";

function formatCount(value: string) {
  return Number(value).toLocaleString("ko-KR");
}

type SeoulFoliumSectionProps = {
  id: string;
  number: string;
  label: string;
};

export function SeoulFoliumSection({ id, number, label }: SeoulFoliumSectionProps) {
  const [draft, setDraft] = useState<SimulationConditions>(DEFAULT_CONDITIONS);
  const [applied, setApplied] = useState<SimulationConditions>(DEFAULT_CONDITIONS);

  const rangeInvalid = Number(draft.minimum) > Number(draft.maximum);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-4 scroll-mt-20 rounded-xl border p-4">
      <h2 id={`${id}-title`} className="font-bold">
        {number} {label}
      </h2>

      <div className="mx-auto mt-4 max-w-xl rounded-xl border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            시뮬레이션 설정
          </h3>
          <Badge variant="secondary">입력 예시</Badge>
        </div>

        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!rangeInvalid) {
              setApplied(draft);
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            {FIELDS.map(({ key, label: fieldLabel }) => (
              <div key={key} className="grid gap-1.5">
                <Label htmlFor={`seoul-${key}`} className="text-xs">{fieldLabel}</Label>
                <Input
                  id={`seoul-${key}`}
                  type="number"
                  min={0}
                  required
                  value={draft[key]}
                  onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
                />
              </div>
            ))}
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="seoul-strategy" className="text-xs">배분 전략</Label>
              <NativeSelect
                id="seoul-strategy"
                className="w-full"
                value={draft.strategy}
                onChange={(event) => setDraft({ ...draft, strategy: event.target.value })}
              >
                {STRATEGIES.map((strategy) => (
                  <NativeSelectOption key={strategy.value} value={strategy.value}>{strategy.label}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <p className="text-[11px] text-muted-foreground">
              {rangeInvalid
                ? "자치구별 최소 대수가 최대 대수보다 클 수 없습니다."
                : "서울 25개 구 · 입력값만 확인하며 아직 지도는 바뀌지 않습니다."}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDraft(DEFAULT_CONDITIONS);
                  setApplied(DEFAULT_CONDITIONS);
                }}
              >
                <RotateCcw aria-hidden="true" />
                초기화
              </Button>
              <Button type="submit" size="sm" disabled={rangeInvalid} className="bg-emerald-700 text-white hover:bg-emerald-800">
                조건 확인
              </Button>
            </div>
          </div>
        </form>

        <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
          입력 조건 · {applied.year}년 · {formatCount(applied.target)}대 · 구별 {formatCount(applied.minimum)}~
          {formatCount(applied.maximum)}대 · {strategyLabel(applied.strategy)}
        </p>
      </div>

      {/* 시안처럼 다크 모드와 관계없이 시뮬레이션 카드는 어두운 배경으로 둔다. */}
      <div className="mt-4 rounded-xl bg-neutral-900 p-3 text-white">
        <h3 className="font-bold">2027 서울시 CCTV 배분 시뮬레이션</h3>
        <dl className="mt-3 grid grid-cols-3 gap-2">
          <div className={DARK_CARD_CLASS}>
            <dt className="text-xs text-white/70">분석 대상</dt>
            <dd className="text-lg font-bold">25개 구</dd>
          </div>
          <div className={DARK_CARD_CLASS}>
            <dt className="text-xs text-white/70">신규 설치 목표</dt>
            <dd className="text-lg font-bold">{formatCount(applied.target)}대</dd>
          </div>
          <div className={DARK_CARD_CLASS}>
            <dt className="text-xs text-white/70">배분 전략</dt>
            <dd className="text-lg font-bold">{STRATEGIES.length}종</dd>
          </div>
        </dl>

        <div className="mt-2">
          <SeoulFoliumMap conditions={applied} />
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className={DARK_CARD_CLASS}>
            <ChartNoAxesColumn className="size-4 text-sky-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold">자치구별 배분 결과</p>
            <p className="text-xs text-white/70">기존 설치 대수와 신규 설치 대수 비교</p>
          </div>
          <div className={DARK_CARD_CLASS}>
            <ArrowLeftRight className="size-4 text-sky-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-bold">정책별 비교</p>
            <p className="text-xs text-white/70">{STRATEGIES.length}가지 배분 전략 및 형평성 분석</p>
          </div>
        </div>
        <p className="mt-2 text-xs text-white/70">최종 화면 구성 예시이며 실제 배분 결과가 아닙니다.</p>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        2027년 배분안의 화면 예시입니다. 지도는{" "}
        <a href="/seoul-folium-map.html" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          새 탭에서 크게 볼 수 있습니다
        </a>
        .
      </p>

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
