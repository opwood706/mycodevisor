from pathlib import Path

from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors

SUBMISSION_PATH = Path(__file__).resolve().parent / "submission.csv"


def main() -> None:
    service = ExtractInteractors()
    service.preprocess()

    # 교차검증 정확도가 가장 높은 전략으로 예측한다.
    scores = service.learning()
    best_strategy = max(service.strategies, key=lambda strategy: scores[strategy.name])

    service.modeling(best_strategy)
    service.postprocessing()
    rows = service.submit(SUBMISSION_PATH)

    print(f"[TITANIC] {best_strategy.name} accuracy: {scores[best_strategy.name]:.4f}")
    print(f"[TITANIC] {len(rows)}행 저장: {SUBMISSION_PATH}")


if __name__ == "__main__": # backend 폴더에서 python -m titanic.submit_titanic
    main()
