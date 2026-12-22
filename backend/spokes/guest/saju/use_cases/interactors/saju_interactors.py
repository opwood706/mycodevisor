from datetime import datetime

from domain.entities.saju_entity import SajuEntity
from domain.entities.saju_error import SajuError
from use_cases.dtos.saju_input_dto import SajuInputDto


class SajuInteractors:
    def calculate(self, data: SajuInputDto) -> dict:
        try:
            birth = datetime.strptime(data.birth_date.strip(), "%Y-%m-%d").date()
        except ValueError:
            raise SajuError("생년월일은 YYYY-MM-DD 형식으로 입력해 주세요.")
        if not 1900 <= birth.year <= 2100:
            raise SajuError("1900년부터 2100년 사이의 날짜만 계산할 수 있습니다.")

        hour = None
        if data.birth_time and data.birth_time.strip():
            try:
                hour = datetime.strptime(data.birth_time.strip(), "%H:%M").hour
            except ValueError:
                raise SajuError("태어난 시간은 HH:MM 형식으로 입력해 주세요.")

        result = SajuEntity.calculate(birth, hour)
        if data.name and data.name.strip():
            result["name"] = data.name.strip()
        return result
