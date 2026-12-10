// FastAPI 백엔드 주소. 배포 환경에서는 NEXT_PUBLIC_API_BASE_URL로 지정한다.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8080";

// 사주 API(Saju/) 주소. 배포 환경에서는 NEXT_PUBLIC_SAJU_API_URL로 지정한다.
export const SAJU_API_URL =
  process.env.NEXT_PUBLIC_SAJU_API_URL || "http://127.0.0.1:8000";
