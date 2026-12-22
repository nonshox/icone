"use client";

import { useEffect } from "react";

import { api } from "@/lib/api/client";
import { useMe } from "@/lib/api/queries";
import { readStoredLocale, useLocaleStore } from "@/lib/store/locale";

/** Applies the saved language after hydration — no SSR mismatch. */
export function LocaleInitializer() {
  const setLocale = useLocaleStore((state) => state.setLocale);
  const locale = useLocaleStore((state) => state.locale);
  const me = useMe();

  useEffect(() => {
    setLocale(readStoredLocale());
  }, [setLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Keep the profile in sync so server-side copy (Telegram notifications) uses
  // the language the user actually reads. Best effort, once per change.
  const savedLocale = me.data?.profile?.locale;
  useEffect(() => {
    if (!savedLocale || savedLocale === locale) return;
    void api("/api/settings", {
      method: "PATCH",
      body: JSON.stringify({ locale }),
    }).catch(() => undefined);
  }, [locale, savedLocale]);

  return null;
}
