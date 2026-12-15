"use client";

import { ArrowLeft, ExternalLink, Pause, Play, Send, Unplug } from "lucide-react";
import { useEffect, useState } from "react";
import { send } from "@/lib/brand-publisher/client";
import { brandState, clock, nextPost, PLATFORM_NAME, SLOT_LABEL, stockText } from "@/lib/brand-publisher/format";
import type { Brand, BrandAccount, BrandDetails } from "@/lib/brand-publisher/types";
import { onUploadResult } from "@/lib/brand-publisher/uploads";
import { Field } from "../modal";
import { Captions } from "./captions";
import { PostList } from "./posts";
import { Button, Confirm, LoadError, Loading, Pill, PlatformBadge, Section, Stale, TEXT, useAction, useResource } from "./ui";
import { Videos } from "./videos";

/** While a video is on its way to a platform the page follows it closely; otherwise it waits for the person. */
const followPosts = (data: BrandDetails | undefined) =>
  data?.posts.some((post) => post.targets.some((target) => target.status !== "published" && target.status !== "failed")) ? 10_000 : null;

/** One name is often used on both platforms, so the platform is always said with it. */
const accountName = (account: BrandAccount) => `${PLATFORM_NAME[account.platform]} ${account.username}`;

export function BrandPage({ id, onBack, onLocked }: { id: number; onBack: () => void; onLocked: () => void }) {
  const { data, error, reload } = useResource<BrandDetails>(`brands/${id}`, onLocked, followPosts);
  const { running, run } = useAction(onLocked);
  const [publishing, setPublishing] = useState(false);
  useEffect(() => onUploadResult((result) => { if (result.brandId === id) void reload(); }), [id, reload]);

  const back = (
    <button onClick={onBack} className="mb-4 inline-flex min-h-8 items-center gap-1.5 rounded-lg text-[12px] font-medium text-muted hover:text-ink">
      <ArrowLeft size={14} aria-hidden />Tüm markalar
    </button>
  );
  if (!data) return <>{back}{error ? <LoadError error={error} onRetry={reload} /> : <Loading label="Marka yükleniyor" />}</>;

  const { brand, videos, posts, panelUrl } = data;
  const { schedule } = brand;
  const firstVideo = videos.find((video) => !video.taken)?.name;
  const next = nextPost(brand, firstVideo);
  const toggle = brand.paused ? "resume" : "pause";
  return (
    <>
      {back}
      <Stale error={error} onRetry={reload} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2.5 break-words text-[20px] font-semibold tracking-[-.03em]">{brand.name}<Pill {...brandState(brand)} /></h2>
          <p className="mt-1 text-[12px] text-muted">Günde {schedule.postsPerDay} video · {schedule.windowStart}–{schedule.windowEnd} · {schedule.timezone}</p>
        </div>
        <div className="flex gap-2">
          <Button busy={running === toggle} onClick={() => run(toggle, () => send(`brands/${id}/${toggle}`), brand.paused ? "Otomatik yayın devam ediyor" : "Otomatik yayın duraklatıldı").then(reload)}>
            {running !== toggle && (brand.paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />)}
            {brand.paused ? "Devam ettir" : "Duraklat"}
          </Button>
          <Button look="primary" disabled={!firstVideo} title={firstVideo ? undefined : "Kuyrukta video yok"} onClick={() => setPublishing(true)}><Send size={14} aria-hidden />Şimdi yayınla</Button>
        </div>
      </div>

      <section aria-label="Durum" className="panel mb-4 grid gap-5 rounded-xl p-4 md:grid-cols-[minmax(0,1.3fr)_1fr_1fr] md:p-5">
        <div className="min-w-0">
          <p className="text-[12px] text-muted">Sıradaki yayın</p>
          <p className={`mt-1 text-[20px] font-semibold tracking-[-.02em] ${TEXT[next.tone]}`}>{next.title}</p>
          <p className="mt-1 break-words text-[12px] leading-5 text-muted">{next.detail}</p>
        </div>
        <div>
          <p className="text-[12px] text-muted">Video stoku</p>
          <p className={`mt-1 text-[20px] font-semibold tabular-nums ${TEXT[brand.queue === 0 ? "bad" : brand.lowStock ? "warn" : "neutral"]}`}>{brand.queue}</p>
          <p className="mt-1 text-[12px] text-muted">{stockText(brand)}</p>
        </div>
        <div>
          <p className="text-[12px] text-muted">Bugünkü saatler</p>
          {brand.slots.length === 0 ? (
            <p className="mt-2 text-[12px] text-muted">Bugün için saat yok</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {brand.slots.map((slot) => <li key={slot.id}><Pill tone={SLOT_LABEL[slot.status].tone} title={slot.note ?? undefined} text={`${clock(slot.at, schedule.timezone)} ${SLOT_LABEL[slot.status].text}`} /></li>)}
            </ul>
          )}
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="min-w-0 space-y-4">
          <Videos data={data} onChanged={reload} onLocked={onLocked} />
          <Captions data={data} onChanged={reload} onLocked={onLocked} />
        </div>
        <div className="min-w-0 space-y-4">
          <Schedule key={JSON.stringify(schedule)} brand={brand} onChanged={reload} onLocked={onLocked} />
          <Accounts brand={brand} panelUrl={panelUrl} onChanged={reload} onLocked={onLocked} />
        </div>
      </div>
      <div className="mt-4">
        <Section title="Son yayınlar" description="Her videonun hangi hesaba nasıl gittiği."><PostList posts={posts} timeZone={schedule.timezone} showBrand={false} /></Section>
      </div>

      {publishing && (
        <Confirm
          title="Şimdi yayınlansın mı?"
          action="Yayınla"
          busy={running === "publish"}
          text={
            <>
              <p><strong className="break-words text-ink">{firstVideo}</strong> takvimi beklemeden gönderilir.</p>
              <p className="mt-2">{brand.accounts.length ? `Hesaplar: ${brand.accounts.map(accountName).join(", ")}.` : "Bu markaya bağlı hesap yok."} Yayınlanan video buradan geri alınamaz.</p>
            </>
          }
          onClose={() => setPublishing(false)}
          onConfirm={async () => {
            await run("publish", () => send(`brands/${id}/publish-now`), "Video yayına gönderildi");
            setPublishing(false);
            await reload();
          }}
        />
      )}
    </>
  );
}

function Schedule({ brand, onChanged, onLocked }: { brand: Brand; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { schedule } = brand;
  const { running, run } = useAction(onLocked);
  const [error, setError] = useState("");
  const busy = running === "schedule";
  return (
    <Section title="Takvim" description="Yayınlar bu saatler arasına eşit dağıtılır. Değişiklik bugünün kalan saatlerine hemen uygulanır.">
      <form
        className="grid grid-cols-2 gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const value = (name: string) => String(form.get(name) ?? "").trim();
          if (value("start") >= value("end")) return setError("Başlangıç saati bitişten önce olmalı.");
          setError("");
          const settings = { posts_per_day: value("count"), window_start: value("start"), window_end: value("end"), timezone: value("zone") };
          if (await run("schedule", () => send(`brands/${brand.id}/settings`, settings), "Takvim kaydedildi")) await onChanged();
        }}
      >
        <Field label="Günlük video"><input name="count" type="number" min={0} max={24} required disabled={busy} defaultValue={schedule.postsPerDay} className="input" /></Field>
        <Field label="Saat dilimi"><input name="zone" required disabled={busy} spellCheck={false} autoComplete="off" defaultValue={schedule.timezone} className="input" /></Field>
        <Field label="Başlangıç"><input name="start" type="time" required disabled={busy} defaultValue={schedule.windowStart} className="input" /></Field>
        <Field label="Bitiş"><input name="end" type="time" required disabled={busy} defaultValue={schedule.windowEnd} className="input" /></Field>
        {error && <p role="alert" className="col-span-2 text-[12px] text-danger">{error}</p>}
        <p className="col-span-2 text-[12px] text-muted">Günlük video 0 olursa otomatik yayın durur.</p>
        <Button type="submit" busy={busy} className="col-span-2">Takvimi kaydet</Button>
      </form>
    </Section>
  );
}

function Accounts({ brand, panelUrl, onChanged, onLocked }: { brand: Brand; panelUrl: string; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { running, run } = useAction(onLocked);
  const [leaving, setLeaving] = useState<BrandAccount | null>(null);
  return (
    <Section title="Hesaplar" description="Videolar bu hesaplarda yayınlanır.">
      {brand.accounts.length === 0 && <p className="mb-4 text-[12px] text-warning">Bu markaya henüz hesap bağlanmadı.</p>}
      {brand.accounts.length > 0 && (
        <ul className="mb-4 divide-y divide-line">
          {brand.accounts.map((account) => (
            <li key={account.id} className="py-3 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <PlatformBadge platform={account.platform} username={account.username} />
                <div className="flex shrink-0 items-center gap-1">
                  {account.status === "active" ? <Pill text="aktif" tone="ok" /> : <Pill text="yeniden bağlanmalı" tone="bad" />}
                  <Button look="quietDanger" className="px-2.5" aria-label={`${accountName(account)} hesabını ayır`} onClick={() => setLeaving(account)}><Unplug size={15} aria-hidden /></Button>
                </div>
              </div>
              {account.error && <p lang="az" className="mt-1 break-words text-[12px] leading-5 text-danger">{account.error}</p>}
              {account.platform === "tiktok" && (
                <select
                  aria-label={`${accountName(account)}: yayın biçimi`}
                  className="input mt-2"
                  value={account.driver}
                  disabled={running !== null}
                  onChange={(event) => {
                    const driver = event.target.value;
                    void run("driver", () => send(`accounts/${account.id}/driver`, { driver }), "TikTok yayın biçimi değişti").then(onChanged);
                  }}
                >
                  <option value="tiktok_draft">Taslak olarak gönder</option>
                  <option value="tiktok_direct">Doğrudan yayınla (TikTok onayı gerekir)</option>
                </select>
              )}
            </li>
          ))}
        </ul>
      )}
      <a href={`${panelUrl}/brands/${brand.id}#accounts`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent underline-offset-4 hover:underline">
        Brand Publisher&apos;da hesap bağla<ExternalLink size={12} aria-hidden /><span className="sr-only">(yeni sekmede açılır)</span>
      </a>
      {leaving && (
        <Confirm
          danger
          title="Hesap ayrılsın mı?"
          action="Hesabı ayır"
          busy={running === "leave"}
          text={<><strong className="text-ink">{accountName(leaving)}</strong> hesabına yayın durur. Yeniden bağlamak için Brand Publisher&apos;da giriş yapmanız gerekir.</>}
          onClose={() => setLeaving(null)}
          onConfirm={async () => {
            await run("leave", () => send(`accounts/${leaving.id}/disconnect`), "Hesap ayrıldı");
            setLeaving(null);
            await onChanged();
          }}
        />
      )}
    </Section>
  );
}
