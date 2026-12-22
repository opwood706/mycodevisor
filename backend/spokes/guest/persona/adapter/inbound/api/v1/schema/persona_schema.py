from pydantic import BaseModel


# GET /persona 응답 형태. 필드명은 snake_case 영어로 쓴다.
class PersonaSchema(BaseModel):
    message: str
