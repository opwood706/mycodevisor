import Link from "next/link";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";

export default function TitanicFeaturesPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-5 px-6">
      <div className="mx-auto w-full max-w-[830px] border border-neutral-200 bg-white p-4 text-neutral-900">
        <Link href="/titanic" className="text-xs text-neutral-500 hover:text-neutral-900">
          ← 타이타닉으로 돌아가기
        </Link>
        <h1 className="mt-3 text-lg font-bold">피처 엔지니어링</h1>
        <p className="mt-1 text-xs text-neutral-500">
          사용할 피처를 체크하고 처리 방법을 선택하세요. 이상치는 학습 데이터의 IQR 1.5배 범위를 벗어난 값입니다.
        </p>

        <TitanicFeatureTable />
      </div>
    </div>
  );
}
