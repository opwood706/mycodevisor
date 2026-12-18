import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cctv, ChartNoAxesCombined, ChevronRight, HandHeart, HardHat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
          src="/seoul-smart-policing-banner.png"
          alt="안전한 우리 동네, 24시간 함께 지킵니다 - 지능형 CCTV와 순찰차"
          width={1920}
          height={600}
          priority
          sizes="(min-width: 878px) 830px, 100vw"
          className="h-auto w-full rounded-xl"
        />

        <SeoulToc groups={TOC_GROUPS} />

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

          <SeoulSection id={COLLECT_SECTION.id}>
            <section id={COLLECT_SECTION.id} aria-labelledby="collect-title" className="scroll-mt-20 pt-4">
              <h2 id="collect-title" className="font-bold">
                {COLLECT_SECTION.number} {COLLECT_SECTION.label}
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
          </SeoulSection>
        </div>

        <SeoulSection id={FOLIUM_SECTION.id}>
          <SeoulFoliumSection {...FOLIUM_SECTION} />
        </SeoulSection>

        {/* 아직 준비되지 않은 섹션은 제목과 빈 영역만 보여준다. */}
        {PENDING_SECTIONS.map(({ id, number, label }) => (
          <SeoulSection key={id} id={id}>
            <section id={id} aria-label={`${number} ${label}`} className="mt-4 scroll-mt-20 rounded-xl border p-4">
              <h2 className="font-bold">
                {number} {label}
              </h2>
              <div className="mt-3 h-60 rounded-xl border border-dashed" />
            </section>
          </SeoulSection>
        ))}
      </main>
    </div>
  );
}
