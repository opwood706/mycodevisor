from uuid import UUID
from collections.abc import Callable

from fastapi import APIRouter, Cookie, HTTPException
from backend.shared.auth.domain.constants.auth_constants import SESSION_COOKIE
from backend.spokes.launcher.shortcut.adapter.inbound.api.v1.schema.shortcut_schema import Shortcut, ShortcutInput, ShortcutList
from backend.spokes.launcher.shortcut.domain.entities.shortcut_error import ShortcutError
from backend.spokes.launcher.shortcut.use_cases.interactors.shortcut_interactors import ShortcutInteractors


def create_shortcut_router(
    interactor_factory: Callable[[str | None], ShortcutInteractors],
) -> APIRouter:
    router = APIRouter(prefix="/shortcuts")

    @router.get("", response_model=ShortcutList) # 로그인한 사용자의 바로가기 목록
    def list_shortcuts(access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            return interactor_factory(access_token).list_shortcuts()
        except ShortcutError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.post("", response_model=Shortcut, status_code=201) # 바로가기 하나를 추가함
    def create_shortcut(data: ShortcutInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            return interactor_factory(access_token).create_shortcut(data.name, data.url)
        except ShortcutError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.put("/{shortcut_id}", response_model=Shortcut) # 바로가기의 이름과 URL을 바꿈
    def update_shortcut(shortcut_id: UUID, data: ShortcutInput, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            return interactor_factory(access_token).update_shortcut(shortcut_id, data.name, data.url)
        except ShortcutError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    @router.delete("/{shortcut_id}", response_model=Shortcut) # 바로가기를 지우고 지운 내용을 돌려줌
    def delete_shortcut(shortcut_id: UUID, access_token: str | None = Cookie(default=None, alias=SESSION_COOKIE)):
        try:
            return interactor_factory(access_token).delete_shortcut(shortcut_id)
        except ShortcutError as error:
            raise HTTPException(status_code=error.status_code, detail=error.detail)

    return router
