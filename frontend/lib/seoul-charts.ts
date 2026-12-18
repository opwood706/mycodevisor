import { API_BASE_URL } from "@/lib/api";

// 백엔드 ChartInfo와 필드명이 같아야 한다.
export type ChartInfo = {
  name: string;
  group: "correlation" | "heatmap";
  label: string;
  description: string;
  width: number;
  height: number;
};

export function chartImageUrl(name: string): string {
  return `${API_BASE_URL}/seoul/charts/${encodeURIComponent(name)}`;
}

export async function fetchCharts(): Promise<ChartInfo[]> {
  const response = await fetch(`${API_BASE_URL}/seoul/charts`);
  if (!response.ok) {
    throw new Error("그래프 목록을 불러오지 못했습니다.");
  }
  return (await response.json()) as ChartInfo[];
}
