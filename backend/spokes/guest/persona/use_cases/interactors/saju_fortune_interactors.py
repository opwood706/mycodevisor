from datetime import datetime

from domain.entities.saju_fortune_entity import SajuFortuneEntity
from domain.entities.saju_fortune_error import SajuFortuneError
from use_cases.dtos.saju_fortune_input_dto import SajuFortuneInputDto


class SajuFortuneInteractors:
    def calculate(self, data: SajuFortuneInputDto) -> dict:
        try:
            birth = datetime.strptime(data.birth_date.strip(), "%Y-%m-%d").date()
        except ValueError:
            raise SajuFortuneError("생년월일은 YYYY-MM-DD 형식으로 입력해 주세요.")
        if not 1900 <= birth.year <= 2100:
            raise SajuFortuneError("1900년부터 2100년 사이의 날짜만 계산할 수 있습니다.")

        hour = None
        if data.birth_time and data.birth_time.strip():
            try:
                hour = datetime.strptime(data.birth_time.strip(), "%H:%M").hour
            except ValueError:
                raise SajuFortuneError("태어난 시간은 HH:MM 형식으로 입력해 주세요.")

        result = SajuFortuneEntity.calculate(birth, hour)
        if data.name and data.name.strip():
            result["name"] = data.name.strip()
        return result
