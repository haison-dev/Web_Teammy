import { useCallback } from "react";
import { getTranslation } from "@/shared/i18n/translations";
import { useLanguageStore } from "@/shared/stores/languageStore";

export const useTranslation = () => {
  const language = useLanguageStore((state) => state.language);

  const t = useCallback((key) => {
    return getTranslation(key, language);
  }, [language]);

  return { t, language };
};
