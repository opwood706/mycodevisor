from pydantic import BaseModel


class FeatureModel:
    def __init__(self):
        pass


# 저장한 csv 파일 정보 (프론트 FeatureFile 타입과 같아야 함)
class FeatureFile(BaseModel):
    file_name: str
    size_bytes: int


# 저장하기 전에 보여줄 파일 내용 (프론트 FeatureFilePreview 타입과 같아야 함)
class FeatureFilePreview(BaseModel):
    file_name: str
    row_count: int
    column_count: int
    columns: list[str]
    rows: list[list[str]]  # 앞 20행
