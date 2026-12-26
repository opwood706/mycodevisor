from typing import Annotated

from fastapi import APIRouter, HTTPException, Query #컨트롤러에 살고있는 애들을 라우터
from backend.spokes.workspace.titanic.domain.entities.processing_model import PassengerColumn, TitanicFeatures, TitanicPassengerPage, TitanicPrediction, TitanicPredictRequest, TitanicScores, TitanicStepsPayload, TitanicSummary # 모델은 model 폴더에서 가져옴



router = APIRouter() # 라우터 객체 생성


def run_service(method):
    # 서비스가 데이터 파일 문제로 실패하면 500 에러로 바꿔 프론트가 실패로 처리하게 한다.
    try:
        return method()
    except ValueError as error:
        raise HTTPException(status_code=500, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="타이타닉 데이터 파일을 읽지 못했습니다.")

@router.get("/titanic") # get 요청이 들어오면 이 함수가 실행됨
def get_titanic(): #async는 비동기 함수 #get_titanic 함수는 get 요청이 들어오면 실행됨
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    # Titanic.tsx의 STEPS 데이터를 내려줌 (value는 모두 서비스 결과)
    train_data = run_service(ExtractInteractors().extract_train_data) # 서비스에서 train.csv 데이터를 받아옴
    return {
        "steps": [
            {"step": "1. 데이터 탐색", "label": "학습 데이터", "value": train_data["count"]},
            {"step": "2. 전처리", "label": "테스트 데이터", "value": train_data["test_count"]},
            {"step": "3. 모델 학습", "label": "학습 데이터 생존자", "value": train_data["survivor_count"]},
            {"step": "4. 생존 예측", "label": "학습 데이터 생존율", "value": train_data["survival_rate"]},
        ]
    } # json 형태로 반환 # {}는 딕셔너리 형태 딕셔너리는 페이로드를통해 json 형태로 변환됨

#return은 페이로드를 통해 json 형태로 변환됨
@router.get("/titanic/train", response_model=TitanicSummary) # 서비스 extract_train_data 결과(길이)를 그대로 내려줌
def get_titanic_train(): #얘는 self 임 
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(ExtractInteractors().extract_train_data) # count, test_count, survivor_count, survival_rate 딕셔너리

@router.get("/titanic/train/passengers", response_model=TitanicPassengerPage) # train.csv 원본을 검색 조건에 맞춰 한 페이지씩 내려줌
def get_titanic_train_passengers(
    page: Annotated[int, Query(ge=1)] = 1,
    column: PassengerColumn = "all",
    search: Annotated[str, Query(max_length=100)] = "",
    missing_only: bool = False,
):
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(lambda: ExtractInteractors().extract_train_passengers(page, column, search, missing_only))

@router.get("/titanic/test", response_model=TitanicSummary) # 서비스 extract_train_data 결과(길이)를 그대로 내려줌
def get_titanic_test():
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(ExtractInteractors().extract_train_data)

@router.get("/titanic/survivors", response_model=TitanicSummary) # 서비스 extract_train_data 결과(길이)를 그대로 내려줌
def get_titanic_survivors():
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(ExtractInteractors().extract_train_data)

@router.get("/titanic/features", response_model=TitanicFeatures) # 피처별 타입, 척도, 결측치, 이상치, 처리 방법 후보
def get_titanic_features():
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(ExtractInteractors().extract_features)

@router.get("/titanic/scores", response_model=TitanicScores) # 모델별 교차검증 정확도를 높은 순서로 내려줌
def get_titanic_scores():
    from backend.spokes.workspace.titanic.use_cases.interactors.extract_interactors import ExtractInteractors
    return run_service(ExtractInteractors.extract_scores)

@router.post("/titanic/steps") # post 요청의 페이로드로 STEPS 데이터를 받음
def receive_titanic_steps(payload: TitanicStepsPayload):
    for item in payload.steps:
        print(f"[TITANIC] {item.step} | {item.label} = {item.value}", flush=True)
    return {"received": len(payload.steps), "steps": payload.steps}

@router.post("/predict", response_model=TitanicPrediction) # 화면에서 입력한 성별, 나이, 객실 등급으로 생존 여부를 예측함
def predict(request: TitanicPredictRequest):
    from backend.spokes.workspace.titanic.use_cases.interactors.predict_interactors import PredictInteractors
    return run_service(lambda: PredictInteractors().predict(request))



if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m titanic.controller.titanic_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router) # 이 파일의 라우터만 연결
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
