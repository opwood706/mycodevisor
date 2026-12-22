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

export const useAppStore = create<AppState>((set) => ({
  loggedIn: false,
  isAdmin: false,
  chatQuestion: "",
  login: (isAdmin) => set({ loggedIn: true, isAdmin }),
  logout: () => set({ loggedIn: false, isAdmin: false, chatQuestion: "" }),
  setChatQuestion: (chatQuestion) => set({ chatQuestion }),
}));
