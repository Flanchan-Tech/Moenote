"use client";

import { useCallback } from "react";
import { useStore } from "./store";
import { localeTag, shortDate, translate } from "./i18n";

export function useI18n() {
  const locale = useStore().state.settings.locale;
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );
  return {
    locale,
    tag: localeTag(locale),
    t,
    shortDate: (value: string) => shortDate(value, locale),
  };
}
