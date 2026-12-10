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
