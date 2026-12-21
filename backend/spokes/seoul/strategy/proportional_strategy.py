from backend.spokes.seoul.model.allocation_request import AllocationRequest
from backend.spokes.seoul.strategy.allocation_strategy import AllocationStrategy


class ProportionalStrategy(AllocationStrategy):
    """Split the CCTVs above the minimum in proportion to crimes per existing CCTV."""

    name = "proportional"

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        scores = {district.district: self.need_score(district) for district in self.unique_districts(request)}
        return self.distribute(request, scores)
