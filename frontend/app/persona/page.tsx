import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PageBanner } from "@/components/page-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// href가 없는 항목은 아직 준비 중이다.
const PERSONA_ITEMS: { title: string; description: string; image: string; href?: string }[] = [
  { title: "사주팔자", description: "생년월일시 기반 운세 해석", image: "/persona/saju-fortune.png", href: "/saju" },
  { title: "성격 유형 검사", description: "설문 기반 성격 분류", image: "/persona/personality-test.png" },
  { title: "AI 타로", description: "카드 추첨 및 상징 해석", image: "/persona/ai-tarot.png" },
  { title: "AI 궁합", description: "두 사람의 유형과 관계 탐색", image: "/persona/compatibility.png" },
  { title: "꿈 해몽", description: "꿈의 내용을 자연어로 해석", image: "/persona/dream-interpretation.png" },
  { title: "수비학", description: "생년월일 기반 숫자 계산", image: "/persona/numerology.png" },
  { title: "별자리 운세", description: "생일 기반 서양 별자리 해석", image: "/persona/horoscope.png" },
  { title: "직업 유형 검사", description: "흥미와 관심사 기반 유형 탐색", image: "/persona/career-test.png" },
  { title: "AI 성격 탐색", description: "질문과 답변을 통한 자기 탐색", image: "/persona/ai-personality-exploration.png" },
];

export default function PersonaPage() {
  return (
    <main className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="페르소나" description="사주팔자로 시작하는 AI 자기 탐색" art="persona" />
      <div className="mx-auto max-w-5xl px-6 pt-8">
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
          {PERSONA_ITEMS.map(({ title, description, image, href }) => (
            <li key={title}>
              <Card className="relative h-full rounded-2xl pt-0 shadow-lg shadow-brand-indigo/10 ring-0 transition has-[a]:hover:-translate-y-0.5 has-[a]:hover:shadow-xl">
                {/* 흑백 그림에 브랜드 파란색을 입힌다. */}
                <div className="isolate bg-brand-sky">
                  <Image src={image} alt="" width={320} height={211} loading="eager" className="aspect-3/2 w-full object-cover mix-blend-luminosity" />
                </div>
                <CardHeader>
                  <CardTitle className="text-base font-bold">{title}</CardTitle>
                  <CardDescription className="text-sm break-keep">{description}</CardDescription>
                  <CardAction>
                    {href ? (
                      <Badge asChild className="bg-brand-blue text-white">
                        <Link href={href} aria-label={`${title} 시작하기`} className="after:absolute after:inset-0">
                          시작하기
                          <ArrowUpRight aria-hidden="true" data-icon="inline-end" />
                        </Link>
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="bg-brand-ice text-brand-indigo dark:bg-brand-indigo dark:text-brand-ice">
                        준비 중
                      </Badge>
                    )}
                  </CardAction>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
