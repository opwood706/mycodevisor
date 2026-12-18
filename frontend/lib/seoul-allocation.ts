// 백엔드 seoul/strategy/ 전략 이름(value)과 화면 표시 이름(label)
export const STRATEGIES = [
  { value: "equal", label: "균등 배분" },
  { value: "proportional", label: "비례 배분" },
  { value: "weighted", label: "가중치 배분" },
  { value: "greedy", label: "탐욕 알고리즘" },
  { value: "integer_programming", label: "정수 계획법" },
] as const;

export function strategyLabel(value: string): string {
  return STRATEGIES.find((strategy) => strategy.value === value)?.label ?? value;
}

// 시뮬레이션 설정 폼의 입력값 (입력 중에는 문자열로 둔다)
export type SimulationConditions = {
  year: string;
  target: string;
  minimum: string;
  maximum: string;
  strategy: string;
};

// 백엔드 AllocationSession, AllocationResult와 필드명이 같아야 한다.
export type AllocationSession = {
  year: number;
  total_count: number;
  min_per_district: number;
  max_per_district: number;
  strategy: string;
  district: string;
  crime_count: number;
  arrest_count: number;
  cctv_count: number;
  population: number;
};

export type AllocationResult = {
  year: number;
  total_count: number;
  strategy: string;
  edited_district: {
    district: string;
    crime_count: number;
    arrest_count: number;
    cctv_count: number;
    population: number;
    crime_per_10k_people: number;
  };
  allocations: { district: string; new_cctv_count: number }[];
};
