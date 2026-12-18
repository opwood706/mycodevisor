import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Image as ImageIcon, UserRound } from "lucide-react";
import { HomeSearch } from "@/components/home-search";
import { HomeShortcuts } from "@/components/home-shortcuts";

const SHORTCUT_CLASS =
  "flex shrink-0 cursor-pointer flex-col items-center gap-2 text-xs text-foreground hover:opacity-80";
const SHORTCUT_IMAGE_CLASS =
  "size-14 rounded-2xl border border-border bg-white object-contain p-0.5";

export default function HomePage() {
  return (
    <div className="flex min-h-svh flex-col bg-background pt-19 pb-5 px-6 text-foreground">
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center pt-10 pb-4">
        <section
          aria-label="배너 영역"
          className="mb-7 w-full max-w-2xl overflow-hidden rounded-2xl"
        >
          <Image
            src="/najomdowa-wordmark-banner.png"
            alt="Najomdowa.com - Dowadream Agent, 나의 AI 비서"
            width={2575}
            height={636}
            priority
            sizes="(min-width: 672px) 672px, 100vw"
            className="block h-auto w-full"
          />
        </section>

        <HomeSearch />

        <div className="mb-6 flex flex-col items-center">
          <section
            aria-label="추천 작업"
            className="mb-9 flex w-full flex-wrap items-center justify-center gap-4"
          >
            <button
              type="button"
              className="flex w-64 items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-left transition-colors hover:bg-neutral-200/70"
            >
              <span aria-hidden="true" className="size-8 shrink-0 rounded-full bg-blue-100 dark:bg-blue-900" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-foreground">
                  AI 모드로 더 많은 작업 수행
                </span>
                <span className="block text-[11px] text-muted-foreground">생성, 요약, 계획</span>
              </span>
            </button>

            <button
              type="button"
              className="flex w-64 items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 text-left transition-colors hover:bg-neutral-200/70"
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-200"
              >
                <ImageIcon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-foreground">이미지 만들기</span>
                <span className="block text-[11px] text-muted-foreground">
                  재구성, 삽화 추가, 수정
                </span>
              </span>
            </button>
          </section>

          <nav aria-label="바로가기" className="flex max-w-2xl flex-wrap items-start justify-center gap-x-4 gap-y-6 sm:gap-x-10">
            <Link href="/login" className={SHORTCUT_CLASS}>
              <span aria-hidden="true" className="size-14 rounded-2xl bg-blue-100 dark:bg-blue-900" />
              <span>로그인</span>
            </Link>

            <Link href="/titanic" aria-label="타이타닉 페이지로 이동" className={SHORTCUT_CLASS}>
              <Image src="/titanic.jpg" alt="TITANIC" width={56} height={56} className={SHORTCUT_IMAGE_CLASS} />
              <span>타이타닉</span>
            </Link>

            <Link href="/saju" aria-label="사주풀이 페이지로 이동" className={SHORTCUT_CLASS}>
              <Image src="/saju.png" alt="현대사주" width={56} height={56} className={SHORTCUT_IMAGE_CLASS} />
              <span>사주풀이</span>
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
        </div>

        <aside className="mt-auto flex w-full max-w-2xl items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/50 px-4 py-3">
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span aria-hidden="true" className="size-7 shrink-0 rounded-md bg-blue-100 dark:bg-blue-900" />
          <p className="text-xs text-foreground/80">
            정리된 상태를 유지하고, 작업을 간소화하고, 브라우징 환경을 향상시키려면 확장 프로그램을 추가하세요.
          </p>
        </aside>
      </main>
    </div>
  );
}
