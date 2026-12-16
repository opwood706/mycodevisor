import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";
import { TitanicPredictForm } from "@/components/titanic-predict-form";
import { TitanicScoreTable } from "@/components/titanic-score-table";
import { TitanicSteps } from "@/components/titanic-steps";
import { TitanicView } from "@/components/titanic-view";

export default function TitanicPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-5 px-6">
      <div className="mx-auto w-full max-w-[830px] overflow-hidden border border-neutral-200 bg-white text-neutral-900">
        <div className="relative aspect-[15/4] w-full">
          <Image
            src="/titanic-banner.png"
            alt="침몰하는 타이타닉호와 연인"
            fill
            priority
            sizes="830px"
            className="object-cover"
          />
        </div>

        <div className="p-4">
          <TitanicView
            title={
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">
                  🚢
                </span>
                <div>
                  <h1 className="text-lg font-bold">타이타닉 생존자 예측</h1>
                  <p className="text-xs text-neutral-500">Titanic · Machine Learning Project</p>
                </div>
              </div>
            }
            steps={<TitanicSteps />}
            features={
              <>
                <p className="mt-1 text-xs text-neutral-500">
                  사용할 피처를 체크하고 처리 방법을 선택하세요. 이상치는 학습 데이터의 IQR 1.5배 범위를 벗어난 값입니다.
                </p>
                <TitanicFeatureTable />
              </>
            }
            algorithms={
              <Card className="rounded-md py-0">
                <CardContent className="p-4">
                  <h2 className="text-sm font-bold">알고리즘 성능 비교</h2>
                  <p className="mt-1 text-[11px] text-neutral-500">학습 데이터 5겹 교차검증 평균 정확도</p>
                  <TitanicScoreTable />
                </CardContent>
              </Card>
            }
            prediction={
              <Card className="rounded-md py-0">
                <CardContent className="p-4">
                  <h2 className="text-sm font-bold">나의 생존 가능성 예측</h2>
                  <p className="mt-1 text-[11px] text-neutral-500">내가 타이타닉에 탑승했다면?</p>

                  <TitanicPredictForm />
                </CardContent>
              </Card>
            }
          />
        </div>
      </div>
    </div>
  );
}
