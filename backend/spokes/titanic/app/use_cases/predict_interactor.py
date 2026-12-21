from functools import lru_cache

import pandas as pd
from sklearn.pipeline import Pipeline

from backend.spokes.titanic.domain.entities.processing_model import TitanicPrediction, TitanicPredictRequest
from backend.spokes.titanic.domain.entities.titanic_model import TitanicModel
from backend.spokes.titanic.app.use_cases.extract_interactor import ExtractInteractor
from backend.spokes.titanic.domain.strategy.svm_strategy import SVMStrategy


class PredictInteractor:
    """성별, 나이, 객실 등급만으로 생존 여부를 예측한다."""

    # 화면에서 입력받는 값만 쓴다. 요금이나 호칭을 임의로 채우지 않기 위해 전용 모델을 학습한다.
    NOMINAL_COLUMNS = ["Gender"]
    ORDINAL_COLUMNS = ["Pclass", "AgeGroup"]

    @classmethod
    def create_pipeline(cls) -> Pipeline:
        return SVMStrategy().create_pipeline(cls.NOMINAL_COLUMNS, cls.ORDINAL_COLUMNS)

    @classmethod
    @lru_cache(maxsize=1) # 학습 데이터가 같으므로 서버가 켜진 동안 한 번만 학습한다.
    def train_model(cls) -> Pipeline:
        service = ExtractInteractor()
        service.preprocess()
        return cls.create_pipeline().fit(
            service.train[cls.NOMINAL_COLUMNS + cls.ORDINAL_COLUMNS], service.label
        )

    def predict(self, request: TitanicPredictRequest) -> TitanicPrediction:
        # 학습 데이터와 같은 인코딩 규칙을 쓴다.
        passenger = TitanicModel(
            passenger_id=0, survived=None, pclass=request.pclass, name="",
            gender=request.gender, age=request.age, sib_sp=0, parch=0,
            ticket="", fare=None, cabin=None, embarked=None,
        )
        features = pd.DataFrame(
            [passenger.to_features()], columns=self.NOMINAL_COLUMNS + self.ORDINAL_COLUMNS
        )
        return TitanicPrediction(survived=bool(self.train_model().predict(features)[0]))
