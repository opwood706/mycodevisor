from fastapi import APIRouter, Body, HTTPException #컨트롤러에 살고있는 애들을 라우터
from backend.spokes.launcher.feature.model.feature_model import FeatureFile, FeatureFilePreview


router = APIRouter(prefix="/features") # 라우터 객체 생성 
file_router = APIRouter(prefix="/features") # 파일을 받는 API(미리보기·저장). main.py가 로그인 확인을 붙인다

@router.get("/features") # get 요청이 들어오면 이 함수가 실행됨
def features():
    return {"message": "Features engineering point"}

@file_router.post("/files/preview", response_model=FeatureFilePreview) # 파일을 저장하지 않고 앞부분만 읽어서 돌려줌
def preview_feature_file(file_name: str, content: bytes = Body(b"", media_type="application/octet-stream")):
    from backend.spokes.launcher.feature.service.feature_service import FeatureService
    try:
        return FeatureService().preview_file(file_name, content)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

@file_router.post("/files", response_model=FeatureFile) # 프론트에서 드롭한 csv 파일 하나를 받아 저장함
def upload_feature_file(file_name: str, content: bytes = Body(b"", media_type="text/csv")):
    from backend.spokes.launcher.feature.service.feature_service import FeatureService
    try:
        return FeatureService().save_csv(file_name, content)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="파일을 저장하지 못했습니다.")

@file_router.post("/files/xls", response_model=FeatureFile) # 프론트에서 드롭한 xls 파일 하나를 받아 저장함
def upload_feature_xls_file(file_name: str, content: bytes = Body(b"", media_type="application/vnd.ms-excel")):
    from backend.spokes.launcher.feature.service.feature_service import FeatureService
    try:
        return FeatureService().save_xls(file_name, content)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="파일을 저장하지 못했습니다.")

@file_router.post("/files/xlsx", response_model=FeatureFile) # 프론트에서 드롭한 xlsx 파일 하나를 받아 저장함
def upload_feature_xlsx_file(file_name: str, content: bytes = Body(b"", media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")):
    from backend.spokes.launcher.feature.service.feature_service import FeatureService
    try:
        return FeatureService().save_xlsx(file_name, content)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="파일을 저장하지 못했습니다.")
