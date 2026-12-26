import { bridge, webOrigin, type Env } from "../bridge";

/**
 * The server side of the WhatsApp orders page. The browser talks only to Mithra; this passes the
 * allowed calls on to the order bot's API with the token it was given at sign-in. The token stays in
 * an HttpOnly cookie, so no script can read it, and Mithra itself stores no customer, order or chat.
 */
export const SESSION_COOKIE = "mithra_wa";
export const API_PATH = "/api/whatsapp";
const PRODUCTION_URL = "https://shopify-wp-helper.onrender.com";

const STORE = "[a-z][a-z0-9_]*";
/** `chats/{store}/{chat}/files/{message}`: a voice message or photo of the customer, which the bot answers as JSON like everything else. */
const READABLE = new RegExp(`^(overview|orders|orders/export|chats|chats/${STORE}/\\d+(/files/\\d+)?)$`);
const CALLABLE = new RegExp(`^(power|orders/bulk|orders/${STORE}/\\d+/(confirm|resend|ship|deliver|return|undo)|chats/${STORE}/\\d+/(reply|release|opt-out))$`);

/** "to-call" is the bot's name for the orders that need a phone call. */
const STATUSES = ["awaiting", "confirmed", "cancel-requested", "queued", "undelivered", "not-sent", "cancelled", "shipped", "delivered", "returned", "to-call"];
const isStatus = (value: string) => STATUSES.includes(value);
const isStore = (value: string) => new RegExp(`^${STORE}$`).test(value);
const isSearch = (value: string) => value.length <= 100;
const isTime = (value: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(value) && !Number.isNaN(Date.parse(value));
const isLimit = (value: string) => /^[1-9]\d{0,2}$/.test(value) && Number(value) <= 100;

/** What each list may be asked with. A read of anything else takes no question at all. */
const QUESTIONS: Record<string, Record<string, (value: string) => boolean>> = {
  orders: { store: isStore, status: isStatus, q: isSearch, before: isTime, limit: isLimit },
  // An export is the whole filter at once: it has no pages to ask for.
  "orders/export": { store: isStore, status: isStatus, q: isSearch },
  chats: { store: isStore, filter: (value) => value === "waiting" || value === "all", q: isSearch },
};

/** The query to pass on to the bot: only known names, each once, each with a value the bot expects. */
export function botQuery(path: string, asked: URLSearchParams): string | null {
  const known = Object.hasOwn(QUESTIONS, path) ? QUESTIONS[path] : {};
  const passed = new URLSearchParams();
  for (const [name, value] of asked) {
    if (!Object.hasOwn(known, name) || passed.has(name)) return null;
    if (value === "") continue;
    if (!known[name](value)) return null;
    passed.set(name, value);
  }
  return passed.toString();
}

/**
 * Only the deployed app reaches the live bot by itself. Anywhere else the address must be given, so
 * a test on a developer's machine can never write to real customers by accident.
 */
export const botUrl = (env: Env): string | null => webOrigin(env.WHATSAPP_BOT_URL?.trim() || (env.VERCEL ? PRODUCTION_URL : ""));

/** The built-in example answers only where it was asked for, and never in the deployed app. */
export const demoOn = (env: Env): boolean => env.WHATSAPP_DEMO === "true" && !env.VERCEL;

export const handle = bridge({
  cookie: SESSION_COOKIE,
  path: API_PATH,
  readable: READABLE,
  callable: CALLABLE,
  address: botUrl,
  query: botQuery,
  standIn: async (env) => (demoOn(env) ? (await import("./demo")).demoBot : null),
  sleeps: true,
});
