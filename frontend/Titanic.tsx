import { useEffect, useState } from "react";

type Step = { step: string; label: string; value: number };

const ALGORITHMS = [
  { name: "Logistic Regression", accuracy: 79 },
  { name: "Decision Tree", accuracy: 77 },
  { name: "Random Forest", accuracy: 82 },
  { name: "KNN", accuracy: 75 },
] as const;

const panel = "rounded-md border border-neutral-200 bg-white";
const field =
  "h-10 w-full rounded-md border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-900 outline-none focus:border-emerald-400";

export default function Titanic() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [stepsError, setStepsError] = useState<string | null>(null);

  useEffect(() => {
    fetch("http://127.0.0.1:8080/titanic")
      .then((response) => {
        if (!response.ok) throw new Error("요청 실패");
        return response.json() as Promise<{ steps: Step[] }>;
      })
      .then((data) => setSteps(data.steps))
      .catch(() => setStepsError("백엔드에서 데이터를 불러올 수 없습니다."));
  }, []);

  return (
    <div className="mx-auto w-full max-w-[830px] overflow-hidden border border-neutral-200 bg-white text-neutral-900">
      <img
        src="/titanic-banner.png"
        alt="침몰하는 타이타닉호와 연인"
        className="block aspect-[15/4] w-full object-cover"
      />

      <div className="p-4">
        <header className="flex items-start justify-between border-b border-neutral-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">
              🚢
            </span>
            <div>
              <h1 className="text-lg font-bold">타이타닉 생존자 예측</h1>
              <p className="text-xs text-neutral-500">Titanic · Machine Learning Project</p>
            </div>
          </div>
          <span className="rounded-md bg-neutral-100 px-2.5 py-1 text-[11px] text-neutral-600">
            실습 프로젝트 01
          </span>
        </header>

        <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stepsError && (
            <p className="col-span-full text-xs text-red-500">{stepsError}</p>
          )}
          {steps.map(({ step, label, value }) => (
            <div key={step} className="rounded-md border border-neutral-200 bg-neutral-50 p-2.5">
              <p className="mb-2 text-xs font-semibold text-neutral-700">{step}</p>
              <div className={`${panel} px-3 py-2.5`}>
                <p className="text-[11px] text-neutral-500">{label}</p>
                <p className="mt-0.5 text-lg font-bold">{value}</p>
              </div>
            </div>
          ))}
        </section>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <section className={`${panel} p-4`}>
            <h2 className="text-sm font-bold">알고리즘 성능 비교</h2>
            <p className="mt-1 text-[11px] text-neutral-500">정확도 · 예시 데이터</p>
            <ul className="mt-5 flex flex-col gap-4">
              {ALGORITHMS.map(({ name, accuracy }) => (
                <li key={name}>
                  <p className="mb-1.5 text-xs">
                    {name} <span className="font-bold">{accuracy}%</span>
                  </p>
                  <div className="h-2.5 rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-sm bg-emerald-500"
                      style={{ width: `${accuracy}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${panel} p-4`}>
            <h2 className="text-sm font-bold">나의 생존 가능성 예측</h2>
            <p className="mt-1 text-[11px] text-neutral-500">내가 타이타닉에 탑승했다면?</p>

            <form className="mt-3 flex flex-col gap-3" onSubmit={(event) => event.preventDefault()}>
              <label className="flex flex-col gap-1.5 text-xs text-neutral-600">
                성별
                <select className={field} defaultValue="female">
                  <option value="female">여성</option>
                  <option value="male">남성</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-xs text-neutral-600">
                나이
                <input type="number" min={0} max={100} defaultValue={25} className={field} />
              </label>
              <label className="flex flex-col gap-1.5 text-xs text-neutral-600">
                객실 등급
                <select className={field} defaultValue="1">
                  <option value="1">1등석</option>
                  <option value="2">2등석</option>
                  <option value="3">3등석</option>
                </select>
              </label>
              <button
                type="submit"
                className="mt-1 h-10 rounded-md bg-emerald-400 text-sm font-bold text-neutral-900 shadow-sm transition-colors hover:bg-emerald-500"
              >
                생존 예측하기
              </button>
            </form>

            <div className={`${panel} mt-3 py-3 text-center`}>
              <p className="text-[11px] text-neutral-500">예측 결과 예시</p>
              <p className="mt-1 text-lg font-bold text-emerald-600">생존</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
