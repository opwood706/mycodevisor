from dataclasses import dataclass
from pathlib import Path
from typing import Mapping

import pandas as pd

MERGE_PATH = Path(__file__).resolve().parents[2] / "data" / "derived_data" / "_merge.csv" # seoul/data/derived_data/_merge.csv


@dataclass(frozen=True)
class SeoulEntity:
    """One row of _merge.csv: a district's indicators and one police station in it.

    A district with two police stations appears in two rows with the same indicators.
    """

    district: str  # 구명
    population: int  # 인구수 (2025)
    cctv_count: int  # CCTV (2025)
    crime_count: int  # 범죄 (2021)
    arrest_count: int  # 검거 (2021)
    police_station: str  # 경찰서
    latitude: float  # 위도
    longitude: float  # 경도

    @classmethod
    def from_row(cls, row: Mapping) -> "SeoulEntity":
        """Convert one _merge.csv row, whose headers are Korean, to a SeoulEntity."""
        return cls(
            district=str(row["구명"]),
            population=int(row["인구수"]),
            cctv_count=int(row["CCTV"]),
            crime_count=int(row["범죄"]),
            arrest_count=int(row["검거"]),
            police_station=str(row["경찰서"]),
            latitude=float(row["위도"]),
            longitude=float(row["경도"]),
        )

    @classmethod
    def load_all(cls) -> list["SeoulEntity"]:
        """Read every row of _merge.csv."""
        data = pd.read_csv(MERGE_PATH, encoding="utf-8-sig") # 파일 앞에 BOM이 있다
        return [cls.from_row(row) for row in data.to_dict("records")]
