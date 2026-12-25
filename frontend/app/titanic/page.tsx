import { PageBanner } from "@/components/page-banner";
import { Card, CardContent } from "@/components/ui/card";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";
import { TitanicPredictForm } from "@/components/titanic-predict-form";
import { TitanicScoreTable } from "@/components/titanic-score-table";
import { TitanicSteps } from "@/components/titanic-steps";
import { TitanicView } from "@/components/titanic-view";

export default function TitanicPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="타이타닉 생존자 예측" description="Titanic · Machine Learning Project" art="/banners/titanic-captain-fox.webp" />
      <div className="mx-auto max-w-5xl px-6 pt-6">
        <TitanicView
          steps={<TitanicSteps />}
          features={
            <>
              <p className="mt-1 text-sm break-keep text-muted-foreground">
                사용할 피처를 체크하고 처리 방법을 선택하세요. 이상치는 학습 데이터의 IQR 1.5배 범위를 벗어난 값입니다.
              </p>
              <TitanicFeatureTable />
            </>
          }
          algorithms={
            <Card className="rounded-3xl py-0 shadow-lg shadow-brand-indigo/10">
              <CardContent className="p-5 md:p-6">
                <h2 className="text-lg font-bold">알고리즘 성능 비교</h2>
                <p className="mt-1 text-sm text-muted-foreground">학습 데이터 5겹 교차검증 평균 정확도</p>
                <TitanicScoreTable />
              </CardContent>
            </Card>
          }
          prediction={
            <Card className="rounded-3xl py-0 shadow-lg shadow-brand-indigo/10">
              <CardContent className="p-5 md:p-6">
                <h2 className="text-lg font-bold">나의 생존 가능성 예측</h2>
                <p className="mt-1 text-sm text-muted-foreground">내가 타이타닉에 탑승했다면?</p>

                <TitanicPredictForm />
              </CardContent>
            </Card>
          }
        />
      </div>
    </div>
  );
}
