"use client";

import { ExternalLink, History, ScrollText } from "lucide-react";
import { byDay, clock, dayAndClock, PLATFORM_NAME, targetLabel, type Tone } from "@/lib/brand-publisher/format";
import type { Message } from "@/lib/brand-publisher/messages";
import { t } from "@/lib/brand-publisher/text";
import type { LogEvent, Post } from "@/lib/brand-publisher/types";
import { Empty, LoadError, Loading, Pill, Stale, TEXT, useResource } from "./ui";

/** Lists over all brands use the time of the business, whatever the zone of a single brand. */
const ZONE = "Asia/Baku";

export function PostList({ posts, timeZone, showBrand }: { posts: Post[]; timeZone: string; showBrand: boolean }) {
  if (!posts.length) return <Empty icon={History} title={t("Henüz yayın yok")} text={t("İlk video takvimdeki sıradaki saatte gönderilir.")} />;
  return (
    <ul className="divide-y divide-line">
      {posts.map((post) => (
        <li key={post.id} className="grid gap-x-5 gap-y-2 py-3.5 first:pt-0 last:pb-0 md:grid-cols-[120px_minmax(0,1fr)_minmax(0,280px)]">
          <div className="flex items-center gap-2 text-[12px] text-muted md:block">
            <time dateTime={post.at} className="tabular-nums">{dayAndClock(post.at, timeZone)}</time>
            {post.manual && <span className="text-[12px] text-muted md:mt-0.5 md:block">{t("elle gönderildi")}</span>}
          </div>
          <div className="min-w-0">
            <p className="break-words text-[13px] font-medium">{showBrand && <span className="text-accent">{post.brandName} · </span>}{post.file}</p>
            {post.caption && <p className="mt-1 line-clamp-2 break-words text-[12px] leading-5 text-muted">{post.caption}</p>}
          </div>
          <ul className="min-w-0 space-y-1.5">
            {post.targets.map((target) => (
              <li key={target.id} className="text-[12px]">
                <span className="flex items-center gap-2">
                  <span className="w-16 text-ink">{PLATFORM_NAME[target.platform]}</span>
                  <Pill {...targetLabel(target)} />
                  {target.link && (
                    <a href={target.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-accent underline-offset-4 hover:underline">
                      {t("Aç")}<ExternalLink size={12} aria-hidden /><span className="sr-only">: {post.file}, {PLATFORM_NAME[target.platform]} {t("(yeni sekmede)")}</span>
                    </a>
                  )}
                </span>
                {target.error && <span lang="az" className="mt-1 block break-words leading-5 text-danger">{target.error}</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export function HistoryTab({ onLocked }: { onLocked: () => void }) {
  const { data, error, reload } = useResource<{ posts: Post[] }>("history", onLocked, () => 60_000);
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading label={t("Geçmiş yükleniyor")} />;
  return <><Stale error={error} onRetry={reload} /><div className="panel rounded-xl p-4 md:p-5"><PostList posts={data.posts} timeZone={ZONE} showBrand /></div></>;
}

const LEVEL: Record<LogEvent["level"], { text: Message; tone: Tone }> = {
  info: { text: "Bilgi", tone: "neutral" },
  warn: { text: "Uyarı", tone: "warn" },
  error: { text: "Hata", tone: "bad" },
};

export function LogTab({ onLocked }: { onLocked: () => void }) {
  const { data, error, reload } = useResource<{ events: LogEvent[] }>("events", onLocked, () => 60_000);
  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading label={t("Günlük yükleniyor")} />;
  if (!data.events.length) return <div className="panel rounded-xl"><Empty icon={ScrollText} title={t("Günlük boş")} text={t("Uygulamanın yaptığı her işlem burada görünür.")} /></div>;
  return (
    <div className="space-y-3">
      <Stale error={error} onRetry={reload} />
      {byDay(data.events, ZONE).map(({ day, events }) => (
        <section key={day} aria-label={day} className="panel rounded-xl p-4 md:p-5">
          <h3 className="mb-2 text-[13px] font-semibold">{day}</h3>
          <ul className="divide-y divide-line">
            {events.map((event) => (
              <li key={event.id} className="flex gap-3 py-2 text-[12px] leading-5">
                <time dateTime={event.at} className="shrink-0 tabular-nums text-muted">{clock(event.at, ZONE)}</time>
                <span className={`w-[70px] shrink-0 font-semibold ${event.level === "info" ? "text-muted" : TEXT[LEVEL[event.level].tone]}`}>{t(LEVEL[event.level].text)}</span>
                <span lang="az" className="min-w-0 break-words text-ink">{event.message}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
