import re
from io import BytesIO
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data" # launcher/feature/data
MAX_FILE_BYTES = 10 * 1024 * 1024 # 10MB
PREVIEW_ROWS = 20

class FeatureService:
    def __init__(self):
        pass

    def preview_file(self, file_name, content):
        if not content:
            raise ValueError("빈 파일은 올릴 수 없습니다.")
        if len(content) > MAX_FILE_BYTES:
            raise ValueError("10MB 이하의 파일만 올릴 수 있습니다.")
        extension = Path(file_name).suffix.lower()
        if extension not in (".csv", ".xls", ".xlsx"):
            raise ValueError("CSV, XLS, XLSX 파일만 올릴 수 있습니다.")
        try:
            table = self.read_table(extension, content)
        except Exception as error: # 깨진 파일은 pandas, xlrd, openpyxl이 저마다 다른 예외를 낸다.
            raise ValueError("파일 내용을 읽을 수 없습니다.") from error
        return {
            "file_name": file_name,
            "row_count": len(table),
            "column_count": len(table.columns),
            "columns": [str(column) for column in table.columns],
            "rows": [[str(value) for value in row] for row in table.head(PREVIEW_ROWS).values.tolist()],
        }

    def read_table(self, extension, content):
        # 값을 바꾸지 않고 파일에 적힌 그대로 보여주기 위해 object로 읽고 빈 칸은 ""로 둔다.
        options = {"dtype": object, "keep_default_na": False}
        if extension != ".csv":
            return pd.read_excel(BytesIO(content), **options) # 첫 번째 시트
        try:
            return pd.read_csv(BytesIO(content), encoding="utf-8-sig", index_col=False, **options)
        except UnicodeDecodeError: # 공공데이터 CSV는 cp949로 저장된 경우가 많다.
            return pd.read_csv(BytesIO(content), encoding="cp949", index_col=False, **options)

    def save_csv(self, file_name, content):
        # 경로 문자("../" 등)가 든 이름은 data 폴더 밖에 저장될 수 있으므로 거부한다.
        if re.search(r'[\\/:*?"<>|\x00-\x1f]', file_name) or not file_name.lower().endswith(".csv"):
            raise ValueError("올바른 CSV 파일 이름이 아닙니다.")
        if not content:
            raise ValueError("빈 파일은 올릴 수 없습니다.")
        if len(content) > MAX_FILE_BYTES:
            raise ValueError("10MB 이하의 파일만 올릴 수 있습니다.")
        DATA_DIR.mkdir(exist_ok=True)
        (DATA_DIR / file_name).write_bytes(content) # 같은 이름이면 새 파일로 바꾼다.
        return {"file_name": file_name, "size_bytes": len(content)}

    def save_xls(self, file_name, content):
        # 경로 문자("../" 등)가 든 이름은 data 폴더 밖에 저장될 수 있으므로 거부한다.
        if re.search(r'[\\/:*?"<>|\x00-\x1f]', file_name) or not file_name.lower().endswith(".xls"):
            raise ValueError("올바른 XLS 파일 이름이 아닙니다.")
        if not content:
            raise ValueError("빈 파일은 올릴 수 없습니다.")
        if len(content) > MAX_FILE_BYTES:
            raise ValueError("10MB 이하의 파일만 올릴 수 있습니다.")
        DATA_DIR.mkdir(exist_ok=True)
        (DATA_DIR / file_name).write_bytes(content) # 같은 이름이면 새 파일로 바꾼다.
        return {"file_name": file_name, "size_bytes": len(content)}

    def save_xlsx(self, file_name, content):
        # 경로 문자("../" 등)가 든 이름은 data 폴더 밖에 저장될 수 있으므로 거부한다.
        if re.search(r'[\\/:*?"<>|\x00-\x1f]', file_name) or not file_name.lower().endswith(".xlsx"):
            raise ValueError("올바른 XLSX 파일 이름이 아닙니다.")
        if not content:
            raise ValueError("빈 파일은 올릴 수 없습니다.")
        if len(content) > MAX_FILE_BYTES:
            raise ValueError("10MB 이하의 파일만 올릴 수 있습니다.")
        DATA_DIR.mkdir(exist_ok=True)
        (DATA_DIR / file_name).write_bytes(content) # 같은 이름이면 새 파일로 바꾼다.
        return {"file_name": file_name, "size_bytes": len(content)}
