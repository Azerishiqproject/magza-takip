"use client";

import { AlertTriangle, CalendarClock, ChevronRight, CircleCheck, Film, FolderPlus, Send } from "lucide-react";
import { send } from "@/lib/brand-publisher/client";
import { brandState, clock, nextPost, slotLabel, soonest, stockText, type Tone } from "@/lib/brand-publisher/format";
import { t } from "@/lib/brand-publisher/text";
import type { Brand, Overview, Problem } from "@/lib/brand-publisher/types";
import { Button, Empty, Pill, PlatformBadge, TEXT, useAction } from "./ui";

export function BrandsOverview({ data, onOpen, onChanged, onLocked }: { data: Overview; onOpen: (id: number) => void; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { brands, problems, setup, panelUrl } = data;
  const present = brands.filter((brand) => brand.present);
  const slots = present.flatMap((brand) => brand.slots).filter((slot) => slot.status !== "cancelled");
  const sent = slots.filter((slot) => slot.status === "done").length;
  const low = present.filter((brand) => brand.lowStock).length;
  const next = soonest(brands);
  return (
    <div className="space-y-4">
      {!setup.ready && (
        <div className="panel rounded-xl p-4 text-[12px] leading-5 text-ink md:p-5">
          <p className="font-semibold text-warning">{t("Kurulum tamamlanmadı")}</p>
          <ul className="mt-1 list-disc pl-4" lang="az">{setup.missing.map((item) => <li key={item}>{item}</li>)}</ul>
          <a href={`${panelUrl}/setup`} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-accent underline underline-offset-4">{t("Kurulum sayfasını aç")}</a>
        </div>
      )}
      {problems.length > 0 && <Problems problems={problems} onChanged={onChanged} onLocked={onLocked} />}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Figure icon={CalendarClock} label={t("Sıradaki yayın")} value={next ? clock(next.at, next.brand.schedule.timezone) : t("Yok")} note={next ? t("Bugün, {0}", [next.brand.name]) : t("Bugün bekleyen yayın yok")} />
        <Figure icon={Send} label={t("Bugün gönderilen")} value={`${sent} / ${slots.length}`} note={t("Planlanan yayınlardan")} />
        <Figure icon={Film} label={t("Kuyruktaki video")} value={String(present.reduce((sum, brand) => sum + brand.queue, 0))} note={low ? t("{0} markada video azalıyor", [low]) : t("Tüm markalarda yeterli")} tone={low ? "warn" : "neutral"} />
        <Figure icon={problems.length ? AlertTriangle : CircleCheck} label={t("Açık sorun")} value={String(problems.length)} note={t(problems.length ? "Çözümü yukarıda yazıyor" : "Her şey yolunda")} tone={problems.length ? "bad" : "ok"} />
      </dl>
      {brands.length === 0 ? (
        <div className="panel rounded-xl"><Empty icon={FolderPlus} title={t("Henüz marka yok")} text={t("Drive'daki ana klasörde marka adıyla bir klasör açın, sonra Drive ile eşitleyin.")} /></div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{brands.map((brand) => <li key={brand.id} className="flex"><BrandCard brand={brand} onOpen={() => onOpen(brand.id)} /></li>)}</ul>
      )}
    </div>
  );
}

function Figure({ icon: Icon, label, value, note, tone = "neutral" }: { icon: typeof Film; label: string; value: string; note: string; tone?: Tone }) {
  return (
    <div className="panel rounded-xl p-4">
      <dt className="flex items-center justify-between gap-2 text-[12px] text-muted">{label}<Icon size={15} className="shrink-0 text-muted" aria-hidden /></dt>
      <dd className={`mt-2 text-[21px] font-semibold tracking-[-.03em] tabular-nums ${TEXT[tone]}`}>{value}</dd>
      <dd className="mt-1 text-[12px] text-muted">{note}</dd>
    </div>
  );
}

function Problems({ problems, onChanged, onLocked }: { problems: Problem[]; onChanged: () => Promise<void>; onLocked: () => void }) {
  const { running, run } = useAction(onLocked);
  return (
    <section aria-label={t("Açık sorunlar")} className="panel rounded-xl p-4 md:p-5">
      <h3 className="flex items-center gap-2 text-[14px] font-semibold"><AlertTriangle size={16} className="text-warning" aria-hidden />{t("Açık sorunlar")}</h3>
      <ul className="mt-3 divide-y divide-line">
        {problems.map((problem) => (
          <li key={problem.key} className="flex flex-wrap items-start justify-between gap-3 py-3 last:pb-0">
            <div className="min-w-0 flex-1 basis-64 text-[12px] leading-5">
              <p lang="az" className={`break-words font-medium ${TEXT[problem.level === "error" ? "bad" : "warn"]}`}>{problem.message}</p>
              <p className="mt-0.5 break-words text-muted">{t("Çözüm:")} <span lang="az">{problem.fix}</span></p>
            </div>
            <Button look="quiet" className="ml-auto" busy={running === problem.key} onClick={() => run(problem.key, () => send("problems/dismiss", { key: problem.key }), t("Sorun kapatıldı. Nedeni sürüyorsa yeniden bildirilir")).then(onChanged)}>{t("Kapat")}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BrandCard({ brand, onOpen }: { brand: Brand; onOpen: () => void }) {
  const next = nextPost(brand);
  return (
    <button onClick={onOpen} className="panel group flex w-full flex-col rounded-xl p-4 text-left transition hover:border-line-strong">
      <span className="flex w-full items-start justify-between gap-2">
        <span className="min-w-0 break-words text-[15px] font-semibold">{brand.name}</span>
        <Pill {...brandState(brand)} />
      </span>
      <span className="mt-3 block text-[12px] text-muted">{t("Sıradaki yayın")}</span>
      <span className={`mt-0.5 block text-[14px] font-semibold ${TEXT[next.tone]}`}>{next.title}</span>
      <span className="mt-4 grid w-full grid-cols-2 gap-3 border-t border-line pt-3">
        <span>
          <span className={`block text-[20px] font-semibold tabular-nums ${TEXT[brand.queue === 0 ? "bad" : brand.lowStock ? "warn" : "neutral"]}`}>{brand.queue}</span>
          <span className="block text-[12px] text-muted">{t("video kuyrukta")}</span>
          <span className="block text-[12px] text-muted">{stockText(brand)}</span>
        </span>
        <span>
          <span className={`block text-[20px] font-semibold tabular-nums ${TEXT[brand.captions === 0 ? "bad" : "neutral"]}`}>{brand.captions}</span>
          <span className="block text-[12px] text-muted">{t("açıklama metni")}</span>
          <span className="block text-[12px] text-muted">{t(brand.captions === 0 ? "Metin olmadan yayınlanmaz" : "Sırayla kullanılır")}</span>
        </span>
      </span>
      {brand.slots.length > 0 && (
        <span className="mt-3 flex flex-wrap gap-1.5">
          {brand.slots.map((slot) => <Pill key={slot.id} {...slotLabel(slot, brand.schedule.timezone)} />)}
        </span>
      )}
      <span className="mt-auto flex w-full items-end justify-between gap-3 pt-4">
        <span className="flex min-w-0 flex-col gap-1">
          {brand.accounts.length === 0 && <span className="text-[12px] text-warning">{t("Bağlı hesap yok")}</span>}
          {brand.accounts.map((account) => (
            <span key={account.id} className="flex min-w-0 items-center gap-2">
              <PlatformBadge platform={account.platform} username={account.username} />
              {account.status === "needs_reconnect" && <Pill tone="bad" text={t("yeniden bağlanmalı")} />}
            </span>
          ))}
        </span>
        <ChevronRight size={17} className="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none" aria-hidden />
      </span>
    </button>
  );
}
