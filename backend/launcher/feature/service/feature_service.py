import re
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data" # launcher/feature/data
MAX_FILE_BYTES = 10 * 1024 * 1024 # 10MB

class FeatureService:
    def __init__(self):
        pass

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
