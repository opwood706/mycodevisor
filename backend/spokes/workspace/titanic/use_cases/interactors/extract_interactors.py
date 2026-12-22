from pathlib import Path
import csv
import math
from functools import lru_cache

import pandas as pd

from backend.spokes.workspace.titanic.domain.entities.processing_model import PassengerColumn, TitanicPassenger, TitanicPassengerPage, TitanicScore, TitanicScores
from backend.spokes.workspace.titanic.domain.entities.titanic_model import TitanicModel

from backend.spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy
from backend.spokes.workspace.titanic.domain.strategies.decision_tree_strategy import DecisionTreeStrategy
from backend.spokes.workspace.titanic.domain.strategies.random_forest_strategy import RandomForestStrategy
from backend.spokes.workspace.titanic.domain.strategies.logistic_regression_strategy import LogisticRegressionStrategy
from backend.spokes.workspace.titanic.domain.strategies.naive_bayes_strategy import NaiveBayesStrategy
from backend.spokes.workspace.titanic.domain.strategies.svm_strategy import SVMStrategy
from backend.spokes.workspace.titanic.domain.strategies.xgboost_strategy import XgboostStrategy

DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" # titanic/data

# (csv 컬럼, 응답 피처명, 척도, 처리 방법 후보). 예측 대상인 Survived는 피처가 아니므로 뺀다.
FEATURE_SPECS = [
    ("PassengerId", "PassengerId", "nominal", ["keep"]),
    ("Pclass", "Pclass", "ordinal", ["keep", "one_hot"]),
    ("Name", "Name", "nominal", ["extract_title"]),
    ("Sex", "Gender", "nominal", ["label_encode", "one_hot"]),
    ("Age", "Age", "ratio", ["age_group", "fill_median", "fill_mean"]),
    ("SibSp", "SibSp", "ratio", ["keep", "clip_outlier", "family_size"]),
    ("Parch", "Parch", "ratio", ["keep", "clip_outlier", "family_size"]),
    ("Ticket", "Ticket", "nominal", ["ticket_group_size"]),
    ("Fare", "Fare", "ratio", ["fare_group", "fill_median_log", "fill_median_clip"]),
    ("Cabin", "Cabin", "nominal", ["has_value", "extract_deck"]),
    ("Embarked", "Embarked", "nominal", ["fill_mode_label", "fill_mode_one_hot"]),
]

# 기존 피처로 새로 만드는 파생 피처: Title은 Name, AgeBand는 Age, FareBand는 Fare에서 나온다.
DERIVED_FEATURES = [
    {"name": "Title", "data_type": "string", "scale": "nominal", "treatments": ["label_encode", "one_hot"]},
    {"name": "AgeBand", "data_type": "string", "scale": "ordinal", "treatments": ["label_encode", "one_hot"]},
    {"name": "FareBand", "data_type": "string", "scale": "ordinal", "treatments": ["label_encode", "one_hot"]},
]


# 응답 필드명 -> train.csv 컬럼명
PASSENGER_COLUMNS = {
    "passenger_id": "PassengerId",
    "survived": "Survived",
    "pclass": "Pclass",
    "name": "Name",
    "gender": "Sex",
    "age": "Age",
    "sib_sp": "SibSp",
    "parch": "Parch",
    "ticket": "Ticket",
    "fare": "Fare",
    "cabin": "Cabin",
    "embarked": "Embarked",
}
PASSENGER_PAGE_SIZE = 20


def read_csv(file_name: str) -> list[dict[str, str]]:
    """Read a CSV in titanic/data as one dict per passenger."""
    with (DATA_DIR / file_name).open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def read_train() -> list[dict[str, str]]:
    return read_csv("train.csv")


class ExtractInteractors:
    """Context: organizes the workflow and delegates algorithms to strategies."""

    FEATURE_COLUMNS = [
        "Pclass", "Gender", "Title", "AgeGroup", "FareBand", "Embarked",
    ]

    def __init__(self):
        self.train: pd.DataFrame | None = None
        self.label: pd.Series | None = None
        self.test: pd.DataFrame | None = None
        self.test_ids: list[int] = []

        self.strategy: LearningStrategy | None = None
        self.estimator = None
        self.predictions: list[int] | None = None

        self.strategies = [
            DecisionTreeStrategy(),
            RandomForestStrategy(),
            LogisticRegressionStrategy(),
            NaiveBayesStrategy(),
            SVMStrategy(),
            XgboostStrategy(),
        ]

    @staticmethod
    def encode_row(row: dict[str, str]) -> dict[str, int]:
        return TitanicModel.from_row(row).to_features()

    def extract_train_data(self) -> dict[str, int | float]:
        train_data = read_train()
        print(f"[TITANIC] train_data 길이: {len(train_data)}", flush=True)
        test_count = len(read_csv("test.csv"))

        count = len(train_data)
        survivor_count = sum(row["Survived"] == "1" for row in train_data) # Survived가 1인 승객 수
        summary = {
            "count": count,
            "test_count": test_count,
            "survivor_count": survivor_count,
            "survival_rate": round(survivor_count / count * 100, 2), # 생존율(%)
        }
        print(f"[TITANIC] Titanic data summary: {summary}", flush=True)
        return summary

    def extract_train_passengers(
        self, page: int, column: PassengerColumn, search: str, missing_only: bool
    ) -> TitanicPassengerPage:
        """Return one page of train.csv passengers matching the filters."""
        columns = list(PASSENGER_COLUMNS.values()) if column == "all" else [PASSENGER_COLUMNS[column]]
        keyword = search.strip().lower()

        rows = [
            row for row in read_train()
            if (not keyword or any(keyword in row[name].lower() for name in columns))
            and (not missing_only or any(not row[name] for name in columns))
        ]
        start = (page - 1) * PASSENGER_PAGE_SIZE
        return TitanicPassengerPage(
            total_count=len(rows),
            page=page,
            page_count=max(1, math.ceil(len(rows) / PASSENGER_PAGE_SIZE)),
            passengers=[
                TitanicPassenger(**{field: row[name] or None for field, name in PASSENGER_COLUMNS.items()})
                for row in rows[start:start + PASSENGER_PAGE_SIZE]
            ],
        )

    @staticmethod
    @lru_cache(maxsize=1) # 같은 데이터와 시드라 결과가 같으므로 서버가 켜진 동안 한 번만 학습한다.
    def extract_scores() -> TitanicScores:
        """Rank every registered strategy by cross-validated accuracy."""
        service = ExtractInteractors()
        service.preprocess()
        ranked = sorted(service.learning().items(), key=lambda item: item[1], reverse=True)
        return TitanicScores(scores=[
            TitanicScore(rank=rank, name=name, accuracy=accuracy)
            for rank, (name, accuracy) in enumerate(ranked, start=1)
        ])

    def extract_features(self) -> dict[str, list[dict]]:
        train = pd.read_csv(DATA_DIR / "train.csv")
        test = pd.read_csv(DATA_DIR / "test.csv")

        features = []
        for column, name, scale, treatments in FEATURE_SPECS:
            values = train[column]
            if pd.api.types.is_integer_dtype(values):
                data_type = "int"
            elif pd.api.types.is_float_dtype(values):
                data_type = "float"
            else:
                data_type = "string"

            outlier_count = None
            if scale == "ratio": # 번호나 등급은 크기 비교가 의미 없으므로 이상치를 세지 않는다.
                q1, q3 = values.quantile(0.25), values.quantile(0.75)
                margin = (q3 - q1) * 1.5
                outlier_count = int(((values < q1 - margin) | (values > q3 + margin)).sum())

            features.append({
                "name": name,
                "data_type": data_type,
                "scale": scale,
                "train_missing_count": int(values.isna().sum()),
                "test_missing_count": int(test[column].isna().sum()),
                "train_outlier_count": outlier_count,
                "treatments": treatments,
            })
        return {"features": features, "derived_features": DERIVED_FEATURES}

    def preprocess(self) -> None:
        """Load CSV files and encode each passenger."""
        train_rows = read_train()
        test_rows = read_csv("test.csv")

        train = pd.DataFrame(
            [self.encode_row(row) for row in train_rows],
            columns=self.FEATURE_COLUMNS,
        )
        test = pd.DataFrame(
            [self.encode_row(row) for row in test_rows],
            columns=self.FEATURE_COLUMNS,
        )
        label = pd.Series(
            [int(row["Survived"]) for row in train_rows],
            name="Survived",
        )
        test_ids = [int(row["PassengerId"]) for row in test_rows]

        self.train, self.test, self.label, self.test_ids = (
            train, test, label, test_ids
        )
        self.estimator = None
        self.predictions = None

    def modeling(self, strategy: LearningStrategy) -> None:
        """Select or replace the learning strategy."""
        self.strategy = strategy
        self.estimator = None
        self.predictions = None

    def learning(
        self, strategy: LearningStrategy | None = None
    ) -> dict[str, float]:
        """Evaluate one strategy, or all six if none has been selected."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        strategies = [selected] if selected is not None else self.strategies

        return {
            strategy.name: float(strategy.execute(self.train, self.label))
            for strategy in strategies
        }

    def postprocessing(
        self, strategy: LearningStrategy | None = None
    ) -> list[int]:
        """Fit the selected strategy on the full train set and predict."""
        self._require_preprocessed()

        selected = strategy if strategy is not None else self.strategy
        if selected is None:
            raise RuntimeError("modeling()으로 학습 전략을 먼저 선택하세요.")

        estimator = selected.create_pipeline()
        estimator.fit(self.train, self.label)
        predictions = [int(value) for value in estimator.predict(self.test)]

        self.strategy = selected
        self.estimator = estimator
        self.predictions = predictions

        return predictions

    def submit(
        self, output_path: str | Path | None = None
    ) -> list[dict[str, int]]:
        """Return Kaggle submission data; optionally save it to a local CSV."""
        if self.predictions is None:
            raise RuntimeError("postprocessing()을 먼저 실행하세요.")

        rows = [
            {"PassengerId": passenger_id, "Survived": survived}
            for passenger_id, survived in zip(self.test_ids, self.predictions)
        ]

        if output_path is not None:
            with Path(output_path).open(
                "w", encoding="utf-8", newline=""
            ) as file:
                writer = csv.DictWriter(
                    file, fieldnames=["PassengerId", "Survived"]
                )
                writer.writeheader()
                writer.writerows(rows)

        return rows

    def _require_preprocessed(self) -> None:
        if self.train is None or self.test is None or self.label is None:
            raise RuntimeError("preprocess()를 먼저 실행하세요.")
