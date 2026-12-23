import type { Chat, ChatDetails, ChatList, ChatMessage, Order, OrderList, OrderStatus, Overview, StoreStatus } from "./types";

/**
 * A made-up bot for trying the section out on a developer's machine (WHATSAPP_DEMO=true): two
 * stores, a dozen orders and a few chats, answering like the real `/api/v1`. Changes stay in memory
 * until the server restarts. Nobody in here is real and nothing is sent anywhere.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const BAKU = 4 * HOUR;
const started = Date.now();
const ago = (ms: number) => new Date(started - ms).toISOString();
const now = () => new Date().toISOString();
/** The calendar day in Baku, where the stores are. */
const dayOf = (iso: string) => new Date(Date.parse(iso) + BAKU).toISOString().slice(0, 10);

type Power = StoreStatus["power"];
type Answer = readonly [status: number, json: unknown];
const no = (status: number, code: string, error: string): Answer => [status, { code, error }];
const OK: Answer = [200, { ok: true }];

const HOURS = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
const KEY = /^[\w-]{8,64}$/;
/** The keys of the replies that went out. A key that comes again is answered without sending again. */
const sentKeys = new Set<string>();

function power(action: "on" | "off" | "today" | "hours", hours = ""): Power {
  if (action === "on") return { on: true, mode: "on", hours: null, offToday: false, text: "Bot işləyir: sifariş mesajları göndərilir, suallara cavab verilir." };
  if (action === "off") return { on: false, mode: "off", hours: null, offToday: false, text: "Bot söndürülüb: müştərilərə heç bir mesaj göndərilmir." };
  if (action === "today") return { on: false, mode: "on", hours: null, offToday: true, text: "Bot bu günlük söndürülüb. Sabah özü açılacaq." };
  const [from, to] = hours.split("-");
  const clock = new Date(Date.now() + BAKU).toISOString().slice(11, 16);
  const on = from < to ? clock >= from && clock < to : clock >= from || clock < to;
  return { on, mode: "auto", hours: `${from}–${to}`, offToday: false, text: `Bot hər gün ${from}–${to} arasında işləyir. İndi ${on ? "açıqdır" : "bağlıdır"}.` };
}

const stores: (Omit<StoreStatus, "today" | "waiting"> & { botReplies: number })[] = [
  { key: "sibotes", name: "Sibotes", mode: "live", power: power("on"), connections: { whatsapp: true, shopify: true, ai: true }, botReplies: 14, problems: [] },
  {
    key: "belviamed",
    name: "BelviaMed",
    mode: "test",
    power: power("off"),
    connections: { whatsapp: true, shopify: true, ai: false },
    botReplies: 3,
    problems: [{ key: "ai-down", title: "AI cavab vermir", text: "AI xidmətinə qoşulmaq olmur. Müştəri sualları cavabsız qalmasın deyə birbaşa sizə yönləndirilir.", since: ago(3 * HOUR) }],
  },
];
const storeName = (key: string) => stores.find((store) => store.key === key)?.name ?? key;

const PLACE = "https://maps.google.com/?q=40.4093,49.8671";

function order(store: string, number: number, customer: string, person: number, items: string, total: string, before: number, status: OrderStatus, more: Partial<Order> = {}): Order {
  return {
    store,
    storeName: storeName(store),
    id: String(5_000_000 + number),
    name: `#${number}`,
    customer,
    phone: `9945000000${String(person).padStart(2, "0")}`,
    items,
    total,
    at: ago(before),
    status,
    location: null,
    locatedAt: null,
    tracking: null,
    chatId: null,
    adminUrl: `https://admin.shopify.com/store/demo-${store}/orders/${5_000_000 + number}`,
    canConfirm: status === "awaiting" || status === "undelivered" || status === "not-sent" || status === "cancel-requested",
    canResend: status === "awaiting" || status === "undelivered",
    ...more,
  };
}

const orders: Order[] = [
  order("sibotes", 1049, "Səbinə", 8, "Üz yuma geli × 1", "19.90 AZN", 2 * MINUTE, "queued"),
  order("sibotes", 1048, "Aysel", 1, "Vitamin C serum × 1", "34.90 AZN", 12 * MINUTE, "awaiting", { chatId: 101 }),
  order("belviamed", 2017, "Günel", 6, "Təzyiqölçən × 1", "89.00 AZN", 20 * MINUTE, "awaiting", { chatId: 202 }),
  order("sibotes", 1047, "Rəşad", 2, "Saç serumu × 2", "59.80 AZN", 35 * MINUTE, "cancel-requested", { chatId: 102 }),
  order("sibotes", 1046, "Nigar", 3, "Kollagen krem × 1, Gecə maskası × 1", "72.00 AZN", 80 * MINUTE, "confirmed", { chatId: 103, location: PLACE, locatedAt: ago(72 * MINUTE) }),
  order("sibotes", 1045, "Kamran", 7, "Günəş kremi × 1", "27.50 AZN", 2 * HOUR, "undelivered"),
  order("sibotes", 1044, "Elvin", 5, "Kollagen krem × 2", "98.00 AZN", 3 * HOUR, "confirmed", { chatId: 105 }),
  order("belviamed", 2016, "Orxan", 11, "Ortopedik yastıq × 2", "76.00 AZN", 4 * HOUR, "confirmed", { location: PLACE, locatedAt: ago(3.5 * HOUR) }),
  order("belviamed", 2015, "Leyla", 4, "Masaj cihazı × 1", "129.00 AZN", 5 * HOUR, "not-sent", { chatId: 201 }),
  order("belviamed", 2014, "Fidan", 12, "Boyun yastığı × 1", "42.00 AZN", 26 * HOUR, "awaiting"),
  order("sibotes", 1042, "Tural", 9, "Saç serumu × 1", "29.90 AZN", 28 * HOUR, "shipped", { location: PLACE, locatedAt: ago(27 * HOUR), tracking: "AZ000000042" }),
  order("sibotes", 1041, "Aytən", 10, "Gecə maskası × 1", "24.00 AZN", 31 * HOUR, "cancelled"),
];

type Thread = { chat: Chat; messages: ChatMessage[] };
let nextMessage = 1;

function thread(store: string, id: number, name: string | null, person: number, state: Partial<Chat>, lines: [author: ChatMessage["author"], before: number, text: string, more?: Partial<ChatMessage>][]): Thread {
  const messages = lines.map(([author, before, text, more]) => ({ id: nextMessage++, author, ai: false, text, at: ago(before), file: false, ...more }));
  const last = messages.at(-1)!;
  const chat: Chat = {
    store,
    storeName: storeName(store),
    id,
    channel: "whatsapp",
    name,
    phone: person ? `9945000000${String(person).padStart(2, "0")}` : null,
    lastAt: last.at,
    lastText: last.text,
    lastAuthor: last.author,
    waiting: false,
    botPaused: false,
    optedOut: false,
    canReply: true,
    ...state,
  };
  return { chat, messages };
}

const AI = { ai: true };
const threads: Thread[] = [
  thread("sibotes", 101, "Aysel", 1, { waiting: true, botPaused: true }, [
    ["bot", 12 * MINUTE, "Salam, Aysel xanım! Sibotes-dən sifarişiniz qəbul olundu: Vitamin C serum × 1, 34.90 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 9 * MINUTE, "Salam. Bu serum hamilə qadınlar üçün uyğundur?"],
    ["bot", 9 * MINUTE, "Bu sualı mütəxəssisimizə yönləndirdim, qısa zamanda sizə yazacaqlar.", AI],
    ["customer", 4 * MINUTE, "Yaxşı, gözləyirəm. Cavabdan sonra lokasiyanı göndərəcəm."],
  ]),
  thread("belviamed", 202, "Günel", 6, { waiting: true, botPaused: true }, [
    ["bot", 20 * MINUTE, "Salam, Günel xanım! BelviaMed-dən sifarişiniz qəbul olundu: Təzyiqölçən × 1, 89.00 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 15 * MINUTE, "", { file: true }],
    ["bot", 15 * MINUTE, "Səsli mesajınızı əməkdaşımıza yönləndirdim, tezliklə cavab verəcəklər.", AI],
  ]),
  thread("sibotes", 102, "Rəşad", 2, { waiting: true, botPaused: true }, [
    ["bot", 35 * MINUTE, "Salam, Rəşad bəy! Sibotes-dən sifarişiniz qəbul olundu: Saç serumu × 2, 59.80 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 30 * MINUTE, "Bağışlayın, sifarişi ləğv etmək istəyirəm, səhvən iki ədəd seçmişəm."],
    ["bot", 30 * MINUTE, "Ləğv istəyinizi qeyd etdim. Əməkdaşımız sizinlə əlaqə saxlayacaq.", AI],
  ]),
  thread("sibotes", 103, "Nigar", 3, {}, [
    ["bot", 80 * MINUTE, "Salam, Nigar xanım! Sibotes-dən sifarişiniz qəbul olundu: Kollagen krem × 1, Gecə maskası × 1, 72.00 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 74 * MINUTE, "Salam, çatdırılma neçə günə olur?"],
    ["bot", 74 * MINUTE, "Bakı daxilində 1-2 iş günü ərzində çatdırırıq. Lokasiyanızı göndərən kimi sifarişi təsdiqləyəcəyəm.", AI],
    ["customer", 72 * MINUTE, "Lokasiyanı göndərdim."],
    ["bot", 72 * MINUTE, "Təşəkkür edirik! Lokasiyanız qeydə alındı, sifarişiniz təsdiqləndi. Kuryer yola çıxanda sizə yazacağıq."],
    ["customer", 70 * MINUTE, "Çox sağ olun."],
  ]),
  thread("sibotes", 105, "Elvin", 5, { botPaused: true }, [
    ["bot", 3 * HOUR, "Salam, Elvin bəy! Sibotes-dən sifarişiniz qəbul olundu: Kollagen krem × 2, 98.00 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 170 * MINUTE, "Lokasiya göndərə bilmirəm, ünvanı yazım?"],
    ["human", 160 * MINUTE, "Salam, Elvin bəy. Bəli, ünvanı yazın, sifarişi özümüz təsdiqləyəcəyik."],
    ["customer", 155 * MINUTE, "Yasamal, Şərifzadə küçəsi 12, mənzil 4."],
    ["human", 150 * MINUTE, "Qəbul olundu, təşəkkürlər. Sabah gün ərzində çatdırılacaq."],
  ]),
  thread("belviamed", 203, null, 0, { channel: "instagram", phone: null, waiting: true, botPaused: true }, [
    ["customer", 6 * HOUR, "Salam, masaj cihazının zəmanəti var?"],
    ["bot", 6 * HOUR, "Salam! Bu sualı əməkdaşımıza yönləndirdim, tezliklə cavab verəcəklər.", AI],
  ]),
  thread("belviamed", 201, "Leyla", 4, { optedOut: true, canReply: false }, [
    ["bot", 50 * HOUR, "Salam, Leyla xanım! BelviaMed-dən sifarişiniz qəbul olundu: Diz bandajı × 1, 35.00 AZN. Çatdırılma üçün zəhmət olmasa lokasiyanızı göndərin."],
    ["customer", 49 * HOUR, "Xahiş edirəm mənə bir də mesaj göndərməyin, zəng edin."],
    ["bot", 49 * HOUR, "Baş üstə. Sizə daha sifariş mesajı göndərilməyəcək.", AI],
  ]),
];

const findThread = (store: string, id: string) => threads.find((item) => item.chat.store === store && String(item.chat.id) === id);
const matches = (query: string, ...fields: (string | null)[]) => {
  const wanted = query.trim().toLocaleLowerCase("az");
  return !wanted || fields.some((field) => field?.toLocaleLowerCase("az").includes(wanted));
};

function overview(): Overview {
  const today = dayOf(now());
  return {
    demo: true,
    company: "Mithra",
    number: "994500000000",
    stores: stores.map(({ botReplies, ...store }) => {
      const mine = orders.filter((item) => item.store === store.key);
      const count = (status: OrderStatus, at: (item: Order) => string) => mine.filter((item) => item.status === status && dayOf(at(item)) === today).length;
      return {
        ...store,
        today: {
          orders: mine.filter((item) => dayOf(item.at) === today).length,
          confirmed: count("confirmed", (item) => item.locatedAt ?? item.at),
          cancelRequests: count("cancel-requested", (item) => item.at),
          undelivered: count("undelivered", (item) => item.at),
          botReplies,
        },
        waiting: threads.filter((item) => item.chat.store === store.key && item.chat.waiting).length,
      };
    }),
  };
}

function orderList(asked: URLSearchParams): OrderList {
  const store = asked.get("store");
  const found = orders.filter((item) => (!store || item.store === store) && matches(asked.get("q") ?? "", item.name, item.customer, item.phone)).sort((a, b) => b.at.localeCompare(a.at));
  const counts = { awaiting: 0, confirmed: 0, "cancel-requested": 0, queued: 0, undelivered: 0, "not-sent": 0, cancelled: 0, shipped: 0 };
  for (const item of found) counts[item.status]++;
  const status = asked.get("status");
  const before = asked.get("before");
  const wanted = found.filter((item) => (!status || item.status === status) && (!before || item.at < before));
  const limit = Number(asked.get("limit")) || 50;
  return { orders: wanted.slice(0, limit), more: wanted.length > limit, counts };
}

function chatList(asked: URLSearchParams): ChatList {
  const store = asked.get("store");
  const chats = threads
    .map((item) => item.chat)
    .filter((chat) => (!store || chat.store === store) && (asked.get("filter") !== "waiting" || chat.waiting) && matches(asked.get("q") ?? "", chat.name, chat.phone))
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  return { chats };
}

function read(path: string, asked: URLSearchParams): Answer {
  if (path === "overview") return [200, overview()];
  if (path === "orders") return [200, orderList(asked)];
  if (path === "chats") return [200, chatList(asked)];
  const [, store, id] = path.split("/");
  const found = findThread(store, id);
  if (!found) return no(409, "gone", "Bu söhbət artıq yoxdur.");
  const details: ChatDetails = { chat: found.chat, messages: found.messages.slice(-200), orders: orders.filter((item) => item.store === store && item.chatId === found.chat.id) };
  return [200, details];
}

function changePower(body: Record<string, unknown>): Answer {
  const action = body.action;
  if (action !== "on" && action !== "off" && action !== "today" && action !== "hours") return no(400, "bad-request", "Əməliyyat tanınmadı.");
  const hours = String(body.hours ?? "");
  if (action === "hours" && (!HOURS.test(hours) || hours.slice(0, 5) === hours.slice(6))) return no(409, "bad-hours", "Saatları oxumaq olmadı. 09:00-18:00 kimi yazın.");
  const changed = stores.filter((store) => body.store === undefined || store.key === body.store);
  if (!changed.length) return no(409, "gone", "Bu mağaza artıq yoxdur.");
  for (const store of changed) store.power = power(action, hours);
  return OK;
}

function changeOrder(store: string, id: string, action: string): Answer {
  const found = orders.find((item) => item.store === store && item.id === id);
  if (!found) return no(409, "gone", "Bu sifariş artıq yoxdur.");
  if (action === "confirm") {
    if (!found.canConfirm) return no(409, "not-allowed", "Bu sifariş artıq təsdiqlənib və ya bağlanıb.");
    Object.assign(found, { status: "confirmed", locatedAt: now(), canConfirm: false, canResend: false });
  } else {
    if (!found.canResend) return no(409, "not-allowed", "Bu sifarişə mesaj yenidən göndərilə bilməz.");
    Object.assign(found, { status: "queued", canResend: false });
  }
  return OK;
}

function changeChat(store: string, id: string, action: string, body: Record<string, unknown>): Answer {
  const found = findThread(store, id);
  if (!found) return no(409, "gone", "Bu söhbət artıq yoxdur.");
  const { chat, messages } = found;
  if (action === "release") Object.assign(chat, { botPaused: false, waiting: false });
  if (action === "opt-out") {
    if (typeof body.on !== "boolean") return no(400, "bad-request", "Dəyər düzgün deyil.");
    chat.optedOut = body.on;
  }
  if (action === "reply") {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 4000) return no(400, "bad-request", "Mesaj 1-4000 simvol olmalıdır.");
    if (typeof body.key !== "string" || !KEY.test(body.key)) return no(400, "bad-request", "Mesajın açarı düzgün deyil.");
    if (sentKeys.has(body.key)) return OK;
    if (chat.channel !== "whatsapp") return no(409, "not-whatsapp", "Bu söhbət Instagram-dadır. Buradan yalnız WhatsApp söhbətlərinə yazmaq olur.");
    if (!chat.canReply) return no(409, "window-closed", "Müştərinin son mesajından 24 saatdan çox keçib. WhatsApp sərbəst mətnə icazə vermir.");
    sentKeys.add(body.key);
    const at = now();
    messages.push({ id: nextMessage++, author: "human", ai: false, text, at, file: false });
    Object.assign(chat, { lastAt: at, lastText: text, lastAuthor: "human", waiting: false, botPaused: true });
  }
  return OK;
}

function change(path: string, body: Record<string, unknown>): Answer {
  if (path === "login") {
    if (typeof body.password !== "string" || !body.password) return no(401, "wrong-password", "Parol yanlışdır.");
    return [200, { token: `${Date.now() + 12 * HOUR}.demo`, expiresAt: new Date(Date.now() + 12 * HOUR).toISOString() }];
  }
  if (path === "power") return changePower(body);
  const [kind, store, id, action] = path.split("/");
  return kind === "orders" ? changeOrder(store, id, action) : changeChat(store, id, action, body);
}

/** Answers a call the way the bot would. The bridge has already checked the address, the token and the question. */
export async function demoBot(url: string, init: RequestInit): Promise<Response> {
  const { pathname, searchParams } = new URL(url);
  const path = pathname.replace(/^\/api\/v1\//, "");
  const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : {};
  const [status, json] = init.method === "GET" ? read(path, searchParams) : change(path, body as Record<string, unknown>);
  return new Response(JSON.stringify(json), { status, headers: { "content-type": "application/json" } });
}
