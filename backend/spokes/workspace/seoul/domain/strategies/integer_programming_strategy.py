import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from backend.spokes.workspace.seoul.domain.entities.allocation_request_entity import AllocationRequestEntity
from backend.spokes.workspace.seoul.domain.strategies.allocation_strategy import AllocationStrategy

# 가장 큰 부족률을 먼저 줄이고, 그다음 전체 부족률 합을 줄이도록 주는 작은 가중치
SHORTFALL_SUM_WEIGHT = 0.01


class IntegerProgrammingStrategy(AllocationStrategy):
    """Solve an integer program that makes CCTVs per crime as even as possible.

    Target: after allocation, every district would hold CCTVs in proportion to its crimes,
    target_i = crime_i * (existing CCTVs + new CCTVs) / total crimes.
    Shortfall_i = (target_i - (existing_i + new_i)) / target_i, never below 0.
    Minimize the largest shortfall, then the sum of shortfalls, with integer new_i.
    """

    name = "integer_programming"

    def allocate(self, request: AllocationRequestEntity) -> dict[str, int]:
        districts = self.unique_districts(request)
        count = len(districts)
        existing = np.array([district.cctv_count for district in districts], dtype=float)
        crimes = np.array([district.crime_count for district in districts], dtype=float)
        targets = crimes * (existing.sum() + request.total_count) / crimes.sum()

        # 변수 순서: new_0..new_{n-1} (정수), shortfall_0..shortfall_{n-1}, largest_shortfall
        objective = np.concatenate([np.zeros(count), np.full(count, SHORTFALL_SUM_WEIGHT), [1.0]])
        integrality = np.concatenate([np.ones(count), np.zeros(count), [0]])
        bounds = Bounds(
            np.concatenate([np.full(count, request.min_per_district), np.zeros(count), [0.0]]),
            np.concatenate([np.full(count, request.max_per_district), np.full(count, np.inf), [np.inf]]),
        )

        identity = np.eye(count)
        constraints = [
            # 새 CCTV 합계 = 목표 총 대수
            LinearConstraint(np.concatenate([np.ones(count), np.zeros(count), [0.0]]), request.total_count, request.total_count),
            # shortfall_i * target_i + new_i >= target_i - existing_i
            LinearConstraint(
                np.hstack([identity, np.diag(targets), np.zeros((count, 1))]),
                targets - existing,
                np.inf,
            ),
            # shortfall_i - largest_shortfall <= 0
            LinearConstraint(np.hstack([np.zeros((count, count)), identity, -np.ones((count, 1))]), -np.inf, 0.0),
        ]

        result = milp(objective, constraints=constraints, integrality=integrality, bounds=bounds)
        if not result.success or result.x is None:
            raise RuntimeError(f"Integer programming failed: {result.message}")

        new_counts = np.rint(result.x[:count]).astype(int)
        return {district.district: int(new_count) for district, new_count in zip(districts, new_counts)}
