import pytest
from pydantic import ValidationError
from sklearn.model_selection import StratifiedKFold, cross_val_score

from backend.spokes.workspace.titanic.domain.entities.processing_model import TitanicPredictRequest
from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
from backend.spokes.workspace.titanic.use_cases.interactors.predict_interactors import PredictInteractors

STRATEGIES = ExtractInteractors().strategies


class TestTitanic:
    """전처리 → 모델링 → 학습(스코어링) → 후처리까지 검증한다. 제출(submit)은 제외."""

    @pytest.fixture
    def service(self):
        service = ExtractInteractors()
        service.preprocess()
        return service

    def test_preprocess(self, service):
        assert service.train.shape == (891, 6)
        assert service.test.shape == (418, 6)
        assert len(service.label) == 891
        assert not service.train.isna().any().any()
        assert not service.test.isna().any().any()

    @pytest.mark.parametrize("strategy", STRATEGIES, ids=lambda s: s.name)
    def test_learning_score(self, service, strategy):
        service.modeling(strategy)
        scores = service.learning()
        print(f"[TITANIC] {strategy.name} accuracy: {scores[strategy.name]:.4f}")

        # 모두 사망으로 찍었을 때의 정확도보다는 높아야 한다.
        baseline = 1 - service.label.mean()
        assert list(scores) == [strategy.name]
        assert baseline < scores[strategy.name] <= 1

    def test_learning_scores_all_strategies(self, service):
        scores = service.learning()
        assert list(scores) == [strategy.name for strategy in STRATEGIES]

    def test_extract_scores_ranks_all_strategies(self):
        scores = ExtractInteractors.extract_scores().scores
        accuracies = [score.accuracy for score in scores]

        assert {score.name for score in scores} == {strategy.name for strategy in STRATEGIES}
        assert [score.rank for score in scores] == list(range(1, len(STRATEGIES) + 1))
        assert accuracies == sorted(accuracies, reverse=True)

    @pytest.mark.parametrize("strategy", STRATEGIES, ids=lambda s: s.name)
    def test_postprocessing(self, service, strategy):
        service.modeling(strategy)
        predictions = service.postprocessing()

        assert len(predictions) == len(service.test_ids) == 418
        assert set(predictions) == {0, 1}
        assert service.predictions == predictions

    def test_learning_requires_preprocess(self):
        with pytest.raises(RuntimeError):
            ExtractInteractors().learning()

    def test_postprocessing_requires_strategy(self, service):
        with pytest.raises(RuntimeError):
            service.postprocessing()


class TestTrainPassengers:
    """train.csv 원본 조회: 페이지, 검색, 결측 필터를 검증한다."""

    def test_first_and_last_page(self):
        first = ExtractInteractors().extract_train_passengers(1, "all", "", False)
        last = ExtractInteractors().extract_train_passengers(45, "all", "", False)

        assert (first.total_count, first.page_count, len(first.passengers)) == (891, 45, 20)
        assert first.passengers[5].age is None
        assert (len(last.passengers), last.passengers[-1].passenger_id) == (11, 891)

    def test_filters(self):
        by_name = ExtractInteractors().extract_train_passengers(1, "name", " BRAUND ", False)
        missing_age = ExtractInteractors().extract_train_passengers(1, "age", "", True)
        empty = ExtractInteractors().extract_train_passengers(1, "all", "없는 승객", False)

        assert by_name.total_count == 2
        assert all("Braund" in passenger.name for passenger in by_name.passengers)
        assert missing_age.total_count == 177
        assert (empty.total_count, empty.page_count, empty.passengers) == (0, 1, [])


class TestPredict:
    """성별, 나이, 객실 등급만으로 하는 생존 예측을 검증한다."""

    def test_score_beats_baseline(self):
        service = ExtractInteractors()
        service.preprocess()
        columns = PredictInteractors.NOMINAL_COLUMNS + PredictInteractors.ORDINAL_COLUMNS
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
        scores = cross_val_score(
            PredictInteractors.create_pipeline(), service.train[columns], service.label, cv=cv
        )
        print(f"[TITANIC] predict accuracy: {scores.mean():.4f} ± {scores.std():.4f}")
        assert scores.mean() > 1 - service.label.mean()

    @pytest.mark.parametrize(
        "gender, age, pclass, survived",
        [("female", 25, 1, True), ("male", 25, 3, False)],
    )
    def test_predict(self, gender, age, pclass, survived):
        request = TitanicPredictRequest(gender=gender, age=age, pclass=pclass)
        assert PredictInteractors().predict(request).survived is survived

    @pytest.mark.parametrize(
        "values",
        [
            {"gender": "other", "age": 25, "pclass": 1},
            {"gender": "male", "age": -1, "pclass": 1},
            {"gender": "male", "age": 101, "pclass": 1},
            {"gender": "male", "age": 25, "pclass": 4},
            {"gender": "male", "pclass": 1},
        ],
    )
    def test_invalid_request(self, values):
        with pytest.raises(ValidationError):
            TitanicPredictRequest(**values)
