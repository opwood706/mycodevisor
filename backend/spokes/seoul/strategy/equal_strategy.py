from backend.spokes.seoul.model.allocation_request import AllocationRequest
from backend.spokes.seoul.strategy.allocation_strategy import AllocationStrategy


class EqualStrategy(AllocationStrategy):
    """Give every district the same number. Any remainder goes one each to the first districts in order."""

    name = "equal"

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        scores = {district.district: 1.0 for district in self.unique_districts(request)}
        return self.distribute(request, scores)
