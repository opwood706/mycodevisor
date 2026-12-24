"""사주 네 기둥(연주·월주·일주·시주)과 오행 분포, 간단한 풀이를 계산한다.

절기 날짜는 해마다 하루 정도 차이 날 수 있어 평균 날짜를 사용한다.
"""

from datetime import date

from domain.constants.saju_fortune_constants import (
    ANIMALS,
    BRANCH_ELEMENT,
    BRANCHES,
    BRANCHES_HANJA,
    DAY_REFERENCE,
    DAY_REFERENCE_INDEX,
    ELEMENT_INFO,
    NOTICE,
    SOLAR_TERMS,
    STEM_ELEMENT,
    STEMS,
    STEMS_HANJA,
)


def make_pillar(stem: int, branch: int) -> dict:
    """천간·지지 번호로 기둥 하나의 정보를 만든다."""
    return {
        "name": f"{STEMS[stem]}{BRANCHES[branch]}",
        "hanja": f"{STEMS_HANJA[stem]}{BRANCHES_HANJA[branch]}",
        "stem": STEMS[stem],
        "branch": BRANCHES[branch],
        "stem_element": STEM_ELEMENT[stem],
        "branch_element": BRANCH_ELEMENT[branch],
    }


def saju_year(birth: date) -> int:
    """입춘 전에 태어났으면 사주상으로는 전년도에 속한다."""
    return birth.year if (birth.month, birth.day) >= (2, 4) else birth.year - 1


def year_pillar(birth: date) -> tuple[int, int]:
    year = saju_year(birth)
    return (year - 4) % 10, (year - 4) % 12


def month_pillar(birth: date, year_stem: int) -> tuple[int, int, str]:
    # 생일 직전에 지난 절기를 찾는다. 1월 6일 이전이면 전년도 대설(자월).
    branch, term = 0, "대설"
    for month, day, name, term_branch in SOLAR_TERMS:
        if (birth.month, birth.day) >= (month, day):
            branch, term = term_branch, name
    # 인월(寅月)의 천간: 갑·기년→병, 을·경년→무, 병·신년→경, 정·임년→임, 무·계년→갑
    first_stem = (year_stem % 5 * 2 + 2) % 10
    months_from_in = (branch - 2) % 12
    return (first_stem + months_from_in) % 10, branch, term


def day_pillar(birth: date) -> tuple[int, int]:
    index = (DAY_REFERENCE_INDEX + (birth - DAY_REFERENCE).days) % 60
    return index % 10, index % 12


def hour_pillar(hour: int, day_stem: int) -> tuple[int, int]:
    # 자시 23~01시, 축시 01~03시 … 2시간 단위
    branch = (hour + 1) // 2 % 12
    # 자시의 천간: 갑·기일→갑, 을·경일→병, 병·신일→무, 정·임일→경, 무·계일→임
    first_stem = day_stem % 5 * 2
    return (first_stem + branch) % 10, branch


def build_reading(day_master: str, counts: dict[str, int]) -> dict:
    """일간 오행과 오행 분포로 간단한 풀이 문장을 만든다."""
    strongest = max(counts, key=counts.get)
    missing = [element for element, count in counts.items() if count == 0]
    weakest = missing or [min(counts, key=counts.get)]

    me = ELEMENT_INFO[day_master]
    advice_element = ELEMENT_INFO[weakest[0]]

    if missing:
        balance = (
            f"사주에 {', '.join(ELEMENT_INFO[e]['name'] for e in missing)} 기운이 없습니다. "
            f"{advice_element['color']} 계열 소품이나 {advice_element['direction']} 방향이 "
            "부족한 기운을 채워 줍니다."
        )
    else:
        balance = "다섯 가지 오행이 모두 들어 있어 비교적 균형 잡힌 사주입니다."

    return {
        "personality": f"일간이 {me['name']}입니다. {me['personality']}",
        "strongest": f"가장 강한 기운은 {ELEMENT_INFO[strongest]['name']}({counts[strongest]}개)입니다.",
        "balance": balance,
        "lucky_color": advice_element["color"],
        "lucky_direction": advice_element["direction"],
    }


def calculate_saju(birth: date, hour: int | None) -> dict:
    y_stem, y_branch = year_pillar(birth)
    m_stem, m_branch, term = month_pillar(birth, y_stem)
    d_stem, d_branch = day_pillar(birth)

    pillars = {
        "year": make_pillar(y_stem, y_branch),
        "month": make_pillar(m_stem, m_branch),
        "day": make_pillar(d_stem, d_branch),
        "hour": None,
    }
    if hour is not None:
        h_stem, h_branch = hour_pillar(hour, d_stem)
        pillars["hour"] = make_pillar(h_stem, h_branch)

    counts = {element: 0 for element in ELEMENT_INFO}
    for pillar in pillars.values():
        if pillar:
            counts[pillar["stem_element"]] += 1
            counts[pillar["branch_element"]] += 1

    day_master = STEM_ELEMENT[d_stem]
    return {
        "pillars": pillars,
        "zodiac_animal": ANIMALS[y_branch],
        "saju_year": saju_year(birth),
        "solar_term": term,
        "day_master": {
            "stem": STEMS[d_stem],
            "element": day_master,
        },
        "elements": counts,
        "reading": build_reading(day_master, counts),
        "notice": NOTICE,
    }


class SajuFortuneEntity:
    @staticmethod
    def calculate(birth: date, hour: int | None) -> dict:
        return calculate_saju(birth, hour)
