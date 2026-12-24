import { chunks, orderKey } from "./actions";
import type { Message } from "./messages";
import { API_PATH } from "./proxy";
import { t } from "./text";
import type { BulkAction, BulkAnswer, BulkResult, Order, OrderList, OrderRef } from "./types";

/**
 * Every code of the bridge or the bot that has a fixed meaning here. A refusal of the bot (a chat
 * that is gone, an order that cannot be confirmed, a message WhatsApp did not take) is not in this
 * list on purpose: it comes with the bot's own sentence, which says more than a fixed text could.
 */
const MESSAGES: Record<string, Message> = {
  unauthorized: "Oturum sona erdi. Panel parolasıyla yeniden giriş yapın.",
  "wrong-password": "Parola yanlış.",
  "rate-limited": "Çok fazla hatalı deneme yapıldı. Bir süre sonra yeniden deneyin.",
  "not-configured": "Botun panel parolası henüz belirlenmemiş. Bot sunucusunda PANEL_PASSWORD değerini ekleyin.",
  "not-linked": "Botun adresi tanımlı değil. Sunucuda WHATSAPP_BOT_URL değerini ekleyin.",
  outdated: "Bot bu bölümü henüz desteklemiyor. Önce botun yeni sürümünü yayınlayın.",
  "not-found": "Bot bu bölümü henüz desteklemiyor. Önce botun yeni sürümünü yayınlayın.",
  unreachable: "Bot yanıt vermiyor. Sunucusu uyanıyor olabilir, biraz sonra yeniden deneyin.",
  offline: "Mithra sunucusuna ulaşılamadı. Sunucu kapalı veya internet bağlantınız kesilmiş olabilir.",
};

export class BotError extends Error {
  constructor(readonly code: string, detail?: string) {
    super(MESSAGES[code] ? t(MESSAGES[code]) : (detail ?? t("İşlem tamamlanamadı. Yeniden deneyin.")));
  }
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_PATH}/${path}`, {
      method,
      cache: "no-store",
      signal,
      ...(method === "GET" ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }),
    });
  } catch {
    throw new BotError("offline");
  }
  const json = (await response.json().catch(() => ({}))) as { code?: unknown; error?: unknown };
  if (!response.ok) throw new BotError(typeof json.code === "string" ? json.code : "failed", typeof json.error === "string" && json.error.trim() ? json.error : undefined);
  return json as T;
}

/** `signal` lets a view that has moved on drop a read it no longer waits for. */
export const read = <T>(path: string, signal?: AbortSignal) => call<T>("GET", path, undefined, signal);
export const send = <T = { ok: true }>(path: string, body?: unknown) => call<T>("POST", path, body);
export const signIn = (password: string) => call("POST", "session", { password });
export const signOut = () => call("DELETE", "session");

export const asError = (error: unknown) => (error instanceof BotError ? error : new BotError("failed"));

/** How a change ended. "busy" is a second click while the first change still runs: nothing was asked. */
export type Outcome = { ok: true } | { ok: false; code: string; message: string };

/**
 * Whether the screen is read again after a change. A refusal counts too: the bot refuses because
 * things are not as the screen shows them. Not after a click that did nothing, and not when the
 * session is over, where every read would only fail once more.
 */
export const callsForRefresh = (outcome: Outcome): boolean => outcome.ok || (outcome.code !== "busy" && outcome.code !== "unauthorized");

/** The bot did what was asked, but something beside it went wrong: said as a warning, not as a failure. */
export const isHalfDone = (code: string): boolean => code === "not-tagged";

/** A path with its question. Empty answers are left out, so the same choice always gives the same path. */
export function ask(path: string, question: Record<string, string | number>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(question)) if (value !== "") query.set(name, String(value));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** A next page under the orders already shown. An order that is in both is kept where it was first seen. */
export function mergeOrders(shown: Order[], page: Order[]): Order[] {
  const seen = new Set(shown.map(orderKey));
  return [...shown, ...page.filter((order) => !seen.has(orderKey(order)) && seen.add(orderKey(order)))];
}

export type OrderPages = OrderList & { pages: number };

/**
 * The newest orders as one list, `pages` pages long, so that a refresh keeps every page the person
 * has opened. Each next page starts before the last order of the one above it. The counts are those
 * of the first page: they describe the whole filter, not a page.
 */
export async function readOrders(path: string, pages: number, get: typeof read = read, signal?: AbortSignal): Promise<OrderPages> {
  const first = await get<OrderList>(path, signal);
  let orders = mergeOrders([], first.orders);
  let more = first.more;
  for (let page = 1; page < pages && more && orders.length; page++) {
    const next = await get<OrderList>(`${path}${path.includes("?") ? "&" : "?"}before=${encodeURIComponent(orders.at(-1)!.at)}`, signal);
    const merged = mergeOrders(orders, next.orders);
    // A page that brings nothing new would be asked for again and again.
    more = next.more && merged.length > orders.length;
    orders = merged;
  }
  return { orders, more, counts: first.counts, pages };
}

/**
 * One change for many orders. The bot takes a hundred at a time, so a longer list goes in pieces,
 * one after another. A piece that fails after others went through does not hide what they did: its
 * orders are reported as refused with the reason. When nothing went through, the failure is thrown
 * like that of any other change.
 */
export async function sendBulk(action: BulkAction, orders: readonly OrderRef[], post: typeof send = send): Promise<BulkResult[]> {
  const results: BulkResult[] = [];
  for (const part of chunks(orders)) {
    try {
      const answer = await post<BulkAnswer>("orders/bulk", { action, orders: part });
      results.push(...(Array.isArray(answer?.results) ? answer.results : []));
    } catch (reason) {
      if (!results.length) throw reason;
      const failure = asError(reason);
      results.push(...part.map((order) => ({ store: order.store, id: order.id, ok: false, code: failure.code, error: failure.message })));
    }
  }
  return results;
}

const LONGEST_PAUSE = 5 * 60_000;

/**
 * How long to wait before the next quiet refresh. Every failure in a row doubles the pause, up to
 * five minutes, so a bot that is asleep or broken is not asked every few seconds. The first answer
 * that arrives brings the usual pace back.
 */
export function pollDelay(everyMs: number, failures: number): number {
  return Math.min(everyMs * 2 ** Math.min(Math.max(failures, 0), 10), Math.max(everyMs, LONGEST_PAUSE));
}
