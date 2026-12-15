import type { Brand, LogEvent, PostTarget, QueuedVideo, SlotStatus } from "./types";

export type Tone = "neutral" | "ok" | "warn" | "bad";
export type Label = { text: string; tone: Tone };

export const PLATFORM_NAME = { instagram: "Instagram", tiktok: "TikTok" } as const;

export const SLOT_LABEL: Record<SlotStatus, Label> = {
  pending: { text: "bekliyor", tone: "neutral" },
  done: { text: "gönderildi", tone: "ok" },
  skipped_empty: { text: "kuyruk boş", tone: "warn" },
  skipped_late: { text: "atlandı", tone: "warn" },
  skipped_paused: { text: "duraklatıldı", tone: "warn" },
  blocked: { text: "engellendi", tone: "bad" },
  cancelled: { text: "iptal", tone: "warn" },
};

export function targetLabel(target: Pick<PostTarget, "status" | "draft">): Label {
  if (target.status === "published") return { text: target.draft ? "taslak gönderildi" : "yayınlandı", tone: "ok" };
  if (target.status === "failed") return { text: "başarısız", tone: "bad" };
  return { text: { queued: "sırada", uploading: "yükleniyor", processing: "işleniyor" }[target.status], tone: "neutral" };
}

export function brandState(brand: Pick<Brand, "present" | "paused">): Label {
  if (!brand.present) return { text: "Klasör bulunamadı", tone: "bad" };
  return brand.paused ? { text: "Duraklatıldı", tone: "warn" } : { text: "Çalışıyor", tone: "ok" };
}

const part = (iso: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone, ...options }).format(new Date(iso));

export const clock = (iso: string, timeZone: string) => part(iso, timeZone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const day = (iso: string, timeZone: string) => part(iso, timeZone, { day: "numeric", month: "long", year: "numeric" });
export const dayAndClock = (iso: string, timeZone: string) => `${part(iso, timeZone, { day: "numeric", month: "short" })} ${clock(iso, timeZone)}`;

type Outlook = { tone: Tone; title: string; detail: string };

/** What keeps a brand from publishing on its own, in the order it has to be solved. The same rules as Brand Publisher's. */
function obstacle(brand: Brand): Outlook | null {
  if (!brand.present) return { tone: "bad", title: "Drive klasörü bulunamadı", detail: "Klasörü geri getirin, sonra Drive ile eşitleyin." };
  if (brand.paused) return { tone: "warn", title: "Duraklatıldı", detail: "Otomatik yayın durdu. Devam ettirene kadar video gönderilmez." };
  if (brand.schedule.postsPerDay <= 0) return { tone: "warn", title: "Otomatik yayın kapalı", detail: "Takvimde günlük video sayısını 1 veya daha fazla yapın." };
  if (!brand.accounts.some((account) => account.status === "active")) return { tone: "bad", title: "Etkin hesap yok", detail: "Brand Publisher'da Instagram veya TikTok hesabı bağlayın." };
  if (brand.queue === 0) return { tone: "bad", title: "Kuyruk boş", detail: "Video ekleyin, ilk boş saatte yayınlanır." };
  if (brand.captions === 0) return { tone: "bad", title: "Açıklama metni yok", detail: "En az bir metin ekleyin. Metin olmadan video yayınlanmaz." };
  return null;
}

/** When the next video goes out, or why none will. */
export function nextPost(brand: Brand, nextVideo?: string): Outlook {
  const stopped = obstacle(brand);
  if (stopped) return stopped;
  const { windowStart, timezone } = brand.schedule;
  const next = brand.slots.find((slot) => slot.status === "pending");
  if (next) return { tone: "ok", title: `Bugün ${clock(next.at, timezone)}`, detail: nextVideo ?? "Kuyruktaki ilk video" };
  return { tone: "neutral", title: `Yarın ${windowStart} sonrası`, detail: "Bugünün yayınları tamamlandı." };
}

/** How long the queue lasts at the current pace. */
export function stockText(brand: Pick<Brand, "queue" | "schedule">): string {
  if (brand.queue === 0) return "Video ekleyin";
  if (brand.schedule.postsPerDay <= 0) return "Otomatik yayın kapalı";
  const days = Math.floor(brand.queue / brand.schedule.postsPerDay);
  return days < 1 ? "1 günden az yeter" : `Yaklaşık ${days} gün yeter`;
}

/** Today's remaining slots take the waiting videos in order. */
export function plannedTimes(videos: QueuedVideo[], brand: Brand): Map<string, string> {
  const stopped = obstacle(brand);
  const times = brand.slots.filter((slot) => !stopped && slot.status === "pending").map((slot) => clock(slot.at, brand.schedule.timezone));
  const waiting = videos.filter((video) => !video.taken);
  return new Map(waiting.slice(0, times.length).map((video, index) => [video.id, times[index]]));
}

/** The soonest publication of today over all running brands. */
export function soonest(brands: Brand[]): { brand: Brand; at: string } | null {
  let best: { brand: Brand; at: string } | null = null;
  for (const brand of brands) {
    if (obstacle(brand)) continue;
    const at = brand.slots.find((slot) => slot.status === "pending")?.at;
    if (at && (!best || at < best.at)) best = { brand, at };
  }
  return best;
}

export function fileSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1).replace(".", ",")} MB`;
  return `${Math.ceil(bytes / 1024)} KB`;
}

/** Counted the way Brand Publisher counts them, so a text accepted here is accepted there. */
export function captionSize(text: string): { characters: number; hashtags: number } {
  const clean = text.replace(/\r\n/g, "\n").trim();
  return { characters: clean.length, hashtags: clean.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0 };
}

/** Why a chosen file cannot be uploaded, or null. */
export function fileProblem(file: { name: string; size: number; type: string }, maxBytes: number): string | null {
  if (!/\.(mp4|mov|m4v)$/i.test(file.name) && !["video/mp4", "video/quicktime", "video/x-m4v"].includes(file.type)) {
    return "Yalnızca MP4 ve MOV videolar yüklenebilir.";
  }
  if (file.size === 0) return "Dosya boş.";
  if (file.size > maxBytes) return `Dosya ${Math.round(maxBytes / 1024 ** 2)} MB sınırını aşıyor. Instagram daha büyüğünü kabul etmez.`;
  return null;
}

export function byDay(events: LogEvent[], timeZone: string): { day: string; events: LogEvent[] }[] {
  const days: { day: string; events: LogEvent[] }[] = [];
  for (const event of events) {
    const name = day(event.at, timeZone);
    const last = days.at(-1);
    if (last?.day === name) last.events.push(event);
    else days.push({ day: name, events: [event] });
  }
  return days;
}
