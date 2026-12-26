"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAppStore } from "@/lib/app-store";
import { clearMyAgent, fetchMembers, fetchStaff, selectMyAgent, type OfficeMembers } from "@/lib/office";
import { AGENTS, agentDuty, agentTitle } from "@/lib/office-layout";
import { memberOf, useOfficeStore } from "@/lib/office-store";

// 직원 선택 창: 사무실 직원 한 명을 내 직원으로 고른다. 다른 사람이 고른 직원은 고를 수 없다.
// 관리자가 아니면 직원 관리에서 추가한 직원만 보인다(백엔드도 기본 직원 선택을 막는다).
// 백엔드가 성공으로 답한 뒤에만 사무실에 반영한다.
export function OfficeMemberDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="z-[1200] max-h-[85svh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <DialogTitle>직원 선택</DialogTitle>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="직원 선택 닫기">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <DialogDescription className="mt-2 text-xs">한 명을 고르면 그 직원 이름표에 내 이름이 보이고, 그 직원으로 회의실에 들어갑니다. 바닥을 마우스 오른쪽 버튼으로 누르면 그 자리로 걸어가고, 빈 의자를 누르면 앉습니다. 제1회의실은 관리자가 인증한 팀원만 들어갈 수 있습니다.</DialogDescription>
        <MemberPicker />
      </DialogContent>
    </Dialog>
  );
}

function MemberPicker() {
  const agents = useOfficeStore((state) => state.agents);
  const members = useOfficeStore((state) => state.members);
  const personalAgentId = useOfficeStore((state) => state.personalAgentId);
  const isAdmin = useAppStore((state) => state.isAdmin);
  const applyStaff = useOfficeStore((state) => state.applyStaff);
  const applyMembers = useOfficeStore((state) => state.applyMembers);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 창을 열 때마다 직원과 선택 현황을 새로 불러온다. 불러오지 못하면 고를 수 없게 둔다.
  useEffect(() => {
    let active = true;
    Promise.all([fetchStaff(), fetchMembers()]).then(
      ([staff, latest]) => {
        applyStaff(staff);
        applyMembers(latest);
        if (active) setLoaded(true);
      },
      (requestError: Error) => {
        if (active) setError(requestError.message);
      },
    );
    return () => {
      active = false;
    };
  }, [applyStaff, applyMembers]);

  async function run(request: () => Promise<OfficeMembers>) {
    setPending(true);
    setError(null);
    try {
      applyMembers(await request());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "요청을 처리하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  const disabled = !loaded || pending;
  // 전에 고른 기본 직원은 선택을 해제할 수 있게 본인에게만 남겨 둔다.
  // 다른 사람이 만든 직원은 누구에게도 보이지 않는다.
  const choices = agents.filter((agent) => agent.personal ? agent.id === personalAgentId : isAdmin || !AGENTS.some(({ id }) => id === agent.id) || memberOf(members, agent.id)?.is_me);
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {loaded && choices.length === 0 && <p className="mt-3 text-sm text-muted-foreground">선택할 수 있는 직원이 없습니다. 관리자에게 직원 추가를 요청해 주세요.</p>}
      <ul className="mt-3 divide-y">
        {choices.map((agent) => {
          const member = memberOf(members, agent.id);
          return (
            <li key={agent.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{agentTitle(agent)}</span> <span className="text-muted-foreground">· {agentDuty(agent)}</span>
              </span>
              {member && !member.is_me ? (
                <span className="shrink-0 text-xs text-muted-foreground">{member.display_name} 사용 중</span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant={member ? "default" : "outline"}
                  disabled={disabled}
                  aria-label={`${agentTitle(agent)} ${member ? "선택 해제" : "선택"}`}
                  onClick={() => void run(() => (member ? clearMyAgent() : selectMyAgent(agent.id)))}
                >
                  {member ? "선택 해제" : "선택"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
