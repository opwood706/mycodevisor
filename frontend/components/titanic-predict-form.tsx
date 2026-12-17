"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 TitanicPredictRequest, TitanicPrediction과 필드명이 같아야 한다.
type TitanicPredictRequest = { gender: string; age: number; pclass: number };
type TitanicPrediction = { survived: boolean };

const FIELD_CLASS = "h-10 w-full bg-neutral-50 focus-visible:border-emerald-400";
const SELECT_CLASS = "w-full *:data-[slot=native-select]:h-10 *:data-[slot=native-select]:bg-neutral-50";

export function TitanicPredictForm() {
  const [gender, setGender] = useState("female");
  const [age, setAge] = useState("25");
  const [pclass, setPclass] = useState("1");
  const [prediction, setPrediction] = useState<TitanicPrediction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setPrediction(null);
    setLoading(true);

    const request: TitanicPredictRequest = { gender, age: Number(age), pclass: Number(pclass) };
    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      if (!response.ok) {
        setError(response.status === 422 ? "입력값을 확인해 주세요." : "생존 여부를 예측하지 못했습니다.");
        return;
      }
      setPrediction((await response.json()) as TitanicPrediction);
    } catch {
      setError("백엔드 서버에 연결할 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }

  // 입력을 바꾸면 이전 입력의 결과를 지운다.
  function changeInput(setValue: (value: string) => void, value: string) {
    setValue(value);
    setPrediction(null);
    setError(null);
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3">
        <fieldset disabled={loading} className="contents">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="gender" className="text-xs font-normal text-neutral-600">성별</Label>
            <NativeSelect id="gender" value={gender} onChange={(e) => changeInput(setGender, e.target.value)} className={SELECT_CLASS}>
              <NativeSelectOption value="female">여성</NativeSelectOption>
              <NativeSelectOption value="male">남성</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="age" className="text-xs font-normal text-neutral-600">나이</Label>
            <Input id="age" type="number" required min={0} max={100} value={age} onChange={(e) => changeInput(setAge, e.target.value)} className={FIELD_CLASS} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pclass" className="text-xs font-normal text-neutral-600">객실 등급</Label>
            <NativeSelect id="pclass" value={pclass} onChange={(e) => changeInput(setPclass, e.target.value)} className={SELECT_CLASS}>
              <NativeSelectOption value="1">1등석</NativeSelectOption>
              <NativeSelectOption value="2">2등석</NativeSelectOption>
              <NativeSelectOption value="3">3등석</NativeSelectOption>
            </NativeSelect>
          </div>
          <Button
            type="submit"
            className="mt-1 h-10 bg-emerald-400 font-bold text-neutral-900 shadow-sm dark:text-black hover:bg-emerald-500"
          >
            {loading ? "예측 중..." : "생존 예측하기"}
          </Button>
        </fieldset>
      </form>

      <div aria-live="polite" className="mt-3 rounded-md border border-neutral-200 py-3 text-center">
        <p className="text-[11px] text-neutral-500">예측 결과</p>
        {error ? (
          <p className="mt-1 text-xs text-red-500">{error}</p>
        ) : prediction ? (
          <p className={`mt-1 text-lg font-bold ${prediction.survived ? "text-emerald-600" : "text-red-600"}`}>
            {prediction.survived ? "생존" : "사망"}
          </p>
        ) : (
          <p className="mt-1 text-xs text-neutral-500">값을 입력하고 버튼을 눌러 주세요.</p>
        )}
      </div>
    </>
  );
}
