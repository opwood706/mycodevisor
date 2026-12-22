from sklearn.naive_bayes import GaussianNB

from backend.spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy


class NaiveBayesStrategy(LearningStrategy):
    name = "NaiveBayes"

    def create_model(self):
        return GaussianNB()
