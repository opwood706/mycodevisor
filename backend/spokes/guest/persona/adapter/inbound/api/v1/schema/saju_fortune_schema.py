from pydantic import BaseModel, Field


class SajuFortuneSchema(BaseModel):
    birth_date: str = Field(..., examples=["1995-08-15"], description="양력 생년월일 YYYY-MM-DD")
    birth_time: str | None = Field(None, examples=["14:30"], description="태어난 시간 HH:MM (모르면 비움)")
    name: str | None = Field(None, examples=["홍길동"])
