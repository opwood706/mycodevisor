from dataclasses import dataclass

from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity


@dataclass(frozen=True)
class AllocationRequestEntity:
    """Conditions for allocating new CCTVs across Seoul districts. Made by AllocationBuilder."""

    districts: tuple[SeoulEntity, ...]
    year: int
    total_count: int  # 새로 설치할 CCTV 총 대수
    min_per_district: int  # 자치구별 최소 대수
    max_per_district: int  # 자치구별 최대 대수
    strategy: str  # 배분 전략 이름

    @property
    def district_names(self) -> list[str]:
        """Unique district names, in the order they first appear."""
        return list(dict.fromkeys(district.district for district in self.districts))
