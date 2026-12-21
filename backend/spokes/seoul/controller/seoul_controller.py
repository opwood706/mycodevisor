from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from backend.spokes.seoul.model.allocation_result import AllocationResult
from backend.spokes.seoul.model.allocation_session import AllocationSession
from backend.spokes.seoul.model.chart_info import ChartInfo
from backend.spokes.seoul.service.analysis_service import AnalysisService
from backend.spokes.seoul.service.seoul_service import SeoulService

router = APIRouter(prefix="/seoul")


@router.post("/allocation", response_model=AllocationResult) # 화면의 패널 상태로 CCTV 배분을 계산함
def allocate(session: AllocationSession):
    try:
        return SeoulService().allocate(session)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/charts", response_model=list[ChartInfo])  # 범죄 상관관계·유형별 히트맵 탭의 그림 목록
def list_charts():
    try:
        return AnalysisService().list_charts()
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/charts/{name}")  # 그림 파일(PNG)
def get_chart(name: str):
    try:
        return FileResponse(AnalysisService().chart_path(name), media_type="image/png")
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
