"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fetchMeetingApprovals, setMeetingApproval, type MeetingApproval, type MeetingApprovals } from "@/lib/office";
import { agentById, agentTitle } from "@/lib/office-layout";
import { useOfficeStore } from "@/lib/office-store";

// 회의실 인증 창(관리자 전용): 제1회의실에 들어갈 수 있는 팀원을 정한다. 백엔드가 성공으로 답한 뒤에만 화면에 반영한다.
export function OfficeApprovalDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="z-[1200] max-h-[85svh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <DialogTitle>회의실 인증</DialogTitle>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="회의실 인증 닫기">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <DialogDescription className="mt-2 text-xs">인증한 팀원만 제1회의실에 들어갈 수 있습니다. 직원 선택에서 직원을 고른 팀원이 여기에 보입니다. 관리자는 인증 없이 들어갑니다.</DialogDescription>
        <ApprovalList />
      </DialogContent>
    </Dialog>
  );
}

function ApprovalList() {
  const agents = useOfficeStore((state) => state.agents);
  const [approvals, setApprovals] = useState<MeetingApproval[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 창을 열 때마다 새로 불러온다.
  useEffect(() => {
    let active = true;
    fetchMeetingApprovals().then(
      ({ members }) => {
        if (active) setApprovals(members);
      },
      (requestError: Error) => {
        if (active) setError(requestError.message);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  async function run(request: () => Promise<MeetingApprovals>) {
    setPending(true);
    setError(null);
    try {
      setApprovals((await request()).members);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "요청을 처리하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {approvals === null && !error && <p className="mt-3 text-sm text-muted-foreground">불러오는 중…</p>}
      {approvals?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">아직 직원을 고른 팀원이 없습니다.</p>}
      <ul className="mt-3 divide-y">
        {approvals?.map(({ agent_id, display_name, is_approved }) => {
          const agent = agentById(agents, agent_id);
          return (
            <li key={agent_id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{display_name}</span> {agent && <span className="text-muted-foreground">· {agentTitle(agent)}</span>}
              </span>
              <Button
                type="button"
                size="sm"
                variant={is_approved ? "default" : "outline"}
                disabled={pending}
                aria-pressed={is_approved}
                aria-label={`${display_name} ${is_approved ? "인증 해제" : "인증"}`}
                onClick={() => void run(() => setMeetingApproval(agent_id, !is_approved))}
              >
                {is_approved ? "인증됨" : "인증하기"}
              </Button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
