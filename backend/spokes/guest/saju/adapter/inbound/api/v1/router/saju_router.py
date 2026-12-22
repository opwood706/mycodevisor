from fastapi import APIRouter, HTTPException

from adapter.inbound.api.v1.schema.saju_schema import SajuSchema
from domain.entities.saju_error import SajuError
from use_cases.dtos.saju_input_dto import SajuInputDto
from use_cases.interactors.saju_interactors import SajuInteractors

router = APIRouter()


@router.get("/")
def health():
    return {"status": "ok", "service": "saju"}


@router.post("/saju")
def saju(data: SajuSchema):
    try:
        return SajuInteractors().calculate(SajuInputDto(data.birth_date, data.birth_time, data.name))
    except SajuError as error:
        raise HTTPException(status_code=400, detail=error.detail)
