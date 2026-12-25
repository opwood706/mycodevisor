import type { OfficeAgentStatus } from "@/lib/office";

// 직원 캐릭터의 종류와 동작. 모양은 components/office-character.tsx가 그린다.

export type SpriteRole = "secretary" | "eng_qa" | "marketing" | "hr";
export type SpriteState = "idle" | "walk" | "work" | "report" | "approve";
// 에이전트별 마지막 상태 변경 기록(클라이언트 전용). 업무를 마친 직후의 환호 동작에 쓴다.
export type StatusChange = { previous: OfficeAgentStatus | undefined; changedAt: number };

export const SPRITE_ROLES: { role: SpriteRole; label: string }[] = [
  { role: "secretary", label: "비서" },
  { role: "eng_qa", label: "개발·QA" },
  { role: "marketing", label: "마케팅" },
  { role: "hr", label: "HR·채용" },
];

const APPROVE_MS = 3000;

// 백엔드 상태 + 이동 여부 → 캐릭터 동작
// 이동 중 walk, 작업·학습 중 work, 업무 연결·메일 전달 중 report(보고 대기), 업무를 마치고 대기로 돌아온 직후 approve
// atDesk: 자기 책상 자리에 있으면 대기 중이어도 일하는 모션(타이핑·태블릿)을 보여 준다. 산책 중 들른 곳에서는 대기 모션.
export function spriteStateOf(status: OfficeAgentStatus | undefined, change: StatusChange | undefined, now: number, moving: boolean, atDesk = false): SpriteState {
  if (moving) return "walk";
  if (status === "working" || status === "training") return "work";
  if (status === "connected" || status === "mail") return "report";
  const elapsed = change ? now - change.changedAt : Infinity;
  if (status === "idle" && change?.previous && change.previous !== "idle" && elapsed >= 0 && elapsed < APPROVE_MS) return "approve";
  return atDesk ? "work" : "idle";
}
