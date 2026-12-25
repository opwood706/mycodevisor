"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { SAJU_SECTIONS, SajuToc } from "@/components/saju-toc";
import type { SajuSectionId } from "@/components/saju-toc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { PERSONA_API_URL } from "@/lib/api";

type Pillar = {
  name: string;
  hanja: string;
  stem_element: string;
  branch_element: string;
};

type SajuResult = {
  name?: string;
  pillars: { year: Pillar; month: Pillar; day: Pillar; hour: Pillar | null };
  zodiac_animal: string;
  saju_year: number;
  solar_term: string;
  day_master: { stem: string; element: string };
  elements: Record<string, number>;
  reading: {
    personality: string;
    strongest: string;
    balance: string;
    lucky_color: string;
    lucky_direction: string;
  };
  notice: string;
};

const PILLAR_LABELS = [
  ["hour", "시주"],
  ["day", "일주"],
  ["month", "월주"],
  ["year", "연주"],
] as const;

const ELEMENT_COLORS: Record<string, string> = {
  목: "*:data-[slot=progress-indicator]:bg-emerald-500",
  화: "*:data-[slot=progress-indicator]:bg-rose-500",
  토: "*:data-[slot=progress-indicator]:bg-amber-500",
  금: "*:data-[slot=progress-indicator]:bg-neutral-400",
  수: "*:data-[slot=progress-indicator]:bg-sky-600",
};

const FIELD_CLASS = "h-11 w-full bg-brand-ice/40 focus-visible:border-brand-blue";

export function SajuForm() {
  const [activeId, setActiveId] = useState<SajuSectionId>("input");
  const [tocOpen, setTocOpen] = useState(false);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [result, setResult] = useState<SajuResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`${PERSONA_API_URL}/saju`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birth_date: birthDate,
          birth_time: birthTime || null,
          name: name || null,
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(typeof payload.detail === "string" ? payload.detail : "사주를 계산하지 못했습니다.");
        return;
      }
      setResult(payload as SajuResult);
      // 결과가 나오면 첫 풀이로 이동하고, 다른 풀이를 고를 수 있게 목차를 연다.
      setActiveId("pillars");
      setTocOpen(true);
    } catch {
      setError("페르소나 API 서버에 연결할 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }

  const activeSection = SAJU_SECTIONS.find((section) => section.id === activeId);
  const total = result ? Object.values(result.elements).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <SajuToc open={tocOpen} activeId={activeId} onOpenChange={setTocOpen} onSelect={setActiveId} />

      <div>
        <Card className="rounded-3xl py-0 shadow-lg shadow-brand-indigo/10">
          <CardContent className="p-6 md:p-8">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <span className="text-brand-blue dark:text-brand-glow">{activeSection?.number}</span>
              {activeSection?.label}
            </h2>

            {activeId === "input" ? (
              <>
                <p className="mt-1 text-xs text-muted-foreground">양력 기준 · 시간은 모르면 비워 두세요</p>

                <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="name" className="text-sm font-medium">이름 (선택)</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" className={FIELD_CLASS} />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="birth-date" className="text-sm font-medium">생년월일</Label>
                    <Input
                      id="birth-date"
                      type="date"
                      required
                      min="1900-01-01"
                      max="2100-12-31"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className={FIELD_CLASS}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="birth-time" className="text-sm font-medium">태어난 시간 (선택)</Label>
                    <Input id="birth-time" type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} className={FIELD_CLASS} />
                  </div>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="mt-2 h-12 rounded-xl bg-brand-blue text-base font-bold text-white hover:bg-blue-700"
                  >
                    {loading ? "계산 중..." : "사주 보기"}
                  </Button>
                  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                </form>
              </>
            ) : !result ? (
              <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-center text-sm break-keep text-muted-foreground">
                <Image src="/mascot/dowadream-fox-empty-v2-0.png" alt="" width={1440} height={1440} sizes="176px" className="size-44" />
                <p>생년월일을 입력하고 &lsquo;사주 보기&rsquo;를 누르면 풀이가 여기에 나타납니다.</p>
                <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={() => setActiveId("input")}>
                  생년월일 입력하기
                </Button>
              </div>
            ) : (
              <div className="mt-2 flex flex-col gap-5">
                <p className="text-xs text-muted-foreground">
                  {result.name ? `${result.name}님의 사주` : "나의 사주"} · {result.saju_year}년생 {result.zodiac_animal}띠 · {result.solar_term} 이후 출생 · 일간 {result.day_master.stem}({result.day_master.element})
                </p>

                {activeId === "pillars" && (
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {PILLAR_LABELS.map(([key, label]) => {
                      const pillar = result.pillars[key];
                      return (
                        <div key={key} className="rounded-2xl bg-brand-ice py-4 dark:bg-brand-navy">
                          <p className="text-xs text-muted-foreground">{label}</p>
                          {pillar ? (
                            <>
                              <p className="mt-1 text-2xl font-bold text-brand-navy md:text-4xl dark:text-white">{pillar.hanja}</p>
                              <p className="mt-1 text-sm">{pillar.name}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {pillar.stem_element} · {pillar.branch_element}
                              </p>
                            </>
                          ) : (
                            <p className="mt-3 text-xs text-muted-foreground">시간 미입력</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {activeId === "elements" && (
                  <ul className="flex flex-col gap-4">
                    {Object.entries(result.elements).map(([element, count]) => (
                      <li key={element} className="flex items-center gap-3 text-sm">
                        <span className="w-4">{element}</span>
                        <Progress
                          value={total ? (count / total) * 100 : 0}
                          aria-label={`${element} 기운 ${count}개`}
                          className={`h-3 flex-1 bg-brand-ice dark:bg-brand-navy ${ELEMENT_COLORS[element] ?? ""}`}
                        />
                        <span className="w-6 text-right font-bold">{count}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeId === "reading" && (
                  <div className="flex flex-col gap-2 rounded-2xl bg-brand-ice p-5 text-sm leading-relaxed break-keep dark:bg-brand-navy">
                    <p>{result.reading.personality}</p>
                    <p>{result.reading.strongest}</p>
                    <p>{result.reading.balance}</p>
                  </div>
                )}

                {activeId === "lucky" && (
                  <p className="rounded-2xl bg-brand-ice p-5 text-base font-bold break-keep dark:bg-brand-navy">
                    행운의 색: {result.reading.lucky_color} · 행운의 방향: {result.reading.lucky_direction}
                  </p>
                )}

                <p className="text-xs text-muted-foreground">{result.notice}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
