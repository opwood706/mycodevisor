import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// 채팅이 준비되기 전에 /chat으로 들어온 사람에게 보여 준다.
export function ChatNotice() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="rounded-full bg-brand-ice dark:bg-brand-sky">
        <Image src="/mascot/dowadream-fox-working-v2-0.png" alt="" width={1440} height={1440} sizes="208px" className="size-52" />
      </div>
      <p className="text-lg font-bold">채팅은 준비 중입니다.</p>
      <p className="text-sm text-muted-foreground">준비가 끝나면 이 페이지에서 바로 이용할 수 있습니다.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild className="h-11 rounded-full bg-brand-blue px-5 text-white hover:bg-blue-700">
          <Link href="/">홈으로 가기</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-5">
          <Link href="/persona">다른 서비스 보기</Link>
        </Button>
      </div>
    </section>
  );
}
