import Link from "next/link";
import { TitanicDataTable } from "@/components/titanic-data-table";

export default function TitanicSurvivorsPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-5 pl-22 pr-6">
      <div className="mx-auto w-full max-w-[830px] border border-neutral-200 bg-white p-4 text-neutral-900">
        <Link href="/titanic" className="text-xs text-neutral-500 hover:text-neutral-900">
          ← 타이타닉으로 돌아가기
        </Link>
        <h1 className="mt-3 text-lg font-bold">학습 데이터 생존자</h1>

        <TitanicDataTable />
      </div>
    </div>
  );
}
