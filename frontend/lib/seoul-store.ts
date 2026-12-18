import { create } from "zustand";

type SeoulState = {
  selectedSectionId: string;
  selectSection: (sectionId: string) => void;
};

export const useSeoulStore = create<SeoulState>((set) => ({
  selectedSectionId: "collect",
  selectSection: (selectedSectionId) => set({ selectedSectionId }),
}));
