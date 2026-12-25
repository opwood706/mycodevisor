import { PageBanner } from "@/components/page-banner";
import { SajuForm } from "@/components/saju-form";

export default function SajuPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="사주팔자 풀이" description="생년월일로 보는 네 기둥과 오행" fox="thinking" badge="재미로 보는 사주" />
      <div className="px-6 pt-6">
        <SajuForm />
      </div>
    </div>
  );
}
