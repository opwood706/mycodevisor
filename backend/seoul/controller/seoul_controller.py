from fastapi import APIRouter, HTTPException

from seoul.model.allocation_result import AllocationResult
from seoul.model.allocation_session import AllocationSession
from seoul.service.seoul_service import SeoulService

router = APIRouter(prefix="/seoul")


@router.post("/allocation", response_model=AllocationResult) # 화면의 패널 상태로 CCTV 배분을 계산함
def allocate(session: AllocationSession):
    try:
        return SeoulService().allocate(session)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
