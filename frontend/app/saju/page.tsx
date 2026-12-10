import { Badge } from "@/components/ui/badge";
import { SajuForm } from "@/components/saju-form";

export default function SajuPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-5 pl-22 pr-6">
      <div className="mx-auto w-full max-w-[830px] border border-neutral-200 bg-white p-4 text-neutral-900">
        <header className="flex items-start justify-between border-b border-neutral-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">
              🔮
            </span>
            <div>
              <h1 className="text-lg font-bold">사주팔자 풀이</h1>
              <p className="text-xs text-neutral-500">Saju · 생년월일로 보는 네 기둥과 오행</p>
            </div>
          </div>
          <Badge variant="secondary" className="rounded-md text-[11px] font-normal">
            재미로 보는 사주
          </Badge>
        </header>

        <SajuForm />
      </div>
    </div>
  );
}
