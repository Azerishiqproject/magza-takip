"use client";

import { useSyncExternalStore } from "react";
import { GLASS_STORAGE_KEY } from "@/lib/glass";

const EVENT = "mithra-glass-change";
const snapshot = () => document.documentElement.dataset.glass === "true";
const serverSnapshot = () => false;
function subscribe(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== GLASS_STORAGE_KEY && event.key !== null) return;
    document.documentElement.dataset.glass = String(event.newValue === "true");
    listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", sync);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", sync); };
}
export function useGlass() {
  const glass = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const setGlass = (enabled: boolean) => {
    document.documentElement.dataset.glass = String(enabled);
    try { localStorage.setItem(GLASS_STORAGE_KEY, String(enabled)); } catch { /* Keep this session usable without browser storage. */ }
    window.dispatchEvent(new Event(EVENT));
  };
  return { glass, setGlass };
}
