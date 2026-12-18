from pydantic import BaseModel, Field


class AllocationSession(BaseModel):
    """Panel state the screen sends when 전송 is pressed: allocation conditions plus one district's edited figures.

    Field names match the frontend AllocationSession type.
    """

    year: int = Field(ge=2000, le=2100)
    total_count: int = Field(gt=0)  # 새로 설치할 CCTV 총 대수
    min_per_district: int = Field(ge=0)
    max_per_district: int = Field(ge=0)
    strategy: str = Field(min_length=1)  # AllocationBuilder가 지원 여부를 검사한다
    district: str = Field(min_length=1)  # 프로그래스 바로 값을 바꾼 자치구
    crime_count: int = Field(gt=0)  # 전략이 범죄 수로 나누므로 0보다 커야 한다
    arrest_count: int = Field(ge=0)
    cctv_count: int = Field(gt=0)  # 전략이 CCTV 수로 나누므로 0보다 커야 한다
    population: int = Field(gt=0)
