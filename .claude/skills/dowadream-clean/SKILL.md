---
name: dowadream-clean
description: "사용자가 만들어 둔 기능 폴더에 헥사고날 + 클린 아키텍처 + DDD 구조(titanic·seoul 패턴)의 폴더와 클래스 골격 파일을 생성합니다. 사용법: /dowadream-clean backend/spokes/abc"
argument-hint: "[기능 폴더 경로]"
---
# dowadream-clean

대상 경로: `$ARGUMENTS`

기준 패턴: `backend/spokes/workspace/titanic`, `backend/spokes/workspace/seoul`이 공통으로 가진 구조.

## 생성 구조 (`abc` 예시)

```text
abc/
├── __init__.py
├── adapter/
│   ├── inbound/
│   │   ├── agent/          abc_agent_controller.py, abc_agent_presenter.py, abc_intent_keywords.py
│   │   └── api/v1/
│   │       ├── presenter/  abc_presenter.py
│   │       ├── router/     abc_router.py
│   │       ├── schema/     abc_schema.py
│   │       └── view_model/ abc_view_model.py
│   └── outbound/
│       ├── mappers/        abc_mapper.py
│       ├── orm/            abc_orm.py
│       └── repositories/   supabase_abc_repository.py
├── domain/
│   ├── constants/          abc_constants.py
│   ├── entities/           abc_entity.py
│   ├── strategies/         abc_strategy.py
│   └── vos/                abc_vo.py
└── use_cases/
    ├── dtos/               abc_input_dto.py, abc_output_dto.py
    ├── interactors/        abc_interactors.py
    └── ports/
        ├── abc_use_case.py
        ├── input/          abc_input_port.py
        └── output/         abc_output_port.py, abc_repository_port.py
```

- 모든 폴더에 `__init__.py`를 만든다 (빈 파일).
- 그 외 파일에는 파일명을 PascalCase로 바꾼 클래스와 기본 생성자를 넣는다 (`abc_input_dto.py` → `class AbcInputDto:`).

```python
class AbcInputDto:
    def __init__(self):
        pass
```

의존 방향: `adapter → use_cases → domain`.

## 절차

1. **대상 확인**
   - 인자가 없으면 경로를 묻는다.
   - 폴더가 없으면 만들지 않는다. "기능 폴더를 먼저 만드세요"라고 안내하고 멈춘다.
   - 폴더 이름(마지막 경로)은 snake_case 영문이어야 한다. 아니면 멈추고 보고한다.
2. **실행** (프로젝트 루트에서)

   ```
   python "${CLAUDE_SKILL_DIR}/scripts/scaffold.py" <기능 폴더 경로>
   ```

   - 내용이 있는 파일은 덮어쓰지 않는다. 빈 파일만 골격으로 채운다.
   - 미리 보려면 `--dry-run`을 붙인다.
3. **보고**: created / filled / kept 개수와 created·filled 파일 목록을 요약한다.
4. 클래스 골격 외의 코드(메서드, import, 라우터 등록)는 사용자가 요청할 때만 작성한다. `main.py` 라우터 등록도 요청이 있을 때만 한다.
