import { clock as clockIn, day as dayIn, dayAndClock as dayAndClockIn, shortDay, type Label, type Tone } from "../brand-publisher/format";
import type { Message } from "./messages";
import { t } from "./text";
import type { Chat, ChatMessage, Order, OrderCounts, OrderFilterStatus, OrderStatus, StoreStatus } from "./types";

export type { Label, Tone };

const ORDER: Record<OrderStatus, readonly [Message, Tone]> = {
  awaiting: ["Konum bekliyor", "warn"],
  confirmed: ["Onaylandı", "ok"],
  "cancel-requested": ["İptal isteği", "bad"],
  undelivered: ["Ulaşmadı", "bad"],
  "not-sent": ["Gönderilmedi", "neutral"],
  queued: ["Sırada", "neutral"],
  shipped: ["Kargoda", "ok"],
  delivered: ["Teslim edildi", "ok"],
  returned: ["İade edildi", "bad"],
  cancelled: ["İptal", "neutral"],
};
/** In the order the filter shows them: what needs the owner first. */
export const ORDER_STATUSES = Object.keys(ORDER) as OrderStatus[];
/** The filter for the orders that need a phone call. The bot counts it beside the statuses; it is not one of them. */
export const TO_CALL = "to-call";

/** A newer bot may know a status this page does not: it is shown as it comes instead of breaking the list. */
export function orderLabel(status: string): Label {
  const known = Object.hasOwn(ORDER, status) ? ORDER[status as OrderStatus] : null;
  return known ? { text: t(known[0]), tone: known[1] } : { text: status || "?", tone: "neutral" };
}

/** A number the bot may have left out or sent as something else: then it counts as none. */
const whole = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * How many orders the filter holds over all statuses, also those this page has no name for. The
 * orders to call are left out: each of them is already counted under its own status.
 */
export const countAll = (counts: Record<string, number | undefined> | undefined): number =>
  Object.entries(counts ?? {}).reduce((sum, [status, count]) => sum + (status !== TO_CALL && typeof count === "number" && Number.isFinite(count) ? count : 0), 0);

/** The count of one filter chip. An older bot does not count the newer ones: those are 0. */
export const countOf = (counts: OrderCounts | undefined, status: OrderFilterStatus): number => (counts && Object.hasOwn(counts, status) ? whole(counts[status]) : 0);

/**
 * What the customer's earlier orders say about this one: how many there were, and how many of them
 * the customer did not take at the door. An older bot sends no history, and an order without a
 * phone number has none.
 */
export function historyOf(order: Partial<Pick<Order, "history">>): { earlier: number; returned: number } {
  const history = order.history;
  return history && typeof history === "object" ? { earlier: whole(history.orders), returned: whole(history.returned) } : { earlier: 0, returned: 0 };
}

/** Only a real https address may become a link. Anything else the bot sends stays text. */
export function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !/^https:\/\//i.test(value)) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/** A phone number as the links need it: digits only, of a length a phone number can have. */
export function phoneDigits(value: unknown): string | null {
  return typeof value === "string" && /^\d{7,15}$/.test(value) ? value : null;
}
export const telLink = (value: unknown): string | null => (phoneDigits(value) ? `tel:+${value}` : null);
export const whatsAppLink = (value: unknown): string | null => (phoneDigits(value) ? `https://wa.me/${value}` : null);

/** "994500000001" becomes "+994 50 000 00 01". Numbers of other countries only get their plus. */
export function phone(value: string | null | undefined): string {
  const digits = phoneDigits(value);
  if (!digits) return value?.trim() ?? "";
  const local = digits.match(/^994(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return local ? `+994 ${local[1]} ${local[2]} ${local[3]} ${local[4]}` : `+${digits}`;
}

/** A tracking code is text; only when the bot sends a whole https address it is also a link. */
export function tracking(value: string | null | undefined): { text: string; href: string | null } | null {
  const text = value?.trim();
  return text ? { text, href: safeUrl(text) } : null;
}

export const customerName = (order: Pick<Order, "customer" | "phone">): string => order.customer?.trim() || phone(order.phone) || t("Adsız müşteri");

/** A chat goes by the customer's name, else by the number. Instagram gives neither. */
export function chatName(chat: Pick<Chat, "name" | "phone" | "channel">): string {
  return chat.name?.trim() || phone(chat.phone) || (chat.channel === "instagram" ? t("Instagram müşterisi") : t("Adsız müşteri"));
}

/** One line of a longer text: line breaks become spaces, and what does not fit ends in "…". */
export function clip(text: string, limit: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > limit ? `${line.slice(0, limit - 1).trimEnd()}…` : line;
}

/** The last message of a chat for the list, with who wrote it when it was not the customer. */
export function lastLine(chat: Pick<Chat, "lastText" | "lastAuthor">): string {
  const text = clip(chat.lastText ?? "", 90) || t("Dosya");
  if (chat.lastAuthor === "bot") return t("Bot: {0}", [text]);
  return chat.lastAuthor === "human" ? t("Siz: {0}", [text]) : text;
}

/** Times are shown where the person is. */
const here = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const valid = (iso: string | null | undefined): iso is string => Boolean(iso) && !Number.isNaN(Date.parse(iso!));
const dayKey = (time: number, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(time);
const DAY = 24 * 60 * 60_000;

export const clock = (iso: string, timeZone = here()) => (valid(iso) ? clockIn(iso, timeZone) : "");
export const dayAndClock = (iso: string, timeZone = here()) => (valid(iso) ? dayAndClockIn(iso, timeZone) : "");

/** A moment as a spreadsheet reads it, the same in every language: "2026-12-15 14:05". */
export function stamp(iso: string | null | undefined, timeZone = here()): string {
  if (!valid(iso)) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(Date.parse(iso));
  const of = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${of("year")}-${of("month")}-${of("day")} ${of("hour")}:${of("minute")}`;
}

const STAGE: Partial<Record<string, Message>> = { shipped: "Kargoya verildi: {0}", delivered: "Teslim edildi: {0}", returned: "İade edildi: {0}" };

/** When the order reached the stage it is in, as a line under its status. */
export function stageLine(order: Partial<Pick<Order, "status" | "stageAt">>, timeZone = here()): string {
  const text = typeof order.status === "string" && Object.hasOwn(STAGE, order.status) ? STAGE[order.status] : undefined;
  const at = dayAndClock(order.stageAt ?? "", timeZone);
  return text && at ? t(text, [at]) : "";
}

/** How long ago, short enough for a list: "şimdi", "5 dk", "3 sa", "dün", then the date. */
export function since(iso: string | null, now = Date.now(), timeZone = here()): string {
  if (!valid(iso)) return "";
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return t("şimdi");
  if (minutes < 60) return t("{0} dk", [minutes]);
  if (minutes < 24 * 60) return t("{0} sa", [Math.floor(minutes / 60)]);
  return dayKey(Date.parse(iso), timeZone) === dayKey(now - DAY, timeZone) ? t("dün") : shortDay(iso, timeZone);
}

/** The heading over a day of messages. */
export function dayTitle(iso: string, now = Date.now(), timeZone = here()): string {
  if (!valid(iso)) return "";
  const key = dayKey(Date.parse(iso), timeZone);
  if (key === dayKey(now, timeZone)) return t("Bugün");
  return key === dayKey(now - DAY, timeZone) ? t("Dün") : dayIn(iso, timeZone);
}

/** Messages under the day they were written on, oldest first as they come. */
export function byDay<T extends Pick<ChatMessage, "at">>(messages: T[], now = Date.now(), timeZone = here()): { day: string; messages: T[] }[] {
  const days: { day: string; messages: T[] }[] = [];
  for (const message of messages) {
    const day = dayTitle(message.at, now, timeZone);
    const last = days.at(-1);
    if (last?.day === day) last.messages.push(message);
    else days.push({ day, messages: [message] });
  }
  return days;
}

/** Today over all stores. */
export function totals(stores: StoreStatus[]) {
  const sum = { orders: 0, confirmed: 0, cancelRequests: 0, undelivered: 0, waiting: 0 };
  for (const store of stores) {
    sum.orders += store.today.orders;
    sum.confirmed += store.today.confirmed;
    sum.cancelRequests += store.today.cancelRequests;
    sum.undelivered += store.today.undelivered;
    sum.waiting += store.waiting;
  }
  return sum;
}

/** Every open problem with the store it belongs to. */
export const allProblems = (stores: StoreStatus[]) => stores.flatMap((store) => store.problems.map((problem) => ({ ...problem, store: store.name, id: `${store.key}/${problem.key}` })));

type Power = StoreStatus["power"];

export function powerLabel(power: Pick<Power, "on" | "mode" | "offToday">): Label {
  if (power.on) return { text: t("Açık"), tone: "ok" };
  if (power.offToday) return { text: t("Bugünlük kapalı"), tone: "warn" };
  return power.mode === "auto" ? { text: t("Çalışma saati dışında"), tone: "warn" } : { text: t("Kapalı"), tone: "bad" };
}

export type PowerAction = "on" | "off" | "today" | "hours";

/** The switches that would change something. What the bot already does is not offered again. */
export function powerChoices(power: Pick<Power, "mode" | "offToday">): PowerAction[] {
  const choices: PowerAction[] = [];
  if (power.mode !== "on" || power.offToday) choices.push("on");
  if (power.mode !== "off") choices.push("off");
  if (power.mode !== "off" && !power.offToday) choices.push("today");
  return [...choices, "hours"];
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What `POST power` takes for working hours, or null. A night shift like 20:00-09:00 is fine; an empty day is not. */
export function hoursValue(from: string, to: string): string | null {
  return TIME.test(from) && TIME.test(to) && from !== to ? `${from}-${to}` : null;
}

/** The two ends of "09:00–18:00", for the form that changes them. */
export function hoursEnds(hours: string | null | undefined): [from: string, to: string] {
  const ends = hours?.match(/^\s*(\d{2}:\d{2})\s*[–—-]\s*(\d{2}:\d{2})\s*$/);
  return ends && TIME.test(ends[1]) && TIME.test(ends[2]) ? [ends[1], ends[2]] : ["09:00", "18:00"];
}
