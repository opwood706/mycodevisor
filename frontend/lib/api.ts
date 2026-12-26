// FastAPI 백엔드 주소. 배포 환경에서는 NEXT_PUBLIC_API_BASE_URL로 지정한다.
// 로컬에서는 화면과 백엔드의 호스트(localhost / 127.0.0.1)가 같아야 브라우저가 세션 쿠키(SameSite=Lax)를 보낸다.
const LOCAL_HOST =
  typeof window !== "undefined" && window.location.hostname === "localhost" ? "localhost" : "127.0.0.1";
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || `http://${LOCAL_HOST}:8080`;

// 페르소나 API(backend/spokes/guest/persona) 주소. 사주풀이 등 게스트 기능을 제공한다. 배포 환경에서는 NEXT_PUBLIC_PERSONA_API_URL로 지정한다.
export const PERSONA_API_URL =
  process.env.NEXT_PUBLIC_PERSONA_API_URL || "http://127.0.0.1:8000";
