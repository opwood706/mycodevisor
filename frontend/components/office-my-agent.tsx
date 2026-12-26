"use client";

import { useState, type FormEvent } from "react";
import { UserRoundPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { createPersonalAgent, deletePersonalAgent, type OfficePersonalAgent } from "@/lib/office";
import { agentById, agentDuty, agentTitle } from "@/lib/office-layout";
import { SPRITE_ROLES, type SpriteRole } from "@/lib/office-sprites";
import { useOfficeStore } from "@/lib/office-store";

const MAX_LENGTH = 20; // 백엔드 OfficeStaffText의 최대 길이와 같아야 한다.

// 미니맵 아래의 내 직원 칸: 계정마다 직원 한 명을 만들고 지운다. 만든 직원은 바로 내 직원으로 선택된다.
// 백엔드가 성공으로 답한 뒤에만 사무실에 반영한다.
export function OfficeMyAgent() {
  const agents = useOfficeStore((state) => state.agents);
  const personalAgentId = useOfficeStore((state) => state.personalAgentId);
  const applyPersonalAgent = useOfficeStore((state) => state.applyPersonalAgent);
  const focusAgent = useOfficeStore((state) => state.focusAgent);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [sprite, setSprite] = useState<SpriteRole>("male_staff");
  const agent = personalAgentId ? agentById(agents, personalAgentId) : undefined;

  async function run(request: () => Promise<OfficePersonalAgent>): Promise<boolean> {
    setPending(true);
    setError(null);
    setConfirming(false);
    try {
      applyPersonalAgent(await request());
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "요청을 처리하지 못했습니다.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!(await run(() => createPersonalAgent({ name: name.trim(), role: role.trim(), sprite })))) return;
    setOpen(false);
    setName("");
    setRole("");
    const { personalAgentId: createdId } = useOfficeStore.getState();
    if (createdId) focusAgent(createdId);
  }

  return (
    <section aria-label="내 직원" className="w-42 rounded-lg border border-slate-300 bg-white/95 p-2 text-xs text-slate-800 shadow-sm">
      <h2 className="text-[11px] font-extrabold">내 직원</h2>
      {agent ? (
        <div className="mt-1 flex items-center justify-between gap-1.5">
          <button type="button" onClick={() => focusAgent(agent.id)} title="내 직원 보기" className="min-w-0 cursor-pointer truncate text-left hover:underline">
            <span className="font-semibold">{agentTitle(agent)}</span> <span className="text-slate-500">· {agentDuty(agent)}</span>
          </button>
          {/* 되돌릴 수 없으므로 한 번 더 확인한다. */}
          <button
            type="button"
            disabled={pending}
            onClick={() => (confirming ? void run(deletePersonalAgent) : setConfirming(true))}
            className="shrink-0 cursor-pointer rounded border border-slate-300 px-1.5 py-0.5 text-[11px] hover:bg-slate-100 disabled:opacity-50"
          >
            {confirming ? "정말 삭제?" : "삭제"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={personalAgentId === undefined}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-brand-blue px-2 py-1.5 font-bold text-white disabled:cursor-default disabled:opacity-50"
        >
          <UserRoundPlus className="size-3.5" aria-hidden="true" />내 직원 만들기
        </button>
      )}
      {error && !open && (
        <p role="alert" className="mt-1 font-medium text-destructive">
          {error}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="z-[1200]">
          <div className="flex items-center justify-between">
            <DialogTitle>내 직원 만들기</DialogTitle>
            <DialogClose asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="내 직원 만들기 닫기">
                <X aria-hidden="true" />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="mt-2 text-xs">한 사람당 한 명만 만들 수 있습니다. 만들면 바로 내 직원으로 선택되고, 다른 사람은 고를 수 없습니다.</DialogDescription>
          <form onSubmit={handleCreate} className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="my-agent-name" className="text-xs">이름</Label>
              <Input id="my-agent-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_LENGTH} autoComplete="off" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="my-agent-role" className="text-xs">역할</Label>
              <Input id="my-agent-role" value={role} onChange={(event) => setRole(event.target.value)} maxLength={MAX_LENGTH} autoComplete="off" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="my-agent-sprite" className="text-xs">캐릭터</Label>
              <NativeSelect id="my-agent-sprite" value={sprite} onChange={(event) => setSprite(event.target.value as SpriteRole)} className="mt-1.5 w-full">
                {SPRITE_ROLES.map((item) => (
                  <NativeSelectOption key={item.role} value={item.role}>
                    {item.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" disabled={pending || !name.trim() || !role.trim()} className="self-end">
              만들기
            </Button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
