@AGENTS.md
# AGENTS.md

이 프로젝트의 모든 에이전트 작업은 아래 아키텍처 경계와 코딩 원칙을 따른다.

## 1. 데이터 흐름 규칙 (Supabase 경계)

프론트엔드와 Supabase 사이의 **모든 입출력은 반드시 백엔드(`backend/`)를 경유**한다.

- **입력(저장) 경로**: `Frontend` → `Backend (FastAPI)` → `Supabase`
  - 프론트엔드에서 입력된 모든 데이터(로그인 자격 증명, 채팅 메시지, 사용자 데이터 등)는 반드시 백엔드 API를 거쳐 검증 후 Supabase에 저장한다.
- **출력(조회) 경로**: `Supabase` → `Backend (FastAPI)` → `Frontend`
  - Supabase에서 조회하거나 응답받은 데이터는 반드시 백엔드를 거쳐 필요한 형태로 정제한 뒤 프론트엔드로 전달한다.
- **직접 통신 금지**: `frontend/`에서는 `@supabase/supabase-js` 설치, Supabase URL/REST/Auth 직접 호출을 하지 않는다.
- **인증 정보 격리**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` 등 모든 Supabase 키는 `backend/.env`에서만 관리하며 프론트엔드 번들·환경 변수에 노출하지 않는다.

## 2. 작업 원칙 (Karpathy Guidelines)

1. **Think Before Coding (코딩 전 명확화)**
   - 모호한 요구사항이나 스키마(테이블명, 컬럼명, API 입출력)를 추측으로 채우지 말고, 구현 전 질문하거나 기존 파일을 먼저 확인한다.
   - 여러 해석이 가능하면 임의로 선택하지 말고 트레이드오프를 짧게 제시한다.

2. **Simplicity First (단순함 우선)**
   - 요청을 해결하는 가장 단순하고 직접적인 코드만 작성한다.
   - 요청하지 않은 추상화, 과도한 일반화, 당장 쓰지 않는 옵션·유틸리티를 만들지 않는다.

3. **Surgical Changes (최소 범위 수정)**
   - 현재 작업과 직접 관련된 파일과 줄만 정확히 수정한다.
   - 요청과 무관한 기존 코드 리팩토링, 포맷 변경, 주석 삭제를 하지 않는다.

4. **Goal-Driven Execution (검증 기반 완료)**
   - 변경 후에는 타입 검사, 빌드, 실행 테스트 등 관찰 가능한 검증을 직접 수행하고 실제 결과를 확인한 뒤 완료를 보고한다.
