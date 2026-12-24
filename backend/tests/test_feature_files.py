"""피처작업 파일 미리보기와 저장은 로그인한 회원만 할 수 있다."""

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
XLS_SAMPLE = feature_service.DATA_DIR / "pop_in_seoul.xls"  # 저장소에 있는 예제 파일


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
    """앞으로 /features에 파일을 받는 주소가 늘어도 로그인 확인이 빠지면 실패한다."""
    paths = client.get("/openapi.json").json()["paths"]
    for path, methods in paths.items():
        if path.startswith("/features"):
            for method in methods.keys() - {"get"}:
                assert client.request(method, path, params={"file_name": "a.csv"}).status_code == 401, path


def excel():
    """실제 엑셀 파일 내용. 미리보기는 확장자가 아니라 내용을 읽으므로 진짜 파일이 필요하다."""
    book = BytesIO()
    pd.DataFrame({"a": [1], "b": [2]}).to_excel(book, index=False, engine="openpyxl")
    return book.getvalue()


def preview(client, file_name="data.csv", content=CONTENT, path="/features/files/preview"):
    return client.post(path, params={"file_name": file_name}, content=content, headers={"Content-Type": "application/octet-stream"})


class TestPreview:
    def test_without_login_is_401(self, client):
        response = preview(client)
        assert response.status_code == 401
        assert response.json() == {"detail": "로그인이 필요합니다."}

    def test_forged_token_is_401(self, client):
        client.cookies.set("access_token", "forged")
        assert preview(client).status_code == 401

    def test_other_team_is_403(self, client):
        client.cookies.set("access_token", token_for(OTHER_TEAM))
        assert preview(client).status_code == 403

    @pytest.mark.parametrize("email", [MEMBER, ADMIN])
    @pytest.mark.parametrize("file_name", ["data.csv", "data.xlsx"])
    def test_logged_in_user_gets_the_same_response_as_before(self, login, data_dir, email, file_name):
        response = preview(login(email), file_name, excel() if file_name.endswith("xlsx") else CONTENT)
        assert response.status_code == 200
        assert response.json() == {"file_name": file_name, "row_count": 1, "column_count": 2, "columns": ["a", "b"], "rows": [["1", "2"]]}
        assert list(data_dir.iterdir()) == []

    def test_xls_preview_after_login(self, login):
        response = preview(login(MEMBER), "data.xls", XLS_SAMPLE.read_bytes())
        assert response.status_code == 200
        assert response.json().keys() == {"file_name", "row_count", "column_count", "columns", "rows"}
        assert response.json()["rows"]

    def test_wrong_file_is_still_400_after_login(self, login):
        assert preview(login(MEMBER), "data.txt").status_code == 400

    def test_file_is_not_read_before_login(self, client, monkeypatch):
        """로그인하지 않은 요청은 파일을 분석하지 않는다."""
        read = []
        monkeypatch.setattr(feature_service.pd, "read_csv", lambda *_, **__: read.append(1) or pd.DataFrame())
        assert preview(client).status_code == 401
        assert read == []

    def test_trailing_slash_does_not_bypass(self, client):
        assert preview(client, path="/features/files/preview/").status_code in (401, 404)

    def test_after_logout_is_401(self, login):
        client = login(MEMBER)
        assert preview(client).status_code == 200
        client.post("/logout")
        assert preview(client).status_code == 401
