import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cctv, ChartNoAxesCombined, ChevronRight, HandHeart, HardHat, Menu } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const SECTIONS = [{ id: "collect", number: "01", label: "데이터 수집" }] as const;

const DATASETS = [
  {
    category: "안전",
    title: "서울시 5대 범죄 발생현황 통계",
    description: "서울시 자치구별로 살인·강도·강간·절도·폭력의 발생 건수와 검거 건수를 연도별로 비교할 수 있습니다.",
    tags: ["5대 범죄", "발생·검거", "연도별"],
    href: "https://data.seoul.go.kr/dataList/OA-759/S/1/datasetView.do",
    Icon: HardHat,
    iconColor: "text-emerald-700",
  },
  {
    category: "일반행정",
    title: "서울시 자치구별 CCTV 설치현황",
    description: "서울시 각 자치구에 범죄 예방과 수사를 위해 설치한 방범용 CCTV 대수를 확인할 수 있습니다.",
    tags: ["방범용 CCTV", "자치구별", "설치 대수"],
    href: "https://data.seoul.go.kr/dataList/OA-2734/F/1/datasetView.do",
    Icon: ChartNoAxesCombined,
    iconColor: "text-blue-600",
  },
  {
    category: "인구/가구",
    title: "서울시 주민등록 세대 및 인구 통계",
    description: "자치구별 세대 수와 성별 인구를 연도별로 확인하고, 인구 대비 CCTV 설치 대수를 계산해 보세요.",
    tags: ["세대 수", "성별 인구", "자치구별"],
    href: "https://data.seoul.go.kr/bsp/wgs/dataView/data300View/109.do",
    Icon: HandHeart,
    iconColor: "text-emerald-700",
  },
] as const;

export default function SeoulPage() {
  return (
    <div className="min-h-svh bg-background px-6 pt-19 pb-5">
      <main className="mx-auto w-full max-w-[830px]">
        <nav aria-label="현재 위치" className="mb-2 flex items-center gap-1.5 text-xs">
          <Link href="/" className="text-muted-foreground hover:text-foreground">홈</Link>
          <ChevronRight className="size-3 text-muted-foreground" aria-hidden="true" />
          <span aria-current="page" className="font-bold">서울 CCTV</span>
        </nav>

        <Image
          src="/seoul-cctv-banner.png"
          alt="서울 야경을 바라보는 경찰관과 CCTV"
          width={745}
          height={248}
          priority
          sizes="(min-width: 878px) 830px, 100vw"
          className="h-auto w-full rounded-xl"
        />

        <div className="mt-3 flex justify-end">
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" className="h-9 rounded-xl px-4 text-xs font-bold">
                <Menu aria-hidden="true" />
                목차 보기
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" sideOffset={8} aria-label="서울 CCTV 목차" className="w-56 rounded-2xl p-2">
              <nav aria-label="서울 CCTV 목차">
                {SECTIONS.map(({ id, number, label }) => (
                  <PopoverClose key={id} asChild>
                    <Button asChild variant="ghost" className="h-10 w-full justify-start gap-3 rounded-xl px-2">
                      <a href={`#${id}`}>
                        <span>{number}</span>
                        {label}
                      </a>
                    </Button>
                  </PopoverClose>
                ))}
              </nav>
            </PopoverContent>
          </Popover>
        </div>

        <div className="mt-4 rounded-xl border p-4">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
            <div className="flex items-center gap-3">
              <Cctv className="size-9 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <div>
                <h1 className="text-lg font-bold break-keep">내가 서울시장이라면 CCTV 1,000대를 어디에 배분할까?</h1>
                <p className="text-xs text-muted-foreground">Seoul CCTV · Data Analysis Project</p>
              </div>
            </div>
            <Badge variant="secondary">실습 프로젝트 02</Badge>
          </header>

          <section id={SECTIONS[0].id} aria-labelledby="collect-title" className="scroll-mt-20 pt-4">
            <h2 id="collect-title" className="font-bold">
              {SECTIONS[0].number} {SECTIONS[0].label}
            </h2>
            <ul className="mt-3 grid gap-4 md:grid-cols-3">
              {DATASETS.map(({ category, title, description, tags, href, Icon, iconColor }) => (
                // 시안처럼 다크 모드에서도 카드는 흰색으로 둔다.
                <li key={title} className="flex flex-col overflow-hidden rounded-xl border bg-white text-black">
                  <div className="flex h-36 items-center justify-center bg-black/[0.03]">
                    <span className="flex size-20 items-center justify-center rounded-full border border-black/15">
                      <Icon className={`size-10 ${iconColor}`} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3">
                    <p className="mt-1 text-center text-[11px] text-black/60">
                      <strong className="text-black">{category}</strong> · 서울 데이터 허브
                    </p>
                    <h3 className="mt-3 text-center text-sm font-bold break-keep">{title}</h3>
                    <p className="mt-2 text-xs leading-relaxed break-keep text-black/60">{description}</p>
                    <ul className="mt-3 mb-12 flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <li key={tag} className="rounded bg-black/5 px-1.5 py-1 text-[10px]">{tag}</li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${title} 데이터 원문 보기`}
                      className="mt-auto flex w-fit items-center gap-1.5 text-xs font-bold hover:opacity-70"
                    >
                      <span className="underline underline-offset-2">데이터 원문 보기</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
