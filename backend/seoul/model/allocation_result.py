from pydantic import BaseModel


# 아래 모델들은 프론트 AllocationResult 타입과 필드명이 같아야 한다.
class DistrictAllocation(BaseModel):
    district: str
    new_cctv_count: int


class EditedDistrict(BaseModel):
    district: str
    crime_count: int
    arrest_count: int
    cctv_count: int
    population: int
    crime_per_10k_people: float


class AllocationResult(BaseModel):
    year: int
    total_count: int
    strategy: str
    edited_district: EditedDistrict
    allocations: list[DistrictAllocation]  # 새 CCTV가 많은 구부터
