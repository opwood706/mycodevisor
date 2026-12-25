"use client";

import Image from "next/image";
import Link from "next/link";
import { officePath, useAppStore } from "@/lib/app-store";
import { FLOOR_NAMES } from "@/lib/office-layout";

// 제1사무실 바로가기. 관리자는 관리자모드 사무실로 가고, 로그인하지 않았으면 사무실 화면이 로그인을 안내한다.
export function HomeOfficeLink({ className, imageClassName }: { className: string; imageClassName: string }) {
  const isAdmin = useAppStore((state) => state.isAdmin);
  return (
    <Link href={officePath(isAdmin)} aria-label={`${FLOOR_NAMES["1f"]}로 이동`} className={className}>
      <Image src="/shortcuts/office.webp" alt="" width={56} height={56} className={imageClassName} />
      <span>{FLOOR_NAMES["1f"]}</span>
    </Link>
  );
}
