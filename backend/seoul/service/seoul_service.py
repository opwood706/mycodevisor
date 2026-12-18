from dataclasses import replace

from seoul.builder.allocation_builder import AllocationBuilder
from seoul.model.allocation_result import AllocationResult, DistrictAllocation, EditedDistrict
from seoul.model.allocation_session import AllocationSession
from seoul.model.seoul_model import SeoulModel
from seoul.strategy.allocation_strategy import AllocationStrategy
from seoul.strategy.equal_strategy import EqualStrategy
from seoul.strategy.greedy_strategy import GreedyStrategy
from seoul.strategy.integer_programming_strategy import IntegerProgrammingStrategy
from seoul.strategy.proportional_strategy import ProportionalStrategy
from seoul.strategy.weighted_strategy import WeightedStrategy

STRATEGIES: dict[str, AllocationStrategy] = {
    strategy.name: strategy
    for strategy in (EqualStrategy(), ProportionalStrategy(), WeightedStrategy(), GreedyStrategy(), IntegerProgrammingStrategy())
}


class SeoulService:

    def __init__(self):
        pass

    def allocate(self, session: AllocationSession) -> AllocationResult:
        """Apply the edited district figures from the session, then allocate with the chosen strategy.

        Raise ValueError for invalid conditions or an unknown district.
        """
        districts = SeoulModel.load_all()
        if session.district not in {district.district for district in districts}:
            raise ValueError(f"Unknown district: {session.district}")

        # 화면에서 바꾼 값을 해당 구의 모든 행(경찰서별 행)에 반영한다.
        edited_districts = [
            replace(
                district,
                crime_count=session.crime_count,
                arrest_count=session.arrest_count,
                cctv_count=session.cctv_count,
                population=session.population,
            )
            if district.district == session.district
            else district
            for district in districts
        ]

        request = (
            AllocationBuilder()
            .with_districts(edited_districts)
            .with_year(session.year)
            .with_total_count(session.total_count)
            .with_district_range(session.min_per_district, session.max_per_district)
            .with_strategy(session.strategy)
            .build()
        )
        counts = STRATEGIES[request.strategy].allocate(request)

        return AllocationResult(
            year=request.year,
            total_count=request.total_count,
            strategy=request.strategy,
            edited_district=EditedDistrict(
                district=session.district,
                crime_count=session.crime_count,
                arrest_count=session.arrest_count,
                cctv_count=session.cctv_count,
                population=session.population,
                crime_per_10k_people=round(session.crime_count / session.population * 10_000, 1),
            ),
            allocations=[
                DistrictAllocation(district=name, new_cctv_count=count)
                for name, count in sorted(counts.items(), key=lambda item: item[1], reverse=True)
            ],
        )
