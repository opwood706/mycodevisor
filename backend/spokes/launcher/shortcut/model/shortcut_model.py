from typing import Annotated

from pydantic import BaseModel, StringConstraints


# 바로가기 추가·수정 요청. url이 비어 있으면 빈 페이지로 연결한다.
class ShortcutInput(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
    url: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None


# 바로가기 하나 (프론트 Shortcut 타입과 같아야 함)
class Shortcut(BaseModel):
    id: str
    name: str
    url: str | None


class ShortcutList(BaseModel):
    shortcuts: list[Shortcut]
