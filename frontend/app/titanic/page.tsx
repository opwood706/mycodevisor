import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TitanicFeatureTable } from "@/components/titanic-feature-table";
import { TitanicScoreTable } from "@/components/titanic-score-table";
import { TitanicSteps } from "@/components/titanic-steps";
import { TitanicView } from "@/components/titanic-view";

const FIELD_CLASS = "h-10 w-full bg-neutral-50 focus-visible:border-emerald-400";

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

                  <form className="mt-3 flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sex" className="text-xs font-normal text-neutral-600">성별</Label>
                      <NativeSelect id="sex" defaultValue="female" className="w-full *:data-[slot=native-select]:h-10 *:data-[slot=native-select]:bg-neutral-50">
                        <NativeSelectOption value="female">여성</NativeSelectOption>
                        <NativeSelectOption value="male">남성</NativeSelectOption>
                      </NativeSelect>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="age" className="text-xs font-normal text-neutral-600">나이</Label>
                      <Input id="age" type="number" min={0} max={100} defaultValue={25} className={FIELD_CLASS} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="pclass" className="text-xs font-normal text-neutral-600">객실 등급</Label>
                      <NativeSelect id="pclass" defaultValue="1" className="w-full *:data-[slot=native-select]:h-10 *:data-[slot=native-select]:bg-neutral-50">
                        <NativeSelectOption value="1">1등석</NativeSelectOption>
                        <NativeSelectOption value="2">2등석</NativeSelectOption>
                        <NativeSelectOption value="3">3등석</NativeSelectOption>
                      </NativeSelect>
                    </div>
                    <Button
                      type="button"
                      className="mt-1 h-10 bg-emerald-400 font-bold text-neutral-900 shadow-sm hover:bg-emerald-500"
                    >
                      생존 예측하기
                    </Button>
                  </form>

                  <div className="mt-3 rounded-md border border-neutral-200 py-3 text-center">
                    <p className="text-[11px] text-neutral-500">예측 결과 예시</p>
                    <p className="mt-1 text-lg font-bold text-emerald-600">생존</p>
                  </div>
                </CardContent>
              </Card>
            }
          />
        </div>
      </div>
    </div>
  );
}
