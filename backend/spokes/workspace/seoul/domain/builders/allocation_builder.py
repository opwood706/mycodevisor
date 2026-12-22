from typing import Iterable, Self

from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity

# seoul/strategy/ 아래 전략 파일 이름과 같다.
STRATEGY_NAMES = ("equal", "proportional", "weighted", "greedy", "integer_programming", "arrest_rate")


class AllocationBuilder:
    """Bundle allocation conditions step by step, then check them and make an AllocationRequestEntity.

    Example:
        request = (
            AllocationBuilder()
            .load_districts()
            .with_year(2027)
            .with_total_count(1000)
            .with_district_range(10, 150)
            .with_strategy("integer_programming")
            .build()
        )
    """

    def __init__(self):
        self.reset()

    def reset(self) -> Self:
        """Clear every condition so the builder can make another request."""
        self._districts: tuple[SeoulEntity, ...] | None = None
        self._year: int | None = None
        self._total_count: int | None = None
        self._min_per_district: int | None = None
        self._max_per_district: int | None = None
        self._strategy: str | None = None
        return self

    def with_districts(self, districts: Iterable[SeoulEntity]) -> Self:
        self._districts = tuple(districts)
        return self

    def load_districts(self) -> Self:
        """Use every district in _merge.csv."""
        return self.with_districts(SeoulEntity.load_all())

    def with_year(self, year: int) -> Self:
        self._year = year
        return self

    def with_total_count(self, total_count: int) -> Self:
        self._total_count = total_count
        return self

    def with_district_range(self, min_per_district: int, max_per_district: int) -> Self:
        self._min_per_district = min_per_district
        self._max_per_district = max_per_district
        return self

    def with_strategy(self, strategy: str) -> Self:
        self._strategy = strategy
        return self

    def build(self) -> AllocationRequestEntity:
        """Check the conditions and return the request. Raise ValueError if any is missing or invalid."""
        missing_fields = [
            name
            for name, value in (
                ("districts", self._districts),
                ("year", self._year),
                ("total_count", self._total_count),
                ("min_per_district", self._min_per_district),
                ("max_per_district", self._max_per_district),
                ("strategy", self._strategy),
            )
            if value is None
        ]
        if missing_fields:
            raise ValueError(f"Missing allocation conditions: {', '.join(missing_fields)}")

        request = AllocationRequestEntity(
            districts=self._districts,
            year=self._year,
            total_count=self._total_count,
            min_per_district=self._min_per_district,
            max_per_district=self._max_per_district,
            strategy=self._strategy,
        )
        self._validate(request)
        self.reset()
        return request

    @staticmethod
    def _validate(request: AllocationRequestEntity) -> None:
        if not request.districts:
            raise ValueError("districts must not be empty")
        if request.total_count <= 0:
            raise ValueError("total_count must be greater than 0")
        if request.min_per_district < 0:
            raise ValueError("min_per_district must not be negative")
        if request.min_per_district > request.max_per_district:
            raise ValueError("min_per_district must not be greater than max_per_district")
        if request.strategy not in STRATEGY_NAMES:
            raise ValueError(f"strategy must be one of: {', '.join(STRATEGY_NAMES)}")

        # 모든 구에 최소~최대 대수를 줘서 총 대수를 정확히 맞출 수 있어야 한다.
        district_count = len(request.district_names)
        lowest_total = district_count * request.min_per_district
        highest_total = district_count * request.max_per_district
        if not lowest_total <= request.total_count <= highest_total:
            raise ValueError(
                f"total_count {request.total_count} must be between {lowest_total} and {highest_total} "
                f"for {district_count} districts with {request.min_per_district}~{request.max_per_district} each"
            )
