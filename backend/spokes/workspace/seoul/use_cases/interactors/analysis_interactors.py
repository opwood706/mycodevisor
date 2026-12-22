import json
from pathlib import Path

import pandas as pd

from backend.spokes.workspace.seoul.adapter.inbound.api.v1.schema.chart_info_schema import ChartInfoSchema
from backend.spokes.workspace.seoul.domain.entities.seoul_entity import SeoulEntity

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
CRIME_PATH = DATA_DIR / "crime.csv"
CHART_DIR = DATA_DIR / "derived_data" / "charts"
CHART_INDEX_PATH = CHART_DIR / "charts.json"

CRIME_YEAR = 2021
CRIME_TYPES = ("강간·강제추행", "강도", "살인", "절도", "폭력")
POINT_COLOR = "#4c72b0"
DPI = 150


class AnalysisInteractors:
    """Crime analysis charts for the Seoul CCTV page.

    Charts are drawn once with `python -m seoul.service.analysis_service` (Korean fonts are needed,
    which a server may not have) and saved as PNG files plus charts.json; the API only serves those files.
    """

    def __init__(self):
        pass

    def list_charts(self) -> list[ChartInfoSchema]:
        """Return the saved chart list. Raise RuntimeError if the charts were never drawn."""
        if not CHART_INDEX_PATH.exists():
            raise RuntimeError("Charts are missing: run python -m seoul.service.analysis_service")
        return [ChartInfoSchema(**item) for item in json.loads(CHART_INDEX_PATH.read_text(encoding="utf-8"))]

    def chart_path(self, name: str) -> Path:
        """Return the PNG path of a chart in the list. Raise ValueError for an unknown chart."""
        if name not in {chart.name for chart in self.list_charts()}:
            raise ValueError(f"Unknown chart: {name}")
        return CHART_DIR / f"{name}.png"

    # ---- 그림 생성 (로컬에서 한 번 실행) ----

    @staticmethod
    def district_table() -> pd.DataFrame:
        """One row per district: 2021 cases and arrests by crime type, plus population and CCTVs."""
        crime = pd.read_csv(CRIME_PATH, encoding="utf-8-sig", skiprows=[1])  # 두 번째 줄은 영문 컬럼명
        crime = crime[crime["기준년"] == CRIME_YEAR]
        cases = crime.pivot_table(index="시군구", columns="범죄별", values="발생(건)", aggfunc="sum")
        arrests = crime.pivot_table(index="시군구", columns="범죄별", values="검거(건)", aggfunc="sum")

        table = pd.DataFrame(index=cases.index)
        for crime_type in CRIME_TYPES:
            table[f"{crime_type}_발생"] = cases[crime_type]
            table[f"{crime_type}_검거"] = arrests[crime_type]
            table[f"{crime_type}_지수"] = cases[crime_type] / cases[crime_type].max()
            # 발생이 0건이면 검거율을 계산할 수 없으므로 비워 둔다.
            table[f"{crime_type}_검거율"] = (arrests[crime_type] / cases[crime_type].where(cases[crime_type] > 0)) * 100
        table["발생"] = cases[list(CRIME_TYPES)].sum(axis=1)
        table["검거"] = arrests[list(CRIME_TYPES)].sum(axis=1)

        districts = {district.district: district for district in SeoulEntity.load_all()}
        table["인구수"] = [districts[name].population for name in table.index]
        table["CCTV"] = [districts[name].cctv_count for name in table.index]
        table["인구 1천 명당 CCTV"] = table["CCTV"] / table["인구수"] * 1_000
        table["인구 1만 명당 발생"] = table["발생"] / table["인구수"] * 10_000
        return table

    @staticmethod
    def correlation(table: pd.DataFrame, x: str, y: str) -> float:
        return float(table[[x, y]].dropna().corr().iloc[0, 1])

    def render_all(self) -> list[ChartInfoSchema]:
        """Draw every chart into CHART_DIR and save charts.json."""
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        import seaborn as sns

        sns.set_theme(style="ticks", font="Malgun Gothic", rc={"axes.unicode_minus": False})
        CHART_DIR.mkdir(parents=True, exist_ok=True)
        table = self.district_table()
        charts: list[ChartInfoSchema] = []

        def save(fig, name: str, group: str, label: str, description: str) -> None:
            fig.tight_layout()
            path = CHART_DIR / f"{name}.png"
            fig.savefig(path, dpi=DPI, facecolor="white")
            width, height = (round(value) for value in fig.get_size_inches() * DPI)
            plt.close(fig)
            charts.append(ChartInfoSchema(name=name, group=group, label=label, description=description, width=width, height=height))

        def scatter(ax, x: str, y: str, x_label: str, y_label: str) -> None:
            sns.regplot(data=table, x=x, y=y, ax=ax, color=POINT_COLOR, scatter_kws={"s": 22}, line_kws={"linewidth": 1.5})
            ax.text(0.04, 0.92, f"r = {self.correlation(table, x, y):+.2f}", transform=ax.transAxes)
            ax.set_xlabel(x_label)
            ax.set_ylabel(y_label)

        # 1) 범죄 유형 간 관계: 강도·살인·폭력 발생 지수 산점도 행렬
        pair_types = ("강도", "살인", "폭력")
        fig, axes = plt.subplots(3, 3, figsize=(8, 8))
        for row, y_type in enumerate(pair_types):
            for col, x_type in enumerate(pair_types):
                ax = axes[row][col]
                if row == col:
                    sns.histplot(table[f"{x_type}_지수"], ax=ax, color=POINT_COLOR, bins=6)
                    ax.set_xlabel(x_type)
                    ax.set_ylabel("자치구 수")
                else:
                    scatter(ax, f"{x_type}_지수", f"{y_type}_지수", x_type, y_type)
        pairs = [(a, b) for index, a in enumerate(pair_types) for b in pair_types[index + 1 :]]
        best = max(pairs, key=lambda pair: abs(self.correlation(table, f"{pair[0]}_지수", f"{pair[1]}_지수")))
        best_r = self.correlation(table, f"{best[0]}_지수", f"{best[1]}_지수")
        save(
            fig,
            "crime-relation",
            "correlation",
            "범죄 유형 간 관계",
            f"강도·살인·폭력의 발생 지수를 비교합니다. 대각선은 구별 지수의 분포이고 나머지는 두 유형의 관계입니다. "
            f"{best[0]}와 {best[1]}의 상관계수는 {best_r:+.2f}입니다.",
        )

        # 2) 인구·CCTV와 발생: 살인·강도 발생 지수
        fig, axes = plt.subplots(2, 2, figsize=(8, 7))
        for row, crime_type in enumerate(("살인", "강도")):
            scatter(axes[row][0], "인구수", f"{crime_type}_지수", "인구수 (2025)", f"{crime_type} 발생 지수")
            scatter(axes[row][1], "CCTV", f"{crime_type}_지수", "CCTV 대수 (2025)", f"{crime_type} 발생 지수")
        save(
            fig,
            "crime-counts",
            "correlation",
            "인구·CCTV와 발생",
            f"살인과 강도의 발생 지수를 인구수, CCTV 대수와 비교합니다. 강도 발생 지수와의 상관계수는 "
            f"인구수 {self.correlation(table, '인구수', '강도_지수'):+.2f}, CCTV 대수 {self.correlation(table, 'CCTV', '강도_지수'):+.2f}입니다.",
        )

        # 3) 인구·CCTV와 검거율: 살인·폭력 검거율
        fig, axes = plt.subplots(2, 2, figsize=(8, 7))
        for row, crime_type in enumerate(("살인", "폭력")):
            scatter(axes[row][0], "인구수", f"{crime_type}_검거율", "인구수 (2025)", f"{crime_type} 검거율 (%)")
            scatter(axes[row][1], "CCTV", f"{crime_type}_검거율", "CCTV 대수 (2025)", f"{crime_type} 검거율 (%)")
        murder_r = self.correlation(table, "CCTV", "살인_검거율")
        murder_note = "선형 관계가 거의 보이지 않습니다" if abs(murder_r) < 0.2 else ("양의 관계가 보입니다" if murder_r > 0 else "음의 관계가 보입니다")
        save(
            fig,
            "crime-rates",
            "correlation",
            "인구·CCTV와 검거율",
            f"살인·폭력 검거율(%)과 인구수, CCTV 대수를 비교합니다. CCTV 대수와 살인 검거율의 상관계수는 {murder_r:+.2f}로 {murder_note}.",
        )

        # 4) 인구 보정 전후: 건수끼리 vs 인구 대비 비율끼리
        fig, axes = plt.subplots(1, 2, figsize=(9, 4))
        scatter(axes[0], "CCTV", "발생", "CCTV 대수 (2025)", "5대 범죄 발생 건수")
        scatter(axes[1], "인구 1천 명당 CCTV", "인구 1만 명당 발생", "인구 1천 명당 CCTV", "인구 1만 명당 발생 건수")
        save(
            fig,
            "crime-density",
            "correlation",
            "인구 보정 전후",
            f"CCTV 대수와 5대 범죄 발생 건수의 상관계수는 {self.correlation(table, 'CCTV', '발생'):+.2f}입니다. "
            f"인구 1천 명당 CCTV 대수와 1만 명당 발생 건수로 바꾸면 {self.correlation(table, '인구 1천 명당 CCTV', '인구 1만 명당 발생'):+.2f}입니다.",
        )

        # 5) 유형별 검거율 히트맵: 전체 검거율 순
        rates = table[[f"{crime_type}_검거율" for crime_type in CRIME_TYPES]].copy()
        rates.columns = list(CRIME_TYPES)
        rates = rates.loc[(table["검거"] / table["발생"]).sort_values(ascending=False).index]
        over_100 = int((rates > 100).sum().sum())
        fig, ax = plt.subplots(figsize=(7, 8))
        sns.heatmap(rates, annot=True, fmt=".1f", cmap="rocket", vmin=0, vmax=100, linewidths=0.5, linecolor="white",
                    cbar_kws={"label": "검거율 (%)"}, ax=ax)
        ax.set_xlabel("")
        ax.set_ylabel("")
        save(
            fig,
            "crime-clearance",
            "heatmap",
            "유형별 검거율",
            f"전체 검거율 순으로 정렬했습니다. 단위는 %이며 색상은 100%에서 가장 밝아집니다. "
            f"100%를 넘는 {over_100}개 셀도 수치는 그대로 표시합니다.",
        )

        # 6) 유형별 발생 지수 히트맵: 종합(다섯 지수의 평균) 순
        intensity = table[[f"{crime_type}_지수" for crime_type in CRIME_TYPES]].copy()
        intensity.columns = list(CRIME_TYPES)
        intensity["종합"] = intensity.mean(axis=1)
        intensity = intensity.sort_values("종합", ascending=False)
        fig, ax = plt.subplots(figsize=(7, 8))
        sns.heatmap(intensity, annot=True, fmt=".2f", cmap="rocket", vmin=0, vmax=1, linewidths=0.5, linecolor="white",
                    cbar_kws={"label": "발생 지수"}, ax=ax)
        ax.set_xlabel("")
        ax.set_ylabel("")
        save(
            fig,
            "crime-intensity",
            "heatmap",
            "유형별 발생 지수",
            "유형별 최댓값을 1로 두고 밝을수록 발생 건수가 많게 표시했습니다. 종합은 다섯 지수의 단순 평균이며 이 값이 큰 구부터 정렬했습니다.",
        )

        CHART_INDEX_PATH.write_text(
            json.dumps([chart.model_dump() for chart in charts], ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return charts


if __name__ == "__main__":  # backend/에서 python -m seoul.service.analysis_service
    for chart in AnalysisInteractors().render_all():
        print(chart.name, chart.width, chart.height, chart.description)
