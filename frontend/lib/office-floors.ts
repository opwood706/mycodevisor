import { FIRST_FLOOR } from "@/lib/office-floor-first";
import { SECOND_FLOOR } from "@/lib/office-floor-second";
import type { FloorId, OfficeFloor } from "@/lib/office-layout";

// 사무실의 층 목록. 2D·3D 뷰, 이동 시뮬레이션, 미니맵이 지금 층의 배치를 여기서 꺼내 쓴다.
export const FLOORS: Record<FloorId, OfficeFloor> = { "1f": FIRST_FLOOR, "2f": SECOND_FLOOR };
