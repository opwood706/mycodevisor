"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Office2D } from "@/components/office-2d";
import { AgentsPanel, ConsolePanel, Dock, FloorSwitch, SkillTreePanel, SpritesPanel, TopLeftHud, TopRightHud } from "@/components/office-hud";
import { fetchMembers, fetchOfficeSnapshot, fetchStaff, subscribeOfficeEvents } from "@/lib/office";
import { agentById, type DoorId } from "@/lib/office-layout";
import { useOfficeStore } from "@/lib/office-store";
import { useSpriteStore } from "@/lib/office-sprites";
import { setMotionStatusSource, subscribeMotion } from "@/lib/office-motion";

// three.js는 브라우저에서만 동작하고 용량이 커서, 3D 뷰를 고를 때만 불러온다.
const Office3D = dynamic(() => import("@/components/office-3d").then((module) => module.Office3D), {
  ssr: false,
  loading: () => <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">3D 뷰를 불러오는 중…</p>,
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

export function AdminOffice() {
  const viewMode = useOfficeStore((state) => state.viewMode);
  const panels = useOfficeStore((state) => state.panels);
  const router = useRouter();
  // 회의실은 주소(URL)를 따로 두지 않아 관리자 페이지의 문으로만 들어갈 수 있다.
  // 제1회의실은 문이나 말풍선 버튼 어느 쪽으로 들어가도 내가 고른 직원으로 들어간다. 고르지 않았으면 직원 선택 창을 연다.
  // 제2회의실은 둘러보기만 하므로 직원을 고르지 않아도 들어갈 수 있다.
  const [room, setRoom] = useState<"office" | "meeting" | "agent">("office");
  const enterMeetingRoom = () => {
    const { agents, members, setMemberDialogOpen } = useOfficeStore.getState();
    if (members.some((member) => member.is_me && agentById(agents, member.agent_id))) setRoom("meeting");
    else setMemberDialogOpen(true);
  };
  const enter = (door: DoorId) => {
    const { floor, setFloor } = useOfficeStore.getState();
    if (door === "meeting") enterMeetingRoom();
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
  // 저장된 직원 변경을 불러온다. 실패하면 기본 직원을 보여 주고, 이유는 직원 관리·선택 창이 다시 불러오며 알려 준다.
  useEffect(() => {
    fetchStaff().then(useOfficeStore.getState().applyStaff, () => {});
    fetchMembers().then(useOfficeStore.getState().applyMembers, () => {});
  }, []);
  // 캐릭터 스프라이트 시트를 한 번 미리 불러온다. 실패한 역할은 기존 캐릭터로 폴백한다.
  useEffect(() => {
    const { status, loadSprites } = useSpriteStore.getState();
    if (Object.values(status).every((value) => value === "idle")) loadSprites(false);
  }, []);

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
        {viewMode === "2d" ? (
          <Office2D onEnter={enter} />
        ) : (
          <Office3D onEnter={enter} />
        )}
        <TopLeftHud />
        <TopRightHud />
        {panels.skillTree && <SkillTreePanel />}
        {panels.agents && <AgentsPanel />}
        {panels.console && <ConsolePanel />}
        {panels.sprites && <SpritesPanel />}
        <FloorSwitch />
        <Dock />
      </div>
    </div>
  );
}
