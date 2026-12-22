from urllib.parse import urlsplit
from uuid import UUID

from backend.spokes.launcher.shortcut.domain.entities.shortcut_error import ShortcutError
from backend.spokes.launcher.shortcut.use_cases.ports.output.shortcut_repository_port import ShortcutRepositoryPort


class ShortcutInteractors:
    def __init__(self, access_token: str | None, repository: ShortcutRepositoryPort):
        if not access_token:
            raise ShortcutError(401, "로그인이 필요합니다.")
        self.repository = repository

    def list_shortcuts(self) -> dict:
        """Return the signed-in user's shortcuts, oldest first."""
        rows = self.repository.list_rows()
        return {"shortcuts": [self._to_shortcut(row) for row in rows]}

    def create_shortcut(self, name: str, url: str | None) -> dict:
        """Save one shortcut. Without a URL it points to an empty page."""
        rows = self.repository.insert_row({"name": name, "url": self._normalize_url(url)})
        if not rows:
            raise ShortcutError(502, "바로가기가 저장되었는지 확인하지 못했습니다.")
        return self._to_shortcut(rows[0])

    def update_shortcut(self, shortcut_id: UUID, name: str, url: str | None) -> dict:
        """Change the name and URL of one of the user's shortcuts."""
        rows = self.repository.update_row(shortcut_id, {"name": name, "url": self._normalize_url(url)})
        return self._only_shortcut(rows)

    def delete_shortcut(self, shortcut_id: UUID) -> dict:
        """Delete one of the user's shortcuts and return it."""
        rows = self.repository.delete_row(shortcut_id)
        return self._only_shortcut(rows)

    def _only_shortcut(self, rows: list[dict]) -> dict:
        if not rows: # 이미 지워졌거나 다른 사용자의 바로가기이면 바뀐 행이 없다.
            raise ShortcutError(404, "바로가기를 찾을 수 없습니다.")
        return self._to_shortcut(rows[0])

    @staticmethod
    def _to_shortcut(row: dict) -> dict:
        return {"id": row["id"], "name": row["name"], "url": row["url"]}

    @staticmethod
    def _normalize_url(url: str | None) -> str | None:
        if not url:
            return None
        full_url = url if "://" in url else f"https://{url}" # example.com처럼 입력해도 열리게 한다.
        try:
            parts = urlsplit(full_url)
            host = parts.hostname or ""
            parts.port # 포트가 숫자가 아니면 ValueError가 난다.
        except ValueError:
            host = ""
        # javascript: 같은 주소가 링크로 저장되지 않도록 http와 https만 허용한다.
        if (
            not host
            or parts.scheme not in ("http", "https")
            or parts.username is not None
            or ("." not in host and host != "localhost")
            or any(char.isspace() for char in full_url)
        ):
            raise ShortcutError(400, "URL 주소가 올바르지 않습니다. 예: https://example.com")
        return full_url
