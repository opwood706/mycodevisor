"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { clearMyAgent, fetchMembers, fetchStaff, selectMyAgent, type OfficeMembers } from "@/lib/office";
import { agentDuty, agentTitle } from "@/lib/office-layout";
import { memberOf, useOfficeStore } from "@/lib/office-store";

// 직원 선택 창: 사무실 직원 한 명을 내 직원으로 고른다. 다른 사람이 고른 직원은 고를 수 없다.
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
        <DialogDescription className="mt-2 text-xs">한 명을 고르면 그 직원 이름표에 내 이름이 보이고, 그 직원으로 제1회의실에 들어갑니다. 제1회의실은 관리자가 인증한 팀원만 들어갈 수 있습니다.</DialogDescription>
        <MemberPicker />
      </DialogContent>
    </Dialog>
  );
}

function MemberPicker() {
  const agents = useOfficeStore((state) => state.agents);
  const members = useOfficeStore((state) => state.members);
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
  return (
    <>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <ul className="mt-3 divide-y">
        {agents.map((agent) => {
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
