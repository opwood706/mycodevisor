"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 TitanicFeature 모델과 같아야 한다.
type TitanicFeature = {
  name: string;
  data_type: "int" | "float" | "string";
  scale: "nominal" | "ordinal" | "ratio";
  train_missing_count: number;
  test_missing_count: number;
  train_outlier_count: number | null;
  treatments: string[];
};

// 백엔드 TitanicDerivedFeature 모델과 같아야 한다.
type TitanicDerivedFeature = Pick<TitanicFeature, "name" | "data_type" | "scale" | "treatments">;

type TitanicFeatures = {
  features: TitanicFeature[];
  derived_features: TitanicDerivedFeature[];
};

const COLUMNS = ["사용", "피처", "데이터 타입", "스케일", "결측치 (학습 / 테스트)", "이상치 (학습)", "처리 방법"];

const FEATURE_LABELS: Record<string, string> = {
  PassengerId: "승객 번호",
  Pclass: "객실 등급",
  Name: "이름",
  Gender: "성별",
  Age: "나이",
  SibSp: "형제·배우자 수",
  Parch: "부모·자녀 수",
  Ticket: "티켓 번호",
  Fare: "요금",
  Cabin: "객실 번호",
  Embarked: "탑승 항구",
  Title: "호칭",
  AgeBand: "나이대",
  FareBand: "운임 밴드",
};

const DATA_TYPE_LABELS: Record<TitanicFeature["data_type"], string> = {
  int: "정수",
  float: "실수",
  string: "문자열",
};

const SCALE_LABELS: Record<TitanicFeature["scale"], string> = {
  nominal: "명목",
  ordinal: "서열",
  ratio: "비율",
};

const TREATMENT_LABELS: Record<string, string> = {
  keep: "그대로 사용",
  one_hot: "원-핫 인코딩",
  label_encode: "번호로 인코딩",
  extract_title: "타이틀 추출",
  age_group: "연령대로 묶기 (결측치는 별도)",
  fill_median: "결측치를 중앙값으로 채우기",
  fill_mean: "결측치를 평균으로 채우기",
  clip_outlier: "이상치를 경계값으로 제한",
  family_size: "가족 수로 합치기",
  ticket_group_size: "같은 티켓 인원수로 변환",
  fare_group: "3등분으로 묶기 (결측치는 최저)",
  fill_median_log: "중앙값 채우기 + 로그 변환",
  fill_median_clip: "중앙값 채우기 + 이상치 제한",
  has_value: "객실 기록 유무로 변환",
  extract_deck: "갑판 문자 추출 (결측치는 별도)",
  fill_mode_label: "최빈값 채우기 + 번호 인코딩",
  fill_mode_one_hot: "최빈값 채우기 + 원-핫 인코딩",
};

type TreatmentSelectProps = {
  label: string;
  placeholder: string;
  options: string[];
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
};

function TreatmentSelect({ label, placeholder, options, value, disabled, onChange }: TreatmentSelectProps) {
  return (
    <NativeSelect
      size="sm"
      className="w-56 *:data-[slot=native-select]:text-xs"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      aria-label={`${label} 처리 방법`}
    >
      <NativeSelectOption value="">{placeholder}</NativeSelectOption>
      {options.map((treatment) => (
        <NativeSelectOption key={treatment} value={treatment}>
          {TREATMENT_LABELS[treatment] ?? treatment}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

export function TitanicFeatureTable() {
  const [data, setData] = useState<TitanicFeatures | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [selectedDerived, setSelectedDerived] = useState<Record<string, boolean>>({});
  const [treatments, setTreatments] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch(`${API_BASE_URL}/titanic/features`)
      .then((response) => {
        if (!response.ok) throw new Error("요청 실패");
        return response.json() as Promise<TitanicFeatures>;
      })
      .then(setData)
      .catch(() => setError("백엔드에서 데이터를 불러올 수 없습니다."));
  }, []);

  if (error) return <p className="mt-4 text-xs text-red-500">{error}</p>;
  if (!data) return <p className="mt-4 text-xs text-neutral-500">불러오는 중...</p>;

  const derivedCount = data.derived_features.filter(({ name }) => selectedDerived[name]).length;
  const changeTreatment = (name: string, value: string) =>
    setTreatments((prev) => ({ ...prev, [name]: value }));

  return (
    <>
      <Table className="mt-4 text-xs">
        <TableHeader>
          <TableRow>
            {COLUMNS.map((column) => (
              <TableHead key={column} className="text-xs">
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.features.map((feature) => {
            const label = FEATURE_LABELS[feature.name] ?? feature.name;
            const used = !excluded[feature.name];
            return (
              <TableRow key={feature.name} className={used ? undefined : "text-neutral-400"}>
                <TableCell>
                  <Checkbox
                    checked={used}
                    onCheckedChange={(checked) =>
                      setExcluded((prev) => ({ ...prev, [feature.name]: checked !== true }))
                    }
                    aria-label={`${label} 사용`}
                  />
                </TableCell>
                <TableCell className="font-medium">
                  {label}({feature.name})
                </TableCell>
                <TableCell>{DATA_TYPE_LABELS[feature.data_type]}</TableCell>
                <TableCell>{SCALE_LABELS[feature.scale]}</TableCell>
                <TableCell>
                  {feature.train_missing_count} / {feature.test_missing_count}
                </TableCell>
                <TableCell>{feature.train_outlier_count ?? "-"}</TableCell>
                <TableCell>
                  <TreatmentSelect
                    label={label}
                    placeholder="선택하세요"
                    options={feature.treatments}
                    value={treatments[feature.name] ?? ""}
                    disabled={!used}
                    onChange={(value) => changeTreatment(feature.name, value)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
          <TableRow className="bg-brand-ice hover:bg-brand-ice dark:bg-brand-navy dark:hover:bg-brand-navy">
            <TableCell colSpan={COLUMNS.length} className="py-3">
              <span className="font-bold">파생 피처 · {derivedCount}개 선택</span>
              <span className="ml-3 text-neutral-500">연습용 선택입니다. 전처리 결과에는 반영되지 않습니다.</span>
            </TableCell>
          </TableRow>
          {data.derived_features.map((feature) => {
            const label = FEATURE_LABELS[feature.name] ?? feature.name;
            const used = selectedDerived[feature.name] ?? false;
            return (
              <TableRow key={feature.name} className="bg-brand-ice/40 dark:bg-brand-navy/40">
                <TableCell>
                  <Checkbox
                    checked={used}
                    onCheckedChange={(checked) =>
                      setSelectedDerived((prev) => ({ ...prev, [feature.name]: checked === true }))
                    }
                    aria-label={`${label} 사용`}
                  />
                </TableCell>
                <TableCell className="font-medium">
                  {label}({feature.name})
                </TableCell>
                <TableCell className="text-neutral-500">{DATA_TYPE_LABELS[feature.data_type]}</TableCell>
                <TableCell>
                  {SCALE_LABELS[feature.scale]}
                  <span className="ml-1 text-[11px] text-neutral-500">범주형</span>
                </TableCell>
                <TableCell>—</TableCell>
                <TableCell>—</TableCell>
                <TableCell>
                  <TreatmentSelect
                    label={label}
                    placeholder="방법 선택"
                    options={feature.treatments}
                    value={treatments[feature.name] ?? ""}
                    disabled={!used}
                    onChange={(value) => changeTreatment(feature.name, value)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <div className="mt-4 flex justify-end">
        <Button type="button" className="h-11 rounded-xl bg-brand-blue px-6 font-bold text-white hover:bg-blue-700">
          전처리 적용
        </Button>
      </div>
    </>
  );
}
