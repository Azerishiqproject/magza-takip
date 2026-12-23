"use client";

import { ExternalLink, LoaderCircle, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { toast } from "sonner";
import { asError, isHalfDone, pollDelay, read, type BotError, type Outcome } from "@/lib/whatsapp/client";
import type { Message } from "@/lib/whatsapp/messages";
import { t } from "@/lib/whatsapp/text";
import type { StoreStatus } from "@/lib/whatsapp/types";
import { Loading } from "../brand-publisher/ui";
import { Modal } from "../modal";

type Get = <T>(path: string, signal?: AbortSignal) => Promise<T>;

const reloads = new Set<() => Promise<void>>();
/** Reads everything on the screen again: after a change, and when the person asks for it. */
export const refreshAll = async (): Promise<void> => void (await Promise.all([...reloads].map((reload) => reload())));

/**
 * Loads a path of the bot and keeps it fresh: again every `everyMs` while the window is in view, and
 * once when the person comes back to it. What is on the screen stays there when a refresh fails, and
 * the pause grows while the bot keeps failing. An answer to a question that is no longer asked (the
 * person chose another chat or filter meanwhile) is dropped. `from` is the path `data` was read from.
 */
export function useBot<T>(path: string, onLocked: () => void, everyMs: number, get: Get = read) {
  const [loaded, setLoaded] = useState<{ data: T; from: string }>();
  const [error, setError] = useState<BotError>();
  const [failures, setFailures] = useState(0);
  const [round, setRound] = useState(0);
  const latest = useRef(0);
  const asked = useRef<AbortController | null>(null);

  /** Whatever is still on its way belongs to a question that is no longer asked. */
  const drop = useCallback(() => {
    latest.current++;
    asked.current?.abort();
  }, []);
  const reload = useCallback(async () => {
    drop();
    const request = latest.current;
    const control = (asked.current = new AbortController());
    try {
      const data = await get<T>(path, control.signal);
      if (request !== latest.current) return;
      setLoaded({ data, from: path });
      setError(undefined);
      setFailures(0);
    } catch (reason) {
      if (request !== latest.current) return;
      const failure = asError(reason);
      if (failure.code === "unauthorized") return onLocked();
      setError(failure);
      setFailures((count) => count + 1);
    }
    setRound((count) => count + 1);
  }, [path, onLocked, get, drop]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    const whenVisible = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", whenVisible);
    reloads.add(reload);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", whenVisible);
      reloads.delete(reload);
      drop();
    };
  }, [reload, drop]);
  useEffect(() => {
    const timer = setTimeout(() => { if (document.visibilityState === "visible") void reload(); }, pollDelay(everyMs, failures));
    return () => clearTimeout(timer);
  }, [reload, everyMs, failures, round]);

  return { data: loaded?.data, from: loaded?.from, error, reload };
}

/**
 * Runs one change at a time, names the one that is running and says how it ended. A second click
 * while one runs does nothing. The same failure is said once, however many calls ran into it; a
 * session that ended is not said here at all, because the sign-in card says it.
 */
export function useBotAction(onLocked: () => void) {
  const [running, setRunning] = useState<string | null>(null);
  const lock = useRef(false);
  const run = useCallback(async (name: string, job: () => Promise<unknown>, success?: string): Promise<Outcome> => {
    if (lock.current) return { ok: false, code: "busy", message: "" };
    lock.current = true;
    setRunning(name);
    try {
      await job();
      if (success) toast.success(success);
      return { ok: true };
    } catch (reason) {
      const failure = asError(reason);
      if (failure.code === "unauthorized") onLocked();
      else (isHalfDone(failure.code) ? toast.warning : toast.error)(failure.message, { id: `wa-${failure.code}` });
      return { ok: false, code: failure.code, message: failure.message };
    } finally {
      lock.current = false;
      setRunning(null);
    }
  }, [onLocked]);
  return { running, run };
}

/** The bot's host sleeps when nobody calls it, and its first answer can take a minute. Says so instead of looking stuck. */
export function SlowNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return slow ? t("Sunucu uyanıyor, bu bir dakika kadar sürebilir.") : null;
}

/** The first load of a page. The line for the note is there from the start, so nothing moves when it appears. */
export function Wait({ label }: { label: string }) {
  return (
    <div>
      <p role="status" className="mb-3 min-h-5 text-[12px] leading-5 text-muted"><SlowNote /></p>
      <Loading label={label} />
    </div>
  );
}

/** A box to type or choose in, at the height of the buttons beside it. */
export const FIELD = "min-h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-[12px] text-ink outline-none transition placeholder:text-muted focus:border-accent focus:ring-[3px] focus:ring-accent/15";
/** A link inside a line of text. Under a finger it is taller than it looks, without moving the line. */
export const LINK = "font-semibold text-accent underline-offset-4 hover:underline pointer-coarse:py-[9px]";
export const ICON_LINK = "inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-muted text-ink transition hover:border-line-strong";
export const LINK_BUTTON = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line bg-surface-muted px-3.5 py-2 text-[12px] font-semibold text-ink transition hover:border-line-strong";

const ICON_BUTTON = {
  soft: "border border-line bg-surface-muted text-ink hover:border-line-strong",
  primary: "bg-accent text-on-accent hover:opacity-90",
  quiet: "text-muted hover:bg-ink/5 hover:text-ink",
};

/** A button that is only an icon, for rows where words would not fit. Its name is read out and shown on hover. */
export function IconButton({ label, look = "soft", busy = false, children, disabled, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; look?: keyof typeof ICON_BUTTON; busy?: boolean }) {
  return (
    <button type="button" {...rest} aria-label={label} title={label} disabled={disabled || busy} aria-busy={busy || undefined} className={`inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-55 ${ICON_BUTTON[look]} ${className}`}>
      {busy ? <LoaderCircle size={14} className="animate-spin" aria-hidden /> : children}
    </button>
  );
}

/** With one store there is nothing to choose between. */
export function StoreSelect({ stores, value, onChange, className = "" }: { stores: StoreStatus[]; value: string; onChange: (store: string) => void; className?: string }) {
  if (stores.length < 2) return null;
  return (
    <select aria-label={t("Mağaza")} value={value} onChange={(event) => onChange(event.target.value)} className={`${FIELD} ${className}`}>
      <option value="">{t("Tüm mağazalar")}</option>
      {stores.map((store) => <option key={store.key} value={store.key}>{store.name}</option>)}
    </select>
  );
}

/** Asks only when the typing stops, so every letter is not a question to the bot. */
export function SearchBox({ value, onSearch, label }: { value: string; onSearch: (text: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const [given, setGiven] = useState(value);
  // The filter was cleared from outside: the box follows.
  if (given !== value) {
    setGiven(value);
    if (value !== text.trim()) setText(value);
  }
  useEffect(() => {
    const wanted = text.trim();
    if (wanted === value) return;
    const timer = setTimeout(() => onSearch(wanted), 350);
    return () => clearTimeout(timer);
  }, [text, value, onSearch]);
  return (
    <div className="relative min-w-0 flex-1">
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input value={text} onChange={(event) => setText(event.target.value)} maxLength={100} inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} aria-label={label} placeholder={label} className={`${FIELD} pl-9 pr-9`} />
      {text && (
        <button type="button" aria-label={t("Aramayı temizle")} onClick={() => setText("")} className="absolute right-0 top-0 grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-ink">
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** A sentence with one marked-up part: each language puts it where `{0}` stands. A sentence without one is shown whole. */
export function Phrase({ text, children }: { text: Message; children: ReactNode }) {
  const [before, after] = t(text).split("{0}");
  return after === undefined ? <>{before}</> : <>{before}{children}{after}</>;
}

/** A link that leaves Mithra. It is drawn only for an address that passed the check; anything else stays text. */
export function Outside({ href, children, className = LINK, label }: { href: string | null; children: ReactNode; className?: string; label?: string }) {
  if (!href) return <>{children}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={className}>
      {children}
      {!label && <><ExternalLink size={12} className="ml-1 inline-block align-[-1px]" aria-hidden /><span className="sr-only"> {t("(yeni sekmede açılır)")}</span></>}
    </a>
  );
}

/**
 * A small form over the page. Escape leaves it, Tab stays inside, and the keyboard returns to the
 * button that opened it.
 */
export function FormDialog({ title, description, busy, onClose, children }: { title: string; description?: string; busy: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, [opener]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
      if (event.key !== "Tab") return;
      const stops = [...(box.current?.closest("[role=dialog]")?.querySelectorAll<HTMLElement>("button:enabled, input:enabled, select:enabled, textarea:enabled") ?? [])];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  return (
    <Modal open title={title} description={description} onClose={() => !busy && onClose()}>
      <div ref={box}>{children}</div>
    </Modal>
  );
}
