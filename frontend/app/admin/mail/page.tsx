import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminMailForm } from "@/components/admin-mail-form";

// 메일관리 페이지: 사무실의 잡화상인(메일관리자) 캐릭터가 맡는다. 메일을 작성해 보낸다.
export default function AdminMailPage() {
  return (
    <main className="min-h-svh px-6 pt-24 pb-5">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          사무실로 돌아가기
        </Link>
        <h1 className="mt-3 text-2xl font-bold">메일관리</h1>
        <p className="mt-1 text-sm text-muted-foreground">잡화상인 · 메일관리자</p>
        <AdminMailForm />
      </div>
    </main>
  );
}
