from fastapi import APIRouter, HTTPException

from adapter.inbound.api.v1.schema.saju_fortune_schema import SajuFortuneSchema
from domain.entities.saju_fortune_error import SajuFortuneError
from use_cases.dtos.saju_fortune_input_dto import SajuFortuneInputDto
from use_cases.interactors.saju_fortune_interactors import SajuFortuneInteractors

# 사주풀이 API. 예전 saju 서버의 POST /saju와 요청·응답이 같다.
router = APIRouter()


@router.post("/saju")
def saju(data: SajuFortuneSchema):
    try:
        return SajuFortuneInteractors().calculate(SajuFortuneInputDto(data.birth_date, data.birth_time, data.name))
    except SajuFortuneError as error:
        raise HTTPException(status_code=400, detail=error.detail)


class SajuFortuneRouter:
    def __init__(self):
        pass
