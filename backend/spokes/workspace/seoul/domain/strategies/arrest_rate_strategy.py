import heapq
import math

from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy


class ArrestRateStrategy(AllocationStrategy):
    """Allocate new CCTVs so the expected number of arrests in Seoul is as large as possible.

    Model (diminishing returns):
        added arrests_i(n) = unarrested_i * log(1 + n / existing CCTVs_i), at most unarrested_i
    A district with many unarrested crimes and few CCTVs gains the most, and each extra CCTV
    gains less than the one before. Because every gain curve is concave, giving CCTVs one at a
    time to the district with the largest marginal gain yields the optimal integer allocation.
    """

    name = "arrest_rate"

    def __init__(self):
        pass

    @staticmethod
    def expected_arrests(district: SeoulEntity, new_count: int) -> float:
        """Arrests expected in a district after adding new_count CCTVs."""
        unarrested = max(district.crime_count - district.arrest_count, 0)
        existing = max(district.cctv_count, 1)
        added = unarrested * math.log1p(new_count / existing)
        return district.arrest_count + min(added, unarrested)

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        districts = self.unique_districts(request)
        counts = {district.district: request.min_per_district for district in districts}

        def marginal_gain(index: int) -> float:
            district = districts[index]
            current = counts[district.district]
            return self.expected_arrests(district, current + 1) - self.expected_arrests(district, current)

        # heapq는 가장 작은 값을 꺼내므로 부호를 바꾸고, 같으면 먼저 나온 구를 고른다.
        heap = [(-marginal_gain(index), index) for index in range(len(districts))]
        heapq.heapify(heap)
        remaining = request.total_count - sum(counts.values())
        while remaining > 0 and heap:
            _, index = heapq.heappop(heap)
            name = districts[index].district
            if counts[name] >= request.max_per_district:
                continue
            counts[name] += 1
            remaining -= 1
            if counts[name] < request.max_per_district:
                heapq.heappush(heap, (-marginal_gain(index), index))
        return counts
