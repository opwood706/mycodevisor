---
name: dowadream-refactoring
description: "MVC 구조의 spoke(예: seoul)를 titanic과 같은 헥사고날 + 클린 아키텍처 + DDD 폴더 구조로 재구성하는 스캐폴딩. 계층 골격을 만들고 기존 파일의 이동 계획을 제안합니다. 사용법: /dowadream-refactoring seoul"
argument-hint: "[spoke 이름 또는 경로]"
---
# dowadream-refactoring

대상: `$ARGUMENTS`

기준 구조: `backend/spokes/workspace/titanic`. 폴더 구조는 titanic을 따르되, titanic의 오타와 배치 오류는 고친다.
- `viwe_model` → `view_model`, `TItanic...` → 올바른 PascalCase 클래스명
- `output_port`, `repository_port` → `use_cases/ports/output/`

## 목표 구조

```text
<spoke>/
├── adapter/
│   ├── inbound/
│   │   ├── agent/          <n>_agent_controller.py, <n>_agent_presenter.py, <n>_intent_keywords.py
│   │   └── api/v1/
│   │       ├── router/     <n>_router.py        ← 기존 controller/
│   │       ├── schema/     <n>_schema.py        ← 기존 model/ 중 Pydantic API 계약
│   │       ├── presenter/  <n>_presenter.py
│   │       └── view_model/ <n>_view_model.py
│   └── outbound/
│       ├── repositories/   supabase_<n>_repository.py  ← service의 파일·외부 I/O
│       ├── mappers/        <n>_mapper.py
│       └── orm/            <n>_orm.py
├── domain/
│   ├── entities/           <n>_entity.py        ← 기존 model/ 중 도메인 모델
│   ├── vos/
│   ├── strategies/                              ← 기존 strategy/
│   └── constants/
├── use_cases/
│   ├── dtos/               <n>_input_dto.py, <n>_output_dto.py
│   ├── interactors/        <n>_interactors.py   ← 기존 service/
│   └── ports/
│       ├── <n>_use_case.py
│       ├── input/          <n>_input_port.py
│       └── output/         <n>_output_port.py, <n>_repository_port.py
└── data/                                        (그대로 둔다)
```

의존 방향: `adapter → use_cases → domain`. `domain`은 FastAPI, Pydantic, Supabase, pandas I/O를 import하지 않는다.

## 절차

### 1. 대상 확인
- 인자가 이름이면 `backend/spokes/**/<이름>/` 에서 폴더를 찾는다. 없거나 여러 개면 멈추고 경로를 묻는다. 인자가 없으면 묻는다.
- 이름은 snake_case 영문이어야 한다.

### 2. 스캐폴딩 실행 (프로젝트 루트에서)

```
python "${CLAUDE_SKILL_DIR}/scripts/scaffold.py" <spoke 경로>
```

- 스크립트는 없는 폴더·`__init__.py`·클래스 골격(`.claude/rules/naming-convention.md` 형식)만 만든다. 내용이 있는 파일은 건드리지 않고, 빈 파일만 골격으로 채운다.
- 아무것도 이동·이름 변경·삭제하지 않는다. 미리 보려면 `--dry-run`을 붙인다.

### 3. 결과 보고
스크립트 출력을 그대로 요약한다.
- created / filled 파일 목록
- **확인 필요**: 클래스명과 파일명이 다른 파일, 다른 spoke 이름이 들어간 파일(복사 잔재), 오타 폴더
- **이동 계획** 표: 기존 파일 → 제안 위치, 이유, 대상 충돌 여부
- `(확인 필요)` 행(예: `builder/`, `handler/`, `observer/`)은 titanic에 대응 계층이 없다. 위치를 사용자에게 제안하고 결정을 받는다.

### 4. 이동 (사용자 승인 후에만)
- MUST: 이동 계획을 보여 주고 승인을 받기 전에는 파일을 옮기거나 코드를 고치지 않는다. 일부만 승인하면 그 행만 진행한다.
- `git mv`로 옮겨 이력을 유지한다. 대상에 골격만 있으면 골격을 지우고 옮긴다. 대상에 코드가 있으면 멈추고 묻는다.
- 클래스명을 파일명 기준 PascalCase로 맞추고, 그 클래스를 import하는 모든 곳을 함께 고친다.
  - `grep -rn "spokes.<경로>.<옛 폴더>" backend` 로 참조를 전부 찾는다 (`backend/spokes/admin/main.py` 포함).
- 비즈니스 로직은 바꾸지 않는다. 위치·import·클래스명만 바꾼다. service의 I/O를 repository로 분리하는 일처럼 로직을 나누는 작업은 따로 승인을 받는다.
- API 경로(`prefix`, 엔드포인트), 요청·응답 필드명은 유지한다. 프론트엔드가 그대로 쓰고 있다.
- 빈 옛 폴더(`controller/`, `model/`, `service/` …)는 그 안의 파일이 모두 옮겨지고 참조가 0일 때만 삭제한다.

### 5. 검증
conda `venv` 환경, 프로젝트 루트에서:

```
python -c "import backend.spokes.admin.main as m; print(len(m.app.routes))"
grep -rn "spokes\.<경로>\.\(controller\|model\|service\)" backend
```

- import 오류 0, 옛 경로 참조 0이어야 한다.
- 옮기기 전후의 라우트 수가 같아야 한다.
- 가능하면 `/run-back` 으로 서버를 띄워 `/docs`에서 해당 API를 확인한다. 확인하지 못한 항목은 사유와 함께 보고한다.
