from fastapi import APIRouter #컨트롤러에 살고있는 애들을 라우터
from titanic.model.titanic_model import TitanicStepsPayload # 모델은 model 폴더에서 가져옴



router = APIRouter() # 라우터 객체 생성 

@router.get("/titanic") # get 요청이 들어오면 이 함수가 실행됨
async def get_titanic(): #async는 비동기 함수 #get_titanic 함수는 get 요청이 들어오면 실행됨
    # Titanic.tsx의 STEPS 데이터를 내려줌 (value는 모두 0)
    return {
        "steps": [
            {"step": "1. 데이터 탐색", "label": "학습 데이터", "value": 0},
            {"step": "2. 전처리", "label": "테스트 데이터", "value": 0},
            {"step": "3. 모델 학습", "label": "학습 데이터 생존자", "value": 0},
            {"step": "4. 생존 예측", "label": "학습 데이터 생존율", "value": 0},
        ]
    } # json 형태로 반환 # {}는 딕셔너리 형태 딕셔너리는 페이로드를통해 json 형태로 변환됨


@router.post("/titanic/steps") # post 요청의 페이로드로 STEPS 데이터를 받음
async def receive_titanic_steps(payload: TitanicStepsPayload):
    for item in payload.steps:
        print(f"[TITANIC] {item.step} | {item.label} = {item.value}", flush=True)
    return {"received": len(payload.steps), "steps": payload.steps}
