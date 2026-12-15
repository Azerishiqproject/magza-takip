"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { applyLanguage, DEFAULT_LANGUAGE, getIntlLocale, getLanguage, isLanguage, LANGUAGE_STORAGE_KEY, translate, type Language } from "@/lib/i18n";
import { money as baseMoney, shortDate as baseShortDate } from "@/lib/format";
import { reportMoney as baseReportMoney } from "@/lib/store-analytics";
import type { Store } from "@/lib/types";

const EVENT = "mithra-language-change";
function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== LANGUAGE_STORAGE_KEY && event.key !== null) return;
    applyLanguage(isLanguage(event.newValue) ? event.newValue : DEFAULT_LANGUAGE);
    listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", sync);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", sync); };
}
function setLanguage(next: Language) {
  if (!isLanguage(next)) return;
  applyLanguage(next);
  try { localStorage.setItem(LANGUAGE_STORAGE_KEY, next); } catch { /* This session remains usable without browser storage. */ }
  window.dispatchEvent(new Event(EVENT));
}
function valueFor(language: Language) {
  const intl = getIntlLocale(language);
  return {
    language, setLanguage,
    t: (message: string, values?: readonly unknown[]) => translate(message, language, values),
    money: (value: number, currency: Store["currency"] = "TRY", compact = false) => baseMoney(value, currency, compact, intl),
    reportMoney: (value: number, currency: Store["currency"]) => baseReportMoney(value, currency, intl),
    shortDate: (value: string) => baseShortDate(value, intl),
  };
}
const LanguageContext = createContext(valueFor(DEFAULT_LANGUAGE));
export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore<Language>(subscribe, getLanguage, () => DEFAULT_LANGUAGE);
  useEffect(() => {
    let saved: unknown;
    try { saved = localStorage.getItem(LANGUAGE_STORAGE_KEY); } catch { /* Use the default language. */ }
    setLanguage(isLanguage(saved) ? saved : DEFAULT_LANGUAGE);
  }, []);
  const value = useMemo(() => valueFor(language), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export const useI18n = () => useContext(LanguageContext);
