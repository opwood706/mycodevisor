---
name: run-front
description: "프론트엔드 서버를 실행하는 명령어를 실행합니다."  
disable-model-invocation: true
---
```
cd frontend
npm ci
npm run dev
```

## 필수 규칙 (MUST)

### 1. 위치 확인

- MUST: 프로젝트 루트(`frontend` 폴더가 있는 곳)에서 시작한다. `frontend` 폴더가 없으면 현재 경로를 보고하고 멈춘다.
- MUST: `frontend` 안에 `package.json`이 있고, 그 안의 `scripts`에 `dev`가 있는지 확인한다. 없으면 멈추고 보고한다.

### 2. Node 환경 확인

- MUST: `node -v`, `npm -v`로 설치 여부와 버전을 확인한다. 명령을 찾을 수 없으면 멈추고 Node.js 설치가 필요하다고 보고한다.
- MUST: `package.json`에 `engines.node`가 있으면 현재 버전이 그 범위에 맞는지 확인하고, 맞지 않으면 경고한다.

### 3. 패키지 설치 (npm ci)

- MUST: `npm ci`는 `package-lock.json`이 있어야 동작한다. 파일이 없으면 임의로 `npm install`로 바꾸지 말고, 없다고 보고한 뒤 사용자에게 확인을 받는다.
- MUST: `npm ci`는 `node_modules`를 지우고 다시 설치하므로 느리다. 아래 두 경우에만 실행하고, 그 외에는 건너뛰고 "설치 생략"이라고 알린다.
  - `node_modules` 폴더가 없을 때
  - `package-lock.json`이 `node_modules\.package-lock.json`보다 최근에 수정되었을 때
- MUST: `package.json`과 `package-lock.json`을 임의로 수정하지 않는다. `npm audit fix`도 실행하지 않는다.
- MUST: 설치가 실패하면(예: lock 파일과 package.json 불일치, EPERM 파일 잠김) 개발 서버를 실행하지 않는다. 에러 마지막 몇 줄을 보고한다. EPERM이면 "실행 중인 개발 서버나 에디터가 파일을 잡고 있을 수 있습니다"라고 안내한다.

### 4. 포트 확인

- MUST: 실행 전에 5173 포트가 비어 있는지 확인한다.

```
Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
```

- MUST: 이미 사용 중이면 프로세스 ID와 이름(`Get-Process -Id <PID>`)을 보고하고 멈춘다. 사용자 확인 없이 프로세스를 종료하지 않는다.
- MUST: `package.json`의 `dev` 스크립트가 `next dev -H 127.0.0.1 -p 5173`인지 확인한다. `-p`를 빼면 Next.js는 기본 3000 포트를 쓰고, 막혀 있으면 다른 포트로 조용히 옮겨 가서 백엔드 CORS 설정(5173 허용)과 어긋난다. `-p 5173`을 명시하면 포트가 막혔을 때 다른 포트로 옮기지 않고 에러로 멈춘다. 스크립트가 다르면 임의로 고치지 말고 보고한다.
- MUST: 백엔드 8080 포트가 열려 있는지도 확인한다. 안 떠 있어도 프론트는 실행하되, "백엔드가 꺼져 있어 API 호출은 실패합니다. /run-back을 먼저 실행하세요"라고 알린다.

### 5. 개발 서버 실행

- MUST: `npm run dev`는 계속 떠 있는 명령이므로 백그라운드로 실행해 대화가 멈추지 않게 한다.
- MUST: 로그에 `✓ Ready`가 뜰 때까지 기다린 뒤 실제로 응답하는지 확인한다. `-H 127.0.0.1`로 묶여 있으므로 `127.0.0.1`로 확인한다. Next.js는 페이지를 처음 요청할 때 컴파일하므로 첫 응답이 느릴 수 있다(타임아웃을 넉넉히 준다).

```
Invoke-WebRequest -Uri http://127.0.0.1:5173 -UseBasicParsing -TimeoutSec 30 | Select-Object StatusCode
```

- MUST: 200이 아니거나 연결이 거부되면 Next.js 로그의 에러(Module not found, `next.config.ts` 오류, 서버 컴포넌트에서 `useState` 등을 써서 `"use client"`가 빠진 경우 등)를 찾아 보고한다. 원인 코드나 `next.config.ts` 파일을 사용자 확인 없이 고치지 않는다.
- MUST: 로그에 "Another next dev server is already running" 같은 메시지가 뜨면, 같은 `frontend` 폴더에서 다른 `next dev`가 실행 중이라는 뜻이다. 그 프로세스를 사용자 확인 없이 종료하지 않고 보고한다.
- 참고: `next dev`는 `frontend/AGENTS.md`와 `next-env.d.ts`를 자동으로 만든다. 정상 동작이므로 지우거나 고치지 않는다.

### 6. 결과 보고

- MUST: 끝나면 아래를 짧게 보고한다.
  - Node/npm 버전, 패키지 설치 실행 또는 생략 여부
  - 접속 주소: `http://127.0.0.1:5173` (`http://localhost:5173`도 가능)
  - 백엔드(8080) 연결 상태
  - 실행 성공 여부(실패 시 원인 한 줄)
