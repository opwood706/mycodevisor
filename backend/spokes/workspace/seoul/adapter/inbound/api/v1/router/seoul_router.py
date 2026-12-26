from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result_schema import AllocationResultSchema
from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_session_schema import AllocationSessionSchema
from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.chart_info_schema import ChartInfoSchema

router = APIRouter(prefix="/seoul")


@router.post("/allocation", response_model=AllocationResultSchema) # 화면의 패널 상태로 CCTV 배분을 계산함
def allocate(session: AllocationSessionSchema):
    from backend.spokes.workspace.seoul.use_cases.interactors.seoul_interactors import SeoulInteractors
    try:
        return SeoulInteractors().allocate(session)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/charts", response_model=list[ChartInfoSchema])  # 범죄 상관관계·유형별 히트맵 탭의 그림 목록
def list_charts():
    from backend.spokes.workspace.seoul.use_cases.interactors.analysis_interactors import AnalysisInteractors
    try:
        return AnalysisInteractors().list_charts()
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/charts/{name}")  # 그림 파일(PNG)
def get_chart(name: str):
    from backend.spokes.workspace.seoul.use_cases.interactors.analysis_interactors import AnalysisInteractors
    try:
        return FileResponse(AnalysisInteractors().chart_path(name), media_type="image/png")
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
