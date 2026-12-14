from pydantic import BaseModel


class FeatureModel:
    def __init__(self):
        pass


# 저장한 csv 파일 정보 (프론트 FeatureFile 타입과 같아야 함)
class FeatureFile(BaseModel):
    file_name: str
    size_bytes: int
