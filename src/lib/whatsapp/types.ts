/**
 * What the WhatsApp order bot's `/api/v1` answers with. Times are ISO strings; texts in `error`,
 * `title`, `text` and the messages themselves are Azerbaijani and are shown as they come.
 *
 * Reading:  GET overview · GET orders?store=&status=&q=&before=&limit= · GET chats?store=&filter=&q= · GET chats/{store}/{id}
 * Changing: POST power · POST orders/{store}/{id}/confirm · POST orders/{store}/{id}/resend
 *           POST chats/{store}/{id}/reply · POST chats/{store}/{id}/release · POST chats/{store}/{id}/opt-out
 * Every change answers `{ ok: true }` or `{ code, error }`. A refusal is a 409 (gone, not-allowed, not-tagged,
 * window-closed, not-delivered, not-whatsapp, bad-hours), bad input a 400 `bad-request`, a failure of the bot
 * a 500 `failed`. Only a 404 means that the bot does not have this API yet.
 *
 * `reply` takes `{ text, key }`: `key` (8 to 64 of A-Z a-z 0-9 _ -) is made here once per written message.
 * The bot sends a key only once, so trying again after a timeout can never reach the customer twice.
 * A page of orders never ends between two orders of the same moment, so it can hold a few more than `limit`.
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
};
/** `number` is the WhatsApp number the customers are written from, digits only. */
export type Overview = {
  company: string | null;
  number: string | null;
  stores: StoreStatus[];
  /** Only the built-in example says this: nothing on the screen is real then. The bot never sends it. */
  demo?: true;
};

/**
 * awaiting: the order message was delivered, the customer has not sent a location yet.
 * queued: the message is about to be sent. undelivered: WhatsApp could not deliver it.
 * not-sent: the bot did not write on purpose (test mode, staff-made order, customer opted out).
 */
export type OrderStatus = "awaiting" | "confirmed" | "cancel-requested" | "queued" | "undelivered" | "not-sent" | "cancelled" | "shipped";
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
};
export type OrderList = { orders: Order[]; more: boolean; counts: Record<OrderStatus, number> };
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
/** `file`: the customer sent a photo, voice message or document; the file itself is in Telegram. */
export type ChatMessage = { id: number; author: Author; ai: boolean; text: string; at: string; file: boolean };
export type ChatDetails = { chat: Chat; messages: ChatMessage[]; orders: Order[] };
