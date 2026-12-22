from pydantic import BaseModel


class ChartInfoSchema(BaseModel):
    """One analysis chart shown in the 범죄 상관관계 / 유형별 히트맵 tabs.

    Field names match the frontend ChartInfo type.
    """

    name: str  # 그림 파일 이름이자 GET /seoul/charts/{name} 경로
    group: str  # "correlation"(범죄 상관관계) 또는 "heatmap"(유형별 히트맵)
    label: str  # 하위 버튼 이름
    description: str  # 그림 위 설명 (상관계수 등 계산값 포함)
    width: int  # 그림 크기(px)
    height: int
