"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

// 순서대로 보여 줄 여우 포즈. 모두 발 위치가 같은 전신 그림이고, 얼굴만 있는 face는 넣지 않는다.
const POSES = ["front", "greeting", "guide", "thinking", "working", "success", "empty", "error"] as const;
const CHANGE_MS = 15000;

// 홈 배너의 여우. 15초마다 다음 포즈로 바뀐다. 두 포즈가 겹쳐 잔상이 남지 않도록 전환 효과 없이 바로 바꾼다. 움직임 줄이기를 켠 사용자에게는 첫 포즈만 보여 준다.
export function HomeFox({ className }: { className: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      const next = (current + 1) % POSES.length;
      const image = boxRef.current?.querySelectorAll("img")[next];
      // 다음 그림을 아직 못 받았으면 여우가 사라지지 않게 지금 포즈를 유지한다.
      if (image?.complete && image.naturalWidth > 0) setCurrent(next);
    }, CHANGE_MS);
    return () => clearInterval(timer);
  }, [current]);

  return (
    <div ref={boxRef} role="img" aria-label="도와드림 여우" className={`aspect-square ${className}`}>
      {POSES.map((pose, index) => (
        <Image
          key={pose}
          src={`/mascot/dowadream-fox-${pose}-v2-0.png`}
          alt=""
          fill
          loading={index === 0 ? "eager" : "lazy"}
          sizes="(min-width: 600px) 360px, 240px"
          className={index === current ? "opacity-100" : "opacity-0"}
        />
      ))}
    </div>
  );
}
