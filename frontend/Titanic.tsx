import { Ship } from "lucide-react";

const STEPS = [
  { step: "1. 데이터 탐색", label: "학습 데이터", value: "891명" },
  { step: "2. 전처리", label: "테스트 데이터", value: "418명" },
  { step: "3. 모델 학습", label: "학습 데이터 생존자", value: "342명" },
  { step: "4. 생존 예측", label: "학습 데이터 생존율", value: "38.4%" },
] as const;

const ALGORITHMS = [
  { name: "Logistic Regression", accuracy: 79 },
  { name: "Decision Tree", accuracy: 77 },
  { name: "Random Forest", accuracy: 82 },
  { name: "KNN", accuracy: 75 },
] as const;

const panel = "rounded-xl border border-[#2c3d49] bg-[#13222d]";
const field =
  "h-10 w-full rounded-lg border border-[#2c3d49] bg-[#0d1820] px-3 text-sm text-white outline-none focus:border-[#8adbc6]";

export default function Titanic() {
  return (
    <div className="mx-auto w-full max-w-[830px] overflow-hidden rounded-2xl bg-[#0d1820] text-white">
      <img
        src="/titanic-banner.png"
        alt="침몰하는 타이타닉호와 연인"
        className="block aspect-[3/1] w-full object-cover"
      />

      <div className="m-1.5 rounded-xl border border-[#2c3d49] bg-[#172630] p-4">
        <header className="flex items-start justify-between border-b border-[#2c3d49] pb-3">
          <div className="flex items-center gap-3">
            <Ship className="size-5" aria-hidden="true" />
            <div>
              <h1 className="text-lg font-bold">타이타닉 생존자 예측</h1>
              <p className="text-[11px] text-neutral-400">Titanic · Machine Learning Project</p>
            </div>
          </div>
          <span className="rounded-full bg-[#24343f] px-2.5 py-1 text-[10px] font-semibold text-neutral-300">
            실습 프로젝트 01
          </span>
        </header>

        <section className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {STEPS.map(({ step, label, value }) => (
            <div key={step}>
              <p className="mb-3 text-[11px] text-neutral-300">{step}</p>
              <div className={`${panel} px-3 py-3`}>
                <p className="text-[11px] text-neutral-300">{label}</p>
                <p className="mt-1 text-lg font-bold">{value}</p>
              </div>
            </div>
          ))}
        </section>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <section className={`${panel} p-4`}>
            <h2 className="text-sm font-bold">알고리즘 성능 비교</h2>
            <p className="mt-1 text-[11px] text-neutral-400">정확도 · 예시 데이터</p>
            <ul className="mt-4 flex flex-col gap-4">
              {ALGORITHMS.map(({ name, accuracy }) => (
                <li key={name}>
                  <div className="mb-1.5 flex justify-between text-[11px]">
                    <span>{name}</span>
                    <span>{accuracy}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#24343f]">
                    <div
                      className="h-full rounded-full bg-[#8adbc6]"
                      style={{ width: `${accuracy}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${panel} p-4`}>
            <h2 className="text-sm font-bold">나의 생존 가능성 예측</h2>
            <p className="mt-1 text-[11px] text-neutral-400">내가 타이타닉에 탑승했다면?</p>

            <form className="mt-3 flex flex-col gap-3" onSubmit={(event) => event.preventDefault()}>
              <label className="flex flex-col gap-1.5 text-[11px]">
                성별
                <select className={field} defaultValue="female">
                  <option value="female">여성</option>
                  <option value="male">남성</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[11px]">
                나이
                <input type="number" min={0} max={100} defaultValue={25} className={field} />
              </label>
              <label className="flex flex-col gap-1.5 text-[11px]">
                객실 등급
                <select className={field} defaultValue="1">
                  <option value="1">1등석</option>
                  <option value="2">2등석</option>
                  <option value="3">3등석</option>
                </select>
              </label>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#8adbc6] text-xs font-semibold text-[#0d1820] transition-opacity hover:opacity-90"
              >
                생존 예측하기
              </button>
            </form>

            <div className={`${panel} mt-3 bg-transparent py-3 text-center`}>
              <p className="text-[11px] text-neutral-400">예측 결과 예시</p>
              <p className="mt-1 text-lg font-bold text-[#3ddc97]">생존</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
