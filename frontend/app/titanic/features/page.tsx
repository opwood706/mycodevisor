import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";

export default function TitanicFeaturesPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="피처 엔지니어링" description="사용할 피처와 처리 방법 고르기" fox="guide" />
      <div className="mx-auto max-w-5xl px-6 pt-6">
        <Link href="/titanic" className="text-sm text-muted-foreground hover:text-foreground">
          ← 타이타닉으로 돌아가기
        </Link>
        <div className="mt-4 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
          <p className="text-sm break-keep text-muted-foreground">
            사용할 피처를 체크하고 처리 방법을 선택하세요. 이상치는 학습 데이터의 IQR 1.5배 범위를 벗어난 값입니다.
          </p>
          <TitanicFeatureTable />
        </div>
      </div>
    </div>
  );
}
