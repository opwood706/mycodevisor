import math
from abc import ABC, abstractmethod
from typing import Mapping

from backend.spokes.seoul.model.allocation_request import AllocationRequest
from backend.spokes.seoul.model.seoul_model import SeoulModel


class AllocationStrategy(ABC):
    """Decide how many new CCTVs each district gets.

    Every strategy returns {district name: new CCTV count} whose counts add up to
    request.total_count and stay within request.min_per_district~max_per_district.
    AllocationBuilder has already checked that this is possible.
    """

    name: str

    @abstractmethod
    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        """Return the number of new CCTVs for each district."""

    @staticmethod
    def unique_districts(request: AllocationRequest) -> list[SeoulModel]:
        """One row per district. Rows of the same district share the same indicators."""
        districts: dict[str, SeoulModel] = {}
        for district in request.districts:
            districts.setdefault(district.district, district)
        return list(districts.values())

    @staticmethod
    def need_score(district: SeoulModel) -> float:
        """Crimes per existing CCTV: the higher, the more a district needs new CCTVs."""
        return district.crime_count / district.cctv_count if district.cctv_count else float(district.crime_count)

    @staticmethod
    def distribute(request: AllocationRequest, scores: Mapping[str, float]) -> dict[str, int]:
        """Give every district the minimum, then split the rest in proportion to scores.

        Districts that would pass the maximum are capped and their share goes to the others.
        Fractions are rounded so the total is exact: the largest fractional parts get one more.
        """
        names = list(scores)
        allocation = {name: float(request.min_per_district) for name in names}
        remaining = float(request.total_count - request.min_per_district * len(names))
        capacity = request.max_per_district - request.min_per_district
        active = [name for name in names if capacity > 0]

        while remaining > 1e-9 and active:
            score_total = sum(max(scores[name], 0.0) for name in active)
            shares = {
                name: remaining * (max(scores[name], 0.0) / score_total if score_total > 0 else 1 / len(active))
                for name in active
            }
            capped = [name for name in active if allocation[name] + shares[name] >= request.max_per_district]
            if not capped:
                for name in active:
                    allocation[name] += shares[name]
                remaining = 0.0
                break
            for name in capped:
                remaining -= request.max_per_district - allocation[name]
                allocation[name] = float(request.max_per_district)
            active = [name for name in active if name not in capped]

        counts = {name: math.floor(value + 1e-9) for name, value in allocation.items()}
        leftover = request.total_count - sum(counts.values())
        by_fraction = sorted(names, key=lambda name: allocation[name] - counts[name], reverse=True)
        for name in by_fraction:
            if leftover <= 0:
                break
            if counts[name] < request.max_per_district:
                counts[name] += 1
                leftover -= 1
        return counts
