import Link from "next/link";
import { PageBanner } from "@/components/page-banner";
import { TitanicDataTable } from "@/components/titanic-data-table";

export default function TitanicSurvivorsPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="학습 데이터 생존자" description="Titanic · Machine Learning Project" fox="guide" />
      <div className="mx-auto max-w-5xl px-6 pt-6">
        <Link href="/titanic" className="text-sm text-muted-foreground hover:text-foreground">
          ← 타이타닉으로 돌아가기
        </Link>
        <div className="mt-4 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
          <TitanicDataTable />
        </div>
      </div>
    </div>
  );
}
