import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, CodeXml, Image as ImageIcon, LayoutGrid, LogIn, Puzzle, UserRound, Zap } from "lucide-react";
import { AssistantIcon } from "@/components/brand-icons";
import { HomeSearch } from "@/components/home-search";
import { HomeShortcuts } from "@/components/home-shortcuts";

const SHORTCUT_CLASS =
  "flex w-20 shrink-0 cursor-pointer flex-col items-center gap-2 text-center text-xs font-medium text-foreground hover:opacity-80";
const SHORTCUT_IMAGE_CLASS =
  "size-14 rounded-2xl border border-border bg-white object-contain p-0.5";

// 아직 기능이 없는 카드는 모두 채팅 안내 화면(/chat)으로 연결한다. 기능이 생기면 href를 바꾸고 준비 중 표시를 뺀다.
const FEATURES = [
  { title: "AI 작업하기", description: "생성 · 요약 · 계획", Icon: Zap },
  { title: "이미지 만들기", description: "생성 · 편집 · 수정", Icon: ImageIcon },
  { title: "코드 도와주기", description: "설계 · 구현 · 리뷰", Icon: CodeXml },
  { title: "학습 & 자료정리", description: "정리 · 요약 · 학습보조", Icon: BookOpen },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-svh bg-background pt-19 text-foreground">
      <main>
        <section aria-label="배너 영역" className="relative overflow-hidden bg-[#02246a]">
          <HeroScene />

          <div className="relative mx-auto flex h-[max(47.5rem,185vw)] w-full max-w-7xl flex-col px-6 pt-7 text-center text-white min-[600px]:h-[35rem] min-[600px]:pt-14 min-[600px]:text-left min-[1200px]:h-[max(38.5rem,32vw)] min-[1200px]:pt-16">
            <div className="min-[600px]:w-[54%] min-[1200px]:w-[41rem]">
              <h1
                aria-label="Najomdowa.com"
                className="flex items-baseline justify-center text-4xl font-semibold tracking-tight min-[600px]:justify-start min-[1200px]:text-6xl"
              >
                Najomd
                <AssistantIcon
                  aria-hidden="true"
                  className="size-[0.72em] translate-y-[0.13em] text-brand-glow [&_circle]:fill-transparent"
                />
                wa<span className="ml-[0.06em] text-[0.6em]">.com</span>
              </h1>
              <p className="mt-2 text-sm text-brand-sky min-[1200px]:text-base">Dowadream Agent · 나의 AI 비서</p>
              <p className="mt-4 text-[1.375rem] leading-snug font-bold break-keep max-[339px]:text-[1.2rem] min-[600px]:mt-5 min-[600px]:text-2xl min-[1200px]:mt-7 min-[1200px]:text-[2.5rem]">
                일상부터 학습, 개발까지
                <br />
                당신의 AI 파트너 <span className="text-brand-sky">Dowadream</span>
              </p>
              <HomeSearch />
            </div>
          </div>
        </section>

        <div className="relative mx-auto -mt-28 flex w-full max-w-7xl flex-col gap-6 px-6 pb-14 min-[600px]:-mt-20 min-[1200px]:-mt-24">
          <section aria-label="주요 기능" className="grid grid-cols-2 gap-3 max-[339px]:grid-cols-1 min-[1200px]:grid-cols-4 min-[1200px]:gap-4">
            {FEATURES.map(({ title, description, Icon }) => (
              <Link
                key={title}
                href="/chat"
                className="flex flex-col items-start gap-3 rounded-2xl border border-white bg-white/90 p-4 text-brand-navy shadow-lg shadow-brand-indigo/15 transition-transform hover:-translate-y-0.5 min-[600px]:flex-row min-[600px]:items-center dark:border-brand-indigo dark:bg-brand-navy dark:text-white"
              >
                <span
                  aria-hidden="true"
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-ice text-brand-blue dark:bg-brand-indigo dark:text-brand-sky"
                >
                  <Icon className="size-6" />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-bold break-keep">{title}</span>
                    <span className="rounded-full bg-brand-ice px-2 py-0.5 text-[11px] font-medium text-brand-indigo dark:bg-brand-indigo dark:text-brand-ice">
                      준비 중
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-brand-indigo dark:text-brand-sky">{description}</span>
                </span>
              </Link>
            ))}
          </section>

          <div className="grid gap-6 min-[1200px]:grid-cols-[3fr_2fr]">
            <section
              aria-labelledby="shortcuts-title"
              className="rounded-3xl border border-brand-ice bg-card p-6 shadow-lg shadow-brand-indigo/10 dark:border-border"
            >
              <h2 id="shortcuts-title" className="flex items-center gap-2 text-base font-bold">
                <LayoutGrid aria-hidden="true" className="size-5 text-brand-blue dark:text-brand-glow" />
                빠른 서비스 바로가기
              </h2>
              <nav aria-label="바로가기" className="mt-6 flex flex-wrap items-start gap-x-2 gap-y-6 max-[599px]:justify-center min-[600px]:gap-x-6 min-[1200px]:gap-x-9">
                <Link href="/login" className={SHORTCUT_CLASS}>
                  <span
                    aria-hidden="true"
                    className="flex size-14 items-center justify-center rounded-2xl bg-brand-ice text-brand-blue dark:bg-brand-indigo dark:text-brand-sky"
                  >
                    <LogIn className="size-6" />
                  </span>
                  <span>로그인</span>
                </Link>

                <Link href="/titanic" aria-label="타이타닉 페이지로 이동" className={SHORTCUT_CLASS}>
                  <Image src="/titanic.jpg" alt="TITANIC" width={56} height={56} className={SHORTCUT_IMAGE_CLASS} />
                  <span>타이타닉</span>
                </Link>

                <Link href="/seoul" aria-label="서울 CCTV 페이지로 이동" className={SHORTCUT_CLASS}>
                  <Image src="/seoul-cctv-icon.png" alt="CCTV가 비추는 순찰차" width={56} height={56} className="size-14 rounded-2xl border border-border object-cover" />
                  <span>서울 CCTV</span>
                </Link>

                <Link href="/persona" aria-label="페르소나 페이지로 이동" className={SHORTCUT_CLASS}>
                  <span
                    aria-hidden="true"
                    className="flex size-14 items-center justify-center rounded-2xl border border-border bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200"
                  >
                    <UserRound className="size-7" strokeWidth={1.75} />
                  </span>
                  <span>페르소나</span>
                </Link>

                <HomeShortcuts itemClassName={SHORTCUT_CLASS} />
              </nav>
            </section>

            <section
              aria-labelledby="agent-title"
              className="relative min-h-52 overflow-hidden rounded-3xl bg-linear-to-br from-brand-navy via-brand-indigo to-brand-blue p-6 text-white shadow-lg shadow-brand-indigo/20"
            >
              {/* 남색 여우가 묻히지 않도록 뒤에 밝은 빛을 둔다. */}
              <span aria-hidden="true" className="absolute -right-10 -bottom-14 size-48 rounded-full bg-brand-sky min-[600px]:-right-8 min-[600px]:-bottom-20 min-[600px]:size-64 min-[1440px]:size-72" />
              <Image
                src="/mascot/dowadream-fox-greeting-v2-0.png"
                alt=""
                width={1440}
                height={1440}
                sizes="224px"
                className="absolute -right-3 -bottom-2 size-36 min-[600px]:-bottom-3 min-[600px]:size-52"
              />
              <div className="relative min-[600px]:max-w-[56%]">
                <p className="text-sm text-brand-sky">Dowadream Agent</p>
                <h2 id="agent-title" className="mt-2 text-lg leading-snug font-bold break-keep min-[600px]:text-xl">
                  언제나 곁에서 도와주는
                  <br />
                  나의 AI 비서
                </h2>
                <Link
                  href="/saju"
                  className="mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold break-keep text-brand-navy transition-colors hover:bg-brand-ice"
                >
                  사주풀이 체험하기
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                </Link>
              </div>
            </section>
          </div>

          <aside className="mx-auto flex w-full max-w-4xl items-center gap-3 rounded-3xl border border-brand-sky bg-brand-ice/60 px-5 py-3.5 dark:border-brand-indigo dark:bg-brand-navy">
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <Puzzle aria-hidden="true" className="size-6 shrink-0 text-brand-blue dark:text-brand-glow" />
            <p className="text-sm break-keep text-foreground/80">
              정리된 상태를 유지하고, 작업을 간소화하고, 브라우징 환경을 향상시키려면 확장 프로그램을 추가하세요.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}

// 배경과 여우를 한 상자에 담아, 화면 크기가 달라져도 여우가 항상 바위 위에 서 있게 한다. 여우의 위치는 배경 그림에 대한 비율이다.
function HeroScene() {
  const common = { alt: "", sizes: "100vw", loading: "eager", fetchPriority: "high" } as const;
  const { props: mobile } = getImageProps({ ...common, src: "/home-hero-mobile.png", width: 941, height: 1672 });
  const { props: pc } = getImageProps({ ...common, src: "/home-hero-pc.png", width: 2172, height: 724 });

  return (
    <div className="absolute right-0 bottom-0 aspect-[941/1672] h-[max(100%,177.7vw)] min-[600px]:-right-36 min-[600px]:aspect-[3/1] min-[600px]:h-[max(100%,33.4vw)] min-[1200px]:-right-24 min-[1440px]:right-0">
      <picture>
        <source media="(min-width: 600px)" srcSet={pc.srcSet} sizes="(min-width: 1920px) 100vw, 1920px" />
        <img {...mobile} alt="" className="size-full" />
      </picture>
      {/* 어두운 화면에서는 그림 아래의 흰 구름을 배경색으로 이어 준다. */}
      <span aria-hidden="true" className="absolute inset-0 hidden bg-linear-to-b from-brand-navy/30 from-40% via-brand-navy/85 via-75% to-background dark:block" />
      <Image
        src="/mascot/dowadream-fox-front-v2-0.png"
        alt="도와드림 여우"
        width={1440}
        height={1440}
        loading="eager"
        sizes="(min-width: 600px) 360px, 240px"
        className="absolute bottom-[30%] left-[59%] w-[53%] max-w-none -translate-x-1/2 min-[600px]:bottom-[37%] min-[600px]:left-[82.6%] min-[600px]:w-[18.6%]"
      />
    </div>
  );
}
