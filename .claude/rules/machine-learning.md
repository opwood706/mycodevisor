---
paths:
  - "backend/titanic/**"
---

# 머신러닝 규칙 (타이타닉 생존 예측)

`backend/titanic/`의 학습 코드를 만들거나 고칠 때 따른다.

## 1. 실행 순서

`TitanicService`(`service/extract_service.py`)의 메서드를 아래 순서로 호출한다.

| 순서 | 메서드 | 하는 일 |
|---|---|---|
| 1 | `preprocess()` | `train.csv`, `test.csv`를 읽어 피처 6개로 인코딩하고 라벨(`Survived`)을 분리 |
| 2 | `modeling(strategy)` | 학습 전략 선택 |
| 3 | `learning()` | 교차검증 정확도 계산. 선택한 전략이 없으면 등록된 전략 전체를 평가 |
| 4 | `postprocessing()` | 선택한 전략을 학습 데이터 전체로 다시 학습하고 테스트 데이터를 예측 |
| 5 | `submit()` | `PassengerId`, `Survived` 형식의 제출 데이터 생성. 경로를 주면 CSV로 저장 |

- 순서를 어기면 `RuntimeError`를 발생시킨다. 임의의 기본값으로 넘어가지 않는다.
- `preprocess()`나 `modeling()`을 다시 호출하면 이전 `estimator`와 `predictions`를 비운다.

## 2. 피처와 인코딩

승객 한 명의 인코딩은 `model/titanic_model.py`의 `TitanicModel`에서만 한다. 학습 데이터와 테스트 데이터에 같은 인코딩을 쓴다.

| 피처 | 척도 | 인코딩 | 결측·미분류 |
|---|---|---|---|
| `Pclass` | 순서 | 원본 값 1, 2, 3 | - |
| `Gender` | 명목 | male 1, female 2 | - |
| `Title` | 명목 | `Name`에서 추출. Mr 1, Miss 2, Mrs 3, Master 4, Rev 5, Dr·군인 6, 귀족 7 | 0 |
| `AgeGroup` | 순서 | 13세 미만 1, 19세 미만 2, 40세 미만 3, 60세 미만 4, 그 이상 5 | 0 |
| `FareBand` | 순서 | 26.0 초과 1, 8.6625 초과 2, 그 이하 3 | 3 |
| `Embarked` | 명목 | S 1, C 2, Q 3 | 1 (S) |

- `Survived`는 예측 대상이므로 피처에 넣지 않는다.
- 피처를 추가하거나 빼면 `TitanicModel.to_features()`, `TitanicService.FEATURE_COLUMNS`, `LearningStrategy.create_pipeline()`의 컬럼 목록, 테스트의 `shape` 검증을 함께 고친다.

## 3. 데이터 누수 방지

- 명목 피처는 `OneHotEncoder(handle_unknown="ignore")`, 순서 피처는 `StandardScaler`로 변환한다.
- 데이터에서 값을 배우는 변환(스케일링, 원-핫, 평균·중앙값 대체 등)은 반드시 `Pipeline` 안에 둔다. 교차검증 전에 전체 데이터로 `fit`하지 않는다.
- 테스트 데이터로 `fit`하지 않는다. `predict`에만 쓴다.

## 4. 학습 전략 (Strategy 패턴)

- 모든 모델은 `strategy/learning_strategy.py`의 `LearningStrategy`를 상속하고 `name`과 `create_model()`만 정의한다.
- 전처리 파이프라인과 평가 방식은 부모 클래스가 맡는다. 모델별로 다시 구현하지 않는다.
- `create_model()`은 호출할 때마다 학습되지 않은 새 모델을 반환한다.
- 난수를 쓰는 모델은 `random_state=42`로 고정한다.
- 새 전략은 `strategy/<모델명>_strategy.py`에 만들고 `TitanicService.strategies`에 등록한다. 등록하지 않으면 평가와 테스트에서 빠진다.

등록된 전략: DecisionTree, RandomForest, LogisticRegression, NaiveBayes, SVM, XGBoost.
`knn_strategy.py`(KNN)는 파일만 있고 등록되어 있지 않다.

## 5. 평가

- `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)` 교차검증의 평균 정확도(accuracy)를 쓴다.
- 모든 모델을 같은 피처, 같은 분할, 같은 지표로 비교한다.
- 정확도는 모두 사망으로 예측했을 때의 기준선(약 0.616)보다 높아야 한다.
- 학습 데이터로 다시 잰 점수를 성능으로 보고하지 않는다.
- 피처나 모델을 바꾸면 바꾸기 전과 후의 점수를 함께 보고한다.

비교 기준 점수 (2026-12-16 측정):

| 모델 | 정확도 |
|---|---|
| SVM | 0.8260 |
| XGBoost | 0.8159 |
| RandomForest | 0.8148 |
| LogisticRegression | 0.8137 |
| DecisionTree | 0.8059 |
| NaiveBayes | 0.6328 |

## 6. 의존성

- 배포 용량 제한 때문에 `xgboost` 대신 `xgboost-cpu`를 쓴다. `requirements.txt`에서 되돌리지 않는다.

## 7. 검증

학습 코드를 바꾸면 `backend/`에서 테스트를 실행하고, 통과 여부와 모델별 정확도를 보고한다. pytest가 설치된 환경이 필요하다.

```bash
python -m pytest titanic/test_titanic.py -v -s
```

- 테스트를 통과시키려고 기준선이나 검증 조건을 낮추지 않는다.
