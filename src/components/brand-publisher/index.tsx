"use client";

import { Clapperboard, ExternalLink, LockKeyhole, LogOut, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { send, signIn, signOut } from "@/lib/brand-publisher/client";
import { t } from "@/lib/brand-publisher/text";
import type { Overview } from "@/lib/brand-publisher/types";
import { onUploadResult } from "@/lib/brand-publisher/uploads";
import { useI18n } from "../language-provider";
import { Field } from "../modal";
import { BrandPage } from "./brand";
import { Isolate } from "./isolate";
import { BrandsOverview } from "./overview";
import { HistoryTab, LogTab } from "./posts";
import { Button, LoadError, Loading, Stale, useAction, useResource } from "./ui";

const TABS = [
  { id: "brands", label: "Markalar" },
  { id: "history", label: "Geçmiş" },
  { id: "log", label: "Günlük" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Brand Publisher inside Mithra: the same brands, videos and captions, in Mithra's own pages. */
export function BrandPublisherView() {
  useI18n(); // Draws the section again when the language changes; its texts come from `t`.
  const [locked, setLocked] = useState(false);
  const lock = useCallback(() => setLocked(true), []);
  return <Isolate>{locked ? <SignIn onDone={() => setLocked(false)} /> : <Workspace onLocked={lock} />}</Isolate>;
}

/** Says how uploads ended, also when the person has moved on to another part of Mithra. */
export function UploadNotices() {
  useEffect(
    () =>
      onUploadResult(({ done, failed, queue }) => {
        if (done) toast.success(queue === null ? t("{0} video kuyruğa eklendi", [done]) : t("{0} video kuyruğa eklendi. Kuyrukta {1} video var", [done, queue]));
        if (failed) toast.error(t("{0} video yüklenemedi. Nedeni markanın video listesinde yazıyor.", [failed]));
      }),
    [],
  );
  return null;
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <form
        className="panel w-full max-w-sm rounded-xl p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          const password = String(new FormData(event.currentTarget).get("password") ?? "");
          setBusy(true);
          setError("");
          try {
            await signIn(password);
            onDone();
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : t("İşlem tamamlanamadı. Yeniden deneyin."));
            setBusy(false);
          }
        }}
      >
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent-soft text-accent"><LockKeyhole size={18} aria-hidden /></span>
        <h2 className="mt-4 text-[18px] font-semibold tracking-[-.02em]">Brand Publisher</h2>
        <p className="mt-1 mb-5 text-[12px] leading-5 text-muted">{t("Buradan gerçek hesaplarda yayın yapılır. Devam etmek için Brand Publisher panelinin parolasını girin.")}</p>
        <Field label={t("Panel parolası")}>
          <input name="password" type="password" required autoFocus autoComplete="current-password" className="input" aria-invalid={Boolean(error)} aria-describedby={error ? "bp-sign-in-error" : undefined} />
        </Field>
        {error && <p id="bp-sign-in-error" role="alert" className="mt-3 text-[12px] leading-5 text-danger">{error}</p>}
        <Button type="submit" look="primary" busy={busy} className="mt-5 w-full">{t("Giriş yap")}</Button>
      </form>
    </div>
  );
}

function Workspace({ onLocked }: { onLocked: () => void }) {
  const [tab, setTab] = useState<Tab>("brands");
  const [brandId, setBrandId] = useState<number | null>(null);
  const { data, error, reload } = useResource<Overview>("overview", onLocked, () => 60_000);
  const { running, run } = useAction(onLocked);

  const openBrand = (id: number | null) => {
    setBrandId(id);
    window.scrollTo({ top: 0 });
  };

  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading label={t("Brand Publisher yükleniyor")} />;
  if (brandId !== null) {
    return <BrandPage key={brandId} id={brandId} onLocked={onLocked} onBack={() => { openBrand(null); void reload(); }} />;
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2.5 text-[20px] font-semibold tracking-[-.03em]"><Clapperboard size={19} className="text-accent" aria-hidden />Brand Publisher</h2>
          <p className="mt-1 text-[12px] text-muted">{t("Videolar Drive kuyruğundan takvime göre Instagram ve TikTok hesaplarına gider.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button busy={running === "sync"} onClick={() => run("sync", () => send("sync"), t("Drive ile eşitlendi")).then(reload)}>
            {running !== "sync" && <RefreshCw size={14} aria-hidden />}{t("Drive ile eşitle")}
          </Button>
          <a href={`${data.panelUrl}/setup`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface-muted px-3.5 py-2 text-[12px] font-semibold text-ink hover:border-line-strong">
            {t("Kurulum")}<ExternalLink size={13} aria-hidden /><span className="sr-only">{t("(yeni sekmede açılır)")}</span>
          </a>
          <Button look="quiet" busy={running === "out"} onClick={() => run("out", signOut).then((ok) => { if (ok) onLocked(); })}><LogOut size={14} aria-hidden />{t("Kilitle")}</Button>
        </div>
      </div>

      <Stale error={error} onRetry={reload} />
      {data.dryRun && <p role="status" className="mb-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[12px] text-ink">{t("Deneme modu açık. Hiçbir video gerçek hesaplara gönderilmez.")}</p>}

      <div role="tablist" aria-label={t("Brand Publisher bölümleri")} className="mb-4 flex w-fit max-w-full gap-1 rounded-lg border border-line bg-surface-muted p-1">
        {TABS.map(({ id, label }, index) => (
          <button
            key={id}
            id={`bp-tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls="bp-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              const next = TABS[(index + step + TABS.length) % TABS.length].id;
              setTab(next);
              document.getElementById(`bp-tab-${next}`)?.focus();
            }}
            className={`min-h-9 rounded-lg px-4 text-[12px] font-semibold transition ${tab === id ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"}`}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div id="bp-panel" role="tabpanel" aria-labelledby={`bp-tab-${tab}`}>
        {tab === "brands" && <BrandsOverview data={data} onOpen={openBrand} onChanged={reload} onLocked={onLocked} />}
        {tab === "history" && <HistoryTab onLocked={onLocked} />}
        {tab === "log" && <LogTab onLocked={onLocked} />}
      </div>
    </>
  );
}
