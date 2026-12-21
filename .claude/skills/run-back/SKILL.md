---
name: run-back
description: "백엔드 서버를 실행하는 명령어를 실행합니다."
disable-model-invocation: true
---
```
conda init powershell
& "$(conda info --base)\shell\condabin\conda-hook.ps1"
conda activate venv
conda env list
python -m pip install -r backend\requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8080 --reload --reload-dir backend
```

## 필수 규칙 (MUST)

### 1. 위치 확인

- MUST: 프로젝트 루트(`backend` 폴더가 있는 곳)에서 시작한다. `backend` 폴더가 없으면 실행하지 않고 현재 경로를 보고한 뒤 멈춘다.
- MUST: `backend` 안에 `main.py`와 `requirements.txt`가 있는지 확인한다. 하나라도 없으면 멈추고 보고한다.

### 2. conda 환경 활성화

- MUST: `conda init powershell`은 매번 실행하지 않는다. PowerShell 프로필 파일을 고치는 명령이므로, conda-hook 실행이 실패하고 `conda` 명령을 찾을 수 없을 때만 한 번 실행하고, 실행 후 "새 터미널을 열어야 적용됩니다"라고 안내한다.
- MUST: 활성화는 `conda-hook.ps1` → `conda activate venv` 순서로 한다.
- MUST: `conda env list` 결과에서 `venv` 환경 옆에 `*` 표시가 있는지 확인한다. 없으면 활성화 실패로 보고 다음 단계로 넘어가지 않는다.
- MUST: `venv` 환경이 아예 없으면 임의로 `conda create`를 실행하지 않는다. 환경이 없다고 보고하고 사용자에게 확인을 받는다.
- MUST: `python -c "import sys; print(sys.executable)"` 결과 경로에 `envs\venv`가 들어 있는지 확인한다. 시스템 Python이면 멈추고 보고한다.

### 3. 패키지 설치

- MUST: `pip`이 아니라 `python -m pip`로 설치한다(활성화된 환경의 pip을 확실히 쓰기 위함).
- MUST: 설치가 실패하면 서버를 실행하지 않는다. 실패한 패키지 이름과 에러 마지막 몇 줄을 보고한다.
- MUST: `requirements.txt`를 임의로 수정하거나 버전을 바꾸지 않는다. 수정이 필요해 보이면 제안만 한다.

### 4. 포트 확인

- MUST: 서버 실행 전에 8080 포트가 비어 있는지 확인한다.

```
Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
```

- MUST: 이미 사용 중이면 해당 프로세스 ID와 이름(`Get-Process -Id <PID>`)을 보고하고 멈춘다. 사용자 확인 없이 프로세스를 종료하지 않는다.
- MUST: 포트와 호스트는 `127.0.0.1:8080`으로 고정한다. 임의로 다른 포트나 `0.0.0.0`으로 바꾸지 않는다(프론트엔드 5173이 8080을 바라보고 있음).

### 5. 서버 실행

- MUST: `cd backend` 하지 않고 프로젝트 루트에서 `backend.main:app`으로 실행한다. `main.py`가 `backend.spokes...` 경로로 import하므로 `backend` 안에서 `main:app`으로 실행하면 워커가 `ModuleNotFoundError: No module named 'backend'`로 죽는다.
- MUST: `--reload-dir backend`를 빼지 않는다. 루트에서 `--reload`만 쓰면 `frontend/`와 `node_modules`까지 감시한다.
- MUST: uvicorn은 `--reload`로 계속 떠 있는 명령이므로 백그라운드로 실행해 대화가 멈추지 않게 한다.
- MUST: 실행 후 3~5초 기다린 뒤 서버가 실제로 떴는지 확인한다. `--reload`는 워커가 죽어도 포트를 잡고 있어 요청이 거부되지 않고 멈추므로, 반드시 타임아웃을 준다.

```
Invoke-WebRequest -Uri http://127.0.0.1:8080/docs -UseBasicParsing -TimeoutSec 10 | Select-Object StatusCode
```

- MUST: 200이 아니거나 연결이 거부되면 uvicorn 로그의 마지막 에러(ImportError, ModuleNotFoundError, SyntaxError 등)를 찾아 보고한다. 원인 코드를 사용자 확인 없이 고치지 않는다.

### 6. 결과 보고

- MUST: 끝나면 아래를 짧게 보고한다.
  - 활성화된 환경 이름과 Python 경로
  - 서버 주소: `http://127.0.0.1:8080` / API 문서: `http://127.0.0.1:8080/docs`
  - 실행 성공 여부(실패 시 원인 한 줄)
