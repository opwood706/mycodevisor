// FastAPI 백엔드 주소. 배포 환경에서는 NEXT_PUBLIC_API_BASE_URL로 지정한다.
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8080";

// 페르소나 API(backend/spokes/guest/persona) 주소. 사주풀이 등 게스트 기능을 제공한다. 배포 환경에서는 NEXT_PUBLIC_PERSONA_API_URL로 지정한다.
export const PERSONA_API_URL =
  process.env.NEXT_PUBLIC_PERSONA_API_URL || "http://127.0.0.1:8000";
