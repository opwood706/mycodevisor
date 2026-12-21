from xgboost import XGBClassifier

from backend.spokes.titanic.domain.strategy.learning_strategy import LearningStrategy


class XgboostStrategy(LearningStrategy):
    name = "XGBoost"

    def create_model(self):
        return XGBClassifier(random_state=42)
