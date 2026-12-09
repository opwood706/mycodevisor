import { create } from "zustand";

type AppState = {
  loggedIn: boolean;
  chatQuestion: string;
  login: () => void;
  logout: () => void;
  setChatQuestion: (question: string) => void;
};

export const useAppStore = create<AppState>((set) => ({
  loggedIn: false,
  chatQuestion: "",
  login: () => set({ loggedIn: true }),
  logout: () => set({ loggedIn: false, chatQuestion: "" }),
  setChatQuestion: (chatQuestion) => set({ chatQuestion }),
}));
