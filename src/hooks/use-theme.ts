"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, isTheme, THEME_STORAGE_KEY, type ThemeId } from "@/lib/themes";

const EVENT = "mithra-theme-change";
const snapshot = (): ThemeId => {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : DEFAULT_THEME;
};
const serverSnapshot = () => DEFAULT_THEME;
function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const next = event.newValue;
    document.documentElement.dataset.theme = isTheme(next) ? next : DEFAULT_THEME;
    listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", sync);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", sync); };
}
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const setTheme = (next: ThemeId) => {
    if (!isTheme(next)) return;
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* Keep the theme usable for this session when storage is unavailable. */ }
    window.dispatchEvent(new Event(EVENT));
  };
  return { theme, setTheme };
}
