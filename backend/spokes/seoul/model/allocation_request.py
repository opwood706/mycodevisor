from dataclasses import dataclass

from backend.spokes.seoul.model.seoul_model import SeoulModel


@dataclass(frozen=True)
class AllocationRequest:
    """Conditions for allocating new CCTVs across Seoul districts. Made by AllocationBuilder."""

    districts: tuple[SeoulModel, ...]
    year: int
    total_count: int  # 새로 설치할 CCTV 총 대수
    min_per_district: int  # 자치구별 최소 대수
    max_per_district: int  # 자치구별 최대 대수
    strategy: str  # 배분 전략 이름

    @property
    def district_names(self) -> list[str]:
        """Unique district names, in the order they first appear."""
        return list(dict.fromkeys(district.district for district in self.districts))
