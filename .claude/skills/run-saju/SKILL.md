---
name: run-saju
description: "페르소나 API 서버(backend/spokes/guest/persona/)를 실행하는 명령어를 실행합니다. 사주풀이(POST /saju)도 이 서버가 제공합니다."
disable-model-invocation: true
---

```
cd backend/spokes/guest/persona
& "$(conda info --base)\shell\condabin\conda-hook.ps1"
conda activate venv
conda env list
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

## 필수 규칙 (MUST)

### 1. 위치 확인
- MUST: 프로젝트 루트에서 시작한다. `backend/spokes/guest/persona` 폴더가 없으면 실행하지 않고 현재 경로를 보고한 뒤 멈춘다.
- MUST: `backend/spokes/guest/persona` 안에 `main.py`와 `requirements.txt`가 있는지 확인한다. 하나라도 없으면 멈추고 보고한다.

### 2. conda 환경 활성화
- MUST: 활성화는 `conda-hook.ps1` → `conda activate venv` 순서로 한다. 백엔드(`/run-back`)와 같은 `venv` 환경을 쓴다.
- MUST: `conda-hook.ps1` 실행이 실패하고 `conda` 명령을 찾을 수 없을 때만 `conda init powershell`을 한 번 실행하고, "새 터미널을 열어야 적용됩니다"라고 안내한다.
- MUST: `conda env list` 결과에서 `venv` 옆에 `*` 표시가 있는지 확인한다. 없으면 활성화 실패로 보고 다음 단계로 넘어가지 않는다.
- MUST: `venv` 환경이 없으면 임의로 `conda create`를 실행하지 않는다. 없다고 보고하고 사용자에게 확인을 받는다.
- MUST: `python -c "import sys; print(sys.executable)"` 결과 경로에 `envs\venv`가 들어 있는지 확인한다. 시스템 Python이면 멈추고 보고한다.

### 3. 패키지 설치
- MUST: `pip`이 아니라 `python -m pip`로 설치한다.
- MUST: 설치가 실패하면 서버를 실행하지 않는다. 실패한 패키지 이름과 에러 마지막 몇 줄을 보고한다.
- MUST: `requirements.txt`를 임의로 수정하지 않는다. 수정이 필요해 보이면 제안만 한다.

### 4. 포트 확인
- MUST: 서버 실행 전에 8000 포트가 비어 있는지 확인한다.

```
Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
```

- MUST: 이미 사용 중이면 프로세스 ID, 이름, 실행 명령(`Get-CimInstance Win32_Process -Filter "ProcessId=<PID>"`의 `CommandLine`)을 보고하고 멈춘다. 그 프로세스가 이미 떠 있는 페르소나 API라면 `http://127.0.0.1:8000/persona`가 응답하는지 확인해 "이미 실행 중"이라고 알린다. 사용자 확인 없이 프로세스를 종료하지 않는다.
- MUST: 포트와 호스트는 `127.0.0.1:8000`으로 고정한다. 프론트엔드의 `NEXT_PUBLIC_PERSONA_API_URL` 기본값(`frontend/lib/api.ts`)이 `http://127.0.0.1:8000`을 바라보고 있다.
- 참고: 페르소나 API의 CORS 기본값은 `http://127.0.0.1:5173`, `http://localhost:5173`이다. 다른 주소에서 호출하면 `CORS_ORIGINS` 환경 변수로 지정해야 한다.

### 5. 서버 실행
- MUST: uvicorn은 `--reload`로 계속 떠 있는 명령이므로 백그라운드로 실행해 대화가 멈추지 않게 한다.
- MUST: 실행 후 3~5초 기다린 뒤 서버가 실제로 떴는지 확인한다. `GET /persona` 응답 본문이 `{"message":"Persona"}`인지 보고, 사주풀이가 계산되는지 `POST /saju`도 확인한다(200과 `pillars`가 있어야 한다).

```
Invoke-WebRequest -Uri http://127.0.0.1:8000/persona -UseBasicParsing | Select-Object StatusCode, Content
Invoke-WebRequest -Uri http://127.0.0.1:8000/saju -Method Post -ContentType "application/json" -Body '{"birth_date":"1995-03-15"}' -UseBasicParsing | Select-Object StatusCode
```

- MUST: 200이 아니거나 연결이 거부되면 uvicorn 로그의 마지막 에러(ImportError, ModuleNotFoundError, SyntaxError 등)를 찾아 보고한다. 원인 코드를 사용자 확인 없이 고치지 않는다.

### 6. 결과 보고
- MUST: 끝나면 아래를 짧게 보고한다.
  - 활성화된 환경 이름과 Python 경로
  - 서버 주소: `http://127.0.0.1:8000` / API 문서: `http://127.0.0.1:8000/docs`
  - 실행 성공 여부(실패 시 원인 한 줄)
