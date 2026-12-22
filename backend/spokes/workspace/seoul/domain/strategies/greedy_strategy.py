import heapq

from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy


class GreedyStrategy(AllocationStrategy):
    """Start every district at the minimum, then hand out CCTVs one at a time.

    Each CCTV goes to the district with the most crimes per CCTV at that moment,
    counting the CCTVs it has already received, so the benefit shrinks as a district gets more.
    """

    name = "greedy"

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        districts = self.unique_districts(request)
        counts = {district.district: request.min_per_district for district in districts}

        def crimes_per_cctv(index: int) -> float:
            district = districts[index]
            return district.crime_count / (district.cctv_count + counts[district.district])

        # heapq는 가장 작은 값을 꺼내므로 부호를 바꾸고, 같으면 먼저 나온 구를 고른다.
        heap = [(-crimes_per_cctv(index), index) for index in range(len(districts))]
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
                heapq.heappush(heap, (-crimes_per_cctv(index), index))
        return counts
