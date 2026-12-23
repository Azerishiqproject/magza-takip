import { getIntlLocale, getLanguage } from "../i18n";
import type { Message } from "./messages";
import { t } from "./text";
import type { Brand, BrandSlot, LogEvent, PostTarget, QueuedVideo, SlotStatus } from "./types";

export type Tone = "neutral" | "ok" | "warn" | "bad";
export type Label = { text: string; tone: Tone };

export const PLATFORM_NAME = { instagram: "Instagram", tiktok: "TikTok" } as const;

const SLOT: Record<SlotStatus, readonly [Message, Tone]> = {
  pending: ["bekliyor", "neutral"],
  done: ["gönderildi", "ok"],
  skipped_empty: ["kuyruk boş", "warn"],
  skipped_late: ["atlandı", "warn"],
  skipped_paused: ["duraklatıldı", "warn"],
  blocked: ["engellendi", "bad"],
  cancelled: ["iptal", "warn"],
};
const TARGET = { queued: "sırada", uploading: "yükleniyor", processing: "işleniyor" } as const;

/** One of today's times with what became of it. */
export function slotLabel(slot: Pick<BrandSlot, "at" | "status">, timeZone: string): Label {
  const [text, tone] = SLOT[slot.status];
  return { text: `${clock(slot.at, timeZone)} ${t(text)}`, tone };
}

export function targetLabel(target: Pick<PostTarget, "status" | "draft">): Label {
  if (target.status === "published") return { text: t(target.draft ? "taslak gönderildi" : "yayınlandı"), tone: "ok" };
  if (target.status === "failed") return { text: t("başarısız"), tone: "bad" };
  return { text: t(TARGET[target.status]), tone: "neutral" };
}

export function brandState(brand: Pick<Brand, "present" | "paused">): Label {
  if (!brand.present) return { text: t("Klasör bulunamadı"), tone: "bad" };
  return brand.paused ? { text: t("Duraklatıldı"), tone: "warn" } : { text: t("Çalışıyor"), tone: "ok" };
}

const part = (iso: string, timeZone: string, options: Intl.DateTimeFormatOptions, locale: string = getIntlLocale()) =>
  new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(new Date(iso));

/** Chrome has no Azerbaijani month names of its own and would write "M12 15". */
const AZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
function date(iso: string, timeZone: string, length: "short" | "long"): string {
  const year = length === "long" ? ({ year: "numeric" } as const) : {};
  if (getLanguage() !== "az") return part(iso, timeZone, { day: "numeric", month: length, ...year });
  const number = (options: Intl.DateTimeFormatOptions) => part(iso, timeZone, options, "en-US");
  const dayAndMonth = `${number({ day: "numeric" })} ${AZ_MONTHS[Number(number({ month: "numeric" })) - 1]}`;
  return length === "long" ? `${dayAndMonth} ${number({ year: "numeric" })}` : dayAndMonth;
}

/** Always 24 hours, like the schedule itself. */
export const clock = (iso: string, timeZone: string) => part(iso, timeZone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "tr-TR");
export const day = (iso: string, timeZone: string) => date(iso, timeZone, "long");
export const shortDay = (iso: string, timeZone: string) => date(iso, timeZone, "short");
export const dayAndClock = (iso: string, timeZone: string) => `${date(iso, timeZone, "short")} ${clock(iso, timeZone)}`;

type Outlook = { tone: Tone; title: string; detail: string };

/** What keeps a brand from publishing on its own, in the order it has to be solved. The same rules as Brand Publisher's. */
function obstacle(brand: Brand): Outlook | null {
  if (!brand.present) return { tone: "bad", title: t("Drive klasörü bulunamadı"), detail: t("Klasörü geri getirin, sonra Drive ile eşitleyin.") };
  if (brand.paused) return { tone: "warn", title: t("Duraklatıldı"), detail: t("Otomatik yayın durdu. Devam ettirene kadar video gönderilmez.") };
  if (brand.schedule.postsPerDay <= 0) return { tone: "warn", title: t("Otomatik yayın kapalı"), detail: t("Takvimde günlük video sayısını 1 veya daha fazla yapın.") };
  if (!brand.accounts.some((account) => account.status === "active")) return { tone: "bad", title: t("Etkin hesap yok"), detail: t("Brand Publisher'da Instagram veya TikTok hesabı bağlayın.") };
  if (brand.queue === 0) return { tone: "bad", title: t("Kuyruk boş"), detail: t("Video ekleyin, ilk boş saatte yayınlanır.") };
  if (brand.captions === 0) return { tone: "bad", title: t("Açıklama metni yok"), detail: t("En az bir metin ekleyin. Metin olmadan video yayınlanmaz.") };
  return null;
}

/** When the next video goes out, or why none will. */
export function nextPost(brand: Brand, nextVideo?: string): Outlook {
  const stopped = obstacle(brand);
  if (stopped) return stopped;
  const { windowStart, timezone } = brand.schedule;
  const next = brand.slots.find((slot) => slot.status === "pending");
  if (next) return { tone: "ok", title: t("Bugün {0}", [clock(next.at, timezone)]), detail: nextVideo ?? t("Kuyruktaki ilk video") };
  return { tone: "neutral", title: t("Yarın {0} sonrası", [windowStart]), detail: t("Bugünün yayınları tamamlandı.") };
}

/** How long the queue lasts at the current pace. */
export function stockText(brand: Pick<Brand, "queue" | "schedule">): string {
  if (brand.queue === 0) return t("Video ekleyin");
  if (brand.schedule.postsPerDay <= 0) return t("Otomatik yayın kapalı");
  const days = Math.floor(brand.queue / brand.schedule.postsPerDay);
  return days < 1 ? t("1 günden az yeter") : t("Yaklaşık {0} gün yeter", [days]);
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
  const tenths = (value: number) => value.toFixed(1).replace(".", getLanguage() === "en" ? "." : ",");
  if (bytes >= 1024 ** 3) return t("{0} GB", [tenths(bytes / 1024 ** 3)]);
  if (bytes >= 1024 ** 2) return t("{0} MB", [tenths(bytes / 1024 ** 2)]);
  return t("{0} KB", [Math.ceil(bytes / 1024)]);
}

/** Counted the way Brand Publisher counts them, so a text accepted here is accepted there. */
export function captionSize(text: string): { characters: number; hashtags: number } {
  const clean = text.replace(/\r\n/g, "\n").trim();
  return { characters: clean.length, hashtags: clean.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0 };
}

/** Why a chosen file cannot be uploaded, or null. */
export function fileProblem(file: { name: string; size: number; type: string }, maxBytes: number): string | null {
  if (!/\.(mp4|mov|m4v)$/i.test(file.name) && !["video/mp4", "video/quicktime", "video/x-m4v"].includes(file.type)) {
    return t("Yalnızca MP4 ve MOV videolar yüklenebilir.");
  }
  if (file.size === 0) return t("Dosya boş.");
  if (file.size > maxBytes) return t("Dosya {0} MB sınırını aşıyor. Instagram daha büyüğünü kabul etmez.", [Math.round(maxBytes / 1024 ** 2)]);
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
