"use client";

import { useEffect, useRef, useState } from "react";
import type { DistrictAllocation } from "@/lib/seoul-allocation";

const MAP_SRC = "/seoul-folium-map.html";
const POLICE_LABEL = "경찰서 위치";
const LEGEND_COLORS = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"] as const;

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

type MapMessage =
  | { type: "seoul-map-click"; label: string }
  | { type: "seoul-map-request" }
  | { type: "seoul-map-allocation"; counts: Record<string, number> | null };

function isMapState(value: unknown): value is MapState {
  return typeof value === "object" && value !== null && "type" in value && value.type === "seoul-map-state";
}

function toCounts(allocations: DistrictAllocation[] | null): Record<string, number> | null {
  return allocations === null
    ? null
    : Object.fromEntries(allocations.map((allocation) => [allocation.district, allocation.new_cctv_count]));
}

type SeoulFoliumMapProps = {
  // 전송 결과. 있으면 지도를 신규 배분 대수로 칠하고 패널 맨 위에 신규 배분을 보여 준다.
  allocations: DistrictAllocation[] | null;
};

export function SeoulFoliumMap({ allocations }: SeoulFoliumMapProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mapState, setMapState] = useState<MapState | null>(null);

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

  // 배분 결과가 바뀌면 지도에도 알린다. (지도를 처음 불러올 때는 onLoad에서 보낸다.)
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "seoul-map-allocation", counts: toCounts(allocations) } satisfies MapMessage,
      window.location.origin,
    );
  }, [allocations]);

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-[1fr_11rem]">
        <div className="overflow-hidden rounded-xl border bg-[#f7f7f7]">
          <iframe
            ref={iframeRef}
            src={MAP_SRC}
            title="서울시 자치구별 지표 지도"
            loading="lazy"
            onLoad={() => {
              sendToMap({ type: "seoul-map-allocation", counts: toCounts(allocations) });
              sendToMap({ type: "seoul-map-request" });
            }}
            className="block h-[32rem] w-full"
          />
        </div>

        {/* 지도 밖 오른쪽 패널: 누른 자치구의 지표. 지표 이름을 누르면 지도 색이 그 지표로 바뀐다. */}
        <aside className="flex flex-col rounded-xl border p-3">
          {mapState === null ? (
            <p className="text-xs text-muted-foreground">지도를 불러오는 중입니다.</p>
          ) : (
            <>
              <h4 className="text-sm font-bold">{mapState.districtName}</h4>
              <ul className="mt-2 flex flex-col gap-1">
                {mapState.metrics.map((metric) => (
                  <li key={metric.label}>
                    <button
                      type="button"
                      aria-pressed={metric.active}
                      onClick={() => sendToMap({ type: "seoul-map-click", label: metric.label })}
                      className="block w-full cursor-pointer rounded-lg px-1.5 py-1.5 text-left text-xs hover:bg-muted"
                    >
                      <span className="flex justify-between gap-2">
                        <span className={metric.active ? "font-bold" : ""}>{metric.name}</span>
                        <span className={`whitespace-nowrap ${metric.active ? "font-bold" : ""}`}>{metric.text}</span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <span
                          className={`block h-full rounded-full ${metric.active ? "bg-red-600" : "bg-slate-500"}`}
                          style={{ width: `${metric.ratio * 100}%` }}
                        />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                막대 길이는 25개 구 중 최댓값 대비 비율입니다.
              </p>
            </>
          )}
        </aside>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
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
          className="flex cursor-pointer items-center gap-1.5 hover:text-foreground aria-[pressed=false]:opacity-50"
        >
          <span aria-hidden="true" className="size-2 rounded-full bg-neutral-950 dark:bg-white" />
          {POLICE_LABEL}
        </button>
      </div>
    </div>
  );
}
