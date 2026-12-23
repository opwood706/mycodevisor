import { AdminGuard } from "@/components/admin-guard";
import { AdminOffice } from "@/components/admin-office";

// 제1 사무실: 로그인한 3팀이 들어오는 화면. 관리자모드(/admin)와 같은 사무실이고, 관리자 전용 메뉴만 빠진다.
export default function OfficePage() {
  return (
    <AdminGuard adminOnly={false}>
      <AdminOffice />
    </AdminGuard>
  );
}
