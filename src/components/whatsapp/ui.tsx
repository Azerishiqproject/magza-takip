"use client";

import { Check, ChevronDown, ExternalLink, LoaderCircle, Search, Store, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent as KeyPress, type ReactNode } from "react";
import { toast } from "sonner";
import { asError, isHalfDone, pollDelay, read, type BotError, type Outcome } from "@/lib/whatsapp/client";
import type { Message } from "@/lib/whatsapp/messages";
import { searchStores, storeFilterShape } from "@/lib/whatsapp/stores";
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

/** One choice of a row of filters: pressed when it is the one that applies. */
export const chip = (chosen: boolean, quiet = "border-line bg-surface text-muted hover:border-line-strong hover:text-ink") =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition ${chosen ? "border-accent bg-accent-soft text-accent" : quiet}`;

/** How many customers wait for a person, as a small mark beside a name. Nothing when nobody waits. */
export function Waiting({ count }: { count: number | undefined }) {
  if (typeof count !== "number" || !(count > 0)) return null;
  return (
    <span className="shrink-0 rounded-full bg-warning-soft px-1.5 py-0.5 text-[12px] leading-none font-bold tabular-nums text-warning">
      <span aria-hidden>{count}</span><span className="sr-only">{t("{0} müşteri yanıt bekliyor", [count])}</span>
    </span>
  );
}

type StoreChoice = { stores: StoreStatus[]; value: string; onChange: (store: string) => void };
/** The customers who wait in any of the stores, for the choice that shows them all. */
const waitingIn = (stores: StoreStatus[]) => stores.reduce((sum, store) => sum + (typeof store.waiting === "number" && store.waiting > 0 ? store.waiting : 0), 0);

/**
 * The one store choice of the section, above its tabs: what is chosen here is what the overview,
 * the orders and the chats show. A few stores stand side by side; many become a list to search in.
 * With one store there is nothing to choose between.
 */
export function StoreFilter(props: StoreChoice) {
  const shape = storeFilterShape(props.stores.length);
  if (shape === "none") return null;
  return shape === "chips" ? <StoreChips {...props} /> : <StorePicker {...props} />;
}

/** On a narrow screen the row scrolls sideways by itself, so the page never does. */
function StoreChips({ stores, value, onChange }: StoreChoice) {
  return (
    <div role="group" aria-label={t("Mağaza")} className="-mx-1.5 mb-2 flex gap-1.5 overflow-x-auto px-1.5 py-1.5">
      <button type="button" aria-pressed={!value} onClick={() => onChange("")} className={chip(!value)}>{t("Tüm mağazalar")}<Waiting count={waitingIn(stores)} /></button>
      {stores.map((store) => (
        <button key={store.key} type="button" aria-pressed={value === store.key} onClick={() => onChange(store.key)} className={chip(value === store.key)}>
          <span className="max-w-48 truncate">{store.name}</span>
          <Waiting count={store.waiting} />
        </button>
      ))}
    </div>
  );
}

/**
 * A button that says the current choice and opens a list with a search box. The arrows move through
 * the list, Enter chooses, Escape closes, and the keyboard returns to the button.
 */
function StorePicker({ stores, value, onChange }: StoreChoice) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [active, setActive] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const current = stores.find((store) => store.key === value);
  const options = searchStores([{ key: "", name: t("Tüm mağazalar"), waiting: waitingIn(stores) }, ...stores], typed);
  const at = Math.min(active, options.length - 1);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    setTyped("");
    if (refocus) button.current?.focus();
  }, []);
  const choose = (store: string) => {
    onChange(store);
    close(true);
  };
  // A click or the keyboard going anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => { if (!frame.current?.contains(event.target as Node)) close(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open, close]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [open, id, at]);

  const onKey = (event: KeyPress<HTMLInputElement>) => {
    const last = options.length - 1;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      // Past either end the list starts over. Home and End stay with the text being typed.
      setActive(Math.max(event.key === "ArrowDown" ? (at >= last ? 0 : at + 1) : at <= 0 ? last : at - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (options[at]) choose(options[at].key);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") close(true); // From the button the keyboard goes on to where Tab leads.
  };

  return (
    <div ref={frame} className="relative mb-3 w-full sm:w-80">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        onClick={() => {
          if (open) return close(false);
          setActive(Math.max(0, stores.findIndex((store) => store.key === value) + 1));
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
          event.preventDefault();
          event.currentTarget.click();
        }}
        className={`${FIELD} flex items-center justify-between gap-2 text-left`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Store size={14} className="shrink-0 text-muted" aria-hidden />
          <span className="sr-only">{t("Mağaza")}: </span>
          <span className="truncate font-medium">{current?.name ?? t("Tüm mağazalar")}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2"><Waiting count={current ? current.waiting : waitingIn(stores)} /><ChevronDown size={14} className="text-muted" aria-hidden /></span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-10 mt-1 w-full rounded-lg border border-line-strong bg-surface p-1.5 shadow-[0_12px_40px_rgba(0,0,0,.22)]">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
              aria-autocomplete="list"
              aria-label={t("Mağaza ara")}
              placeholder={t("Mağaza ara")}
              value={typed}
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => { setTyped(event.target.value); setActive(0); }}
              onKeyDown={onKey}
              className={`${FIELD} pl-9`}
            />
          </div>
          <ul id={`${id}-list`} role="listbox" aria-label={t("Mağaza")} className="mt-1.5 max-h-64 overflow-y-auto">
            {options.map((option, index) => (
              <li
                key={option.key}
                id={`${id}-${index}`}
                role="option"
                aria-selected={option.key === value}
                // The search box keeps the keyboard while the mouse chooses.
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option.key)}
                className={`flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[12px] ${index === at ? "bg-accent-soft text-accent" : "text-ink"}`}
              >
                <span className="min-w-0 break-words font-medium">{option.name}</span>
                <span className="flex shrink-0 items-center gap-2"><Waiting count={option.waiting} />{option.key === value && <Check size={14} aria-hidden />}</span>
              </li>
            ))}
          </ul>
          {options.length === 0 && <p role="status" className="px-2.5 py-3 text-[12px] text-muted">{t("Mağaza bulunamadı")}</p>}
        </div>
      )}
    </div>
  );
}

/** Hands a text to the browser as a file to keep. The file is made on the page and goes nowhere else. */
export function saveFile(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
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
