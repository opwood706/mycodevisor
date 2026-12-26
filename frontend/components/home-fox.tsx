"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

// 순서대로 보여 줄 여우 포즈. 모두 발 위치가 같은 전신 그림이고, 얼굴만 있는 face는 넣지 않는다.
const POSES = ["front", "greeting", "guide", "thinking", "working", "success", "empty", "error"] as const;
const CHANGE_MS = 15000;

// 홈 배너의 여우. 15초마다 다음 포즈로 바뀐다. 두 포즈가 겹쳐 잔상이 남지 않도록 전환 효과 없이 바로 바꾼다. 움직임 줄이기를 켠 사용자에게는 첫 포즈만 보여 준다.
export function HomeFox({ className }: { className: string }) {
  const [current, setCurrent] = useState(0);
  const [next, setNext] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setNext((current + 1) % POSES.length);
    }, CHANGE_MS);
    return () => clearInterval(timer);
  }, [current]);

  return (
    <div role="img" aria-label="도와드림 여우" className={`aspect-square ${className}`}>
      {POSES.map((pose, index) => (index === current || index === next) && (
        <Image
          key={pose}
          src={`/mascot/dowadream-fox-${pose}-v2-0.png`}
          alt=""
          fill
          loading={index === current ? "eager" : "lazy"}
          sizes="(min-width: 600px) 360px, 240px"
          onLoad={() => {
            if (index === next) {
              setCurrent(index);
              setNext(null);
            }
          }}
          onError={() => {
            if (index === next) setNext(null);
          }}
          className={index === current ? "opacity-100" : "opacity-0"}
        />
      ))}
    </div>
  );
}
