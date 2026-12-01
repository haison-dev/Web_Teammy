import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useLanguageStore = create(
  persist(
    (set) => ({
      language: "EN",
      toggleLanguage: () =>
        set((state) => ({ language: state.language === "EN" ? "VIE" : "EN" })),
    }),
    { name: "teammy-language" },
  ),
);
