"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_BASE_URL } from "@/lib/api";
import {
  strategyLabel,
  type AllocationResult,
  type AllocationSession,
  type SimulationConditions,
} from "@/lib/seoul-allocation";

const MAP_SRC = "/seoul-folium-map.html";
const POLICE_LABEL = "경찰서 위치";
const LEGEND_COLORS = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"] as const;

// 프로그래스 바로 값을 바꿀 수 있는 지표와 최솟값 (인구 1만 명당 범죄는 범죄·인구로 계산되므로 제외)
const EDITABLE_MINIMUMS = { crime_count: 1, arrest_count: 0, cctv_count: 1, population: 1 } as const;
type EditableField = keyof typeof EDITABLE_MINIMUMS;

function isEditableField(field: string): field is EditableField {
  return field in EDITABLE_MINIMUMS;
}

type MapMetric = {
  label: string;
  name: string;
  field: string;
  text: string;
  value: number;
  max: number;
  unit: string;
  ratio: number;
  active: boolean;
};

type MapState = {
  type: "seoul-map-state";
  districtName: string | null;
  metrics: MapMetric[];
  policeVisible: boolean;
};

type MapMessage = { type: "seoul-map-click"; label: string } | { type: "seoul-map-request" };

type DistrictEdits = { district: string; values: Partial<Record<EditableField, number>> };

function isMapState(value: unknown): value is MapState {
  return typeof value === "object" && value !== null && "type" in value && value.type === "seoul-map-state";
}

function errorDetail(body: unknown): string | null {
  return typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string" ? body.detail : null;
}

type SeoulFoliumMapProps = {
  conditions: SimulationConditions;
};

export function SeoulFoliumMap({ conditions }: SeoulFoliumMapProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mapState, setMapState] = useState<MapState | null>(null);
  const [edits, setEdits] = useState<DistrictEdits | null>(null);
  const [result, setResult] = useState<AllocationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    function handleMessage(event: MessageEvent<unknown>) {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      if (isMapState(event.data)) {
        setMapState(event.data);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  function sendToMap(message: MapMessage) {
    iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }

  const districtName = mapState?.districtName ?? null;
  // 다른 구를 고르면 이전 구에서 바꾼 값은 쓰지 않는다.
  const currentEdits = edits !== null && edits.district === districtName ? edits.values : {};
  const edited = Object.keys(currentEdits).length > 0;

  function valueOf(metric: MapMetric): number {
    return isEditableField(metric.field) ? (currentEdits[metric.field] ?? metric.value) : metric.value;
  }

  function changeValue(field: EditableField, value: number) {
    if (districtName === null) return;
    setEdits({ district: districtName, values: { ...currentEdits, [field]: value } });
    setError(null);
  }

  async function sendSession() {
    if (mapState === null || districtName === null || sending) return;
    const metricValue = (field: EditableField) => {
      const metric = mapState.metrics.find((item) => item.field === field);
      return metric ? valueOf(metric) : 0;
    };
    const session: AllocationSession = {
      year: Number(conditions.year),
      total_count: Number(conditions.target),
      min_per_district: Number(conditions.minimum),
      max_per_district: Number(conditions.maximum),
      strategy: conditions.strategy,
      district: districtName,
      crime_count: metricValue("crime_count"),
      arrest_count: metricValue("arrest_count"),
      cctv_count: metricValue("cctv_count"),
      population: metricValue("population"),
    };

    setSending(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/seoul/allocation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(session),
      });
      if (!response.ok) {
        const detail = errorDetail(await response.json().catch(() => null));
        setResult(null);
        setError(
          response.status === 422
            ? `입력값을 확인해 주세요.${detail ? ` (${detail})` : ""}`
            : "배분을 계산하지 못했습니다.",
        );
        return;
      }
      setResult((await response.json()) as AllocationResult);
    } catch {
      setResult(null);
      setError("백엔드 서버에 연결할 수 없습니다.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-[#f7f7f7]">
          <iframe
            ref={iframeRef}
            src={MAP_SRC}
            title="서울시 자치구별 지표 지도"
            onLoad={() => sendToMap({ type: "seoul-map-request" })}
            className="block h-[28rem] w-full"
          />
        </div>

        {/* 지도 밖 오른쪽 패널: 누른 자치구의 지표 5개. 프로그래스 바로 값을 바꾸고 전송한다. */}
        <aside className="flex flex-col rounded-xl border border-neutral-200 bg-[#f7f7f7] p-3 text-neutral-900">
          {mapState === null ? (
            <p className="text-xs text-neutral-500">지도를 불러오는 중입니다.</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">{districtName}</h4>
                {edited && (
                  <button
                    type="button"
                    onClick={() => setEdits(null)}
                    className="flex cursor-pointer items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900"
                  >
                    <Undo2 className="size-3" aria-hidden="true" />
                    되돌리기
                  </button>
                )}
              </div>
              <ul className="mt-2 flex flex-col gap-1">
                {mapState.metrics.map((metric) => {
                  const value = valueOf(metric);
                  const editable = isEditableField(metric.field);
                  const changed = editable && currentEdits[metric.field as EditableField] !== undefined;
                  return (
                    <li key={metric.label} className="rounded-lg px-1.5 py-1.5">
                      <button
                        type="button"
                        aria-pressed={metric.active}
                        onClick={() => sendToMap({ type: "seoul-map-click", label: metric.label })}
                        className="flex w-full cursor-pointer justify-between gap-2 text-left text-xs hover:opacity-70"
                      >
                        <span className={metric.active ? "font-bold" : ""}>{metric.name}</span>
                        <span className={`whitespace-nowrap ${metric.active ? "font-bold" : ""} ${changed ? "text-blue-700" : ""}`}>
                          {changed ? `${value.toLocaleString("ko-KR")}${metric.unit}` : metric.text}
                        </span>
                      </button>
                      {editable ? (
                        <input
                          type="range"
                          aria-label={`${districtName} ${metric.name}`}
                          min={EDITABLE_MINIMUMS[metric.field as EditableField]}
                          max={Math.max(metric.max, value)}
                          step={1}
                          value={value}
                          onChange={(event) => changeValue(metric.field as EditableField, Number(event.target.value))}
                          className={`mt-1.5 block h-1.5 w-full cursor-pointer ${metric.active ? "accent-red-600" : "accent-slate-500"}`}
                        />
                      ) : (
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200">
                          <span
                            className={`block h-full rounded-full ${metric.active ? "bg-red-600" : "bg-slate-500"}`}
                            style={{ width: `${metric.ratio * 100}%` }}
                          />
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
                막대를 움직여 이 구의 값을 바꾼 뒤 전송하면 위 조건으로 배분합니다. 지표 이름을 누르면 지도 색이 바뀝니다.
              </p>
              <Button
                type="button"
                size="sm"
                disabled={sending || districtName === null}
                onClick={sendSession}
                className="mt-auto bg-emerald-700 text-white hover:bg-emerald-800"
              >
                <Send aria-hidden="true" />
                {sending ? "계산 중…" : "전송"}
              </Button>
            </>
          )}
        </aside>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/70">
        <div className="flex items-center gap-1.5">
          <span>낮음</span>
          {LEGEND_COLORS.map((color) => (
            <span key={color} aria-hidden="true" className="h-2.5 w-4" style={{ backgroundColor: color }} />
          ))}
          <span>높음</span>
          <span className="ml-1">(5분위)</span>
        </div>
        <button
          type="button"
          aria-pressed={mapState?.policeVisible ?? true}
          disabled={mapState === null}
          onClick={() => sendToMap({ type: "seoul-map-click", label: POLICE_LABEL })}
          className="flex cursor-pointer items-center gap-1.5 hover:text-white aria-[pressed=false]:opacity-50"
        >
          <span aria-hidden="true" className="size-2 rounded-full border border-white bg-neutral-950" />
          {POLICE_LABEL}
        </button>
      </div>
      <p className="mt-1 text-[11px] text-white/70">
        Folium 지도와 같은 자치구별 지표입니다. 범죄·검거는 2021년, CCTV·인구는 2025년 기준입니다.
      </p>

      <div aria-live="polite">
        {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        {result && (
          <section className="mt-3 rounded-xl bg-white p-3 text-neutral-900">
            <h4 className="text-sm font-bold">
              배분 결과 · {result.year}년 · {result.total_count.toLocaleString("ko-KR")}대 · {strategyLabel(result.strategy)}
            </h4>
            <p className="mt-1 text-[11px] text-neutral-500">
              {result.edited_district.district} 값: 범죄 {result.edited_district.crime_count.toLocaleString("ko-KR")}건 · 검거{" "}
              {result.edited_district.arrest_count.toLocaleString("ko-KR")}건 · CCTV{" "}
              {result.edited_district.cctv_count.toLocaleString("ko-KR")}대 · 인구{" "}
              {result.edited_district.population.toLocaleString("ko-KR")}명 · 인구 1만 명당 범죄{" "}
              {result.edited_district.crime_per_10k_people.toLocaleString("ko-KR")}건
            </p>
            <ol className="mt-3 grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-5">
              {result.allocations.map((allocation) => (
                <li
                  key={allocation.district}
                  className={`flex justify-between gap-1 rounded-md px-2 py-1 ${
                    allocation.district === result.edited_district.district ? "bg-blue-100 font-bold" : "bg-neutral-100"
                  }`}
                >
                  <span>{allocation.district}</span>
                  <span>+{allocation.new_cctv_count}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
