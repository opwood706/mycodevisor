import COLLIDERS from "@/lib/office-colliders.json";
import { AGENT_ROOM_NAME, FLOOR_NAMES, MEETING_ROOM_NAME, type FloorId, type Point3 } from "@/lib/office-layout";

// 사무실의 층별 정보. 방과 가구의 모양은 Blender로 만들어 빛을 구운 3D 파일(model + lightMap)이고,
// 여기에는 그 위에 얹는 여우 그림·이름표·문과, 직원이 피해 갈 가구 자리를 적는다.
// 좌표는 직원 자리와 같다(x 오른쪽 벽, y 왼쪽 벽). 높이(z, h)만 3D 월드 단위다.

// home: 메인화면, elevator: 다른 층, meeting: 제1회의실, agent: 제2회의실
export type DoorId = "home" | "elevator" | "meeting" | "agent";
export type Volume = { x: number; y: number; z: number; w: number; d: number; h: number };
export type OfficeDoor = { id: DoorId; hit: Volume }; // hit: 누를 수 있는 범위
export type FloorLabel = { door: DoorId; text: string; sub: string; at: Point3 }; // 문 위에 떠 있는 이름표(눌러도 들어간다)
export type FoxFigure = { src: string; ratio: number; height: number; at: Point3 }; // ratio: 그림의 가로/세로
export type WallSign = { title: string; sub: string; at: Point3; width: number; height: number }; // 오른쪽 벽(y=0)에 거는 명패. at은 명패의 가운데
export type OfficeFloor = {
  id: FloorId;
  name: string;
  badge: string; // 왼쪽 위 제목 옆 이름표
  model: string;
  lightMap: string;
  minimap: { ground: string; furniture: string };
  figures: FoxFigure[];
  sign?: WallSign; // 2층 간판은 3D 파일에 들어 있다.
  labels: FloorLabel[];
  doors: OfficeDoor[];
  colliders: number[][]; // 직원이 지나갈 수 없는 가구 자리 [x, y, 너비, 깊이]
  wanderSpots: Point3[]; // 대기 중인 직원이 산책 삼아 들르는 장소. 첫 번째는 반드시 빈 바닥이어야 한다.
};

const spot = (x: number, y: number): Point3 => ({ x, y, z: 0 });

export const FLOORS: Record<FloorId, OfficeFloor> = {
  // 1층 제1사무실(실무/오퍼레이션): 스태프와 고객, 총괄 비서
  "1f": {
    id: "1f",
    name: FLOOR_NAMES["1f"],
    badge: `${FLOOR_NAMES["1f"]} · 1F · 실무 / 오퍼레이션`,
    model: "/office/floor-1.glb",
    lightMap: "/office/floor-1-light.webp",
    minimap: { ground: "#dbe6f8", furniture: "#6f8cc4" },
    figures: [
      { src: "/office/fox-greeting.webp", ratio: 0.79, height: 2.1, at: { x: 14.55, y: 11.75, z: 0.2 } },
      { src: "/office/fox-police.webp", ratio: 0.77, height: 0.82, at: { x: 15.48, y: 5.35, z: 0.72 } },
      { src: "/office/fox-captain.webp", ratio: 0.67, height: 0.82, at: { x: 15.48, y: 6.35, z: 0.72 } },
      { src: "/office/fox-success.webp", ratio: 0.77, height: 0.78, at: { x: 15.48, y: 7.35, z: 0.72 } },
    ],
    sign: { title: FLOOR_NAMES["1f"], sub: "STAFF LOUNGE", at: { x: 7.8, y: 0, z: 1.68 }, width: 2.05, height: 0.66 },
    labels: [
      { door: "elevator", text: "엘리베이터", sub: "2F 이동", at: { x: 1.3, y: 1.3, z: 2.75 } },
      { door: "meeting", text: MEETING_ROOM_NAME, sub: "인증된 팀원", at: { x: 0, y: 3.95, z: 2.1 } },
      { door: "agent", text: AGENT_ROOM_NAME, sub: "누구나", at: { x: 5.95, y: 0, z: 2.1 } },
    ],
    doors: [
      { id: "elevator", hit: { x: 0, y: 0, z: 0, w: 2.6, d: 2.6, h: 2.6 } },
      { id: "meeting", hit: { x: 0, y: 3.3, z: 0, w: 0.2, d: 1.3, h: 1.9 } },
      { id: "agent", hit: { x: 5.3, y: 0, z: 0, w: 1.3, d: 0.2, h: 1.9 } },
      { id: "home", hit: { x: 5.2, y: 15.8, z: 0, w: 4, d: 0.6, h: 2.1 } },
    ],
    colliders: COLLIDERS["1f"],
    wanderSpots: [spot(4.6, 5.2), spot(8.6, 4.2), spot(14.6, 5.4), spot(10.7, 11.2), spot(9.6, 9.0), spot(7.2, 15.1), spot(3.4, 8.0), spot(10.2, 6.6)],
  },
  // 2층 제2사무실(R&D LOUNGE, 전략/연구): LLM 임원과 매니저, 총괄 비서
  "2f": {
    id: "2f",
    name: FLOOR_NAMES["2f"],
    badge: `${FLOOR_NAMES["2f"]} · 2F · 전략 / 연구`,
    model: "/office/floor-2.glb",
    lightMap: "/office/floor-2-light.webp",
    minimap: { ground: "#9a6547", furniture: "#22315a" },
    figures: [{ src: "/office/fox-greeting.webp", ratio: 0.79, height: 1.9, at: { x: 10.75, y: 7.35, z: 0.07 } }],
    labels: [],
    doors: [{ id: "elevator", hit: { x: 0.1, y: 6.2, z: 0, w: 2.6, d: 2.6, h: 2.6 } }],
    colliders: COLLIDERS["2f"],
    wanderSpots: [spot(4.4, 9.4), spot(5.8, 4.8), spot(10.2, 5.0), spot(12.6, 6.3), spot(10.4, 9.8), spot(9.9, 13.4), spot(6.0, 10.6), spot(12.3, 3.6)],
  },
};
