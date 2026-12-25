import { useId } from "react";

// 사이트 이름 글자. D는 마스코트 가슴의 로고 모양이고, 어두운 배경에서는 잘 보이도록 더 밝은 파란색을 쓴다.
export function BrandName({ onDark = false }: { onDark?: boolean }) {
  const gradientId = useId();
  return (
    <>
      Najom
      <svg viewBox="0 0 102.5 100" aria-hidden="true" className="mr-[0.05em] ml-[0.07em] inline-block h-[0.72em] w-auto align-baseline">
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={onDark ? "[stop-color:#66ceff]" : "[stop-color:#0e9bff] dark:[stop-color:#66ceff]"} />
          <stop offset="1" className={onDark ? "[stop-color:#3f8cff]" : "[stop-color:#0050ff] dark:[stop-color:#3f8cff]"} />
        </linearGradient>
        <path fill={`url(#${gradientId})`} d="M9.4 0H53.6C81.2 0 102.5 20.0 102.5 47.0C102.5 76.7 78.2 100 44.8 100H0L15.4 32.5H41.5L31.4 74.6H47.6C64.5 74.6 77.8 63.6 77.8 47.0C77.8 36.0 69.1 24.8 53.3 24.8H17.0Z" />
      </svg>
      owa
    </>
  );
}
