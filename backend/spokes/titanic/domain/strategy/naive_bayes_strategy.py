from sklearn.naive_bayes import GaussianNB

from backend.spokes.titanic.domain.strategy.learning_strategy import LearningStrategy


class NaiveBayesStrategy(LearningStrategy):
    name = "NaiveBayes"

    def create_model(self):
        return GaussianNB()
