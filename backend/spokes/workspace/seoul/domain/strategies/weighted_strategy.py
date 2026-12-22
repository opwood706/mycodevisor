from typing import Callable, Mapping

from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy

# 각 지표는 값이 클수록 CCTV가 더 필요하다는 뜻이 되도록 정의한다.
INDICATORS: dict[str, Callable[[SeoulEntity], float]] = {
    "crime_count": lambda district: float(district.crime_count),
    "crime_per_10k_people": lambda district: district.crime_count / district.population * 10_000,
    "people_per_cctv": lambda district: district.population / district.cctv_count,  # CCTV 부족
    "unsolved_rate": lambda district: 1 - district.arrest_count / district.crime_count,  # 낮은 검거율
}

DEFAULT_WEIGHTS: dict[str, float] = {
    "crime_count": 0.4,
    "crime_per_10k_people": 0.3,
    "people_per_cctv": 0.2,
    "unsolved_rate": 0.1,
}


class WeightedStrategy(AllocationStrategy):
    """Scale each indicator to 0~1 across districts, combine them with weights, and split in proportion."""

    name = "weighted"

    def __init__(self, weights: Mapping[str, float] | None = None):
        self.weights = dict(DEFAULT_WEIGHTS if weights is None else weights)
        unknown = set(self.weights) - set(INDICATORS)
        if unknown:
            raise ValueError(f"Unknown indicators: {', '.join(sorted(unknown))}")
        if any(weight < 0 for weight in self.weights.values()):
            raise ValueError("weights must not be negative")

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        districts = self.unique_districts(request)
        scores = {district.district: 0.0 for district in districts}
        for indicator, weight in self.weights.items():
            values = {district.district: INDICATORS[indicator](district) for district in districts}
            low, high = min(values.values()), max(values.values())
            for name, value in values.items():
                scores[name] += weight * ((value - low) / (high - low) if high > low else 0.0)
        return self.distribute(request, scores)
