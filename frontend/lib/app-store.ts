import { create } from "zustand";

type AppState = {
  loggedIn: boolean;
  // 백엔드가 알려 준 관리자(등록된 내 계정) 여부. 관리자모드 버튼 표시에만 쓰고, 실제 권한은 백엔드가 확인한다.
  isAdmin: boolean;
  chatQuestion: string;
  login: (isAdmin: boolean) => void;
  logout: () => void;
  setChatQuestion: (question: string) => void;
};

// 로그인한 뒤 들어갈 제1 사무실 주소. 관리자는 관리자모드 사무실로 간다.
export const officePath = (isAdmin: boolean) => (isAdmin ? "/admin" : "/office");

// /admin 페이지로 가는 링크는 관리자에게만 보여 준다.
export const canOpenPage = (href: string, isAdmin: boolean) => isAdmin || !href.startsWith("/admin");

export const useAppStore = create<AppState>((set) => ({
  loggedIn: false,
  isAdmin: false,
  chatQuestion: "",
  login: (isAdmin) => set({ loggedIn: true, isAdmin }),
  logout: () => set({ loggedIn: false, isAdmin: false, chatQuestion: "" }),
  setChatQuestion: (chatQuestion) => set({ chatQuestion }),
}));
