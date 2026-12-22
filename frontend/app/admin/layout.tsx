import { AdminGuard } from "@/components/admin-guard";

// /admin 아래 모든 페이지(사무실, 메일관리, 사주풀이 관리)는 관리자 확인이 끝난 뒤에만 보인다.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminGuard>{children}</AdminGuard>;
}
