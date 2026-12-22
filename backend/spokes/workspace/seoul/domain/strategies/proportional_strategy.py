from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy


class ProportionalStrategy(AllocationStrategy):
    """Split the CCTVs above the minimum in proportion to crimes per existing CCTV."""

    name = "proportional"

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        scores = {district.district: self.need_score(district) for district in self.unique_districts(request)}
        return self.distribute(request, scores)
