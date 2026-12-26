"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { addStaff, fetchStaff, removeStaff, renameStaff, restoreStaff, type OfficeStaff } from "@/lib/office";
import { AGENTS, SPARE_SEATS, agentDuty, agentTitle, type Agent } from "@/lib/office-layout";
import { SPRITE_ROLES, type SpriteRole } from "@/lib/office-sprites";
import { useOfficeStore } from "@/lib/office-store";

const MAX_LENGTH = 20; // 백엔드 OfficeStaffText의 최대 길이와 같아야 한다.
const isBuiltIn = (agent: Agent) => AGENTS.some((item) => item.id === agent.id);

// 직원 관리 창: 이름·역할을 정해 추가하고, 이름을 바꾸고, 빼고, 뺀 기본 직원을 복원한다.
// 백엔드가 성공으로 답한 뒤에만 사무실에 반영한다.
export function OfficeStaffDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className="z-[1200] max-h-[85svh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <DialogTitle>직원 관리</DialogTitle>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="직원 관리 닫기">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <StaffManager />
      </DialogContent>
    </Dialog>
  );
}

function StaffManager() {
  const agents = useOfficeStore((state) => state.agents);
  const applyStaff = useOfficeStore((state) => state.applyStaff);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null); // 삭제 확인을 기다리는 직원
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [sprite, setSprite] = useState<SpriteRole>("male_staff");
  const [editingId, setEditingId] = useState<string | null>(null); // 이름을 고치고 있는 직원
  const [draftName, setDraftName] = useState("");

  // 창을 열 때마다 저장된 목록을 새로 불러온다. 불러오지 못하면 바꿀 수 없게 둔다.
  useEffect(() => {
    let active = true;
    fetchStaff().then(
      (staff) => {
        applyStaff(staff);
        if (active) setLoaded(true);
      },
      (requestError: Error) => {
        if (active) setError(requestError.message);
      },
    );
    return () => {
      active = false;
    };
  }, [applyStaff]);

  async function run(request: () => Promise<OfficeStaff>): Promise<boolean> {
    setPending(true);
    setError(null);
    setConfirmId(null);
    try {
      applyStaff(await request());
      return true;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "요청을 처리하지 못했습니다.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await run(() => addStaff({ name: name.trim(), role: role.trim(), sprite }))) {
      setName("");
      setRole("");
    }
  }

  async function handleRename(event: FormEvent<HTMLFormElement>, agentId: string) {
    event.preventDefault();
    if (await run(() => renameStaff(agentId, draftName.trim()))) setEditingId(null);
  }

  const disabled = !loaded || pending;
  const removed = AGENTS.filter((agent) => !agents.some((item) => item.id === agent.id));
  const addedCount = agents.filter((agent) => !isBuiltIn(agent) && !agent.personal).length;
  const full = addedCount >= SPARE_SEATS.length;

  return (
    <>
      <form onSubmit={handleAdd} className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="staff-name" className="text-xs">이름</Label>
          <Input id="staff-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_LENGTH} autoComplete="off" className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="staff-role" className="text-xs">역할</Label>
          <Input id="staff-role" value={role} onChange={(event) => setRole(event.target.value)} maxLength={MAX_LENGTH} autoComplete="off" className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="staff-sprite" className="text-xs">캐릭터</Label>
          <NativeSelect id="staff-sprite" value={sprite} onChange={(event) => setSprite(event.target.value as SpriteRole)} className="mt-1.5 w-full">
            {SPRITE_ROLES.map((item) => (
              <NativeSelectOption key={item.role} value={item.role}>
                {item.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" disabled={disabled || full || !name.trim() || !role.trim()} className="self-end">
          직원 추가
        </Button>
      </form>
      <DialogDescription className="mt-2 text-xs">
        추가한 직원 {addedCount} / {SPARE_SEATS.length}명{full && " · 빈자리가 없습니다."}
      </DialogDescription>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <h3 className="mt-5 text-xs font-bold">사무실 직원 {agents.length}명</h3>
      <ul className="mt-1 divide-y">
        {agents.map((agent) => (
          <li key={agent.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
            {editingId === agent.id ? (
              // 이름 수정: 백엔드가 저장한 뒤에만 닫고 화면에 반영한다.
              <form onSubmit={(event) => void handleRename(event, agent.id)} className="flex min-w-0 flex-1 items-center gap-1.5">
                <Input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  maxLength={MAX_LENGTH}
                  autoComplete="off"
                  autoFocus
                  aria-label={`${agentTitle(agent)} 새 이름`}
                  className="h-8 min-w-0 flex-1"
                />
                <Button type="submit" size="sm" disabled={disabled || !draftName.trim()}>
                  저장
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>
                  취소
                </Button>
              </form>
            ) : (
              <>
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{agentTitle(agent)}</span> <span className="text-muted-foreground">· {agentDuty(agent)}</span>
                </span>
                <span className="flex shrink-0 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    aria-label={`${agentTitle(agent)} 이름 수정`}
                    onClick={() => {
                      setEditingId(agent.id);
                      setDraftName(agentTitle(agent));
                      setConfirmId(null);
                      setError(null);
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    이름 수정
                  </Button>
                  {/* 추가한 직원은 되돌릴 수 없으므로 한 번 더 확인한다. */}
                  <Button
                    type="button"
                    size="sm"
                    variant={confirmId === agent.id ? "destructive" : "outline"}
                    disabled={disabled}
                    aria-label={`${agentTitle(agent)} ${isBuiltIn(agent) ? "빼기" : confirmId === agent.id ? "정말 삭제" : "삭제"}`}
                    onClick={() => (!isBuiltIn(agent) && confirmId !== agent.id ? setConfirmId(agent.id) : void run(() => removeStaff(agent.id)))}
                  >
                    {isBuiltIn(agent) ? "빼기" : confirmId === agent.id ? "정말 삭제?" : "삭제"}
                  </Button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>

      {removed.length > 0 && (
        <>
          <h3 className="mt-5 text-xs font-bold">뺀 직원 {removed.length}명</h3>
          <ul className="mt-1 divide-y">
            {removed.map((agent) => (
              <li key={agent.id} className="flex items-center justify-between gap-2 py-1.5 text-sm text-muted-foreground">
                {agentTitle(agent)}
                <Button type="button" size="sm" variant="outline" disabled={disabled} aria-label={`${agentTitle(agent)} 복원`} onClick={() => void run(() => restoreStaff(agent.id))}>
                  <RotateCcw aria-hidden="true" />
                  복원
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
