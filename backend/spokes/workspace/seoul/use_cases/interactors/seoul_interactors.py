from dataclasses import replace

from backend.spokes.workspace.seoul.domain.builders.allocation_builder import AllocationBuilder
from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result_schema import AllocationResultSchema, DistrictAllocation, EditedDistrict
from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_session_schema import AllocationSessionSchema
from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy
from backend.spokes.workspace.seoul.domain.strategies.arrest_rate_strategy import ArrestRateStrategy
from backend.spokes.workspace.seoul.domain.strategies.equal_strategy import EqualStrategy
from backend.spokes.workspace.seoul.domain.strategies.greedy_strategy import GreedyStrategy
from backend.spokes.workspace.seoul.domain.strategies.integer_programming_strategy import IntegerProgrammingStrategy
from backend.spokes.workspace.seoul.domain.strategies.proportional_strategy import ProportionalStrategy
from backend.spokes.workspace.seoul.domain.strategies.weighted_strategy import WeightedStrategy

STRATEGIES: dict[str, AllocationStrategy] = {
    strategy.name: strategy
    for strategy in (EqualStrategy(), ProportionalStrategy(), WeightedStrategy(), GreedyStrategy(), IntegerProgrammingStrategy(), ArrestRateStrategy())
}


class SeoulInteractors:

    def __init__(self):
        pass

    def allocate(self, session: AllocationSessionSchema) -> AllocationResultSchema:
        """Apply the edited district figures from the session (if any), then allocate with the chosen strategy.

        Raise ValueError for invalid conditions or an unknown district.
        """
        districts = SeoulEntity.load_all()
        if session.district is not None and session.district not in {district.district for district in districts}:
            raise ValueError(f"Unknown district: {session.district}")

        # 화면에서 바꾼 값을 해당 구의 모든 행(경찰서별 행)에 반영한다.
        edited_districts = districts if session.district is None else [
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

        # 어느 전략으로 배분했든 같은 검거 모델로 서울 전체 검거율 변화를 추정한다.
        unique_districts = AllocationStrategy.unique_districts(request)
        total_crimes = sum(district.crime_count for district in unique_districts)
        current_arrests = sum(district.arrest_count for district in unique_districts)
        expected_arrests = sum(
            ArrestRateStrategy.expected_arrests(district, counts[district.district]) for district in unique_districts
        )

        edited_district = None
        if session.district is not None:
            edited_district = EditedDistrict(
                district=session.district,
                crime_count=session.crime_count,
                arrest_count=session.arrest_count,
                cctv_count=session.cctv_count,
                population=session.population,
                crime_per_10k_people=round(session.crime_count / session.population * 10_000, 1),
            )

        # 신규 CCTV가 많은 구부터, 같으면 구 이름 순으로 정렬한다.
        ordered = sorted(unique_districts, key=lambda district: (-counts[district.district], district.district))
        return AllocationResultSchema(
            year=request.year,
            total_count=request.total_count,
            strategy=request.strategy,
            min_per_district=request.min_per_district,
            max_per_district=request.max_per_district,
            current_arrest_rate=round(current_arrests / total_crimes * 100, 2),
            expected_arrest_rate=round(expected_arrests / total_crimes * 100, 2),
            edited_district=edited_district,
            allocations=[
                DistrictAllocation(
                    district=district.district,
                    current_cctv_count=district.cctv_count,
                    new_cctv_count=counts[district.district],
                    current_arrest_rate=round(district.arrest_count / district.crime_count * 100, 2),
                    expected_arrest_rate=round(
                        ArrestRateStrategy.expected_arrests(district, counts[district.district]) / district.crime_count * 100, 2
                    ),
                )
                for district in ordered
            ],
        )
