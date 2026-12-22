from abc import ABC, abstractmethod
from pathlib import Path

from backend.spokes.workspace.titanic.domain.entities.processing_model import PassengerColumn, TitanicPassengerPage, TitanicScores
from backend.spokes.workspace.titanic.domain.strategies.learning_strategy import LearningStrategy


class ExtractService(ABC):
    
    @abstractmethod
    def extract_train_data(self) -> dict[str, int | float]:
        ...
        
        
    @abstractmethod
    def extract_train_passengers(
            self, page: int, column: PassengerColumn, search: str, missing_only: bool
        ) -> TitanicPassengerPage:
        ...
    @abstractmethod
    def read_csv(self, file_name: str) -> list[dict[str, str]]:
        """Read a CSV in titanic/data as one dict per passenger."""
        ...

    @abstractmethod
    def read_train(self) -> list[dict[str, str]]:
        ...
        
    @abstractmethod
    def encode_row(self, row: dict[str, str]) -> dict[str, int]:
        ...
    @abstractmethod
    def extract_scores() -> TitanicScores:
        ...
    @abstractmethod
    def extract_features(self) -> dict[str, list[dict]]:
        ...
    @abstractmethod
    def preprocess(self) -> None:
        ...
    @abstractmethod
    def modeling(self, strategy: LearningStrategy) -> None:
        ...
    @abstractmethod
    def learning(
            self, strategy: LearningStrategy | None = None
        ) -> dict[str, float]:
        ...
    @abstractmethod
    def postprocessing(
            self, strategy: LearningStrategy | None = None
        ) -> list[int]:
        ...
    @abstractmethod
    def submit(
            self, output_path: str | Path | None = None
        ) -> list[dict[str, int]]:
        ...
    @abstractmethod
    def _require_preprocessed(self) -> None:
        ...
        