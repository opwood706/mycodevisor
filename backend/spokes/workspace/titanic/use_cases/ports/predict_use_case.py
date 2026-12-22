
from abc import ABC, abstractmethod

from sklearn.pipeline import Pipeline

from backend.spokes.workspace.titanic.domain.entities.processing_model import TitanicPredictRequest, TitanicPrediction


class PredictUseCase(ABC):
    @abstractmethod
    def predict(self, request: TitanicPredictRequest) -> TitanicPrediction:
        """Predicts survival for a single passenger."""
    
    @classmethod
    @abstractmethod
    def create_pipeline(cls) -> Pipeline:
        """Creates the preprocessing and model pipeline."""
    
    @classmethod
    @abstractmethod
    def train_model(cls) -> Pipeline:
        """Trains and returns the model pipeline."""
        
