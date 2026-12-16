import pytest

from titanic.service.extract_service import TitanicService

STRATEGIES = TitanicService().strategies


class TestTitanic:
    """전처리 → 모델링 → 학습(스코어링) → 후처리까지 검증한다. 제출(submit)은 제외."""

    @pytest.fixture
    def service(self):
        service = TitanicService()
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

    @pytest.mark.parametrize("strategy", STRATEGIES, ids=lambda s: s.name)
    def test_postprocessing(self, service, strategy):
        service.modeling(strategy)
        predictions = service.postprocessing()

        assert len(predictions) == len(service.test_ids) == 418
        assert set(predictions) == {0, 1}
        assert service.predictions == predictions

    def test_learning_requires_preprocess(self):
        with pytest.raises(RuntimeError):
            TitanicService().learning()

    def test_postprocessing_requires_strategy(self, service):
        with pytest.raises(RuntimeError):
            service.postprocessing()
