"""사주팔자 시뮬레이션 API (FastAPI).

생년월일과 태어난 시간을 받아 사주 네 기둥(연주·월주·일주·시주)과
오행 분포, 간단한 풀이를 돌려준다. 재미로 보는 시뮬레이션이며,
절기 날짜는 해마다 하루 정도 차이 날 수 있어 평균 날짜를 사용한다.
"""

from datetime import date, datetime
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# 허용할 프론트엔드 주소. 배포 환경에서는 CORS_ORIGINS(쉼표로 구분)로 지정한다.
CORS_ORIGINS = [
    origin.strip()
    for origin in (
        os.getenv("CORS_ORIGINS") or "http://127.0.0.1:5173,http://localhost:5173,https://www.najomdowa.com,https://najomdowa.com"
    ).split(",")
    if origin.strip()
]

app = FastAPI(title="Najomdowa 사주 API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# ── 기본 표 ────────────────────────────────────────────────

STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"]  # 천간
STEMS_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"]  # 지지
BRANCHES_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]
ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"]

STEM_ELEMENT = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"]
BRANCH_ELEMENT = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"]

# 월을 나누는 절기(양력 평균 날짜). 각 절기부터 해당 지지의 달이 시작된다.
SOLAR_TERMS = [  # (월, 일, 절기 이름, 지지 번호)
    (1, 6, "소한", 1),   # 축월
    (2, 4, "입춘", 2),   # 인월 (사주에서 한 해의 시작)
    (3, 6, "경칩", 3),
    (4, 5, "청명", 4),
    (5, 6, "입하", 5),
    (6, 6, "망종", 6),
    (7, 7, "소서", 7),
    (8, 8, "입추", 8),
    (9, 8, "백로", 9),
    (10, 8, "한로", 10),
    (11, 7, "입동", 11),
    (12, 7, "대설", 0),  # 자월
]

# 일주 계산 기준일: 2000년 1월 1일은 무오(戊午)일 = 60갑자 중 54번째(0부터 셈)
DAY_REFERENCE = date(2000, 1, 1)
DAY_REFERENCE_INDEX = 54

ELEMENT_INFO = {
    "목": {
        "name": "나무(木)",
        "personality": "곧게 자라는 나무처럼 성장 욕구가 강하고 어질며 새로운 일을 시작하는 힘이 있습니다.",
        "color": "초록색",
        "direction": "동쪽",
    },
    "화": {
        "name": "불(火)",
        "personality": "밝고 열정적이며 표현력이 좋아 주변을 환하게 만드는 분위기 메이커입니다.",
        "color": "빨간색",
        "direction": "남쪽",
    },
    "토": {
        "name": "흙(土)",
        "personality": "듬직하고 믿음직스러워 사람들을 중재하고 안정감을 주는 중심 같은 존재입니다.",
        "color": "노란색",
        "direction": "중앙",
    },
    "금": {
        "name": "쇠(金)",
        "personality": "원칙과 의리를 중시하고 결단력이 있어 맺고 끊음이 분명합니다.",
        "color": "흰색",
        "direction": "서쪽",
    },
    "수": {
        "name": "물(水)",
        "personality": "지혜롭고 유연하며 상황에 맞춰 흐르듯 적응하는 능력이 뛰어납니다.",
        "color": "검은색·남색",
        "direction": "북쪽",
    },
}

# ── 계산 함수 ──────────────────────────────────────────────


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
        "notice": "절기 평균 날짜로 계산한 재미용 시뮬레이션입니다.",
    }


# ── API ───────────────────────────────────────────────────


class SajuRequest(BaseModel):
    birth_date: str = Field(..., examples=["1995-08-15"], description="양력 생년월일 YYYY-MM-DD")
    birth_time: str | None = Field(None, examples=["14:30"], description="태어난 시간 HH:MM (모르면 비움)")
    name: str | None = Field(None, examples=["홍길동"])


@app.get("/")
def health():
    return {"status": "ok", "service": "saju"}


@app.post("/saju")
def saju(data: SajuRequest):
    try:
        birth = datetime.strptime(data.birth_date.strip(), "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="생년월일은 YYYY-MM-DD 형식으로 입력해 주세요.")
    if not 1900 <= birth.year <= 2100:
        raise HTTPException(status_code=400, detail="1900년부터 2100년 사이의 날짜만 계산할 수 있습니다.")

    hour = None
    if data.birth_time and data.birth_time.strip():
        try:
            hour = datetime.strptime(data.birth_time.strip(), "%H:%M").hour
        except ValueError:
            raise HTTPException(status_code=400, detail="태어난 시간은 HH:MM 형식으로 입력해 주세요.")

    result = calculate_saju(birth, hour)
    if data.name and data.name.strip():
        result["name"] = data.name.strip()
    return result
