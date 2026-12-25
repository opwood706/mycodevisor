"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AgentsPanel, ConsolePanel, Dock, FloorSwitch, SkillTreePanel, TopLeftHud, TopRightHud } from "@/components/office-hud";
import { enterMeeting, enterOffice, fetchOfficeSnapshot, fetchPersonalAgent, leaveOffice, subscribeOfficeEvents } from "@/lib/office";
import type { DoorId } from "@/lib/office-floors";
import { agentById } from "@/lib/office-layout";
import { useOfficeStore } from "@/lib/office-store";
import { setMotionStatusSource, subscribeMotion } from "@/lib/office-motion";

// three.js는 브라우저에서만 동작하고 용량이 커서, 3D 뷰를 고를 때만 불러온다.
const Office3D = dynamic(() => import("@/components/office-3d").then((module) => module.Office3D), {
  ssr: false,
  loading: () => <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">사무실을 불러오는 중…</p>,
});

const MeetingRoom = dynamic(() => import("@/components/meeting-room").then((module) => module.MeetingRoom), {
  ssr: false,
  loading: () => <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">회의실을 불러오는 중…</p>,
});

const AgentRoom = dynamic(() => import("@/components/agent-room").then((module) => module.AgentRoom), {
  ssr: false,
  loading: () => <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">제2회의실을 불러오는 중…</p>,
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

const PRESENCE_MS = 10000; // 백엔드 ONLINE_TIMEOUT(25초)보다 충분히 짧아야 한다.

// 사무실 화면(회의실 포함)을 보고 있는 동안 이용 중이라고 알리고, 최신 직원과 선택 현황을 받아 반영한다.
// 화면을 나가거나 다른 탭으로 옮기면 바로 이용을 끝내고, 돌아오면 다시 알린다.
function useOfficePresence() {
  useEffect(() => {
    let active = true;
    let loaded = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // 이용 표시 없이 직원만 불러온다. 이것도 실패하면 기본 직원을 보여 주고, 이유는 직원 관리·선택 창이 다시 불러오며 알려 준다.
    const load = () => {
      loaded = true;
      fetchPersonalAgent().then(useOfficeStore.getState().applyPersonalAgent, () => {});
    };
    async function refresh() {
      clearTimeout(timer);
      if (!active || document.hidden) return;
      const before = useOfficeStore.getState();
      try {
        const latest = await enterOffice();
        const current = useOfficeStore.getState();
        // 기다리는 동안 직원이나 선택을 바꿨으면 그보다 오래된 응답일 수 있어 버린다.
        if (active && current.agents === before.agents && current.members === before.members) current.applyPersonalAgent(latest);
        loaded = true;
      } catch {
        if (!active) return;
        // 확인할 수 없으면 이용 중으로 보여 주지 않는다.
        const { members, applyMembers } = useOfficeStore.getState();
        applyMembers({ members: members.map((member) => ({ ...member, is_online: false })) });
        if (!loaded) load();
      }
      if (!active) return;
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), PRESENCE_MS);
    }
    const leave = () => {
      clearTimeout(timer);
      void leaveOffice();
    };
    const onVisibility = () => (document.hidden ? leave() : void refresh());
    if (document.hidden) load();
    else void refresh();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
}

export function AdminOffice() {
  const viewMode = useOfficeStore((state) => state.viewMode);
  const panels = useOfficeStore((state) => state.panels);
  const router = useRouter();
  // 회의실은 주소(URL)를 따로 두지 않아 관리자 페이지의 문으로만 들어갈 수 있다.
  // 제1회의실은 문이나 말풍선 버튼 어느 쪽으로 들어가도 내가 고른 직원으로 들어간다. 고르지 않았으면 직원 선택 창을 연다.
  // 제2회의실은 둘러보기만 하므로 직원을 고르지 않아도 들어갈 수 있다.
  const [room, setRoom] = useState<"office" | "meeting" | "agent">("office");
  const [notice, setNotice] = useState<string | null>(null); // 제1회의실에 들어가지 못한 이유
  const enterMeetingRoom = async () => {
    const { agents, members, setMemberDialogOpen } = useOfficeStore.getState();
    if (!members.some((member) => member.is_me && agentById(agents, member.agent_id))) {
      setMemberDialogOpen(true);
      return;
    }
    setNotice(null);
    try {
      await enterMeeting(); // 인증된 팀원인지는 백엔드가 정한다. 받아들인 뒤에만 화면을 바꾼다.
      setRoom("meeting");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "제1회의실에 들어가지 못했습니다.");
    }
  };
  const enter = (door: DoorId) => {
    const { floor, setFloor } = useOfficeStore.getState();
    if (door === "meeting") void enterMeetingRoom();
    else if (door === "agent") setRoom("agent");
    else if (door === "elevator") setFloor(floor === "1f" ? "2f" : "1f");
    else router.push("/");
  };
  useOfficeStream();
  // 직원 이동 시뮬레이션: 백엔드 상태를 따르게 연결하고, 화면이 열려 있는 동안 프레임 루프를 돌린다(3D 뷰도 이 루프를 읽는다).
  useEffect(() => {
    setMotionStatusSource(() => useOfficeStore.getState().agentStates);
    return subscribeMotion(() => {});
  }, []);
  useOfficePresence();
  if (room === "meeting") {
    return (
      <div className="h-svh pt-[76px]">
        <MeetingRoom onExit={() => setRoom("office")} />
      </div>
    );
  }
  if (room === "agent") {
    return (
      <div className="h-svh pt-[76px]">
        <AgentRoom onExit={() => setRoom("office")} />
      </div>
    );
  }

  return (
    // 고정 헤더(76px) 아래를 화면 전체로 채운다. 좁은 화면에서는 HUD가 겹치지 않게 가로 스크롤한다.
    <div className="h-svh overflow-x-auto pt-[76px]">
      <div className="relative h-full min-w-[1024px] overflow-hidden bg-linear-to-b from-[#b9d3ff] via-brand-ice to-white">
        {/* 2D는 같은 방을 원근 없이 고정된 각도로 본다. key로 바꿔 끼워 카메라를 새로 만든다. */}
        <Office3D key={viewMode} flat={viewMode === "2d"} onEnter={enter} />
        {notice && (
          <div role="alert" className="absolute top-24 left-1/2 z-[1050] flex -translate-x-1/2 items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-lg">
            {notice}
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer rounded px-2 py-1 text-xs font-bold text-brand-blue hover:bg-slate-100">
              확인
            </button>
          </div>
        )}
        <TopLeftHud />
        <TopRightHud />
        {panels.skillTree && <SkillTreePanel />}
        {panels.agents && <AgentsPanel />}
        {panels.console && <ConsolePanel />}
        <FloorSwitch />
        <Dock />
      </div>
    </div>
  );
}
