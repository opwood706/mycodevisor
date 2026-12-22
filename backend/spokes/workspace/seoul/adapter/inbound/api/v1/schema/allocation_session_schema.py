from typing import Self

from pydantic import BaseModel, Field, model_validator


class AllocationSessionSchema(BaseModel):
    """Panel state the screen sends when 전송 is pressed: allocation conditions, optionally with one district's edited figures.

    Field names match the frontend AllocationSession type. Leave district empty to use the data as is;
    when district is given, all four figures must be given too.
    """

    year: int = Field(ge=2000, le=2100)
    total_count: int = Field(gt=0)  # 새로 설치할 CCTV 총 대수
    min_per_district: int = Field(ge=0)
    max_per_district: int = Field(ge=0)
    strategy: str = Field(min_length=1)  # AllocationBuilder가 지원 여부를 검사한다
    district: str | None = Field(default=None, min_length=1)  # 값을 바꾼 자치구 (없으면 원래 데이터로 배분)
    crime_count: int | None = Field(default=None, gt=0)  # 전략이 범죄 수로 나누므로 0보다 커야 한다
    arrest_count: int | None = Field(default=None, ge=0)
    cctv_count: int | None = Field(default=None, gt=0)  # 전략이 CCTV 수로 나누므로 0보다 커야 한다
    population: int | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def check_district_figures(self) -> Self:
        figures = (self.crime_count, self.arrest_count, self.cctv_count, self.population)
        if self.district is None and any(value is not None for value in figures):
            raise ValueError("district is required when district figures are given")
        if self.district is not None and any(value is None for value in figures):
            raise ValueError("crime_count, arrest_count, cctv_count and population are required with district")
        return self
