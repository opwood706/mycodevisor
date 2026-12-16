---
name: dowadream-mvc
description: "이름을 받아 FastAPI MVC 파일(model, service, controller)을 템플릿으로 backend/ 아래에 생성합니다. 사용법: /dowadream-mvc cctv"
argument-hint: "[이름]"
---
# dowadream-mvc

생성할 이름: `$ARGUMENTS`

## 규칙

1. 이름이 비어 있으면 파일을 만들지 말고 이름을 물어본다. 영문으로 시작하는 이름이 아니면(한글, 숫자 시작 등) 사용할 영문 이름을 물어본다.
2. 이름을 두 형식으로 바꾼다. (예: `user profile` → `user_profile`, `UserProfile`)
   - `{{snake_name}}`: snake_case
   - `{{PascalName}}`: PascalCase
3. 프로젝트 루트(`backend/main.py`가 있는 곳)에서 `${CLAUDE_SKILL_DIR}/templates/`의 템플릿을 읽고 두 값을 치환해 아래 위치에 만든다. 폴더가 없으면 함께 만든다.

| 템플릿 | 생성 위치 |
|---|---|
| `model.py.tmpl` | `backend/{{snake_name}}/model/{{snake_name}}_model.py` |
| `service.py.tmpl` | `backend/{{snake_name}}/service/{{snake_name}}_service.py` |
| `controller.py.tmpl` | `backend/{{snake_name}}/controller/{{snake_name}}_controller.py` |

4. `model/`과 `service/`에는 빈 `__init__.py`도 만든다. (기존 `titanic` 구조와 같다.)
5. 같은 파일이 이미 있으면 덮어쓰기 전에 사용자에게 확인한다. 빈 폴더만 있으면 그대로 사용한다.
6. `backend/main.py`는 사용자가 요청할 때만 수정한다. 등록하지 않으면 전체 서버(8080)에서는 API가 보이지 않는다고 알리고, 아래 두 줄을 안내한다.

```python
from {{snake_name}}.controller.{{snake_name}}_controller import router as {{snake_name}}_router
app.include_router({{snake_name}}_router)
```

7. 생성 후 conda `venv` 환경의 Python으로 `backend/`에서 아래를 실행해 오류가 없는지 확인한다.

```
python -c "from {{snake_name}}.controller.{{snake_name}}_controller import get_{{snake_name}}; print(get_{{snake_name}}())"
```

8. 만든 파일 목록과 확인 결과를 보고하고, 단독 실행 명령(`python -m {{snake_name}}.controller.{{snake_name}}_controller`)과 Swagger 주소(http://127.0.0.1:8000/docs)를 안내한다.
