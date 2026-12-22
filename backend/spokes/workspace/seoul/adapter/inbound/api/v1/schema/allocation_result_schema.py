from pydantic import BaseModel


# 아래 모델들은 프론트 AllocationResult 타입과 필드명이 같아야 한다.
class DistrictAllocation(BaseModel):
    district: str
    current_cctv_count: int
    new_cctv_count: int
    current_arrest_rate: float  # 이 구의 현재 검거율(%)
    expected_arrest_rate: float  # 신규 CCTV 설치 뒤 예상 검거율(%)


class EditedDistrict(BaseModel):
    district: str
    crime_count: int
    arrest_count: int
    cctv_count: int
    population: int
    crime_per_10k_people: float


class AllocationResultSchema(BaseModel):
    year: int
    total_count: int
    strategy: str
    min_per_district: int
    max_per_district: int
    current_arrest_rate: float  # 서울 전체 현재 검거율(%)
    expected_arrest_rate: float  # 배분 뒤 예상 검거율(%), ArrestRateStrategy 검거 모델 기준
    edited_district: EditedDistrict | None  # 값을 바꾼 구가 없으면 None
    allocations: list[DistrictAllocation]  # 새 CCTV가 많은 구부터
