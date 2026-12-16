from pydantic import BaseModel


# GET /cctv 응답 형태. 필드명은 snake_case 영어로 쓴다.
class CctvResponse(BaseModel):
    message: str
