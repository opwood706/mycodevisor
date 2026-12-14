from fastapi import APIRouter #컨트롤러에 살고있는 애들을 라우터


router = APIRouter(prefix="/login") # 라우터 객체 생성 

@router.get("/login") # get 요청이 들어오면 이 함수가 실행됨
def login():
    return {"message": "Login engineering point"}
