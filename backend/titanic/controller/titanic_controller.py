from fastapi import APIRouter #컨트롤러에 살고있는 애들을 라우터
from titanic.model.titanic_model import TitanicStepsPayload # 모델은 model 폴더에서 가져옴
from titanic.service.titanic_service import TitanicService # 서비스는 service 폴더에서 가져옴



router = APIRouter() # 라우터 객체 생성 

@router.get("/titanic") # get 요청이 들어오면 이 함수가 실행됨
async def get_titanic(): #async는 비동기 함수 #get_titanic 함수는 get 요청이 들어오면 실행됨
    # Titanic.tsx의 STEPS 데이터를 내려줌 (value는 모두 서비스 결과)
    train_data = TitanicService().extract_train_data() # 서비스에서 train.csv 데이터를 받아옴
    return {
        "steps": [
            {"step": "1. 데이터 탐색", "label": "학습 데이터", "value": train_data["길이"]},
            {"step": "2. 전처리", "label": "테스트 데이터", "value": train_data["테스트_데이터_길이"]},
            {"step": "3. 모델 학습", "label": "학습 데이터 생존자", "value": train_data["학습_데이터_생존자"]},
            {"step": "4. 생존 예측", "label": "학습 데이터 생존율", "value": train_data["학습_데이터_생존율"]},
        ]
    } # json 형태로 반환 # {}는 딕셔너리 형태 딕셔너리는 페이로드를통해 json 형태로 변환됨


@router.get("/titanic/train") # 서비스 extract_train_data 결과(길이)를 그대로 내려줌
async def get_titanic_train():
    return TitanicService().extract_train_data() # 길이, 테스트 데이터 길이, 생존자, 생존율 딕셔너리


@router.post("/titanic/steps") # post 요청의 페이로드로 STEPS 데이터를 받음
async def receive_titanic_steps(payload: TitanicStepsPayload):
    for item in payload.steps:
        print(f"[TITANIC] {item.step} | {item.label} = {item.value}", flush=True)
    return {"received": len(payload.steps), "steps": payload.steps}


if __name__ == "__main__": # 이 파일만 단독으로 띄울 때 (python -m titanic.controller.titanic_controller)
    import uvicorn
    from fastapi import FastAPI

    app = FastAPI() # 임시 앱
    app.include_router(router) # 이 파일의 라우터만 연결
    uvicorn.run(app) # http://127.0.0.1:8000/docs 에서 확인
