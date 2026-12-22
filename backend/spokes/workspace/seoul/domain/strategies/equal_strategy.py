from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy


class EqualStrategy(AllocationStrategy):
    """Give every district the same number. Any remainder goes one each to the first districts in order."""

    name = "equal"

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        scores = {district.district: 1.0 for district in self.unique_districts(request)}
        return self.distribute(request, scores)
