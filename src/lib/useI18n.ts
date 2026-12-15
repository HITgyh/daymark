import { useMemo } from "react";

import { translate, type MessageKey, type MessageParams } from "@/lib/i18n";
import { useAppStore } from "@/stores/appStore";
import type { Language } from "@/types";

export interface I18n {
  language: Language;
  t: (key: MessageKey, params?: MessageParams) => string;
}

export function useI18n(): I18n {
  const language = useAppStore((state) => state.settings.language);
  return useMemo(
    () => ({
      language,
      t: (key: MessageKey, params?: MessageParams) =>
        translate(language, key, params),
    }),
    [language],
  );
}
