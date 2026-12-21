"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { Office2D } from "@/components/office-2d";
import { AgentsPanel, ConsolePanel, Dock, SkillTreePanel, TopLeftHud, TopRightHud } from "@/components/office-hud";
import { fetchOfficeSnapshot, subscribeOfficeEvents } from "@/lib/office";
import { useOfficeStore } from "@/lib/office-store";

// three.js는 브라우저에서만 동작하고 용량이 커서, 3D 뷰를 고를 때만 불러온다.
const Office3D = dynamic(() => import("@/components/office-3d").then((module) => module.Office3D), {
  ssr: false,
  loading: () => <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">3D 뷰를 불러오는 중…</p>,
});

// 백엔드 GET /office/agents로 현재 상태를 받고, GET /office/events 스트림으로 상태 변경을 이어 받는다.
// 스냅샷 요청이 실패하면 스트림을 열지 않고 오프라인으로 표시한다.
function useOfficeStream() {
  useEffect(() => {
    const controller = new AbortController();
    const { applySnapshot, applyEvent, setStreamStatus } = useOfficeStore.getState();
    let close = () => {};
    setStreamStatus("connecting");
    fetchOfficeSnapshot(controller.signal)
      .then((snapshot) => {
        applySnapshot(snapshot);
        close = subscribeOfficeEvents(applyEvent, setStreamStatus);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStreamStatus("offline");
      });
    return () => {
      controller.abort();
      close();
    };
  }, []);
}

export function AdminOffice() {
  const viewMode = useOfficeStore((state) => state.viewMode);
  const panels = useOfficeStore((state) => state.panels);
  useOfficeStream();

  return (
    <div className="min-h-svh px-6 pt-24 pb-12">
      <div className="mx-auto max-w-7xl">
        <h1 className="text-xl font-bold">관리자모드</h1>
        <p className="text-xs text-muted-foreground">멀티 에이전트 사무실 · 드래그로 이동, 휠로 확대하고 캐릭터를 누르면 업무를 알려 줍니다.</p>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-300 bg-white">
          <div className="relative aspect-[16/9] min-w-[1024px] overflow-hidden bg-[radial-gradient(ellipse_at_center,#f1f5f9,#fff_70%)]">
            {viewMode === "2d" ? <Office2D /> : <Office3D />}
            <TopLeftHud />
            <TopRightHud />
            {panels.skillTree && <SkillTreePanel />}
            {panels.agents && <AgentsPanel />}
            {panels.console && <ConsolePanel />}
            <Dock />
          </div>
        </div>
      </div>
    </div>
  );
}
