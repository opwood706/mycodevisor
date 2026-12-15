from xgboost import XGBClassifier

from titanic.strategy.learning_strategy import LearningStrategy


class XgboostStrategy(LearningStrategy):
    name = "XGBoost"

    def create_model(self):
        return XGBClassifier(random_state=42)
