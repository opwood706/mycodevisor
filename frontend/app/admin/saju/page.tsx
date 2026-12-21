import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// 사주풀이 관리자 페이지: 공개 사주풀이 페이지의 진입 경로와 현재 제공 기능을 관리한다.
export default function AdminSajuPage() {
  return (
    <main className="min-h-svh px-6 pt-24 pb-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          사무실로 돌아가기
        </Link>

        <header className="mt-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">사주풀이 관리자</p>
            <h1 className="mt-1 text-3xl font-bold">사주풀이 페이지 관리</h1>
            <p className="mt-2 text-sm text-muted-foreground">사용자용 사주풀이 페이지와 제공 기능을 확인합니다.</p>
          </div>
          <Badge variant="secondary">페이지 운영</Badge>
        </header>

        <section aria-label="사주풀이 페이지 정보" className="mt-8 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-5 text-violet-500" aria-hidden="true" />
                사용자 페이지
              </CardTitle>
              <CardDescription>현재 공개된 사주풀이 페이지를 열어 확인합니다.</CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/saju" className="inline-flex items-center gap-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
                사주풀이 페이지 열기
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>제공 기능</CardTitle>
              <CardDescription>사주풀이 화면에서 사용자가 이용할 수 있는 기능입니다.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 text-sm text-muted-foreground">
                <li>생년월일 입력 후 사주 풀이 요청</li>
                <li>사주 네 기둥과 오행 결과 확인</li>
                <li>풀이 항목 목차로 결과 살펴보기</li>
              </ul>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
