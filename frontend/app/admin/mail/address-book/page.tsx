import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AddressBookList } from "@/components/address-book-list";

// 주소록 관리 페이지: 메일관리의 [주소록] 버튼으로 들어온다. 가입한 회원 목록을 보여 준다(관리자 전용).
export default function AdminAddressBookPage() {
  return (
    <main className="min-h-svh px-6 pt-24 pb-5">
      <div className="mx-auto max-w-5xl">
        <Link href="/admin/mail" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          메일관리로 돌아가기
        </Link>
        <h1 className="mt-3 text-2xl font-bold">주소록</h1>
        <p className="mt-1 text-sm text-muted-foreground">가입한 회원 목록</p>
        <AddressBookList />
      </div>
    </main>
  );
}
