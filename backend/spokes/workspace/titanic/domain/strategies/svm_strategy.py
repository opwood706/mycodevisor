from sklearn.svm import SVC

from backend.spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy


class SVMStrategy(LearningStrategy):
    name = "SVM"

    def create_model(self):
        return SVC(kernel="rbf")
