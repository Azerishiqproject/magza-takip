"use client";

import { AlertTriangle, Camera, LoaderCircle, Music2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { toast } from "sonner";
import { asError, read, type PublisherError } from "@/lib/brand-publisher/client";
import { PLATFORM_NAME, type Label, type Tone } from "@/lib/brand-publisher/format";
import type { Message } from "@/lib/brand-publisher/messages";
import { t } from "@/lib/brand-publisher/text";
import type { Platform } from "@/lib/brand-publisher/types";
import { Modal } from "../modal";

const PILL: Record<Tone, string> = {
  neutral: "bg-ink/[.05] text-muted",
  ok: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  bad: "bg-danger-soft text-danger",
};
export const TEXT: Record<Tone, string> = { neutral: "text-ink", ok: "text-success", warn: "text-warning", bad: "text-danger" };

export function Pill({ text, tone, title }: Label & { title?: string }) {
  return <span title={title} className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${PILL[tone]}`}>{text}</span>;
}

const BUTTON = {
  primary: "bg-accent font-bold text-on-accent hover:opacity-90",
  soft: "border border-line bg-surface-muted font-semibold text-ink hover:border-line-strong",
  danger: "bg-danger font-bold text-on-danger hover:opacity-90",
  quiet: "font-medium text-muted hover:bg-ink/5 hover:text-ink",
  quietDanger: "font-medium text-danger hover:bg-danger-soft",
};

export function Button({ look = "soft", busy = false, children, className = "", disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof BUTTON; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || busy} aria-busy={busy || undefined} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-[12px] transition disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON[look]} ${className}`}>
      {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function PlatformBadge({ platform, username }: { platform: Platform; username?: string }) {
  const Icon = platform === "instagram" ? Camera : Music2;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] text-ink">
      <Icon size={13} className="shrink-0 text-muted" aria-hidden />
      <span className="sr-only">{PLATFORM_NAME[platform]}: </span>
      <span className="truncate">{username ?? PLATFORM_NAME[platform]}</span>
    </span>
  );
}

export function Section({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="panel rounded-xl p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold">{title}</h3>
          {description && <p className="mt-1 text-[12px] leading-5 text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A sentence with one marked-up part: each language puts it where `{0}` stands. */
export function Phrase({ text, children }: { text: Message; children: ReactNode }) {
  const [before, after] = t(text).split("{0}");
  return <>{before}{children}{after}</>;
}

export function Empty({ icon: Icon, title, text }: { icon: typeof Camera; title: string; text: string }) {
  return (
    <div className="px-4 py-9 text-center">
      <Icon size={26} className="mx-auto text-muted" aria-hidden />
      <p className="mt-3 text-[13px] font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-muted">{text}</p>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      {[88, 210, 150].map((height) => <div key={height} style={{ height }} className="panel animate-pulse rounded-xl motion-reduce:animate-none" />)}
    </div>
  );
}

/** What is on the screen stays there when a refresh fails, but not silently. */
export function Stale({ error, onRetry }: { error: PublisherError | undefined; onRetry: () => void }) {
  if (!error) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft px-4 py-2.5 text-[12px] leading-5 text-ink">
      <span>{t("Bilgiler güncellenemedi, son hâli görünüyor.")} {error.message}</span>
      <Button look="quiet" onClick={onRetry}><RefreshCw size={13} aria-hidden />{t("Yeniden dene")}</Button>
    </div>
  );
}

export function LoadError({ error, onRetry }: { error: PublisherError; onRetry: () => void }) {
  return (
    <div role="alert" className="panel rounded-xl p-8 text-center">
      <AlertTriangle size={26} className="mx-auto text-warning" aria-hidden />
      <h3 className="mt-3 text-[15px] font-semibold">{t("Veriler alınamadı")}</h3>
      <p className="mx-auto mt-1 max-w-md text-[12px] leading-5 text-muted">{error.message}</p>
      <Button className="mt-5" onClick={onRetry}><RefreshCw size={14} aria-hidden />{t("Yeniden dene")}</Button>
    </div>
  );
}

/**
 * A question before something that cannot be taken back. Escape and the first button both leave it,
 * Tab stays inside, and the keyboard returns to the button that asked.
 */
export function Confirm({ title, text, action, danger = false, busy, onConfirm, onClose }: { title: string; text: ReactNode; action: string; danger?: boolean; busy: boolean; onConfirm: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    box.current?.querySelector("button")?.focus();
    return () => { if (opener instanceof HTMLElement && opener.isConnected) opener.focus(); };
  }, [opener]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
      if (event.key !== "Tab") return;
      const buttons = [...(box.current?.closest("[role=dialog]")?.querySelectorAll<HTMLElement>("button:enabled") ?? [])];
      const at = buttons.indexOf(document.activeElement as HTMLElement);
      const next = buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length];
      event.preventDefault();
      next?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  return (
    <Modal open title={title} onClose={() => !busy && onClose()}>
      <div ref={box}>
        <div className="text-[13px] leading-6 text-muted">{text}</div>
        <div className="mt-6 flex justify-end gap-2">
          <Button disabled={busy} onClick={onClose}>{t("Vazgeç")}</Button>
          <Button look={danger ? "danger" : "primary"} busy={busy} onClick={onConfirm}>{action}</Button>
        </div>
      </div>
    </Modal>
  );
}

/** Loads a path and keeps it fresh: again every `refreshMs`, and when the person comes back to the window. */
export function useResource<T>(path: string, onLocked: () => void, refreshMs: (data: T | undefined) => number | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<PublisherError>();
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await read<T>(path);
      if (request !== latest.current) return;
      setData(next);
      setError(undefined);
    } catch (reason) {
      if (request !== latest.current) return;
      const failure = asError(reason);
      if (failure.code === "unauthorized") onLocked();
      else setError(failure);
    }
  }, [path, onLocked]);

  const every = refreshMs(data);
  useEffect(() => {
    const first = setTimeout(reload, 0);
    const whenVisible = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", whenVisible);
    return () => { clearTimeout(first); document.removeEventListener("visibilitychange", whenVisible); };
  }, [reload]);
  useEffect(() => {
    if (!every) return;
    const timer = setInterval(() => { if (document.visibilityState === "visible") void reload(); }, every);
    return () => clearInterval(timer);
  }, [every, reload]);

  return { data, error, reload };
}

/** Runs one action at a time, names the one that is running and says how it ended. */
export function useAction(onLocked: () => void) {
  const [running, setRunning] = useState<string | null>(null);
  const lock = useRef(false);
  const run = useCallback(async (name: string, job: () => Promise<unknown>, success?: string): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setRunning(name);
    try {
      await job();
      if (success) toast.success(success);
      return true;
    } catch (reason) {
      const failure = asError(reason);
      toast.error(failure.message);
      if (failure.code === "unauthorized") onLocked();
      return false;
    } finally {
      lock.current = false;
      setRunning(null);
    }
  }, [onLocked]);
  return { running, run };
}
