"use client";

import type { ReactNode } from "react";
import { useSeoulStore } from "@/lib/seoul-store";

type SeoulSectionProps = {
  id: string;
  children: ReactNode;
};

export function SeoulSection({ id, children }: SeoulSectionProps) {
  const selected = useSeoulStore((state) => state.selectedSectionId === id);

  return selected ? children : null;
}
