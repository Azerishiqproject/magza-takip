/**
 * What the WhatsApp order bot's `/api/v1` answers with. Times are ISO strings; texts in `error`,
 * `title`, `text`, `note` and the messages themselves are Azerbaijani and are shown as they come.
 *
 * Reading:  GET overview · GET orders?store=&status=&q=&before=&limit= · GET orders/export?store=&status=&q=
 *           GET chats?store=&filter=&q= · GET chats/{store}/{id}
 * Changing: POST power · POST orders/{store}/{id}/confirm · /resend · /ship · /deliver · /return · /undo
 *           POST orders/bulk
 *           POST chats/{store}/{id}/reply · POST chats/{store}/{id}/release · POST chats/{store}/{id}/opt-out
 * Every change answers `{ ok: true }` or `{ code, error }`. A refusal is a 409 (gone, not-allowed, not-tagged,
 * window-closed, not-delivered, not-whatsapp, bad-hours), bad input a 400 `bad-request`, a failure of the bot
 * a 500 `failed`. Only a 404 means that the bot does not have this API yet.
 *
 * `reply` takes `{ text, key }`: `key` (8 to 64 of A-Z a-z 0-9 _ -) is made here once per written message.
 * The bot sends a key only once, so trying again after a timeout can never reach the customer twice.
 * A page of orders never ends between two orders of the same moment, so it can hold a few more than `limit`.
 *
 * An order moves through stages: confirmed, then `ship` hands it to the courier, then `deliver` or `return`
 * closes it. `undo` steps back one stage (delivered or returned to shipped, shipped to confirmed).
 * `orders/bulk` takes `{ action, orders: [{ store, id }] }` with 1 to 100 orders and answers 200 with one
 * result per order, also when some of them were refused. `orders/export` takes the filters of `orders`
 * without `before` and `limit` and answers with every matching order, newest first, at most 2000.
 * An older bot knows none of this: every field marked optional below may be missing in its answers.
 */
export type PowerMode = "on" | "off" | "auto";
export type StoreStatus = {
  key: string;
  name: string;
  /** In test mode the bot writes only to the numbers on its test list. */
  mode: "test" | "live";
  /** `text` is the bot's own sentence about the switch. `hours` is "09:00–18:00" when it runs on a schedule. */
  power: { on: boolean; mode: PowerMode; hours: string | null; offToday: boolean; text: string };
  connections: { whatsapp: boolean; shopify: boolean; ai: boolean };
  today: { orders: number; confirmed: number; cancelRequests: number; undelivered: number; botReplies: number };
  /** Customers waiting for a person to answer. */
  waiting: number;
  problems: { key: string; title: string; text: string; since: string }[];
  /** How many orders are in each state right now, whenever they were placed. */
  pipeline?: Pipeline;
  /** What the bot spent for this store today and this month. */
  spend?: Spend;
};
/**
 * Money is in US dollars. `messages` are the paid template messages (order and courier messages).
 * An amount is null when the bot has no price to count with; the counts are true either way.
 * `exact` is false while part of the WhatsApp amount is an estimate, until the messages are delivered.
 */
export type SpendPart = {
  whatsapp: { messages: number; amount: number | null; exact: boolean };
  ai: { replies: number; inputTokens: number; cachedTokens: number; outputTokens: number; amount: number | null };
  total: number | null;
};
export type Spend = { today: SpendPart; month: SpendPart };
/** One budget for all stores together. `monthly` is null when none is set, `spent` when an amount is unknown. */
export type Budget = { currency: string; monthly: number | null; spent: number | null };
/** `confirmed` waits to be handed to the courier. `toCall` are the orders somebody should phone about. */
export type Pipeline = { awaiting: number; confirmed: number; shipped: number; toCall: number };
/** `number` is the WhatsApp number the customers are written from, digits only. */
export type Overview = {
  company: string | null;
  number: string | null;
  stores: StoreStatus[];
  budget?: Budget;
  /** Only the built-in example says this: nothing on the screen is real then. The bot never sends it. */
  demo?: true;
};

/**
 * awaiting: the order message was delivered, the customer has not sent a location yet.
 * queued: the message is about to be sent. undelivered: WhatsApp could not deliver it.
 * not-sent: the bot did not write on purpose (test mode, staff-made order, customer opted out).
 * shipped: handed to the courier. delivered: the customer has it. returned: the customer did not
 * take the parcel at the door.
 */
export type OrderStatus = "awaiting" | "confirmed" | "cancel-requested" | "queued" | "undelivered" | "not-sent" | "cancelled" | "shipped" | "delivered" | "returned";
/** "to-call" is not a status of its own: the orders that need a phone call (awaiting for over 3 hours, or undelivered). */
export type OrderFilterStatus = OrderStatus | "to-call";
export type OrderAction = "confirm" | "resend" | "ship" | "deliver" | "return" | "undo";
/** The same phone number's other orders over all stores, not counting the order they stand on. */
export type OrderHistory = { orders: number; delivered: number; returned: number };
export type Order = {
  store: string;
  storeName: string;
  id: string;
  /** "#1023" */
  name: string;
  customer: string | null;
  /** Digits only, with the country code. */
  phone: string | null;
  items: string;
  /** "79.90 AZN" */
  total: string;
  at: string;
  status: OrderStatus;
  /** A Google Maps link to where the customer wants the delivery. */
  location: string | null;
  locatedAt: string | null;
  tracking: string | null;
  /** The customer's chat, when there is one. */
  chatId: number | null;
  /** The order in Shopify admin. */
  adminUrl: string | null;
  canConfirm: boolean;
  canResend: boolean;
  /** The bot's own sentence about why the order message did not go, or what went wrong last. */
  note?: string | null;
  /** What the customer asked for about this order in the chat (a delivery hour, a size, a colour), written down by the bot. A bot older than this page sends none. */
  wish?: string | null;
  /** The message arrived over 3 hours ago and no location came: somebody should call the customer. */
  stale?: boolean;
  /** null when the order has no phone number. */
  history?: OrderHistory | null;
  /** What the bot takes for this order right now. An older bot says only `canConfirm` and `canResend`. */
  actions?: string[];
  /** When the order was handed to the courier, delivered or returned. */
  stageAt?: string | null;
};
/** The counts describe the whole filter, whatever status is chosen. A key that is missing counts as 0. */
export type OrderCounts = Partial<Record<OrderFilterStatus, number>>;
export type OrderList = { orders: Order[]; more: boolean; counts: OrderCounts };
/** `truncated`: there were more orders than the bot hands out at once. */
export type OrderExport = { orders: Order[]; truncated: boolean };
export type OrderRef = { store: string; id: string };
export type BulkAction = "confirm" | "ship" | "deliver" | "return";
export type BulkChange = { action: BulkAction; orders: OrderRef[] };
export type BulkResult = OrderRef & { ok: boolean; code?: string; error?: string };
export type BulkAnswer = { ok: true; results: BulkResult[] };
/** `POST power`: without `store` it applies to every store. `hours` like "09:00-18:00" goes with action "hours". */
export type PowerChange = { store?: string; action: "on" | "off" | "today" | "hours"; hours?: string };

export type Author = "customer" | "bot" | "human";
export type Chat = {
  store: string;
  storeName: string;
  id: number;
  channel: "whatsapp" | "instagram";
  name: string | null;
  phone: string | null;
  lastAt: string | null;
  lastText: string;
  lastAuthor: Author | null;
  /** The customer is waiting for a person. */
  waiting: boolean;
  /** The bot stays silent in this chat because a person took it over. */
  botPaused: boolean;
  /** The customer asked for no order messages. */
  optedOut: boolean;
  /** WhatsApp lets a free-form reply through only within 24 hours of the customer's last message. */
  canReply: boolean;
};
export type ChatList = { chats: Chat[] };
export type FileType = "audio" | "image" | "video" | "document";
/**
 * `file`: the customer sent a photo, voice message or document. `fileType` says which; a voice
 * message and a photo open in the chat, the rest is only in Telegram. A bot that is older than
 * this page does not send `fileType`.
 */
export type ChatMessage = { id: number; author: Author; ai: boolean; text: string; at: string; file: boolean; fileType?: FileType | null };
/** A customer's file as the bot sends it: `data` is the file in base64. */
export type ChatFile = { type: FileType; mime: string; data: string };
export type ChatDetails = { chat: Chat; messages: ChatMessage[]; orders: Order[] };
