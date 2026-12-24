"""피처작업 파일 저장은 로그인한 회원만 할 수 있다."""

from io import BytesIO

import pandas as pd
import pytest

from backend.spokes.launcher.feature.service import feature_service
from backend.tests.conftest import ADMIN, MEMBER, OTHER_TEAM, token_for

XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
SAVE_APIS = [
    ("/features/files", "data.csv", "text/csv"),
    ("/features/files/xls", "data.xls", "application/vnd.ms-excel"),
    ("/features/files/xlsx", "data.xlsx", XLSX_TYPE),
]
CONTENT = b"a,b\n1,2"


@pytest.fixture(autouse=True)
def data_dir(tmp_path, monkeypatch):
    """저장소의 data 폴더 대신 임시 폴더에 저장한다."""
    monkeypatch.setattr(feature_service, "DATA_DIR", tmp_path)
    return tmp_path


def save(client, path, file_name, content_type):
    return client.post(path, params={"file_name": file_name}, content=CONTENT, headers={"Content-Type": content_type})


@pytest.mark.parametrize(("path", "file_name", "content_type"), SAVE_APIS)
class TestSave:
    def test_without_login_is_401_and_saves_nothing(self, client, data_dir, path, file_name, content_type):
        assert save(client, path, file_name, content_type).status_code == 401
        assert list(data_dir.iterdir()) == []

    def test_forged_token_is_401(self, client, data_dir, path, file_name, content_type):
        client.cookies.set("access_token", "forged")
        assert save(client, path, file_name, content_type).status_code == 401
        assert list(data_dir.iterdir()) == []

    def test_other_team_is_403(self, client, data_dir, path, file_name, content_type):
        client.cookies.set("access_token", token_for(OTHER_TEAM))
        assert save(client, path, file_name, content_type).status_code == 403
        assert list(data_dir.iterdir()) == []

    @pytest.mark.parametrize("email", [MEMBER, ADMIN])
    def test_logged_in_user_can_save(self, login, data_dir, path, file_name, content_type, email):
        response = save(login(email), path, file_name, content_type)
        assert response.status_code == 200
        assert response.json() == {"file_name": file_name, "size_bytes": len(CONTENT)}
        assert (data_dir / file_name).read_bytes() == CONTENT

    def test_trailing_slash_does_not_bypass(self, client, data_dir, path, file_name, content_type):
        assert save(client, f"{path}/", file_name, content_type).status_code in (401, 404)
        assert list(data_dir.iterdir()) == []

    def test_logged_in_user_cannot_escape_folder(self, login, path, file_name, content_type):
        assert save(login(MEMBER), path, f"../{file_name}", content_type).status_code == 400


def test_new_feature_apis_need_login_by_default(client):
    """앞으로 /features에 저장 주소가 늘어도 로그인 확인이 빠지면 실패한다. 예외는 저장하지 않는 미리보기뿐이다."""
    paths = client.get("/openapi.json").json()["paths"]
    for path, methods in paths.items():
        if path.startswith("/features") and path != "/features/files/preview":
            for method in methods.keys() - {"get"}:
                assert client.request(method, path, params={"file_name": "a.csv"}).status_code == 401, path


def test_preview_stays_public_and_saves_nothing(client, data_dir):
    book = BytesIO()
    pd.DataFrame({"a": [1]}).to_excel(book, index=False)
    for name, content in (("a.csv", CONTENT), ("a.xlsx", book.getvalue())):
        response = client.post("/features/files/preview", params={"file_name": name}, content=content, headers={"Content-Type": "application/octet-stream"})
        assert response.status_code == 200
        assert response.json()["row_count"] == 1
    assert list(data_dir.iterdir()) == []
