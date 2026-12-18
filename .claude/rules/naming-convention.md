# 파일·클래스 네이밍 규칙

## 적용 대상
- `backend/` 아래에 새로 만드는 Python 파일(`.py`)
- 제외: `*_controller.py` 파일, `__init__.py` 파일

## 규칙
1. 파일명은 snake_case로 짓는다. (예: `allocation_strategy.py`)
2. 파일 안에 파일명을 PascalCase로 바꾼 클래스를 하나 만든다. (예: `allocation_strategy.py` → `AllocationStrategy`)
3. 클래스에는 기본으로 `__init__`만 두고 본문은 `pass`로 둔다.

```python
class AllocationStrategy:
    def __init__(self):
        pass
```

4. 클래스 골격 외의 추가 코딩(메서드, import, 로직)은 사용자가 승인했을 때만 진행한다.
5. 이 골격은 파일을 만드는 즉시 함께 작성한다. 빈 파일로 남겨 두지 않는다.

## 확인 질문 없이 기본으로 진행하는 결정
아래 상황에서는 사용자에게 묻지 않고 권장안(Recommended)대로 바로 진행한다.

1. **적용 범위**: 이번 작업에서 새로 만든 파일에만 골격을 작성한다. 작업 전부터 있던 파일은 비어 있어도 건드리지 않는다.
2. **자동화 방식**: `.claude/settings.json`의 hook이 `.claude/hooks/naming_stub.py`를 실행해 자동으로 적용한다. Claude가 도구를 사용한 직후와 사용자가 메시지를 보낼 때, git에서 추적하지 않는(새로 만든) 빈 `.py` 파일에 골격을 작성한다. 에디터에서 만든 파일은 `.vscode/tasks.json`의 감시 작업(`naming_stub.py --watch`)이 폴더를 열 때 자동으로 시작되어 0.5초 안에 채운다.
