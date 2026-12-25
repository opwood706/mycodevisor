import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChartNoAxesCombined, ChevronRight, HandHeart, HardHat } from "lucide-react";
import { PageBanner } from "@/components/page-banner";
import { SeoulFoliumSection } from "@/components/seoul-folium-section";
import { SeoulSection } from "@/components/seoul-section";
import { SeoulToc } from "@/components/seoul-toc";

const TOC_GROUPS = [
  {
    title: "데이터 준비",
    sections: [
      { id: "collect", number: "01", label: "데이터 수집" },
      { id: "explore", number: "02", label: "데이터 탐색" },
      { id: "geocoding", number: "03", label: "Geocoding API 실습 (선택)" },
    ],
  },
  {
    title: "데이터 분석 및 설계",
    sections: [
      { id: "preprocess", number: "04", label: "데이터 진단 및 전처리" },
      { id: "compare", number: "05", label: "자치구별 지표 비교" },
      { id: "architecture", number: "06", label: "프로젝트 아키텍처" },
    ],
  },
  {
    title: "최적화 및 시각화",
    sections: [
      { id: "design-pattern", number: "07", label: "추천 디자인 패턴" },
      { id: "strategy", number: "08", label: "Strategy 패턴에 추가할 최적화 알고리즘" },
      { id: "folium", number: "09", label: "Folium 지도 시각화" },
    ],
  },
] as const;

const COLLECT_SECTION = TOC_GROUPS[0].sections[0];
const FOLIUM_SECTION = TOC_GROUPS[2].sections[2];
type TocSection = (typeof TOC_GROUPS)[number]["sections"][number];

const PENDING_SECTIONS = TOC_GROUPS.flatMap((group): readonly TocSection[] => group.sections).filter(
  ({ id }) => id !== COLLECT_SECTION.id && id !== FOLIUM_SECTION.id,
);

const DATASETS = [
  {
    category: "안전",
    title: "서울시 5대 범죄 발생현황 통계",
    description: "서울시 자치구별로 살인·강도·강간·절도·폭력의 발생 건수와 검거 건수를 연도별로 비교할 수 있습니다.",
    tags: ["5대 범죄", "발생·검거", "연도별"],
    href: "https://data.seoul.go.kr/dataList/OA-759/S/1/datasetView.do",
    Icon: HardHat,
  },
  {
    category: "일반행정",
    title: "서울시 자치구별 CCTV 설치현황",
    description: "서울시 각 자치구에 범죄 예방과 수사를 위해 설치한 방범용 CCTV 대수를 확인할 수 있습니다.",
    tags: ["방범용 CCTV", "자치구별", "설치 대수"],
    href: "https://data.seoul.go.kr/dataList/OA-2734/F/1/datasetView.do",
    Icon: ChartNoAxesCombined,
  },
  {
    category: "인구/가구",
    title: "서울시 주민등록 세대 및 인구 통계",
    description: "자치구별 세대 수와 성별 인구를 연도별로 확인하고, 인구 대비 CCTV 설치 대수를 계산해 보세요.",
    tags: ["세대 수", "성별 인구", "자치구별"],
    href: "https://data.seoul.go.kr/bsp/wgs/dataView/data300View/109.do",
    Icon: HandHeart,
  },
] as const;

export default function SeoulPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner
        title="서울 CCTV"
        description="내가 서울시장이라면 CCTV 1,000대를 어디에 배분할까?"
        fox="guide"
        badge="실습 프로젝트 02"
      />
      <main className="mx-auto max-w-5xl px-6 pt-5">
        <nav aria-label="현재 위치" className="flex items-center gap-1.5 text-sm">
          <Link href="/" className="text-muted-foreground hover:text-foreground">홈</Link>
          <ChevronRight className="size-3 text-muted-foreground" aria-hidden="true" />
          <span aria-current="page" className="font-bold">서울 CCTV</span>
        </nav>

        <SeoulToc groups={TOC_GROUPS} />

        <SeoulSection id={COLLECT_SECTION.id}>
          <section id={COLLECT_SECTION.id} aria-labelledby="collect-title" className="mt-4 scroll-mt-20">
            <h2 id="collect-title" className="flex items-center gap-2 text-xl font-bold">
              <span className="text-brand-blue dark:text-brand-glow">{COLLECT_SECTION.number}</span>
              {COLLECT_SECTION.label}
            </h2>
            <ul className="mt-5 grid gap-5 md:grid-cols-3">
              {DATASETS.map(({ category, title, description, tags, href, Icon }) => (
                // 시안처럼 다크 모드에서도 카드는 흰색으로 둔다.
                <li key={title} className="flex flex-col overflow-hidden rounded-2xl bg-white text-black shadow-lg shadow-brand-indigo/10">
                  <div className="flex h-36 items-center justify-center bg-brand-ice">
                    <span className="flex size-20 items-center justify-center rounded-full bg-white">
                      <Icon className="size-10 text-brand-blue" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="mt-1 text-center text-xs text-black/60">
                      <strong className="text-black">{category}</strong> · 서울 데이터 허브
                    </p>
                    <h3 className="mt-3 text-center text-base font-bold break-keep">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed break-keep text-black/60">{description}</p>
                    <ul className="mt-3 mb-6 flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <li key={tag} className="rounded-full bg-brand-ice px-2.5 py-1 text-xs text-brand-indigo">{tag}</li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${title} 데이터 원문 보기`}
                      className="mt-auto flex w-fit items-center gap-1.5 text-sm font-bold text-brand-blue hover:opacity-70"
                    >
                      <span className="underline underline-offset-2">데이터 원문 보기</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </SeoulSection>

        <SeoulSection id={FOLIUM_SECTION.id}>
          <SeoulFoliumSection {...FOLIUM_SECTION} />
        </SeoulSection>

        {/* 아직 준비되지 않은 섹션은 제목과 빈 화면용 여우만 보여준다. */}
        {PENDING_SECTIONS.map(({ id, number, label }) => (
          <SeoulSection key={id} id={id}>
            <section id={id} aria-label={`${number} ${label}`} className="mt-4 scroll-mt-20 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <span className="text-brand-blue dark:text-brand-glow">{number}</span>
                {label}
              </h2>
              <div className="mt-5 flex h-60 flex-col items-center justify-center gap-2 rounded-2xl bg-brand-ice/50 dark:bg-brand-navy">
                <Image src="/mascot/dowadream-fox-empty-v2-0.png" alt="" width={1440} height={1440} sizes="160px" className="size-40" />
                <p className="text-sm text-muted-foreground">준비 중입니다.</p>
              </div>
            </section>
          </SeoulSection>
        ))}
      </main>
    </div>
  );
}
