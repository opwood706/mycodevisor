from typing import Literal

from pydantic import BaseModel # 페이로드(JSON) 형태를 정의하는 모델


class TitanicModel:

    pass


# Titanic.tsx의 STEPS 항목 하나의 형태
class TitanicStep(BaseModel):
    step: str  # 예: "1. 데이터 탐색"
    label: str  # 예: "학습 데이터"
    value: str  # 예: "891명"  속성 OOP와 FP에 차이는 속성의유무


# 페이로드 전체 형태: {"steps": [ {...}, {...} ]}
class TitanicStepsPayload(BaseModel):
    steps: list[TitanicStep]


# /titanic/train 응답 형태 (프론트 DATA_SUMMARY의 key와 같아야 함)
class TitanicSummary(BaseModel):
    count: int  # 학습 데이터 수
    test_count: int  # 테스트 데이터 수
    survivor_count: int  # 학습 데이터 생존자 수
    survival_rate: float  # 학습 데이터 생존율(%)


# 피처 엔지니어링 화면의 테이블 한 줄 (피처 하나)
class TitanicFeature(BaseModel):
    name: str  # 영문 피처명 (예: "Age")
    data_type: Literal["int", "float", "string"]
    scale: Literal["nominal", "ordinal", "ratio"]  # 명목, 순서, 비율 척도
    train_missing_count: int
    test_missing_count: int
    train_outlier_count: int | None  # IQR 1.5배 기준. 수량이 아닌 피처는 None
    treatments: list[str]  # 사람이 고를 수 있는 처리 방법 코드


# 기존 피처를 가공해 새로 만드는 파생 피처 하나
class TitanicDerivedFeature(BaseModel):
    name: str  # 영문 피처명 (예: "AgeBand")
    data_type: Literal["int", "float", "string"]
    scale: Literal["nominal", "ordinal", "ratio"]
    treatments: list[str]


# /titanic/features 응답 형태
class TitanicFeatures(BaseModel):
    features: list[TitanicFeature]
    derived_features: list[TitanicDerivedFeature]
