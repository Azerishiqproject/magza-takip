import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test, { afterEach } from "node:test";
import ts from "typescript";

/** Loads the section's TypeScript as it is. Every loader has modules of its own, so a new one starts with an untouched demo bot and no drafts. */
function loader() {
  const cache = new Map();
  return function load(file, from = resolve("src/lib/whatsapp")) {
    const path = resolve(from, file);
    if (cache.has(path)) return cache.get(path).exports;
    const loaded = { exports: {} };
    cache.set(path, loaded);
    const source = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function("require", "module", "exports", source)((id) => load(`${id}.ts`, dirname(path)), loaded, loaded.exports);
    return loaded.exports;
  };
}
const load = loader();
const { handle, botUrl, botQuery, demoOn, SESSION_COOKIE, API_PATH } = load("proxy.ts");
const { MESSAGES } = load("messages.ts");
const { t } = load("text.ts");
const { applyLanguage } = load("../i18n.ts");
const client = load("client.ts");
const drafts = load("drafts.ts");
const format = load("format.ts");
const actions = load("actions.ts");
const csv = load("csv.ts");
const stores = load("stores.ts");
const files = load("files.ts");

const ENV = { WHATSAPP_BOT_URL: "https://bot.test" };
const TOKEN = "1799999999999.abc_DEF-1";
const SITE = "https://mithra.test";
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Plays the bot and keeps every call it receives. */
function bot(answer = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, ...init, body: init.body && JSON.parse(init.body) });
    if (answer instanceof Error) throw answer;
    const { status = 200, json, text, type = "application/json" } = answer;
    return new Response(text ?? JSON.stringify(json ?? {}), { status, headers: { "content-type": type } });
  };
  return calls;
}
const page = (site = SITE) => ({ host: new URL(site).host, origin: site, "sec-fetch-site": "same-origin", "content-type": "application/json" });
/** A call of the browser to the bridge. `raw` is a body sent as it is. */
function call(method, path, { headers = {}, body, raw, cookie = `${SESSION_COOKIE}=${TOKEN}`, env = ENV, site = SITE, run = handle } = {}) {
  const reads = method === "GET";
  return run(new Request(`${site}${API_PATH}/${path}`, {
    method,
    headers: { ...(reads ? { host: new URL(site).host } : page(site)), ...(cookie ? { cookie } : {}), ...headers },
    ...(reads ? {} : { body: raw ?? JSON.stringify(body ?? {}) }),
  }), env);
}
const codeOf = async (response) => (await response.json()).code;
const inLanguage = (language, job) => {
  globalThis.window = {};
  try {
    applyLanguage(language);
    return job();
  } finally {
    applyLanguage("tr");
    delete globalThis.window;
  }
};

// ---------------------------------------------------------------------------------------------
// Where the bot is, and when the built-in example answers instead
// ---------------------------------------------------------------------------------------------

test("without an address the bot is not linked anywhere but in the deployed app", () => {
  assert.equal(botUrl({}), null);
  assert.equal(botUrl({ WHATSAPP_BOT_URL: "  " }), null);
  assert.equal(botUrl({ VERCEL: "1" }), "https://shopify-wp-helper.onrender.com");
});

test("a given address wins over the live one, and only its origin is used", () => {
  assert.equal(botUrl({ VERCEL: "1", WHATSAPP_BOT_URL: "http://127.0.0.1:3000/panel?x=1" }), "http://127.0.0.1:3000");
  assert.equal(botUrl({ WHATSAPP_BOT_URL: " https://bot.test/ " }), "https://bot.test");
});

for (const address of ["file:///etc/passwd", "javascript:alert(1)", "ftp://bot.test", "bot.test", "//bot.test", "data:text/plain,x"]) {
  test(`an address that is not a web address links nothing: ${address}`, () => {
    assert.equal(botUrl({ WHATSAPP_BOT_URL: address }), null);
  });
}

test("the example bot answers only when it is asked for, and never in the deployed app", () => {
  assert.equal(demoOn({ WHATSAPP_DEMO: "true" }), true);
  for (const env of [{}, { WHATSAPP_DEMO: "" }, { WHATSAPP_DEMO: "1" }, { WHATSAPP_DEMO: "TRUE" }, { WHATSAPP_DEMO: "false" }, { WHATSAPP_DEMO: "true", VERCEL: "1" }, { WHATSAPP_DEMO: "true", VERCEL: "true" }]) {
    assert.equal(demoOn(env), false, JSON.stringify(env));
  }
});

test("in the deployed app a demo setting changes nothing: the live bot is asked", async () => {
  const calls = bot({ json: { company: "Mithra", number: null, stores: [] } });
  const response = await call("GET", "overview", { env: { WHATSAPP_DEMO: "true", VERCEL: "1" } });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://shopify-wp-helper.onrender.com/api/v1/overview");
});

test("with the example bot on, nothing leaves the machine even when an address is given", async () => {
  const calls = bot({});
  const response = await call("GET", "overview", { env: { WHATSAPP_DEMO: "true", WHATSAPP_BOT_URL: "https://bot.test" } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).stores.length, 3);
  assert.equal(calls.length, 0);
});

test("a Mithra that is not linked to a bot says so and asks nobody", async () => {
  const calls = bot({});
  for (const env of [{}, { WHATSAPP_BOT_URL: "not an address" }, { WHATSAPP_DEMO: "false" }]) {
    const response = await call("GET", "overview", { env });
    assert.deepEqual([response.status, await codeOf(response)], [503, "not-linked"]);
    assert.equal((await call("POST", "session", { body: { password: "p" }, cookie: "", env })).status, 503);
  }
  assert.equal(calls.length, 0);
});

// ---------------------------------------------------------------------------------------------
// Signing in and out
// ---------------------------------------------------------------------------------------------

const signIn = (answer, options = {}) => {
  const calls = bot(answer);
  return call("POST", "session", { body: { password: "panel-pass" }, cookie: "", ...options }).then((response) => ({ response, calls, cookie: response.headers.get("set-cookie") }));
};
const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();

test("signing in asks the bot's login with the password and nothing else", async () => {
  const { response, calls } = await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://bot.test/api/v1/login");
  assert.equal(calls[0].method, "POST");
  assert.deepEqual(calls[0].body, { password: "panel-pass" });
  assert.deepEqual(calls[0].headers, { "content-type": "application/json" });
});

test("the answer to a sign-in holds neither the token nor the bot's address", async () => {
  const { response } = await signIn({ json: { token: TOKEN, expiresAt: inAnHour(), url: "https://bot.test" } });
  const text = await response.text();
  assert.equal(text, JSON.stringify({ ok: true }));
  assert.ok(!text.includes(TOKEN) && !text.includes("bot.test"));
});

test("the token goes into a cookie under the section's own name and path", async () => {
  const { cookie } = await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } });
  assert.ok(cookie.startsWith(`mithra_wa=${TOKEN}; `), cookie);
  assert.match(cookie, /; Path=\/api\/whatsapp(;|$)/);
});

test("scripts cannot read the cookie", async () => {
  assert.match((await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } })).cookie, /; HttpOnly(;|$)/);
});

test("other sites cannot make the browser send the cookie", async () => {
  assert.match((await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } })).cookie, /; SameSite=Strict(;|$)/);
});

test("over https the cookie is sent only over https", async () => {
  assert.match((await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } })).cookie, /; Secure$/);
});

test("on a developer's machine over http the cookie still works", async () => {
  const { response, cookie } = await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } }, { site: "http://localhost:3210" });
  assert.equal(response.status, 200);
  assert.ok(!cookie.includes("Secure"), cookie);
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
});

test("the cookie lives as long as the bot says the token does", async () => {
  const { cookie } = await signIn({ json: { token: TOKEN, expiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString() } });
  assert.match(cookie, /; Max-Age=43(199|200)(;|$)/);
});

for (const [name, expiresAt] of [["none", undefined], ["an unreadable one", "soon"], ["one in the past", "2020-01-01T00:00:00Z"], ["a number", 5]]) {
  test(`a sign-in answer with ${name} as its end gives a cookie for an hour`, async () => {
    const { cookie } = await signIn({ json: { token: TOKEN, expiresAt } });
    assert.match(cookie, /; Max-Age=3600(;|$)/);
  });
}

for (const [status, code] of [[401, "wrong-password"], [429, "rate-limited"], [503, "not-configured"], [400, "bad-request"], [500, "failed"]]) {
  test(`a sign-in the bot refuses with ${status} ${code} sets no cookie and says why`, async () => {
    const { response, cookie } = await signIn({ status, json: { code, error: "Bot belə dedi." } });
    assert.equal(response.status, status);
    assert.equal(cookie, null);
    assert.deepEqual(await response.json(), { code, error: "Bot belə dedi." });
  });
}

test("a sign-in answer without a token is not a sign-in", async () => {
  const { response, cookie } = await signIn({ json: { ok: true } });
  assert.equal(response.status, 502);
  assert.equal(cookie, null);
});

for (const token of ["abc", "1.2; Domain=evil.test", "1.a b", "1.", ".abc", "1.ab\r\nSet-Cookie: x=1", ""]) {
  test(`a token of another shape never becomes a cookie: ${JSON.stringify(token)}`, async () => {
    const { response, cookie } = await signIn({ json: { token, expiresAt: inAnHour() } });
    assert.equal(response.status, 502);
    assert.equal(cookie, null);
  });
}

test("signing in again works with an old cookie in place, and the old token is not sent along", async () => {
  const { response, calls } = await signIn({ json: { token: TOKEN, expiresAt: inAnHour() } }, { cookie: "mithra_wa=1700000000000.old" });
  assert.equal(response.status, 200);
  assert.equal(calls[0].headers.authorization, undefined);
});

test("locking forgets the token without asking the bot", async () => {
  const calls = bot({});
  for (const cookie of [`mithra_wa=${TOKEN}`, ""]) {
    const response = await call("DELETE", "session", { cookie });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.match(response.headers.get("set-cookie"), /^mithra_wa=; Path=\/api\/whatsapp; HttpOnly; SameSite=Strict; Max-Age=0/);
  }
  assert.equal(calls.length, 0);
});

test("the session address answers nothing to a read", async () => {
  const calls = bot({});
  assert.equal((await call("GET", "session")).status, 404);
  assert.equal(calls.length, 0);
});

// ---------------------------------------------------------------------------------------------
// The token
// ---------------------------------------------------------------------------------------------

for (const cookie of ["", "mithra_wa=", "mithra_wa=abc", "mithra_wa=1.a b", `mithra_wa="${TOKEN}"`, `mithra_bp=${TOKEN}`, `xmithra_wa=${TOKEN}`, `MITHRA_WA=${TOKEN}`, "other=1"]) {
  test(`nothing is asked of the bot without a token of the right shape: ${JSON.stringify(cookie)}`, async () => {
    const calls = bot({});
    for (const [method, path] of [["GET", "overview"], ["GET", "orders"], ["GET", "orders/export"], ["GET", "chats/sibotes/1"], ["POST", "power"], ["POST", "orders/bulk"], ["POST", "orders/sibotes/1/ship"], ["POST", "chats/sibotes/1/reply"]]) {
      const response = await call(method, path, { cookie });
      assert.deepEqual([response.status, await codeOf(response)], [401, "unauthorized"], `${method} ${path}`);
    }
    assert.equal(calls.length, 0);
  });
}

test("the token is found among the browser's other cookies", async () => {
  const calls = bot({ json: { chats: [] } });
  assert.equal((await call("GET", "chats", { cookie: `theme=dark; mithra_bp=1.other; mithra_wa=${TOKEN}; lang=az` })).status, 200);
  assert.equal(calls[0].headers.authorization, `Bearer ${TOKEN}`);
});

test("a token the bot no longer takes is forgotten, so the page asks for the password again", async () => {
  bot({ status: 401, json: { code: "unauthorized", error: "Sessiya bitib." } });
  for (const [method, path] of [["GET", "overview"], ["POST", "power"]]) {
    const response = await call(method, path);
    assert.equal(response.status, 401);
    assert.match(response.headers.get("set-cookie"), /^mithra_wa=; .*Max-Age=0/);
    assert.equal(await codeOf(response), "unauthorized");
  }
});

// ---------------------------------------------------------------------------------------------
// What may be read and called
// ---------------------------------------------------------------------------------------------

for (const path of ["overview", "orders", "orders/export", "chats", "chats/sibotes/101", "chats/belvia_med2/7", "chats/s/0", "chats/sibotes/101/files/7", "chats/belvia_med2/7/files/0"]) {
  test(`reads ${path} from the bot`, async () => {
    const calls = bot({ json: { seen: path } });
    const response = await call("GET", path);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { seen: path });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://bot.test/api/v1/${path}`);
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].body, undefined);
  });
}

for (const path of [
  "power", "orders/sibotes/5001048/confirm", "orders/sibotes/5001048/resend", "orders/sibotes/5001046/ship", "orders/sibotes/5001042/deliver", "orders/belvia_med2/7/return",
  "orders/s/0/undo", "orders/bulk", "chats/sibotes/101/reply", "chats/sibotes/101/release", "chats/belvia_med2/7/opt-out",
]) {
  test(`passes the change ${path} on to the bot`, async () => {
    const calls = bot({ json: { ok: true } });
    const response = await call("POST", path, { body: { sent: path } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://bot.test/api/v1/${path}`);
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, { sent: path });
  });
}

const UNREADABLE = [
  "", "session", "login", "power", "setup", "stores", "v1/overview", "api/v1/overview", "overview/", "overview/x", "overview.json", "Overview",
  "orders/", "orders/sibotes", "orders/sibotes/1", "orders/sibotes/1/confirm", "chats/", "chats/sibotes", "chats/sibotes/", "chats/sibotes/abc",
  "chats/sibotes/1/", "chats/sibotes/1/reply", "chats/sibotes/1.5", "chats/sibotes/-1", "chats/sibotes/1e3", "chats/sibotes/١", "chats//1",
  "chats/Sibotes/1", "chats/SIBOTES/1", "chats/1store/1", "chats/si-botes/1", "chats/si.botes/1", "chats/_sibotes/1", "chats/sibotes%2F1",
  "chats/sibotes/1%2Freply", "chats%2Fsibotes%2F1", "chats/sibotes/%31", "chats/sibotes/1/../../overview", "../whatsapp-admin/overview",
  "%2e%2e/overview", "chats/sibotes/1/..%2F..%2Foverview", "chats/sibotes/1%00", "chats/sibotes/1%0a", "chats/sibotes/1;x=1",
  // A customer's file is one message of one chat, by its number, and nothing under or beside it.
  "chats/sibotes/1/files", "chats/sibotes/1/files/", "chats/sibotes/1/files/abc", "chats/sibotes/1/files/1/", "chats/sibotes/1/files/1/x", "chats/sibotes/1/file/1",
  "chats/sibotes/1/Files/1", "chats/sibotes/1/files/1.ogg", "chats/sibotes/1/files/-1", "chats/sibotes/1/files/1e3", "chats/sibotes/1/files/1%2F..", "chats/sibotes/1/files/1/../../reply",
  "chats/sibotes/files/1", "files/1", "chats/Sibotes/1/files/1",
  // The export is one address and nothing under or beside it; what changes orders is never read.
  "orders/export/", "orders/export/sibotes", "orders/export/1", "orders/Export", "orders/EXPORT", "orders/exports", "orders/export.csv", "orders/export%2F", "orders%2Fexport",
  "orders/export/../overview", "export", "orders/bulk", "orders/sibotes/1/ship", "orders/sibotes/1/deliver", "orders/sibotes/1/return", "orders/sibotes/1/undo", "orders/to-call",
];
for (const path of UNREADABLE) {
  test(`reads nothing from the address ${JSON.stringify(path)}`, async () => {
    const calls = bot({});
    const response = await call("GET", path);
    assert.deepEqual([response.status, await codeOf(response)], [404, "not-found"]);
    assert.equal(calls.length, 0);
  });
}

const UNCALLABLE = [
  "", "overview", "orders", "chats", "login", "setup", "power/", "power/sibotes", "Power", "orders/sibotes/1", "orders/sibotes/1/cancel",
  "orders/sibotes/1/confirm/", "orders/sibotes/1/confirm/x", "orders/sibotes/abc/confirm", "orders//1/confirm", "orders/Sibotes/1/confirm",
  "orders/sibotes/1/CONFIRM", "orders/sibotes/1%2Fconfirm", "chats/sibotes/1", "chats/sibotes/1/delete", "chats/sibotes/1/reply/x",
  "chats/Sibotes/1/reply", "chats/sibotes/x/reply", "chats/sibotes/1/optout", "chats/sibotes/1/opt_out", "chats/sibotes/1%2Freply",
  "chats/sibotes/1/reply%2F..%2Frelease", "chats/sibotes/1/../../../../power", "chats/sibotes/1/reply/../delete", "session/x", "sessions",
  // A customer's file is only read: there is nothing to send to it.
  "chats/sibotes/1/files/1", "chats/sibotes/1/files/1/delete", "chats/sibotes/1/files",
  // The stages of an order have four names and no others; the bulk change is one address; the export is only read.
  "orders/sibotes/1/shipped", "orders/sibotes/1/delivered", "orders/sibotes/1/returned", "orders/sibotes/1/redo", "orders/sibotes/1/unship", "orders/sibotes/1/refund", "orders/sibotes/1/delete",
  "orders/sibotes/1/Ship", "orders/sibotes/1/SHIP", "orders/sibotes/1/Deliver", "orders/sibotes/1/RETURN", "orders/sibotes/1/Undo", "orders/sibotes/1/ship/", "orders/sibotes/1/ship/x",
  "orders/sibotes/1/undo/undo", "orders/sibotes/1/ship/deliver", "orders/Sibotes/1/ship", "orders/SIBOTES/1/deliver", "orders/si-botes/1/return", "orders/1store/1/undo", "orders//1/ship",
  "orders/sibotes/x/return", "orders/sibotes/1.5/ship", "orders/sibotes/-1/ship", "orders/sibotes//ship", "orders/sibotes/1%2Fundo", "orders/sibotes/1/ship%2F..%2Fconfirm",
  "orders/sibotes/1/ship%00", "orders/sibotes/1/ship;x=1", "orders/sibotes/ship", "orders/ship", "orders/1/ship", "orders/export", "orders/export/sibotes/1/ship",
  "orders/bulk/", "orders/bulk/x", "orders/bulk/confirm", "orders/bulk/sibotes/1", "orders/Bulk", "orders/BULK", "orders/bulks", "orders/bulk.json", "orders/sibotes/bulk",
  "orders/sibotes/1/bulk", "orders%2Fbulk", "orders/bulk%2F", "orders//bulk", "bulk", "orders/bulk/../power",
];
for (const path of UNCALLABLE) {
  test(`changes nothing at the address ${JSON.stringify(path)}`, async () => {
    const calls = bot({});
    const response = await call("POST", path, { body: { action: "off" } });
    assert.deepEqual([response.status, await codeOf(response)], [404, "not-found"]);
    assert.equal(calls.length, 0);
  });
}

for (const method of ["DELETE", "PUT", "PATCH"]) {
  test(`${method} changes nothing, also at an address that takes changes`, async () => {
    const calls = bot({});
    for (const path of ["power", "chats/sibotes/1/reply", "orders/sibotes/1/confirm", "orders/sibotes/1/ship", "orders/sibotes/1/undo", "orders/bulk", "orders/export", "overview", "chats/sibotes/1"]) {
      assert.equal((await call(method, path)).status, 404, path);
    }
    if (method !== "DELETE") assert.equal((await call(method, "session")).status, 404);
    assert.equal(calls.length, 0);
  });
}

// ---------------------------------------------------------------------------------------------
// What a read may ask with
// ---------------------------------------------------------------------------------------------

const asked = (query) => botQuery(query.split("?")[0], new URLSearchParams(query.split("?")[1] ?? ""));
const ALLOWED_QUESTIONS = [
  ["orders?store=sibotes", "store=sibotes"],
  ["orders?store=belvia_med2", "store=belvia_med2"],
  ...["awaiting", "confirmed", "cancel-requested", "queued", "undelivered", "not-sent", "cancelled", "shipped", "delivered", "returned", "to-call"].flatMap((status) => [[`orders?status=${status}`, `status=${status}`], [`orders/export?status=${status}`, `status=${status}`]]),
  ["orders/export", ""],
  ["orders/export?store=sibotes", "store=sibotes"],
  ["orders/export?q=R%C9%99%C5%9Fad+b%C9%99y", "q=R%C9%99%C5%9Fad+b%C9%99y"],
  [`orders/export?q=${"a".repeat(100)}`, `q=${"a".repeat(100)}`],
  ["orders/export?store=belvia_med2&status=to-call&q=%231048", "store=belvia_med2&status=to-call&q=%231048"],
  ["orders/export?store=&status=&q=", ""],
  ["orders?store=sibotes&status=to-call&limit=50", "store=sibotes&status=to-call&limit=50"],
  ["orders?q=Aysel", "q=Aysel"],
  ["orders?q=%231048", "q=%231048"],
  ["orders?q=R%C9%99%C5%9Fad+b%C9%99y", "q=R%C9%99%C5%9Fad+b%C9%99y"],
  [`orders?q=${"a".repeat(100)}`, `q=${"a".repeat(100)}`],
  ["orders?before=2026-12-15T10:00:00.000Z", "before=2026-12-15T10%3A00%3A00.000Z"],
  ["orders?before=2026-12-15T10:00:00Z", "before=2026-12-15T10%3A00%3A00Z"],
  ["orders?before=2026-12-15T14:00:00%2B04:00", "before=2026-12-15T14%3A00%3A00%2B04%3A00"],
  ["orders?limit=1", "limit=1"],
  ["orders?limit=50", "limit=50"],
  ["orders?limit=100", "limit=100"],
  ["orders?store=sibotes&status=awaiting&q=aysel&before=2026-12-15T10:00:00.000Z&limit=50", "store=sibotes&status=awaiting&q=aysel&before=2026-12-15T10%3A00%3A00.000Z&limit=50"],
  ["chats?filter=waiting", "filter=waiting"],
  ["chats?filter=all", "filter=all"],
  ["chats?store=sibotes&filter=waiting&q=994500000001", "store=sibotes&filter=waiting&q=994500000001"],
  ["orders", ""],
  ["chats", ""],
  ["overview", ""],
  ["chats/sibotes/1", ""],
  ["orders?store=&status=&q=&before=&limit=", ""],
  ["orders?store=&status=confirmed", "status=confirmed"],
  ["chats?q=&filter=", ""],
];
for (const [question, passed] of ALLOWED_QUESTIONS) {
  test(`a read may ask ${question.length > 70 ? `${question.slice(0, 67)}...` : question}`, async () => {
    assert.equal(asked(question), passed);
    const calls = bot({});
    assert.equal((await call("GET", question)).status, 200);
    assert.equal(calls[0].url, `https://bot.test/api/v1/${question.split("?")[0]}${passed && `?${passed}`}`);
  });
}

const REFUSED_QUESTIONS = [
  "orders?x=1", "orders?store=Sibotes", "orders?store=si-botes", "orders?store=1store", "orders?store=sibotes/..", "orders?store=a&store=b",
  "orders?status=done", "orders?status=Awaiting", "orders?status=awaiting,confirmed", "orders?status=awaiting&status=confirmed",
  `orders?q=${"a".repeat(101)}`, `orders?q=${"ə".repeat(101)}`, "orders?q=a&q=b",
  "orders?before=yesterday", "orders?before=2026-12-15", "orders?before=2026-13-45T00:00:00Z", "orders?before=2026-12-15T10:00:00", "orders?before=1765792800000",
  "orders?before=2026-12-15T10:00:00Z%26limit%3D1000", "orders?limit=0", "orders?limit=101", "orders?limit=1000", "orders?limit=1.5", "orders?limit=-1",
  "orders?limit=abc", "orders?limit=010", "orders?limit=1e2", "orders?limit=+5", "orders?limit=5&limit=6", "orders?filter=waiting", "orders?page=2", "orders?offset=10",
  "orders?token=x", "orders?__proto__=1", "orders?constructor=1", "orders?toString=1", "orders?q[]=1", "orders?Store=sibotes", "orders?store%20=sibotes",
  "chats?status=awaiting", "chats?limit=5", "chats?before=2026-12-15T10:00:00Z", "chats?filter=mine", "chats?filter=WAITING", "chats?filter=waiting&filter=all",
  `chats?q=${"a".repeat(101)}`, "chats?store=Sibotes", "chats?x=", "overview?store=sibotes", "overview?x=1", "overview?q=", "chats/sibotes/1?q=x",
  "chats/sibotes/1?limit=5", "chats/sibotes/1?before=2026-12-15T10:00:00Z", "chats/sibotes/1/files/2?q=x", "chats/sibotes/1/files/2?download=1",
  // The newer statuses are spelled one way, and the orders to call are a question about orders only.
  "orders?status=to_call", "orders?status=tocall", "orders?status=TO-CALL", "orders?status=To-Call", "orders?status=to-call%20", "orders?status=call", "orders?status=stale",
  "orders?status=Delivered", "orders?status=DELIVERED", "orders?status=deliver", "orders?status=return", "orders?status=delivered,returned", "orders?status=delivered&status=returned",
  "chats?status=to-call", "chats?filter=to-call", "overview?status=to-call", "chats/sibotes/1?status=to-call",
  // An export is the whole filter at once: it cannot be paged, and it takes nothing the list does not take.
  "orders/export?before=2026-12-15T10:00:00Z", "orders/export?before=2026-12-15T10:00:00.000Z", "orders/export?before=", "orders/export?limit=50", "orders/export?limit=1",
  "orders/export?limit=", "orders/export?limit=2000", "orders/export?store=sibotes&limit=100", "orders/export?status=awaiting&before=2026-12-15T10:00:00Z",
  "orders/export?status=done", "orders/export?status=To-Call", "orders/export?status=awaiting,confirmed", "orders/export?status=to-call&status=awaiting", "orders/export?store=Sibotes",
  "orders/export?store=si-botes", "orders/export?store=a&store=b", `orders/export?q=${"a".repeat(101)}`, "orders/export?q=a&q=b", "orders/export?filter=waiting",
  "orders/export?format=csv", "orders/export?format=xlsx", "orders/export?all=1", "orders/export?page=2", "orders/export?offset=2000", "orders/export?token=x", "orders/export?__proto__=1",
];
for (const question of REFUSED_QUESTIONS) {
  test(`a read may not ask ${question.length > 70 ? `${question.slice(0, 67)}...` : question}`, async () => {
    assert.equal(asked(question), null);
    const calls = bot({});
    const response = await call("GET", question);
    assert.deepEqual([response.status, await codeOf(response)], [400, "bad-request"]);
    assert.equal(calls.length, 0);
  });
}

test("a question on a change is not passed on", async () => {
  const calls = bot({});
  assert.equal((await call("POST", "power?store=sibotes&x=1", { body: { action: "off" } })).status, 200);
  assert.equal(calls[0].url, "https://bot.test/api/v1/power");
  assert.equal((await call("POST", "orders/bulk?action=confirm&limit=1000", { body: { action: "ship", orders: [] } })).status, 200);
  assert.equal(calls[1].url, "https://bot.test/api/v1/orders/bulk");
  assert.equal((await call("POST", "orders/sibotes/1/undo?force=1", { body: {} })).status, 200);
  assert.equal(calls[2].url, "https://bot.test/api/v1/orders/sibotes/1/undo");
});

test("the paths the page builds are paths the bridge lets through", () => {
  const paths = [
    client.ask("orders", { store: "", status: "", q: "", limit: 50 }),
    client.ask("orders", { store: "sibotes", status: "cancel-requested", q: "Rəşad bəy #1047", limit: 50 }),
    client.ask("chats", { store: "", filter: "waiting", q: "" }),
    client.ask("chats", { store: "belviamed", filter: "all", q: "+994 50" }),
    client.ask("orders", { store: "numune", status: "to-call", q: "", limit: 50 }),
    client.ask("orders", { store: "", status: "delivered", q: "", limit: 50 }),
    client.ask("orders/export", { store: "", status: "", q: "" }),
    client.ask("orders/export", { store: "sibotes", status: "to-call", q: "Rəşad bəy #1047" }),
    client.ask("orders/export", { store: "belviamed", status: "returned", q: "" }),
  ];
  for (const path of paths) assert.notEqual(asked(path), null, path);
  assert.equal(asked(`${paths[1]}&before=${encodeURIComponent("2026-12-15T10:00:00.000Z")}`), "store=sibotes&status=cancel-requested&q=R%C9%99%C5%9Fad+b%C9%99y+%231047&limit=50&before=2026-12-15T10%3A00%3A00.000Z");
});

// ---------------------------------------------------------------------------------------------
// Who may change things, and with what
// ---------------------------------------------------------------------------------------------

const ATTACKS = [
  { origin: "https://evil.test" }, { origin: "https://mithra.test.evil.test" }, { origin: "https://evil.test/https://mithra.test" }, { origin: "https://mithra.test:8443" },
  { origin: "null" }, { origin: "" }, { origin: "mithra.test" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { "sec-fetch-site": "none" },
  { "content-type": "text/plain" }, { "content-type": "application/x-www-form-urlencoded" }, { "content-type": "multipart/form-data; boundary=x" },
  { "content-type": "text/plain; application/json" }, { "content-type": "application/jsonp" },
];
for (const headers of ATTACKS) {
  test(`another site or a plain form cannot change anything: ${JSON.stringify(headers)}`, async () => {
    const calls = bot({ json: { token: TOKEN } });
    for (const [method, path] of [["POST", "power"], ["POST", "chats/sibotes/1/reply"], ["POST", "orders/sibotes/1/confirm"], ["POST", "orders/sibotes/1/ship"], ["POST", "orders/sibotes/1/return"], ["POST", "orders/bulk"], ["POST", "session"], ["DELETE", "session"], ["POST", "not-listed"]]) {
      const response = await call(method, path, { headers });
      assert.deepEqual([response.status, await codeOf(response)], [403, "forbidden"], `${method} ${path}`);
      assert.equal(response.headers.get("set-cookie"), null);
    }
    assert.equal(calls.length, 0);
  });
}

test("a change without any origin is refused", async () => {
  const calls = bot({});
  const response = await handle(new Request(`${SITE}${API_PATH}/power`, { method: "POST", headers: { host: "mithra.test", "content-type": "application/json", cookie: `mithra_wa=${TOKEN}` }, body: "{}" }), ENV);
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
});

test("the example bot is behind the same door: another site cannot use it either", async () => {
  const response = await call("POST", "power", { headers: { origin: "https://evil.test" }, body: { action: "off" }, env: { WHATSAPP_DEMO: "true" } });
  assert.equal(response.status, 403);
});

test("a read is never taken for a change, whatever site the browser says it comes from", async () => {
  const calls = bot({ json: { orders: [] } });
  const response = await call("GET", "orders", { headers: { "sec-fetch-site": "cross-site", origin: "https://evil.test", "content-type": "text/plain" } });
  assert.equal(response.status, 200);
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].body, undefined);
});

test("behind a proxy the page is recognised by the host the visitor used", async () => {
  const calls = bot({});
  assert.equal((await call("POST", "power", { headers: { host: "127.0.0.1:3000", "x-forwarded-host": "mithra.test" }, body: { action: "on" } })).status, 200);
  assert.equal((await call("POST", "power", { headers: { host: "mithra.test", "x-forwarded-host": "other.test" }, body: { action: "on" } })).status, 403);
  assert.equal(calls.length, 1);
});

test("JSON is JSON with a charset too", async () => {
  const calls = bot({});
  assert.equal((await call("POST", "power", { headers: { "content-type": "application/json; charset=utf-8" }, body: { action: "on" } })).status, 200);
  assert.equal(calls.length, 1);
});

for (const [name, raw] of [["an array", "[1]"], ["a text", "\"off\""], ["a number", "5"], ["null", "null"], ["true", "true"], ["broken JSON", "{\"action\":"], ["not JSON at all", "action=off"], ["more than 64 KB", JSON.stringify({ text: "x".repeat(65_536) })]]) {
  test(`a change whose body is ${name} is refused before the bot hears of it`, async () => {
    const calls = bot({});
    for (const path of ["power", "chats/sibotes/1/reply", "orders/bulk", "orders/sibotes/1/ship"]) {
      const response = await call("POST", path, { raw });
      assert.deepEqual([response.status, await codeOf(response)], [400, "bad-request"]);
    }
    assert.equal(calls.length, 0);
  });
}

test("a body just under the limit goes through, and an empty one counts as no settings", async () => {
  const calls = bot({});
  const text = "x".repeat(4000);
  assert.equal((await call("POST", "chats/sibotes/1/reply", { body: { text, key: "k".repeat(64) } })).status, 200);
  assert.equal(calls[0].body.text.length, 4000);
  assert.equal((await call("POST", "chats/sibotes/1/release", { raw: "" })).status, 200);
  assert.deepEqual(calls[1].body, {});
});

test("a reply reaches the bot with its text and its key untouched", async () => {
  const calls = bot({ json: { ok: true } });
  const body = { text: "Salam, Aysel xanım!\nSifarişiniz yoldadır 🚚", key: "3f0e7c1a-9b1d-4c58-a2f4-0d6f3b8e5a11" };
  await call("POST", "chats/sibotes/101/reply", { body });
  assert.deepEqual(calls[0].body, body);
});

for (const [path, body] of [
  ["power", { store: "sibotes", action: "hours", hours: "20:00-09:00" }], ["power", { action: "off" }], ["chats/sibotes/101/opt-out", { on: false }], ["orders/sibotes/5001048/confirm", {}],
  ["orders/sibotes/5001046/ship", {}], ["orders/bulk", { action: "ship", orders: [{ store: "sibotes", id: "5001046" }, { store: "belviamed", id: "5002016" }] }], ["orders/bulk", { action: "return", orders: [] }],
]) {
  test(`the settings of ${path} ${JSON.stringify(body)} are passed on as they are`, async () => {
    const calls = bot({ json: { ok: true } });
    await call("POST", path, { body });
    assert.deepEqual(calls[0].body, body);
  });
}

test("the bot sees the token and nothing else of the browser", async () => {
  const calls = bot({});
  const browser = { "user-agent": "Mozilla/5.0", "accept-language": "az", referer: `${SITE}/`, "x-forwarded-for": "203.0.113.7", authorization: "Bearer stolen", "x-api-key": "k", cookie: `mithra_wa=${TOKEN}; mithra_bp=1.secret; session=abc` };
  await call("GET", "overview", { headers: browser });
  await call("POST", "power", { headers: browser, body: { action: "on" } });
  assert.deepEqual(calls[0].headers, { authorization: `Bearer ${TOKEN}` });
  assert.deepEqual(calls[1].headers, { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" });
});

test("a redirect of the bot is not followed, nothing is cached, and the wait has an end", async () => {
  const calls = bot({});
  await call("GET", "overview");
  await call("POST", "power", { body: { action: "on" } });
  for (const sent of calls) {
    assert.equal(sent.redirect, "manual");
    assert.equal(sent.cache, "no-store");
    assert.ok(sent.signal instanceof AbortSignal);
  }
});

// ---------------------------------------------------------------------------------------------
// What the bot answers
// ---------------------------------------------------------------------------------------------

const REFUSALS = [
  [400, "bad-request", "Mesaj 1-4000 simvol olmalıdır."],
  [404, "not-found", "Belə ünvan yoxdur."],
  [409, "gone", "Bu söhbət artıq yoxdur."],
  [409, "not-allowed", "Bu sifariş artıq təsdiqlənib."],
  [409, "not-tagged", "Sifariş təsdiqləndi, amma Shopify-da etiket qoyulmadı."],
  [409, "window-closed", "Müştərinin son mesajından 24 saatdan çox keçib."],
  [409, "not-delivered", "WhatsApp mesajı qəbul etmədi."],
  [409, "not-whatsapp", "Bu söhbət Instagram-dadır."],
  [409, "bad-hours", "Saatları oxumaq olmadı."],
  [413, "too-large", "Sorğu çox böyükdür."],
  [429, "rate-limited", "Çox sayda sorğu."],
  [500, "failed", "Botda xəta baş verdi."],
];
for (const [status, code, error] of REFUSALS) {
  test(`the bot's ${status} ${code} reaches the page as it is`, async () => {
    bot({ status, json: { code, error } });
    for (const [method, path] of [["GET", "chats/sibotes/101"], ["POST", "chats/sibotes/101/reply"]]) {
      const response = await call(method, path, { body: { text: "Salam", key: "abcdefgh" } });
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), { code, error });
      assert.equal(response.headers.get("set-cookie"), null);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.match(response.headers.get("content-type"), /^application\/json/);
    }
  });
}

for (const [name, failure] of [["does not answer in time", new DOMException("The operation timed out.", "TimeoutError")], ["cannot be reached", new TypeError("fetch failed")], ["drops the line", new DOMException("aborted", "AbortError")]]) {
  test(`a bot that ${name} is called unreachable, and the cookie stays`, async () => {
    bot(failure);
    for (const [method, path] of [["GET", "overview"], ["POST", "power"], ["POST", "session"]]) {
      const response = await call(method, path, { body: { action: "on", password: "p" } });
      assert.deepEqual([response.status, await codeOf(response)], [502, "unreachable"]);
      assert.equal(response.headers.get("set-cookie"), null);
    }
  });
}

for (const status of [500, 502, 503, 504]) {
  test(`the error page of a sleeping host (${status}) means "not awake", not "too old"`, async () => {
    bot({ status, text: "<html>Service unavailable</html>", type: "text/html" });
    const response = await call("GET", "overview");
    assert.deepEqual([response.status, await codeOf(response)], [502, "unreachable"]);
  });
}

for (const [name, answer] of [["its sign-in page", { status: 200, text: "<html>Giriş</html>", type: "text/html" }], ["a redirect", { status: 302, text: "", type: "text/html" }], ["a page that is not there", { status: 404, text: "Not Found", type: "text/plain" }], ["no type at all", { status: 200, text: "ok", type: "" }]]) {
  test(`a bot that answers with ${name} has no API yet`, async () => {
    bot(answer);
    const response = await call("GET", "overview");
    assert.deepEqual([response.status, await codeOf(response)], [502, "outdated"]);
  });
}

test("an answer that says JSON and is not is called unreachable", async () => {
  bot({ text: "{\"stores\":", type: "application/json" });
  const response = await call("GET", "overview");
  assert.deepEqual([response.status, await codeOf(response)], [502, "unreachable"]);
});

test("no answer of the bridge itself names the bot's address or the token", async () => {
  const answers = [];
  bot(new TypeError(`connect ECONNREFUSED https://bot.test ${TOKEN}`));
  answers.push(await call("GET", "overview"), await call("POST", "power"));
  bot({ status: 503, text: `https://bot.test is asleep ${TOKEN}`, type: "text/html" });
  answers.push(await call("GET", "overview"));
  bot({});
  answers.push(await call("GET", "nowhere"), await call("GET", "orders?x=1"), await call("POST", "power", { headers: { origin: "https://evil.test" } }), await call("GET", "overview", { cookie: "" }), await call("GET", "overview", { env: {} }));
  for (const response of answers) {
    const text = await response.text();
    assert.ok(!text.includes("bot.test") && !text.includes(TOKEN), text);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("the other section's bridge is not touched by this one: each keeps its own cookie and address", async () => {
  const publisher = load("../brand-publisher/proxy.ts");
  assert.equal(publisher.SESSION_COOKIE, "mithra_bp");
  assert.equal(publisher.API_PATH, "/api/brand-publisher");
  const calls = bot({ json: { brands: [] } });
  const request = (cookie) => new Request("https://mithra.test/api/brand-publisher/overview", { headers: { cookie } });
  assert.equal((await publisher.handle(request(`mithra_wa=${TOKEN}`), { BRAND_PUBLISHER_URL: "https://publisher.test", WHATSAPP_DEMO: "true" })).status, 401);
  assert.equal((await publisher.handle(request(`mithra_bp=${TOKEN}`), { BRAND_PUBLISHER_URL: "https://publisher.test", WHATSAPP_DEMO: "true" })).status, 200);
  assert.equal(calls[0].url, "https://publisher.test/api/v1/overview");
});

// ---------------------------------------------------------------------------------------------
// The example bot: what it answers and what every change does
// ---------------------------------------------------------------------------------------------

const DEMO = { WHATSAPP_DEMO: "true" };
/** A signed-in page in front of an untouched example bot. */
async function demo() {
  const run = loader()("proxy.ts").handle;
  const entered = await call("POST", "session", { body: { password: "anything" }, cookie: "", env: DEMO, run });
  const cookie = entered.headers.get("set-cookie").split(";")[0];
  const ask = async (method, path, body) => {
    const response = await call(method, path, { body, cookie, env: DEMO, run });
    return { status: response.status, json: await response.json() };
  };
  return { entered, cookie, run, get: (path) => ask("GET", path), post: (path, body) => ask("POST", path, body) };
}
const OK = { status: 200, json: { ok: true } };
const key = (name) => `key-${name}-0001`;
const names = (list) => list.map((item) => item.name ?? item.id);

test("the example bot lets any password in and none out", async () => {
  const { entered, cookie, run } = await demo();
  assert.equal(entered.status, 200);
  assert.deepEqual(await entered.json(), { ok: true });
  assert.match(cookie, /^mithra_wa=\d+\.demo$/);
  assert.match(entered.headers.get("set-cookie"), /Max-Age=43(199|200)/);
  for (const body of [{ password: "" }, {}, { password: 5 }, { password: null }]) {
    const refused = await call("POST", "session", { body, cookie: "", env: DEMO, run });
    assert.deepEqual([refused.status, await codeOf(refused), refused.headers.get("set-cookie")], [401, "wrong-password", null]);
  }
});

test("the example bot still wants a sign-in and listed addresses", async () => {
  const { run, cookie } = await demo();
  assert.equal((await call("GET", "overview", { cookie: "", env: DEMO, run })).status, 401);
  assert.equal((await call("GET", "setup", { cookie, env: DEMO, run })).status, 404);
  assert.equal((await call("GET", "orders?page=2", { cookie, env: DEMO, run })).status, 400);
});

test("the example overview has three stores: one live and on, one in test mode, off and with a problem, one with nobody waiting", async () => {
  const { json } = await (await demo()).get("overview");
  assert.equal(json.company, "Mithra");
  assert.equal(json.number, "994500000000");
  // The page says "sample data" on this mark alone, so nobody takes the made-up customers for real ones.
  assert.equal(json.demo, true);
  assert.deepEqual(json.stores.map((store) => [store.key, store.name, store.mode, store.power.on, store.power.mode]), [["sibotes", "Sibotes", "live", true, "on"], ["belviamed", "BelviaMed", "test", false, "off"], ["numune", "Nümunə Butik", "live", true, "on"]]);
  assert.deepEqual(json.stores.map((store) => store.connections.ai), [true, false, true]);
  assert.deepEqual(json.stores.map((store) => store.problems.map((problem) => problem.key)), [[], ["ai-down"], []]);
  assert.deepEqual(json.stores.map((store) => store.waiting), [2, 2, 0]);
  // Enough stores to choose between, and few enough to stand side by side.
  assert.equal(stores.storeFilterShape(json.stores.length), "chips");
  for (const store of json.stores) {
    assert.ok(store.power.text.trim());
    for (const count of Object.values(store.today)) assert.ok(Number.isInteger(count) && count >= 0);
  }
});

test("the example orders come newest first, with every status among them", async () => {
  const { json } = await (await demo()).get("orders");
  assert.equal(json.orders.length, 17);
  assert.equal(json.more, false);
  assert.deepEqual(json.orders.map((order) => order.at), json.orders.map((order) => order.at).sort().reverse());
  assert.deepEqual(json.counts, { awaiting: 4, confirmed: 4, "cancel-requested": 1, queued: 1, undelivered: 1, "not-sent": 1, cancelled: 1, shipped: 2, delivered: 1, returned: 1, "to-call": 3 });
  assert.deepEqual(new Set(json.orders.map((order) => order.status)), new Set(format.ORDER_STATUSES));
});

test("nobody in the example is real: made-up numbers, https links only", async () => {
  const bot = await demo();
  const { orders } = (await bot.get("orders")).json;
  const { chats } = (await bot.get("chats")).json;
  for (const item of [...orders, ...chats]) {
    if (item.phone !== null) assert.match(item.phone, /^9945000000\d\d$/);
  }
  for (const order of orders) {
    assert.match(order.adminUrl, /^https:\/\/admin\.shopify\.com\/store\/demo-/);
    if (order.location) assert.match(order.location, /^https:\/\//);
    assert.match(order.id, /^\d+$/);
  }
});

for (const [question, expected] of [
  ["store=belviamed", ["#2017", "#2016", "#2015", "#2014"]],
  ["store=numune", ["#3012", "#3011", "#3010", "#3009"]],
  ["status=awaiting", ["#1048", "#2017", "#3010", "#2014"]],
  ["status=shipped", ["#3011", "#1042"]],
  ["status=delivered", ["#3009"]],
  ["status=returned", ["#1040"]],
  ["status=to-call", ["#1045", "#3010", "#2014"]],
  ["store=sibotes&status=to-call", ["#1045"]],
  ["store=numune&status=to-call", ["#3010"]],
  ["status=to-call&q=fidan", ["#2014"]],
  ["status=to-call&q=aysel", []],
  ["q=kamran&status=returned", ["#1040"]],
  ["store=belviamed&status=confirmed", ["#2016"]],
  ["q=aysel", ["#1048", "#3009"]],
  ["q=AYSEL", ["#1048", "#3009"]],
  ["q=1047", ["#1047"]],
  ["q=%231046", ["#1046"]],
  ["q=994500000007", ["#1045", "#1040"]],
  ["q=R%C9%99%C5%9Fad", ["#1047"]],
  ["q=nobody-here", []],
  ["store=sibotes&q=kamran&status=confirmed", []],
  ["limit=2", ["#1049", "#1048"]],
]) {
  test(`the example orders filtered by ${question}`, async () => {
    const { status, json } = await (await demo()).get(`orders?${question}`);
    assert.equal(status, 200);
    assert.deepEqual(names(json.orders), expected);
  });
}

test("the counts of the example describe the whole filter, not the chosen status or page", async () => {
  const bot = await demo();
  const all = (await bot.get("orders?store=sibotes")).json.counts;
  assert.deepEqual((await bot.get("orders?store=sibotes&status=awaiting&limit=1")).json.counts, all);
  assert.deepEqual((await bot.get("orders?store=sibotes&status=to-call")).json.counts, all);
  // The orders to call are counted beside the statuses, not on top of them.
  assert.equal(all["to-call"], 1);
  assert.equal(format.countAll(all), 9);
});

test("the example orders can be read page by page without a gap or a repeat", async () => {
  const bot = await demo();
  const first = (await bot.get("orders?limit=5")).json;
  assert.deepEqual([first.orders.length, first.more], [5, true]);
  const pages = await client.readOrders("orders?limit=5", 4, async (path) => (await bot.get(path)).json);
  assert.equal(pages.orders.length, 17);
  assert.equal(new Set(pages.orders.map((order) => order.id)).size, 17);
  assert.equal(pages.more, false);
  assert.deepEqual(names(pages.orders), names((await bot.get("orders")).json.orders));
  const two = await client.readOrders("orders?limit=5", 2, async (path) => (await bot.get(path)).json);
  assert.deepEqual([two.orders.length, two.more, two.pages], [10, true, 2]);
});

for (const [question, expected] of [
  ["", [101, 202, 102, 103, 105, 203, 201]],
  ["filter=all", [101, 202, 102, 103, 105, 203, 201]],
  ["filter=waiting", [101, 202, 102, 203]],
  ["store=belviamed", [202, 203, 201]],
  ["store=sibotes&filter=waiting", [101, 102]],
  ["q=g%C3%BCnel", [202]],
  ["q=994500000005", [105]],
  ["q=nobody-here", []],
]) {
  test(`the example chats asked with ${JSON.stringify(question)}`, async () => {
    const { status, json } = await (await demo()).get(`chats${question && `?${question}`}`);
    assert.equal(status, 200);
    assert.deepEqual(json.chats.map((chat) => chat.id), expected);
  });
}

test("an example chat comes with its messages and the customer's orders", async () => {
  const { status, json } = await (await demo()).get("chats/sibotes/101");
  assert.equal(status, 200);
  assert.deepEqual([json.chat.name, json.chat.phone, json.chat.waiting, json.chat.botPaused, json.chat.canReply], ["Aysel", "994500000001", true, true, true]);
  assert.deepEqual(json.messages.map((message) => message.author), ["bot", "customer", "bot", "customer"]);
  assert.deepEqual(json.messages.map((message) => message.ai), [false, false, true, false]);
  assert.deepEqual(names(json.orders), ["#1048"]);
  assert.deepEqual(json.messages.map((message) => message.id), json.messages.map((message) => message.id).sort((a, b) => a - b));
});

test("the example has the awkward chats too: a file without text, Instagram without a name, a closed window", async () => {
  const bot = await demo();
  const file = (await bot.get("chats/belviamed/202")).json.messages[1];
  assert.deepEqual([file.author, file.text, file.file], ["customer", "", true]);
  const instagram = (await bot.get("chats/belviamed/203")).json.chat;
  assert.deepEqual([instagram.channel, instagram.name, instagram.phone], ["instagram", null, null]);
  const closed = (await bot.get("chats/belviamed/201")).json.chat;
  assert.deepEqual([closed.canReply, closed.optedOut], [false, true]);
});

test("the example's voice message can be played: the bot answers with a small sound file", async () => {
  const bot = await demo();
  const voice = (await bot.get("chats/belviamed/202")).json.messages[1];
  assert.deepEqual([voice.file, voice.fileType, files.opensHere(voice)], [true, "audio", "audio"]);
  const { status, json } = await bot.get(`chats/belviamed/202/files/${voice.id}`);
  assert.deepEqual([status, json.type, json.mime], [200, "audio", "audio/wav"]);
  const blob = files.fileBlob(json, "audio");
  assert.equal(blob.type, "audio/wav");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)), "RIFFWAVE");
  assert.equal(bytes.length, 44 + 4800);
  // A message without a file, a message of another chat and a chat that is not there have no file.
  const text = (await bot.get("chats/belviamed/202")).json.messages[0];
  for (const path of [`chats/belviamed/202/files/${text.id}`, `chats/sibotes/101/files/${voice.id}`, "chats/belviamed/202/files/999999", `chats/nostore/1/files/${voice.id}`]) {
    const refused = await bot.get(path);
    assert.deepEqual([refused.status, refused.json.code], [409, "gone"], path);
  }
});

for (const path of ["chats/sibotes/999", "chats/belviamed/101", "chats/nostore/101"]) {
  test(`reading ${path}, a chat that is not there, answers 409 gone with a sentence`, async () => {
    const { status, json } = await (await demo()).get(path);
    assert.deepEqual([status, json.code], [409, "gone"]);
    assert.ok(json.error.trim());
  });
}

const powerOf = async (bot, store) => (await bot.get("overview")).json.stores.find((item) => item.key === store).power;

test("the example switch: off", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("power", { store: "sibotes", action: "off" }), OK);
  const power = await powerOf(bot, "sibotes");
  assert.deepEqual([power.on, power.mode, power.hours, power.offToday], [false, "off", null, false]);
  assert.equal(format.powerLabel(power).text, "Kapalı");
});

test("the example switch: on", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("power", { store: "belviamed", action: "on" }), OK);
  const power = await powerOf(bot, "belviamed");
  assert.deepEqual([power.on, power.mode, power.hours, power.offToday], [true, "on", null, false]);
  assert.deepEqual((await powerOf(bot, "sibotes")).on, true);
});

test("the example switch: off for today keeps the bot's own mode", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("power", { store: "sibotes", action: "today" }), OK);
  const power = await powerOf(bot, "sibotes");
  assert.deepEqual([power.on, power.mode, power.offToday], [false, "on", true]);
  assert.equal(format.powerLabel(power).text, "Bugünlük kapalı");
  assert.deepEqual(format.powerChoices(power), ["on", "off", "hours"]);
});

for (const hours of ["09:00-18:00", "20:00-09:00", "00:00-23:59"]) {
  test(`the example switch: working hours ${hours}`, async () => {
    const bot = await demo();
    assert.deepEqual(await bot.post("power", { store: "sibotes", action: "hours", hours }), OK);
    const power = await powerOf(bot, "sibotes");
    assert.deepEqual([power.mode, power.offToday], ["auto", false]);
    assert.deepEqual(format.hoursEnds(power.hours), hours.split("-"));
    assert.equal(typeof power.on, "boolean");
    assert.equal((await powerOf(bot, "belviamed")).mode, "off");
  });
}

for (const hours of ["09:00-09:00", "9-18", "09:00", "25:00-26:00", "09:60-10:00", "", undefined, "09:00–18:00", "abc"]) {
  test(`the example switch refuses the hours ${JSON.stringify(hours)} with 409 bad-hours and changes nothing`, async () => {
    const bot = await demo();
    const { status, json } = await bot.post("power", { store: "sibotes", action: "hours", hours });
    assert.deepEqual([status, json.code], [409, "bad-hours"]);
    assert.ok(json.error.trim());
    assert.equal((await powerOf(bot, "sibotes")).mode, "on");
  });
}

test("the example switch without a store turns every store", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("power", { action: "off" }), OK);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [false, false, false]);
  assert.deepEqual(await bot.post("power", { action: "on" }), OK);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [true, true, true]);
});

test("the example switch refuses an unknown action and an unknown store", async () => {
  const bot = await demo();
  for (const body of [{}, { action: "toggle" }, { action: "ON" }, { store: "sibotes" }]) {
    assert.deepEqual([(await bot.post("power", body)).status, (await bot.post("power", body)).json.code], [400, "bad-request"], JSON.stringify(body));
  }
  const gone = await bot.post("power", { store: "nostore", action: "off" });
  assert.deepEqual([gone.status, gone.json.code], [409, "gone"]);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [true, false, true]);
});

const orderOf = async (bot, name) => (await bot.get("orders")).json.orders.find((order) => order.name === name);

test("confirming an example order by hand confirms it once", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("orders/sibotes/5001048/confirm"), OK);
  const order = await orderOf(bot, "#1048");
  assert.deepEqual([order.status, order.canConfirm, order.canResend], ["confirmed", false, false]);
  assert.ok(!Number.isNaN(Date.parse(order.locatedAt)));
  const counts = (await bot.get("orders")).json.counts;
  assert.deepEqual([counts.awaiting, counts.confirmed], [3, 5]);
  const again = await bot.post("orders/sibotes/5001048/confirm");
  assert.deepEqual([again.status, again.json.code], [409, "not-allowed"]);
  assert.ok(again.json.error.trim());
});

for (const name of ["#1047", "#1045", "#2015"]) {
  test(`an example order that is ${name} can be confirmed by hand as well`, async () => {
    const bot = await demo();
    const before = await orderOf(bot, name);
    assert.equal(before.canConfirm, true);
    assert.deepEqual(await bot.post(`orders/${before.store}/${before.id}/confirm`), OK);
    assert.equal((await orderOf(bot, name)).status, "confirmed");
  });
}

for (const name of ["#1049", "#1046", "#1042", "#1041"]) {
  test(`an example order that is ${name} cannot be confirmed or sent again`, async () => {
    const bot = await demo();
    const before = await orderOf(bot, name);
    assert.deepEqual([before.canConfirm, before.canResend], [false, false]);
    for (const action of ["confirm", "resend"]) {
      const refused = await bot.post(`orders/${before.store}/${before.id}/${action}`);
      assert.deepEqual([refused.status, refused.json.code], [409, "not-allowed"]);
    }
    assert.deepEqual(await orderOf(bot, name), before);
  });
}

test("sending an example order message again queues it once", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("orders/sibotes/5001045/resend"), OK);
  const order = await orderOf(bot, "#1045");
  assert.deepEqual([order.status, order.canResend], ["queued", false]);
  const again = await bot.post("orders/sibotes/5001045/resend");
  assert.deepEqual([again.status, again.json.code], [409, "not-allowed"]);
});

for (const path of ["orders/sibotes/5009999/confirm", "orders/sibotes/5009999/resend", "orders/belviamed/5001048/confirm", "orders/nostore/5001048/resend"]) {
  test(`the change ${path} on an order that is not there answers 409 gone`, async () => {
    const { status, json } = await (await demo()).post(path);
    assert.deepEqual([status, json.code], [409, "gone"]);
    assert.ok(json.error.trim());
  });
}

test("a reply in the example lands in the chat, silences the bot there and ends the waiting", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "  Salam, bəli, uyğundur.  ", key: key("a") }), OK);
  const { chat, messages } = (await bot.get("chats/sibotes/101")).json;
  assert.equal(messages.length, 5);
  assert.deepEqual([messages[4].author, messages[4].text, messages[4].ai, messages[4].file], ["human", "Salam, bəli, uyğundur.", false, false]);
  assert.deepEqual([chat.waiting, chat.botPaused, chat.lastAuthor, chat.lastText], [false, true, "human", "Salam, bəli, uyğundur."]);
  assert.deepEqual((await bot.get("chats?filter=waiting")).json.chats.map((item) => item.id), [202, 102, 203]);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.waiting), [1, 2, 0]);
  assert.equal((await bot.get("chats")).json.chats[0].id, 101);
});

test("the same key never sends twice, whatever comes with it", async () => {
  const bot = await demo();
  const count = async () => (await bot.get("chats/sibotes/101")).json.messages.length;
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "Bir", key: key("same") }), OK);
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "Bir", key: key("same") }), OK);
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "Başqa mətn", key: key("same") }), OK);
  assert.deepEqual(await bot.post("chats/sibotes/102/reply", { text: "Bir", key: key("same") }), OK);
  assert.equal(await count(), 5);
  assert.equal((await bot.get("chats/sibotes/102")).json.messages.length, 3);
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "Bir", key: key("other") }), OK);
  assert.equal(await count(), 6);
});

for (const [name, wrong] of [["no key", undefined], ["a short key", "abc1234"], ["a key of 65", "k".repeat(65)], ["a key with a space", "abcd efgh"], ["a key with a slash", "abcd/efgh"], ["a number as key", 12345678], ["an empty key", ""]]) {
  test(`a reply with ${name} is refused and nothing is sent`, async () => {
    const bot = await demo();
    const { status, json } = await bot.post("chats/sibotes/101/reply", { text: "Salam", key: wrong });
    assert.deepEqual([status, json.code], [400, "bad-request"]);
    assert.equal((await bot.get("chats/sibotes/101")).json.messages.length, 4);
  });
}

test("the keys the page makes are keys the bot takes", async () => {
  const bot = await demo();
  for (const made of [drafts.sendKey("sibotes/101", "Salam"), "a".repeat(8), "Z".repeat(64), "abc_DEF-123"]) {
    assert.match(made, /^[\w-]{8,64}$/);
    assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "Salam", key: made }), OK, made);
  }
  drafts.clearDrafts();
});

for (const [name, text] of [["no text", undefined], ["an empty text", ""], ["only spaces", "  \n\t "], ["4001 characters", "x".repeat(4001)], ["a number", 5]]) {
  test(`a reply with ${name} is refused`, async () => {
    const bot = await demo();
    const { status, json } = await bot.post("chats/sibotes/101/reply", { text, key: key("t") });
    assert.deepEqual([status, json.code], [400, "bad-request"]);
    assert.equal((await bot.get("chats/sibotes/101")).json.messages.length, 4);
  });
}

test("a reply of exactly 4000 characters goes out", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("chats/sibotes/101/reply", { text: "x".repeat(4000), key: key("long") }), OK);
  assert.equal((await bot.get("chats/sibotes/101")).json.messages.at(-1).text.length, 4000);
});

test("after 24 hours the example refuses a reply with window-closed, and a retry is refused again", async () => {
  const bot = await demo();
  for (let attempt = 0; attempt < 2; attempt++) {
    const { status, json } = await bot.post("chats/belviamed/201/reply", { text: "Salam", key: key("late") });
    assert.deepEqual([status, json.code], [409, "window-closed"]);
    assert.ok(json.error.trim());
  }
  assert.equal((await bot.get("chats/belviamed/201")).json.messages.length, 3);
});

test("an Instagram chat cannot be written to from here: not-whatsapp", async () => {
  const bot = await demo();
  const { status, json } = await bot.post("chats/belviamed/203/reply", { text: "Salam", key: key("insta") });
  assert.deepEqual([status, json.code], [409, "not-whatsapp"]);
  assert.ok(json.error.trim());
  assert.equal((await bot.get("chats/belviamed/203")).json.messages.length, 2);
});

test("giving an example chat back to the bot ends the pause and the waiting", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("chats/sibotes/102/release"), OK);
  const { chat, messages } = (await bot.get("chats/sibotes/102")).json;
  assert.deepEqual([chat.botPaused, chat.waiting, messages.length], [false, false, 3]);
  assert.deepEqual(await bot.post("chats/sibotes/102/release"), OK);
  assert.deepEqual((await bot.get("chats?store=sibotes&filter=waiting")).json.chats.map((item) => item.id), [101]);
});

test("stopping and resuming order messages for an example customer", async () => {
  const bot = await demo();
  const optedOut = async () => (await bot.get("chats/sibotes/103")).json.chat.optedOut;
  assert.equal(await optedOut(), false);
  assert.deepEqual(await bot.post("chats/sibotes/103/opt-out", { on: true }), OK);
  assert.equal(await optedOut(), true);
  assert.deepEqual(await bot.post("chats/sibotes/103/opt-out", { on: true }), OK);
  assert.equal(await optedOut(), true);
  assert.deepEqual(await bot.post("chats/sibotes/103/opt-out", { on: false }), OK);
  assert.equal(await optedOut(), false);
});

for (const body of [{}, { on: "yes" }, { on: 1 }, { on: null }, { off: true }]) {
  test(`stopping order messages with ${JSON.stringify(body)} is refused and changes nothing`, async () => {
    const bot = await demo();
    const { status, json } = await bot.post("chats/belviamed/201/opt-out", body);
    assert.deepEqual([status, json.code], [400, "bad-request"]);
    assert.equal((await bot.get("chats/belviamed/201")).json.chat.optedOut, true);
  });
}

for (const action of ["reply", "release", "opt-out"]) {
  test(`${action} on a chat that is not there answers 409 gone`, async () => {
    const bot = await demo();
    for (const path of ["chats/sibotes/999", "chats/belviamed/101"]) {
      const { status, json } = await bot.post(`${path}/${action}`, { text: "Salam", key: key("gone"), on: true });
      assert.deepEqual([status, json.code], [409, "gone"]);
      assert.ok(json.error.trim());
    }
  });
}

test("every example bot starts from the same state: nothing leaks from one test into another", async () => {
  const first = await demo();
  await first.post("power", { action: "off" });
  await first.post("chats/sibotes/101/reply", { text: "Salam", key: key("leak") });
  await first.post("orders/sibotes/5001046/ship");
  await first.post("orders/bulk", { action: "confirm", orders: [{ store: "sibotes", id: "5001048" }] });
  const second = await demo();
  assert.deepEqual((await second.get("overview")).json.stores.map((store) => store.power.on), [true, false, true]);
  assert.equal((await second.get("chats/sibotes/101")).json.messages.length, 4);
  assert.deepEqual([(await orderOf(second, "#1046")).status, (await orderOf(second, "#1048")).status], ["confirmed", "awaiting"]);
});

// The stages of an order: what the example bot says can be done, and what each step does.

const SEEDED = {
  queued: ["#1049", []],
  awaiting: ["#1048", ["confirm", "resend"]],
  "cancel-requested": ["#1047", ["confirm"]],
  confirmed: ["#1046", ["ship"]],
  undelivered: ["#1045", ["confirm", "resend"]],
  "not-sent": ["#2015", ["confirm"]],
  shipped: ["#1042", ["deliver", "return", "undo"]],
  cancelled: ["#1041", []],
  delivered: ["#3009", ["undo"]],
  returned: ["#1040", ["undo"]],
};
const AFTER = { confirm: () => "confirmed", resend: () => "queued", ship: () => "shipped", deliver: () => "delivered", return: () => "returned", undo: (from) => (from === "shipped" ? "confirmed" : "shipped") };
const step = (bot, order, action) => bot.post(`orders/${order.store}/${order.id}/${action}`);

test("the example has an order in every status the page has a name for", async () => {
  const statuses = new Set((await (await demo()).get("orders")).json.orders.map((order) => order.status));
  assert.deepEqual([...statuses].sort(), [...format.ORDER_STATUSES].sort());
  assert.deepEqual(Object.keys(SEEDED).sort(), [...format.ORDER_STATUSES].sort());
});

test("one example order carries what the customer asked for, the way the bot writes it down", async () => {
  const { orders } = (await (await demo()).get("orders")).json;
  const asked = orders.filter((order) => order.wish);
  assert.deepEqual(asked.map((order) => [order.name, order.wish]), [["#1046", "Saat 17:00-dan sonra çatdırılsın"]]);
  // The request is the customer's own, not a problem: the order keeps no note and stays confirmed.
  assert.deepEqual([asked[0].note, asked[0].status], [null, "confirmed"]);
});

test("every example order says what can be done to it, whether to call, and what the customer ordered before", async () => {
  const { orders } = (await (await demo()).get("orders")).json;
  for (const order of orders) {
    assert.ok(Array.isArray(order.actions) && order.actions.every((action) => actions.ORDER_ACTIONS.includes(action)), order.name);
    assert.equal(typeof order.stale, "boolean", order.name);
    assert.ok(order.note === null || (typeof order.note === "string" && order.note.trim()), order.name);
    assert.ok(order.wish === undefined || order.wish === null || (typeof order.wish === "string" && order.wish.trim() === order.wish && order.wish), order.name);
    assert.ok(order.stageAt === null || !Number.isNaN(Date.parse(order.stageAt)), order.name);
    assert.equal(order.history === null, order.phone === null, order.name);
    if (order.history) assert.deepEqual(Object.keys(order.history), ["orders", "delivered", "returned"], order.name);
    // The two older flags say the same as the list, so an older page still works with this bot.
    assert.deepEqual([order.canConfirm, order.canResend], [order.actions.includes("confirm"), order.actions.includes("resend")], order.name);
    // What the bot keeps for itself stays with it.
    assert.ok(!("shippedAt" in order), order.name);
  }
});

for (const [status, [name, can]] of Object.entries(SEEDED)) {
  test(`an example order that is ${status} offers ${can.join(", ") || "nothing"}`, async () => {
    const order = await orderOf(await demo(), name);
    assert.deepEqual([order.status, order.actions], [status, can]);
    assert.deepEqual(actions.orderActions(order), can);
  });

  for (const action of ["confirm", "resend", "ship", "deliver", "return", "undo"]) {
    if (can.includes(action)) {
      test(`an example order that is ${status} takes "${action}" and is ${AFTER[action](status)} afterwards`, async () => {
        const bot = await demo();
        const before = await orderOf(bot, name);
        assert.deepEqual(await step(bot, before, action), OK);
        const after = await orderOf(bot, name);
        assert.equal(after.status, AFTER[action](status));
        assert.ok(!after.actions.includes(action) || action === "undo");
        // Nothing but the order's stage moved.
        assert.deepEqual([after.id, after.store, after.name, after.customer, after.phone, after.items, after.total, after.at], [before.id, before.store, before.name, before.customer, before.phone, before.items, before.total, before.at]);
      });
    } else {
      test(`an example order that is ${status} refuses "${action}" and stays as it was`, async () => {
        const bot = await demo();
        const before = await orderOf(bot, name);
        const refused = await step(bot, before, action);
        assert.deepEqual([refused.status, refused.json.code], [409, "not-allowed"]);
        assert.ok(refused.json.error.trim());
        assert.deepEqual(Object.keys(refused.json).sort(), ["code", "error"]);
        assert.deepEqual(await orderOf(bot, name), before);
      });
    }
  }
}

test("each refusal of a stage says in its own words why", async () => {
  const bot = await demo();
  const order = await orderOf(bot, "#1041");
  const said = [];
  for (const action of ["confirm", "resend", "ship", "deliver", "return", "undo"]) said.push((await step(bot, order, action)).json.error);
  assert.equal(new Set(said).size, 6);
});

for (const action of ["ship", "deliver", "return", "undo"]) {
  for (const path of [`orders/sibotes/5009999/${action}`, `orders/belviamed/5001046/${action}`, `orders/nostore/5001046/${action}`, `orders/numune/0/${action}`]) {
    test(`the change ${path} on an order that is not there answers 409 gone`, async () => {
      const { status, json } = await (await demo()).post(path);
      assert.deepEqual([status, json.code], [409, "gone"]);
      assert.ok(json.error.trim());
    });
  }
}

for (const path of ["orders/sibotes/5001046/shipped", "orders/sibotes/5001046/unship", "orders/sibotes/5001046/Ship", "orders/sibotes/5001046/ship/now", "orders/Sibotes/5001046/ship", "orders/sibotes/5001042/delivered", "orders/sibotes/5001042/refund"]) {
  test(`the example bot is not even asked for ${path}`, async () => {
    const bot = await demo();
    assert.equal((await bot.post(path)).status, 404);
    assert.deepEqual([(await orderOf(bot, "#1046")).status, (await orderOf(bot, "#1042")).status], ["confirmed", "shipped"]);
  });
}

test("handing an example order to the courier stamps the moment and opens the next steps", async () => {
  const bot = await demo();
  const before = Date.now();
  assert.deepEqual(await bot.post("orders/sibotes/5001046/ship"), OK);
  const order = await orderOf(bot, "#1046");
  assert.deepEqual([order.status, order.actions, order.canConfirm, order.canResend], ["shipped", ["deliver", "return", "undo"], false, false]);
  assert.ok(Date.parse(order.stageAt) >= before - 1000 && Date.parse(order.stageAt) <= Date.now() + 1000);
  const { counts } = (await bot.get("orders")).json;
  assert.deepEqual([counts.confirmed, counts.shipped, format.countAll(counts)], [3, 3, 17]);
  const again = await bot.post("orders/sibotes/5001046/ship");
  assert.deepEqual([again.status, again.json.code], [409, "not-allowed"]);
});

test("an example order walks its whole life forward: confirmed, with the courier, delivered", async () => {
  const bot = await demo();
  const order = await orderOf(bot, "#1048");
  const seen = [order.status];
  for (const action of ["confirm", "ship", "deliver"]) {
    assert.deepEqual(await step(bot, order, action), OK);
    seen.push((await orderOf(bot, "#1048")).status);
  }
  assert.deepEqual(seen, ["awaiting", "confirmed", "shipped", "delivered"]);
  assert.deepEqual((await orderOf(bot, "#1048")).actions, ["undo"]);
});

test("undo takes an example order back one stage at a time, and stops at the confirmation", async () => {
  const bot = await demo();
  const order = await orderOf(bot, "#3012");
  await step(bot, order, "ship");
  const shippedAt = (await orderOf(bot, "#3012")).stageAt;
  await step(bot, order, "deliver");
  const delivered = await orderOf(bot, "#3012");
  assert.equal(delivered.status, "delivered");
  assert.ok(delivered.stageAt >= shippedAt);

  assert.deepEqual(await step(bot, order, "undo"), OK);
  const back = await orderOf(bot, "#3012");
  // With the courier again, since the moment it was first handed over.
  assert.deepEqual([back.status, back.stageAt, back.actions], ["shipped", shippedAt, ["deliver", "return", "undo"]]);

  assert.deepEqual(await step(bot, order, "undo"), OK);
  const confirmed = await orderOf(bot, "#3012");
  assert.deepEqual([confirmed.status, confirmed.stageAt, confirmed.actions], ["confirmed", null, ["ship"]]);
  // The confirmation itself is not undone here, and its location stays.
  assert.deepEqual([confirmed.location, confirmed.locatedAt], [order.location, order.locatedAt]);
  const refused = await step(bot, order, "undo");
  assert.deepEqual([refused.status, refused.json.code], [409, "not-allowed"]);
  assert.equal((await orderOf(bot, "#3012")).status, "confirmed");
});

test("a return marked by mistake is undone, and the order can then be delivered after all", async () => {
  const bot = await demo();
  const order = await orderOf(bot, "#1042");
  assert.deepEqual(await step(bot, order, "return"), OK);
  assert.deepEqual([(await orderOf(bot, "#1042")).status, (await orderOf(bot, "#1042")).actions], ["returned", ["undo"]]);
  for (const action of ["deliver", "return", "ship", "confirm"]) assert.equal((await step(bot, order, action)).status, 409, action);
  assert.deepEqual(await step(bot, order, "undo"), OK);
  const back = await orderOf(bot, "#1042");
  assert.deepEqual([back.status, back.stageAt], ["shipped", order.stageAt]);
  assert.deepEqual(await step(bot, order, "deliver"), OK);
  assert.equal((await orderOf(bot, "#1042")).status, "delivered");
});

for (const name of ["#3009", "#1040"]) {
  test(`undoing the closed example order ${name} puts it back with the courier, at the time it was handed over`, async () => {
    const bot = await demo();
    const closed = await orderOf(bot, name);
    assert.deepEqual(await step(bot, closed, "undo"), OK);
    const back = await orderOf(bot, name);
    assert.equal(back.status, "shipped");
    assert.ok(back.stageAt < closed.stageAt && back.stageAt > closed.locatedAt);
  });
}

test("the example orders to call are the ones without a location for hours and the ones a message did not reach", async () => {
  const bot = await demo();
  const { orders } = (await bot.get("orders")).json;
  assert.deepEqual(names(orders.filter((order) => order.stale)), ["#3010", "#2014"]);
  // A fresh order that waits for a location is not called yet.
  assert.deepEqual(names(orders.filter((order) => order.status === "awaiting" && !order.stale)), ["#1048", "#2017"]);
  assert.deepEqual(names((await bot.get("orders?status=to-call")).json.orders), ["#1045", "#3010", "#2014"]);
  assert.deepEqual((await bot.get("orders?status=to-call")).json.orders.map((order) => order.status), ["undelivered", "awaiting", "awaiting"]);
});

test("an example order leaves the orders to call once it is confirmed or its message goes out again", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("orders/numune/5003010/confirm"), OK);
  assert.deepEqual(names((await bot.get("orders?status=to-call")).json.orders), ["#1045", "#2014"]);
  assert.equal((await orderOf(bot, "#3010")).stale, false);
  assert.deepEqual(await bot.post("orders/sibotes/5001045/resend"), OK);
  const left = (await bot.get("orders?status=to-call")).json;
  assert.deepEqual([names(left.orders), left.counts["to-call"]], [["#2014"], 1]);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.pipeline.toCall), [0, 1, 0]);
});

test("the count of orders to call follows the store and the search like every other count", async () => {
  const bot = await demo();
  const count = async (question) => (await bot.get(`orders${question}`)).json.counts["to-call"];
  assert.deepEqual([await count(""), await count("?store=sibotes"), await count("?store=belviamed"), await count("?store=numune"), await count("?q=fidan"), await count("?q=aysel"), await count("?status=shipped")], [3, 1, 1, 1, 1, 0, 3]);
});

for (const [name, history] of [
  ["#1048", { orders: 1, delivered: 1, returned: 0 }],
  ["#3009", { orders: 1, delivered: 0, returned: 0 }],
  ["#1045", { orders: 1, delivered: 0, returned: 1 }],
  ["#1040", { orders: 1, delivered: 0, returned: 0 }],
  ["#1049", { orders: 0, delivered: 0, returned: 0 }],
  ["#2016", { orders: 0, delivered: 0, returned: 0 }],
  ["#3011", null],
]) {
  test(`the example order ${name} knows the same number's other orders, in whatever store: ${JSON.stringify(history)}`, async () => {
    const bot = await demo();
    assert.deepEqual((await orderOf(bot, name)).history, history);
    // The history is the customer's, not the filter's.
    const alone = (await bot.get(`orders?q=${encodeURIComponent(name)}`)).json.orders[0];
    assert.deepEqual(alone.history, history);
  });
}

test("the history of a customer follows what happens to their other orders", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("orders/sibotes/5001040/undo"), OK);
  assert.deepEqual((await orderOf(bot, "#1045")).history, { orders: 1, delivered: 0, returned: 0 });
  assert.deepEqual(await bot.post("orders/sibotes/5001040/deliver"), OK);
  assert.deepEqual((await orderOf(bot, "#1045")).history, { orders: 1, delivered: 1, returned: 0 });
  assert.deepEqual(format.historyOf(await orderOf(bot, "#1045")), { earlier: 1, returned: 0 });
});

test("the bot's note stands with the order it is about, and goes once the order is confirmed by hand", async () => {
  const bot = await demo();
  const { orders } = (await bot.get("orders")).json;
  assert.deepEqual(names(orders.filter((order) => order.note)), ["#1045", "#2015"]);
  assert.ok(orders.find((order) => order.name === "#1045").note.length > 120);
  assert.deepEqual(await bot.post("orders/sibotes/5001045/confirm"), OK);
  assert.equal((await orderOf(bot, "#1045")).note, null);
});

test("the example overview says per store how many orders stand at each stage", async () => {
  const bot = await demo();
  const pipelines = async () => (await bot.get("overview")).json.stores.map((store) => store.pipeline);
  assert.deepEqual(await pipelines(), [{ awaiting: 1, confirmed: 2, shipped: 1, toCall: 1 }, { awaiting: 2, confirmed: 1, shipped: 0, toCall: 1 }, { awaiting: 1, confirmed: 1, shipped: 1, toCall: 1 }]);
  const all = (await bot.get("overview")).json.stores;
  assert.deepEqual(stores.pipelineOf(all), { awaiting: 4, confirmed: 4, shipped: 2, toCall: 3 });
  assert.deepEqual(stores.pipelineOf(stores.shownStores(all, "belviamed")), { awaiting: 2, confirmed: 1, shipped: 0, toCall: 1 });
  // The numbers of the overview are the numbers the order list shows behind them.
  const { counts } = (await bot.get("orders")).json;
  assert.deepEqual(stores.pipelineOf(all), { awaiting: counts.awaiting, confirmed: counts.confirmed, shipped: counts.shipped, toCall: counts["to-call"] });
  await bot.post("orders/sibotes/5001046/ship");
  await bot.post("orders/belviamed/5002014/confirm");
  assert.deepEqual(await pipelines(), [{ awaiting: 1, confirmed: 1, shipped: 2, toCall: 1 }, { awaiting: 1, confirmed: 2, shipped: 0, toCall: 0 }, { awaiting: 1, confirmed: 1, shipped: 1, toCall: 1 }]);
});

// Many orders at once

const ref = (store, number) => ({ store, id: String(5_000_000 + number) });
const bulk = (bot, action, orders) => bot.post("orders/bulk", { action, orders });

test("a bulk change in the example answers for every order by itself: done, refused, or gone", async () => {
  const bot = await demo();
  const { status, json } = await bulk(bot, "ship", [ref("sibotes", 1046), ref("sibotes", 1048), ref("sibotes", 9999), { store: "nostore", id: "1" }, ref("belviamed", 2016)]);
  assert.equal(status, 200);
  assert.equal(json.ok, true);
  assert.deepEqual(json.results.map((result) => [result.store, result.id, result.ok, result.code ?? null]), [
    ["sibotes", "5001046", true, null],
    ["sibotes", "5001048", false, "not-allowed"],
    ["sibotes", "5009999", false, "gone"],
    ["nostore", "1", false, "gone"],
    ["belviamed", "5002016", true, null],
  ]);
  for (const result of json.results) assert.equal(Boolean(result.error?.trim()), !result.ok);
  assert.deepEqual([(await orderOf(bot, "#1046")).status, (await orderOf(bot, "#1048")).status, (await orderOf(bot, "#2016")).status], ["shipped", "awaiting", "shipped"]);
});

for (const [action, numbers, statuses] of [
  ["confirm", [["sibotes", 1048], ["sibotes", 1047], ["belviamed", 2015], ["sibotes", 1049]], ["confirmed", "confirmed", "confirmed", "queued"]],
  ["ship", [["numune", 3012], ["sibotes", 1044], ["sibotes", 1042]], ["shipped", "shipped", "shipped"]],
  ["deliver", [["numune", 3011], ["sibotes", 1042], ["sibotes", 1046]], ["delivered", "delivered", "confirmed"]],
  ["return", [["sibotes", 1042], ["numune", 3009], ["numune", 3011]], ["returned", "delivered", "returned"]],
]) {
  test(`a bulk "${action}" in the example changes the orders that take it and leaves the others`, async () => {
    const bot = await demo();
    const before = (await bot.get("orders")).json.orders;
    const asked = numbers.map(([store, number]) => ref(store, number));
    const { status, json } = await bulk(bot, action, asked);
    assert.equal(status, 200);
    assert.deepEqual(json.results.map(({ store, id }) => ({ store, id })), asked);
    const after = (await bot.get("orders")).json.orders;
    const now = (id) => after.find((order) => order.id === id);
    assert.deepEqual(asked.map(({ id }) => now(id).status), statuses);
    // An order is reported done exactly when the bot had offered the action for it.
    assert.deepEqual(json.results.map((result) => result.ok), asked.map(({ id }) => before.find((order) => order.id === id).actions.includes(action)));
    // Nobody else's order moved.
    const touched = new Set(asked.map(({ id }) => id));
    assert.deepEqual(after.filter((order) => !touched.has(order.id)).map((order) => order.status), before.filter((order) => !touched.has(order.id)).map((order) => order.status));
  });
}

test("an order named twice in one bulk change is changed once and refused the second time", async () => {
  const bot = await demo();
  const { json } = await bulk(bot, "ship", [ref("sibotes", 1046), ref("sibotes", 1046)]);
  assert.deepEqual(json.results.map((result) => [result.ok, result.code ?? null]), [[true, null], [false, "not-allowed"]]);
  assert.equal((await orderOf(bot, "#1046")).status, "shipped");
});

test("a bulk change of exactly a hundred orders is taken, and answered a hundred times", async () => {
  const bot = await demo();
  const many = Array.from({ length: 100 }, (_, index) => ref("sibotes", index === 0 ? 1046 : 7000 + index));
  const { status, json } = await bulk(bot, "ship", many);
  assert.equal(status, 200);
  assert.equal(json.results.length, 100);
  assert.deepEqual([json.results.filter((result) => result.ok).length, json.results.filter((result) => result.code === "gone").length], [1, 99]);
  assert.equal(actions.BULK_LIMIT, 100);
});

const ONE = ref("sibotes", 1046);
for (const [why, body] of [
  ["without anything", {}],
  ["without orders", { action: "ship" }],
  ["without an action", { orders: [ONE] }],
  ["with no orders", { action: "ship", orders: [] }],
  ["with a hundred and one orders", { action: "ship", orders: Array.from({ length: 101 }, () => ONE) }],
  ["with five hundred orders", { action: "ship", orders: Array.from({ length: 500 }, () => ONE) }],
  ["with an action that is only for one order: resend", { action: "resend", orders: [ONE] }],
  ["with an action that is only for one order: undo", { action: "undo", orders: [ONE] }],
  ["with an unknown action", { action: "delete", orders: [ONE] }],
  ["with an action in capitals", { action: "Ship", orders: [ONE] }],
  ["with a list of actions", { action: ["ship"], orders: [ONE] }],
  ["with an empty action", { action: "", orders: [ONE] }],
  ["with a null action", { action: null, orders: [ONE] }],
  ["with orders as a word", { action: "ship", orders: "all" }],
  ["with orders as an object", { action: "ship", orders: { 0: ONE } }],
  ["with a null among the orders", { action: "ship", orders: [ONE, null] }],
  ["with a number as an order's id", { action: "ship", orders: [{ store: "sibotes", id: 5001046 }] }],
  ["with an order that has no store", { action: "ship", orders: [{ id: "5001046" }] }],
  ["with an order that has no id", { action: "ship", orders: [{ store: "sibotes" }] }],
  ["with orders as pairs", { action: "ship", orders: [["sibotes", "5001046"]] }],
  ["with orders as words", { action: "ship", orders: ["sibotes/5001046"] }],
]) {
  test(`a bulk change ${why} is refused as a whole, and changes nothing`, async () => {
    const bot = await demo();
    const { status, json } = await bot.post("orders/bulk", body);
    assert.deepEqual([status, json.code], [400, "bad-request"]);
    assert.ok(json.error.trim());
    assert.equal(json.results, undefined);
    assert.equal((await orderOf(bot, "#1046")).status, "confirmed");
  });
}

test("a bulk change cannot be read, and the stages cannot either", async () => {
  const bot = await demo();
  for (const path of ["orders/bulk", "orders/bulk?action=ship", "orders/sibotes/5001046/ship", "orders/sibotes/5001042/undo"]) assert.equal((await bot.get(path)).status, 404, path);
  assert.equal((await orderOf(bot, "#1046")).status, "confirmed");
});

// Every order of a filter at once

test("the example export hands out every order of the filter at once, as the list shows them", async () => {
  const bot = await demo();
  const { status, json } = await bot.get("orders/export");
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(json).sort(), ["orders", "truncated"]);
  assert.equal(json.truncated, false);
  assert.equal(json.orders.length, 17);
  assert.deepEqual(json.orders, (await bot.get("orders")).json.orders);
  // The list hands them out in pages; the export does not.
  assert.equal((await bot.get("orders?limit=5")).json.orders.length, 5);
});

for (const [question, expected] of [
  ["store=sibotes", ["#1049", "#1048", "#1047", "#1046", "#1045", "#1044", "#1042", "#1041", "#1040"]],
  ["store=belviamed", ["#2017", "#2016", "#2015", "#2014"]],
  ["store=numune", ["#3012", "#3011", "#3010", "#3009"]],
  ["store=nostore", []],
  ["status=confirmed", ["#3012", "#1046", "#1044", "#2016"]],
  ["status=delivered", ["#3009"]],
  ["status=returned", ["#1040"]],
  ["status=to-call", ["#1045", "#3010", "#2014"]],
  ["store=numune&status=shipped", ["#3011"]],
  ["store=sibotes&status=to-call", ["#1045"]],
  ["q=aysel", ["#1048", "#3009"]],
  ["q=%231046", ["#1046"]],
  ["q=994500000007", ["#1045", "#1040"]],
  ["store=sibotes&status=returned&q=kamran", ["#1040"]],
  ["store=belviamed&q=kamran", []],
  ["q=nobody-by-this-name", []],
  ["store=&status=&q=", ["#1049", "#1048", "#2017", "#1047", "#3012", "#1046", "#1045", "#1044", "#2016", "#2015", "#3011", "#3010", "#2014", "#1042", "#1041", "#3009", "#1040"]],
]) {
  test(`the example export of ${question} is exactly what the list of it holds`, async () => {
    const bot = await demo();
    const { status, json } = await bot.get(`orders/export?${question}`);
    assert.equal(status, 200);
    assert.deepEqual([names(json.orders), json.truncated], [expected, false]);
    assert.deepEqual(names((await bot.get(`orders?${question}`)).json.orders), expected);
  });
}

for (const question of ["limit=5", "before=2026-12-15T10:00:00.000Z", "status=done", "store=Sibotes", "page=2", "format=xlsx"]) {
  test(`the example export is not asked with ${question}`, async () => {
    assert.equal((await (await demo()).get(`orders/export?${question}`)).status, 400);
  });
}

test("the example export follows a change at once", async () => {
  const bot = await demo();
  await bot.post("orders/sibotes/5001046/ship");
  assert.deepEqual(names((await bot.get("orders/export?status=shipped")).json.orders), ["#1046", "#3011", "#1042"]);
});

test("an export that is longer than the bot hands out says that it was cut", () => {
  const { capped } = loader()("demo.ts");
  const list = (length) => Array.from({ length }, (_, index) => ({ store: "sibotes", id: String(index + 1) }));
  assert.deepEqual(capped([]), { orders: [], truncated: false });
  assert.deepEqual([capped(list(5), 3).orders.length, capped(list(5), 3).truncated], [3, true]);
  // The newest come first in the list, and they are the ones that are kept.
  assert.deepEqual(capped(list(5), 3).orders.map((order) => order.id), ["1", "2", "3"]);
  assert.deepEqual([capped(list(3), 3).orders.length, capped(list(3), 3).truncated], [3, false]);
  assert.deepEqual([capped(list(2), 3).orders.length, capped(list(2), 3).truncated], [2, false]);
  assert.deepEqual([capped(list(2000)).orders.length, capped(list(2000)).truncated], [2000, false]);
  assert.deepEqual([capped(list(2001)).orders.length, capped(list(2001)).truncated], [2000, true]);
  const given = list(4);
  capped(given, 2);
  assert.equal(given.length, 4);
});

// ---------------------------------------------------------------------------------------------
// The page's side of the bridge
// ---------------------------------------------------------------------------------------------

/** Plays the bridge for the page's own calls. */
function bridgeAnswers(answer = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, ...init });
    if (answer instanceof Error) throw answer;
    const { status = 200, json = {}, text } = answer;
    return new Response(text ?? JSON.stringify(json), { status, headers: { "content-type": text === undefined ? "application/json" : "text/html" } });
  };
  return calls;
}
const failure = async (job) => {
  try {
    await job();
  } catch (error) {
    return error;
  }
  assert.fail("expected a failure");
};

test("a read asks the bridge with GET, without a body and without a cache", async () => {
  const calls = bridgeAnswers({ json: { stores: [] } });
  const control = new AbortController();
  assert.deepEqual(await client.read("overview", control.signal), { stores: [] });
  assert.deepEqual([calls[0].url, calls[0].method, calls[0].cache, calls[0].body, calls[0].headers], ["/api/whatsapp/overview", "GET", "no-store", undefined, undefined]);
  assert.equal(calls[0].signal, control.signal);
});

test("a change is sent as JSON, and one without settings as an empty object", async () => {
  const calls = bridgeAnswers({ json: { ok: true } });
  assert.deepEqual(await client.send("power", { store: "sibotes", action: "off" }), { ok: true });
  await client.send("chats/sibotes/101/release");
  assert.deepEqual([calls[0].url, calls[0].method, calls[0].headers["content-type"], calls[0].body], ["/api/whatsapp/power", "POST", "application/json", JSON.stringify({ store: "sibotes", action: "off" })]);
  assert.equal(calls[1].body, "{}");
});

test("signing in and locking go to the session address", async () => {
  const calls = bridgeAnswers({ json: { ok: true } });
  await client.signIn("panel-pass");
  await client.signOut();
  assert.deepEqual(calls.map((sent) => [sent.url, sent.method, sent.body]), [["/api/whatsapp/session", "POST", JSON.stringify({ password: "panel-pass" })], ["/api/whatsapp/session", "DELETE", "{}"]]);
});

const FIXED = {
  unauthorized: [401, "Oturum sona erdi. Panel parolasıyla yeniden giriş yapın."],
  "wrong-password": [401, "Parola yanlış."],
  "rate-limited": [429, "Çok fazla hatalı deneme yapıldı. Bir süre sonra yeniden deneyin."],
  "not-configured": [503, "Botun panel parolası henüz belirlenmemiş. Bot sunucusunda PANEL_PASSWORD değerini ekleyin."],
  "not-linked": [503, "Botun adresi tanımlı değil. Sunucuda WHATSAPP_BOT_URL değerini ekleyin."],
  outdated: [502, "Bot bu bölümü henüz desteklemiyor. Önce botun yeni sürümünü yayınlayın."],
  "not-found": [404, "Bot bu bölümü henüz desteklemiyor. Önce botun yeni sürümünü yayınlayın."],
  unreachable: [502, "Bot yanıt vermiyor. Sunucusu uyanıyor olabilir, biraz sonra yeniden deneyin."],
};
for (const [code, [status, message]] of Object.entries(FIXED)) {
  test(`the answer ${status} ${code} is said in the page's own words, whatever sentence comes with it`, async () => {
    bridgeAnswers({ status, json: { code, error: "Botun öz cümləsi." } });
    const error = await failure(() => client.read("overview"));
    assert.ok(error instanceof client.BotError);
    assert.deepEqual([error.code, error.message], [code, message]);
    assert.ok(Object.hasOwn(MESSAGES, message));
  });
}

for (const code of ["gone", "not-allowed", "not-tagged", "window-closed", "not-delivered", "not-whatsapp", "bad-hours", "bad-request", "failed", "too-large", "something-new"]) {
  test(`a refusal with the code ${code} is said in the bot's own sentence`, async () => {
    bridgeAnswers({ status: 409, json: { code, error: "Bu söhbət artıq yoxdur." } });
    const error = await failure(() => client.send("chats/sibotes/1/reply", { text: "x", key: "abcdefgh" }));
    assert.deepEqual([error.code, error.message], [code, "Bu söhbət artıq yoxdur."]);
  });
}

for (const [name, json] of [["no sentence", { code: "gone" }], ["an empty sentence", { code: "gone", error: "   " }], ["a sentence that is not text", { code: "gone", error: { html: "<b>x</b>" } }]]) {
  test(`a refusal with ${name} still says something`, async () => {
    bridgeAnswers({ status: 409, json });
    const error = await failure(() => client.send("power", {}));
    assert.deepEqual([error.code, error.message], ["gone", "İşlem tamamlanamadı. Yeniden deneyin."]);
  });
}

test("a failure without a readable answer is a plain failure", async () => {
  bridgeAnswers({ status: 500, text: "<html>Internal Server Error</html>" });
  const error = await failure(() => client.read("overview"));
  assert.deepEqual([error.code, error.message], ["failed", "İşlem tamamlanamadı. Yeniden deneyin."]);
  bridgeAnswers({ status: 500, json: { code: 7, error: "x" } });
  assert.equal((await failure(() => client.read("overview"))).code, "failed");
});

test("when Mithra itself cannot be reached, that is what is said", async () => {
  bridgeAnswers(new TypeError("Failed to fetch"));
  const error = await failure(() => client.read("overview"));
  assert.deepEqual([error.code, error.message], ["offline", "Mithra sunucusuna ulaşılamadı. Sunucu kapalı veya internet bağlantınız kesilmiş olabilir."]);
});

test("failures are said in the language chosen in Mithra", () => {
  assert.equal(inLanguage("az", () => new client.BotError("unauthorized").message), "Sessiya bitib. Panel parolu ilə yenidən daxil olun.");
  assert.equal(inLanguage("en", () => new client.BotError("unreachable").message), "The bot is not responding. Its server may be waking up, so try again shortly.");
  assert.equal(inLanguage("ru", () => new client.BotError("failed").message), "Не удалось выполнить действие. Повторите попытку.");
  assert.equal(inLanguage("az", () => new client.BotError("gone", "Bu söhbət artıq yoxdur.").message), "Bu söhbət artıq yoxdur.");
});

test("anything thrown becomes a failure the page can show", () => {
  const known = new client.BotError("gone", "x");
  assert.equal(client.asError(known), known);
  for (const thrown of [new Error("boom"), "text", null, undefined, { code: "gone" }]) {
    const error = client.asError(thrown);
    assert.ok(error instanceof client.BotError);
    assert.equal(error.code, "failed");
  }
});

test("a path with its question leaves empty answers out, so the same choice is the same path", () => {
  assert.equal(client.ask("orders", { store: "", status: "", q: "", limit: 50 }), "orders?limit=50");
  assert.equal(client.ask("orders", { store: "sibotes", status: "awaiting", q: "a b&c", limit: 50 }), "orders?store=sibotes&status=awaiting&q=a+b%26c&limit=50");
  assert.equal(client.ask("chats", { store: "", filter: "", q: "" }), "chats");
  assert.equal(client.ask("chats", { q: "#1" }), "chats?q=%231");
  assert.equal(client.ask("orders", { limit: 0 }), "orders?limit=0");
});

// ---------------------------------------------------------------------------------------------
// Pages of orders
// ---------------------------------------------------------------------------------------------

const row = (id, at = "2026-12-15T10:00:00.000Z", store = "sibotes") => ({ store, id: String(id), at, name: `#${id}` });
const ids = (orders) => orders.map((order) => `${order.store}/${order.id}`);

test("a next page goes under the orders already shown", () => {
  assert.deepEqual(ids(client.mergeOrders([row(3), row(2)], [row(1)])), ["sibotes/3", "sibotes/2", "sibotes/1"]);
  assert.deepEqual(client.mergeOrders([], []), []);
  assert.deepEqual(ids(client.mergeOrders([], [row(1)])), ["sibotes/1"]);
});

test("an order that is on both pages is shown once, where it was first seen", () => {
  const shown = [row(3), row(2)];
  const merged = client.mergeOrders(shown, [row(2), row(1)]);
  assert.deepEqual(ids(merged), ["sibotes/3", "sibotes/2", "sibotes/1"]);
  assert.equal(merged[1], shown[1]);
});

test("a page that repeats an order within itself adds it once", () => {
  assert.deepEqual(ids(client.mergeOrders([row(3)], [row(2), row(2), row(1), row(1)])), ["sibotes/3", "sibotes/2", "sibotes/1"]);
  assert.deepEqual(ids(client.mergeOrders([], [row(1), row(1)])), ["sibotes/1"]);
});

test("the same number in two stores is two orders", () => {
  assert.deepEqual(ids(client.mergeOrders([row(1, undefined, "sibotes")], [row(1, undefined, "belviamed"), row(1, undefined, "sibotes")])), ["sibotes/1", "belviamed/1"]);
});

test("merging pages changes neither of them", () => {
  const shown = [row(2)];
  const next = [row(2), row(1)];
  client.mergeOrders(shown, next);
  assert.deepEqual([ids(shown), ids(next)], [["sibotes/2"], ["sibotes/2", "sibotes/1"]]);
});

/** A bot with `total` orders, one a minute, that hands them out `size` at a time. */
function pagedBot(total, size, tweak = (page) => page) {
  const all = Array.from({ length: total }, (_, index) => row(total - index, new Date(Date.UTC(2026, 11, 15, 10, total - index)).toISOString()));
  const asked = [];
  const get = async (path, signal) => {
    asked.push({ path, signal });
    const before = new URLSearchParams(path.split("?")[1] ?? "").get("before");
    const left = before ? all.filter((order) => order.at < before) : all;
    return tweak({ orders: left.slice(0, size), more: left.length > size, counts: { awaiting: total } }, asked.length);
  };
  return { all, asked, get };
}

test("one page is one question", async () => {
  const { asked, get } = pagedBot(12, 5);
  const pages = await client.readOrders("orders?limit=5", 1, get);
  assert.deepEqual([pages.orders.length, pages.more, pages.pages], [5, true, 1]);
  assert.deepEqual(asked.map((item) => item.path), ["orders?limit=5"]);
});

test("each next page starts before the last order of the one above it", async () => {
  const { all, asked, get } = pagedBot(12, 5);
  const pages = await client.readOrders("orders?limit=5", 2, get);
  assert.deepEqual(ids(pages.orders), ids(all.slice(0, 10)));
  assert.deepEqual(asked.map((item) => item.path), ["orders?limit=5", `orders?limit=5&before=${encodeURIComponent(all[4].at)}`]);
  assert.equal(pages.more, true);
});

test("reading stops where the orders end, however many pages were opened", async () => {
  const { asked, get } = pagedBot(12, 5);
  const pages = await client.readOrders("orders?limit=5", 9, get);
  assert.deepEqual([pages.orders.length, pages.more, pages.pages, asked.length], [12, false, 9, 3]);
});

test("a path without a question gets one for the next page", async () => {
  const { all, asked, get } = pagedBot(4, 2);
  await client.readOrders("orders", 2, get);
  assert.equal(asked[1].path, `orders?before=${encodeURIComponent(all[1].at)}`);
});

test("a page that brings nothing new ends the list instead of being asked for again and again", async () => {
  const { asked, get } = pagedBot(12, 5, (page, question) => (question === 1 ? page : { ...page, orders: [row(12, "2026-12-15T10:12:00.000Z")], more: true }));
  const pages = await client.readOrders("orders", 6, get);
  assert.deepEqual([pages.orders.length, pages.more, asked.length], [5, false, 2]);
});

test("orders of the same moment stay together: a page may hold more than its limit, and none is lost or doubled", async () => {
  const same = "2026-12-15T10:00:00.000Z";
  const first = { orders: [row(6, "2026-12-15T10:02:00.000Z"), row(5, same), row(4, same), row(3, same)], more: true, counts: {} };
  const second = { orders: [row(2, "2026-12-15T09:00:00.000Z"), row(1, "2026-12-15T08:00:00.000Z")], more: false, counts: {} };
  const asked = [];
  const pages = await client.readOrders("orders?limit=2", 2, async (path) => (asked.push(path), asked.length === 1 ? first : second));
  assert.deepEqual(ids(pages.orders), ["sibotes/6", "sibotes/5", "sibotes/4", "sibotes/3", "sibotes/2", "sibotes/1"]);
  assert.equal(asked[1], `orders?limit=2&before=${encodeURIComponent(same)}`);
});

test("an order that shows up on two pages because a new one arrived in between is shown once", async () => {
  const first = { orders: [row(3, "2026-12-15T10:03:00.000Z"), row(2, "2026-12-15T10:02:00.000Z")], more: true, counts: {} };
  const second = { orders: [row(2, "2026-12-15T10:02:00.000Z"), row(1, "2026-12-15T10:01:00.000Z")], more: false, counts: {} };
  let question = 0;
  const pages = await client.readOrders("orders", 2, async () => (question++ ? second : first));
  assert.deepEqual(ids(pages.orders), ["sibotes/3", "sibotes/2", "sibotes/1"]);
});

test("the counts are those of the first page, which describe the whole filter", async () => {
  const { get } = pagedBot(12, 5, (page, question) => ({ ...page, counts: { awaiting: question } }));
  assert.deepEqual((await client.readOrders("orders", 3, get)).counts, { awaiting: 1 });
});

test("an empty list is one question, also when the bot says there is more", async () => {
  const asked = [];
  const pages = await client.readOrders("orders", 5, async (path) => (asked.push(path), { orders: [], more: true, counts: {} }));
  assert.deepEqual([pages.orders, asked.length], [[], 1]);
});

test("every page of one refresh can be dropped together", async () => {
  const { asked, get } = pagedBot(12, 5);
  const control = new AbortController();
  await client.readOrders("orders", 3, get, control.signal);
  assert.deepEqual(asked.map((item) => item.signal), [control.signal, control.signal, control.signal]);
});

test("a page that fails fails the whole refresh, so half a list never replaces a whole one", async () => {
  const { get } = pagedBot(12, 5);
  let question = 0;
  const broken = async (path) => (question++ ? Promise.reject(new client.BotError("unreachable")) : get(path));
  assert.equal((await failure(() => client.readOrders("orders", 2, broken))).code, "unreachable");
});

// ---------------------------------------------------------------------------------------------
// Quiet refreshes, and what follows a change
// ---------------------------------------------------------------------------------------------

for (const [every, failures, wait] of [[30_000, 0, 30_000], [30_000, 1, 60_000], [30_000, 2, 120_000], [30_000, 3, 240_000], [30_000, 4, 300_000], [30_000, 50, 300_000], [10_000, 0, 10_000], [10_000, 1, 20_000], [10_000, 5, 300_000], [20_000, 3, 160_000], [30_000, -1, 30_000], [600_000, 0, 600_000], [600_000, 3, 600_000], [30_000, 5000, 300_000]]) {
  test(`after ${failures} failures in a row a list refreshed every ${every / 1000} s waits ${wait / 1000} s`, () => {
    assert.equal(client.pollDelay(every, failures), wait);
  });
}

test("the pause never shrinks while the bot keeps failing, and the first answer brings the usual pace back", () => {
  let last = 0;
  for (let failures = 0; failures < 40; failures++) {
    const wait = client.pollDelay(20_000, failures);
    assert.ok(wait >= last && Number.isFinite(wait) && wait <= 300_000, String(failures));
    last = wait;
  }
  assert.equal(client.pollDelay(20_000, 0), 20_000);
});

test("after a change the screen is read again, also when the bot refused", () => {
  assert.equal(client.callsForRefresh({ ok: true }), true);
  for (const code of ["gone", "not-allowed", "not-tagged", "window-closed", "not-delivered", "not-whatsapp", "bad-hours", "failed", "unreachable", "offline"]) {
    assert.equal(client.callsForRefresh({ ok: false, code, message: "x" }), true, code);
  }
});

test("a second click that did nothing and a session that ended read nothing again", () => {
  assert.equal(client.callsForRefresh({ ok: false, code: "busy", message: "" }), false);
  assert.equal(client.callsForRefresh({ ok: false, code: "unauthorized", message: "x" }), false);
});

test("only an order that was confirmed without its Shopify tag is a warning and not a failure", () => {
  assert.equal(client.isHalfDone("not-tagged"), true);
  for (const code of ["gone", "not-allowed", "window-closed", "not-delivered", "not-whatsapp", "bad-hours", "failed", "", "NOT-TAGGED"]) assert.equal(client.isHalfDone(code), false, code);
});

// ---------------------------------------------------------------------------------------------
// What is being written to a customer
// ---------------------------------------------------------------------------------------------

const fresh = () => loader()("drafts.ts");

test("a chat is known by its store and its number", () => {
  assert.equal(drafts.chatKey({ store: "sibotes", id: 101 }), "sibotes/101");
  assert.notEqual(drafts.chatKey({ store: "sibotes", id: 101 }), drafts.chatKey({ store: "belviamed", id: 101 }));
  assert.equal(drafts.chatKey({ store: "sibotes", id: 101, name: "Aysel" }), "sibotes/101");
});

test("a draft stays with its chat and never shows up in another", () => {
  const box = fresh();
  box.setDraft("sibotes/101", "Salam, Aysel");
  assert.equal(box.getDraft("sibotes/101"), "Salam, Aysel");
  assert.equal(box.getDraft("sibotes/102"), "");
  assert.equal(box.getDraft("belviamed/101"), "");
  box.setDraft("sibotes/102", "Salam, Rəşad");
  assert.deepEqual([box.getDraft("sibotes/101"), box.getDraft("sibotes/102")], ["Salam, Aysel", "Salam, Rəşad"]);
});

test("a draft keeps what was typed as it was typed, and an emptied one is gone", () => {
  const box = fresh();
  box.setDraft("sibotes/101", "  iki sətir\n  ");
  assert.equal(box.getDraft("sibotes/101"), "  iki sətir\n  ");
  box.setDraft("sibotes/101", "");
  assert.equal(box.getDraft("sibotes/101"), "");
});

test("the same text tried again keeps its key, so the bot cannot send it twice", () => {
  const box = fresh();
  const made = [];
  const make = () => (made.push(`key-number-${made.length + 1}`), made.at(-1));
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(made.length, 1);
});

test("a text that was changed after a failure is another message with a key of its own", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(box.sendKey("sibotes/101", "Salam!", make), "key-number-2");
  assert.equal(box.sendKey("sibotes/101", "Salam!", make), "key-number-2");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-3");
});

test("the key of one chat is never used in another, also for the same words", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(box.sendKey("sibotes/102", "Salam", make), "key-number-2");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
});

test("typing on after a failed send keeps the key for the text that failed", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  box.setDraft("sibotes/101", "Salam");
  box.sendKey("sibotes/101", "Salam", make);
  box.setDraft("sibotes/101", "Salam, necəsiniz");
  box.setDraft("sibotes/101", "Salam");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  assert.equal(box.getDraft("sibotes/101"), "Salam");
});

test("emptying the box after a failed send does not forget which key that text had", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  box.sendKey("sibotes/101", "Salam", make);
  box.setDraft("sibotes/101", "");
  assert.equal(box.getDraft("sibotes/101"), "");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
});

test("a failed send keeps the text in its chat", () => {
  const box = fresh();
  box.setDraft("sibotes/101", "Salam");
  box.sendKey("sibotes/101", "Salam", () => "key-number-1");
  assert.equal(box.getDraft("sibotes/101"), "Salam");
});

test("a message that went out takes its text and its key with it: the same words later are a new message", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  box.setDraft("sibotes/101", "Salam");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-1");
  box.forgetDraft("sibotes/101");
  assert.equal(box.getDraft("sibotes/101"), "");
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-2");
});

test("sending in one chat leaves the draft of another alone", () => {
  const box = fresh();
  box.setDraft("sibotes/102", "Yarımçıq cavab");
  box.sendKey("sibotes/101", "Salam", () => "key-number-1");
  box.forgetDraft("sibotes/101");
  assert.equal(box.getDraft("sibotes/102"), "Yarımçıq cavab");
});

test("locking the section drops every draft and every key", () => {
  const box = fresh();
  let count = 0;
  const make = () => `key-number-${++count}`;
  box.setDraft("sibotes/101", "Salam");
  box.setDraft("belviamed/202", "Salam");
  box.sendKey("sibotes/101", "Salam", make);
  box.clearDrafts();
  assert.deepEqual([box.getDraft("sibotes/101"), box.getDraft("belviamed/202")], ["", ""]);
  assert.equal(box.sendKey("sibotes/101", "Salam", make), "key-number-2");
});

test("the keys made here have the shape the bot asks for and do not repeat", () => {
  const box = fresh();
  const made = new Set(Array.from({ length: 200 }, (_, index) => box.sendKey(`sibotes/${index}`, "Salam")));
  assert.equal(made.size, 200);
  for (const one of made) assert.match(one, /^[\w-]{8,64}$/);
});

test("a browser without randomUUID still makes keys the bot takes", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true });
  try {
    const box = fresh();
    const made = new Set(Array.from({ length: 50 }, (_, index) => box.sendKey(`sibotes/${index}`, "Salam")));
    assert.equal(made.size, 50);
    for (const one of made) assert.match(one, /^[\w-]{8,64}$/);
  } finally {
    Object.defineProperty(globalThis, "crypto", original);
  }
});

for (const [written, expected] of [
  ["", { text: "", ready: false, over: false, near: false, size: 0 }],
  ["   \n\t ", { text: "", ready: false, over: false, near: false, size: 0 }],
  ["  Salam  ", { text: "Salam", ready: true, over: false, near: false, size: 5 }],
  ["bir\niki", { text: "bir\niki", ready: true, over: false, near: false, size: 7 }],
  ["x".repeat(3599), { ready: true, over: false, near: false, size: 3599 }],
  ["x".repeat(3600), { ready: true, over: false, near: true, size: 3600 }],
  ["x".repeat(4000), { ready: true, over: false, near: true, size: 4000 }],
  ["x".repeat(4001), { ready: false, over: true, near: true, size: 4001 }],
  [` ${"x".repeat(4000)} \n`, { ready: true, over: false, near: true, size: 4000 }],
  ["x".repeat(9000), { ready: false, over: true, near: true, size: 9000 }],
]) {
  test(`a reply of ${written.length} typed characters (${JSON.stringify(written.slice(0, 12))}) is ${expected.ready ? "ready" : expected.over ? "too long" : "empty"}`, () => {
    const checked = drafts.checkReply(written);
    assert.deepEqual({ ...checked, text: expected.text ?? checked.text }, { text: checked.text, ...expected });
    assert.equal(checked.text, written.trim());
  });
}

test("the limit of a reply is the bot's: 4000 characters", () => {
  assert.equal(drafts.REPLY_LIMIT, 4000);
});

const sentNow = (id, after, text) => ({ id, after, text, at: "2026-12-15T10:00:00.000Z" });
const heard = (id, author, text) => ({ id, author, text });

test("a reply sent from here is shown until the bot's list holds it, and never twice", () => {
  const mine = [sentNow(-1, 4, "Salam")];
  assert.deepEqual(drafts.unconfirmed(mine, [heard(4, "customer", "Sual")]), mine);
  assert.deepEqual(drafts.unconfirmed(mine, [heard(4, "customer", "Sual"), heard(5, "human", "Salam")]), []);
  assert.deepEqual(drafts.unconfirmed([], [heard(5, "human", "Salam")]), []);
});

test("an older message with the same words does not hide a reply that was just sent", () => {
  const mine = [sentNow(-1, 5, "Salam")];
  assert.deepEqual(drafts.unconfirmed(mine, [heard(3, "human", "Salam"), heard(5, "customer", "Sual")]), mine);
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "human", "Salam")]), mine);
});

test("the customer or the bot saying the same words does not count as the reply", () => {
  const mine = [sentNow(-1, 4, "Salam")];
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "customer", "Salam"), heard(6, "bot", "Salam")]), mine);
});

test("the same words sent twice need two messages of the bot to be both confirmed", () => {
  const mine = [sentNow(-1, 4, "Bəli"), sentNow(-2, 4, "Bəli")];
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "human", "Bəli")]), [mine[1]]);
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "human", "Bəli"), heard(6, "human", "Bəli")]), []);
});

test("two different replies are confirmed each by its own message", () => {
  const mine = [sentNow(-1, 4, "Bir"), sentNow(-2, 5, "İki")];
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "human", "Bir")]), [mine[1]]);
  assert.deepEqual(drafts.unconfirmed(mine, [heard(5, "human", "Bir"), heard(6, "human", "İki")]), []);
});

test("a reply refused because the 24 hours are over keeps the box closed until the customer writes again", () => {
  const refusal = { code: "window-closed", text: "24 saat keçib.", theirs: 7 };
  assert.equal(drafts.stillRefused(refusal, 7), true);
  assert.equal(drafts.stillRefused(refusal, 9), false);
});

test("a chat on another channel stays closed, whoever writes", () => {
  const refusal = { code: "not-whatsapp", text: "Bu söhbət Instagram-dadır.", theirs: 7 };
  assert.equal(drafts.stillRefused(refusal, 7), true);
  assert.equal(drafts.stillRefused(refusal, 9), true);
});

test("any other failure of a reply leaves the box open, with the text still in it", () => {
  assert.equal(drafts.stillRefused(null, 7), false);
  for (const code of ["failed", "unreachable", "offline", "not-delivered", "bad-request", "busy", "gone", "rate-limited"]) {
    assert.equal(drafts.stillRefused({ code, text: "x", theirs: 7 }, 7), false, code);
  }
});

// ---------------------------------------------------------------------------------------------
// Names, numbers, links and times
// ---------------------------------------------------------------------------------------------

const STATUS_NAMES = { awaiting: ["Konum bekliyor", "warn"], confirmed: ["Onaylandı", "ok"], "cancel-requested": ["İptal isteği", "bad"], undelivered: ["Ulaşmadı", "bad"], "not-sent": ["Gönderilmedi", "neutral"], queued: ["Sırada", "neutral"], shipped: ["Kargoda", "ok"], delivered: ["Teslim edildi", "ok"], returned: ["İade edildi", "bad"], cancelled: ["İptal", "neutral"] };
for (const [status, [text, tone]] of Object.entries(STATUS_NAMES)) {
  test(`an order that is ${status} is called "${text}"`, () => {
    assert.deepEqual(format.orderLabel(status), { text, tone });
    assert.ok(format.ORDER_STATUSES.includes(status));
  });
}

test("the filter offers every status the bot knows, each once", () => {
  assert.deepEqual([...format.ORDER_STATUSES].sort(), Object.keys(STATUS_NAMES).sort());
  assert.equal(new Set(format.ORDER_STATUSES).size, format.ORDER_STATUSES.length);
});

for (const [status, text] of [["refunded", "refunded"], ["on-hold", "on-hold"], ["", "?"], ["constructor", "constructor"], ["toString", "toString"], ["__proto__", "__proto__"], ["AWAITING", "AWAITING"]]) {
  test(`a status this page does not know (${JSON.stringify(status)}) is shown as it comes, without a colour`, () => {
    assert.deepEqual(format.orderLabel(status), { text, tone: "neutral" });
  });
}

test("the number on \"all\" counts every status, also those this page has no name for", () => {
  assert.equal(format.countAll({ awaiting: 3, confirmed: 2, refunded: 4 }), 9);
  assert.equal(format.countAll({}), 0);
  assert.equal(format.countAll(undefined), 0);
  assert.equal(format.countAll({ awaiting: 3, broken: NaN, text: "5", none: null }), 3);
});

for (const address of ["https://maps.google.com/?q=40.4093,49.8671", "https://admin.shopify.com/store/demo/orders/1", "HTTPS://Example.test/a", "https://example.test/a?b=c#d", "https://xn--80ak6aa92e.test/"]) {
  test(`an https address may become a link: ${address}`, () => {
    assert.equal(format.safeUrl(address), address);
  });
}

for (const value of [
  "http://maps.google.com/?q=1", "javascript:alert(1)", "JavaScript:alert(1)", " javascript:alert(1)", "java\nscript:alert(1)", "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)", "file:///etc/passwd", "//evil.test/x", "/orders/1", "maps.google.com", "www.example.test", " https://example.test", "\thttps://example.test",
  "https:/example.test", "https:example.test", "https://", "https:// evil", "ftp://example.test", "tel:+994500000001", "mailto:a@example.test", "blob:https://example.test/1",
  "intent://scan/#Intent;scheme=zxing;end", "AZ000000042", "", "   ", null, undefined, 5, {}, ["https://example.test"], true,
]) {
  test(`anything else stays text and never becomes a link: ${JSON.stringify(value)}`, () => {
    assert.equal(format.safeUrl(value), null);
  });
}

for (const [value, digits] of [["994500000001", "994500000001"], ["1234567", "1234567"], ["123456789012345", "123456789012345"]]) {
  test(`${value} is a number that can be called and written to`, () => {
    assert.equal(format.phoneDigits(value), digits);
    assert.equal(format.telLink(value), `tel:+${digits}`);
    assert.equal(format.whatsAppLink(value), `https://wa.me/${digits}`);
    assert.equal(format.safeUrl(format.whatsAppLink(value)), `https://wa.me/${digits}`);
  });
}

for (const value of [null, undefined, "", "123456", "1234567890123456", "+994500000001", "994 50 000 00 01", "994-50-000-00-01", "99450000000a", "994500000001/../x", "994500000001?text=x", "javascript:alert(1)", "٩٩٤٥٠٠٠٠٠٠٠١", "994500000001\n", " 994500000001", 994500000001, ["994500000001"], {}]) {
  test(`${JSON.stringify(value)} gets no call link and no WhatsApp link`, () => {
    assert.equal(format.phoneDigits(value), null);
    assert.equal(format.telLink(value), null);
    assert.equal(format.whatsAppLink(value), null);
  });
}

for (const [value, shown] of [["994500000001", "+994 50 000 00 01"], ["994551234567", "+994 55 123 45 67"], ["905321234567", "+905321234567"], ["1234567", "+1234567"], ["99450000001", "+99450000001"], ["9945000000012", "+9945000000012"], ["  Nömrə yoxdur ", "Nömrə yoxdur"], ["+994 50 000", "+994 50 000"], ["", ""], [null, ""], [undefined, ""]]) {
  test(`the number ${JSON.stringify(value)} is shown as ${JSON.stringify(shown)}`, () => {
    assert.equal(format.phone(value), shown);
  });
}

test("a tracking code is text, and a link only when it is a whole https address", () => {
  assert.deepEqual(format.tracking("AZ000000042"), { text: "AZ000000042", href: null });
  assert.deepEqual(format.tracking("  AZ000000042 "), { text: "AZ000000042", href: null });
  assert.deepEqual(format.tracking("https://track.example.test/AZ000000042"), { text: "https://track.example.test/AZ000000042", href: "https://track.example.test/AZ000000042" });
  assert.deepEqual(format.tracking("http://track.example.test/1"), { text: "http://track.example.test/1", href: null });
  assert.deepEqual(format.tracking("javascript:alert(1)"), { text: "javascript:alert(1)", href: null });
  for (const empty of [null, undefined, "", "   "]) assert.equal(format.tracking(empty), null);
});

test("an order goes by the customer's name, else by the number, else it says that there is none", () => {
  assert.equal(format.customerName({ customer: "Aysel", phone: "994500000001" }), "Aysel");
  assert.equal(format.customerName({ customer: "  Aysel  ", phone: null }), "Aysel");
  assert.equal(format.customerName({ customer: null, phone: "994500000001" }), "+994 50 000 00 01");
  assert.equal(format.customerName({ customer: "   ", phone: "994500000001" }), "+994 50 000 00 01");
  assert.equal(format.customerName({ customer: null, phone: null }), "Adsız müşteri");
  assert.equal(format.customerName({ customer: "", phone: "" }), "Adsız müşteri");
});

test("a chat goes by the name, else by the number; Instagram gives neither", () => {
  assert.equal(format.chatName({ name: "Aysel", phone: "994500000001", channel: "whatsapp" }), "Aysel");
  assert.equal(format.chatName({ name: null, phone: "994500000001", channel: "whatsapp" }), "+994 50 000 00 01");
  assert.equal(format.chatName({ name: "  ", phone: "994500000001", channel: "whatsapp" }), "+994 50 000 00 01");
  assert.equal(format.chatName({ name: null, phone: null, channel: "instagram" }), "Instagram müşterisi");
  assert.equal(format.chatName({ name: "Günel", phone: null, channel: "instagram" }), "Günel");
  assert.equal(format.chatName({ name: null, phone: null, channel: "whatsapp" }), "Adsız müşteri");
});

for (const [text, limit, line] of [["Salam", 90, "Salam"], ["  bir\n\niki\t üç  ", 90, "bir iki üç"], ["x".repeat(90), 90, "x".repeat(90)], ["x".repeat(91), 90, `${"x".repeat(89)}…`], ["bir iki üç dörd", 9, "bir iki…"], ["", 90, ""], ["   ", 90, ""], ["a\nb", 2, "a…"]]) {
  test(`${JSON.stringify(text.slice(0, 16))} (${text.length}) fits a line of ${limit} as ${JSON.stringify(line.slice(0, 16))}`, () => {
    const clipped = format.clip(text, limit);
    assert.equal(clipped, line);
    assert.ok(clipped.length <= limit);
    assert.ok(!/\s{2,}|\n/.test(clipped));
  });
}

test("the last message of a chat says who wrote it when it was not the customer", () => {
  assert.equal(format.lastLine({ lastText: "Salam", lastAuthor: "customer" }), "Salam");
  assert.equal(format.lastLine({ lastText: "Salam", lastAuthor: "bot" }), "Bot: Salam");
  assert.equal(format.lastLine({ lastText: "Salam", lastAuthor: "human" }), "Siz: Salam");
  assert.equal(format.lastLine({ lastText: "Salam", lastAuthor: null }), "Salam");
});

test("a last message that is a file without words is called a file", () => {
  assert.equal(format.lastLine({ lastText: "", lastAuthor: "customer" }), "Dosya");
  assert.equal(format.lastLine({ lastText: "  \n ", lastAuthor: "customer" }), "Dosya");
  assert.equal(format.lastLine({ lastText: undefined, lastAuthor: null }), "Dosya");
});

test("a very long last message is cut to one line", () => {
  const line = format.lastLine({ lastText: `Salam\n${"çox uzun mesaj ".repeat(40)}`, lastAuthor: "customer" });
  assert.ok(line.length <= 90 && line.endsWith("…") && !line.includes("\n"));
});

const NOW = Date.parse("2026-12-15T10:00:00Z"); // 14:00 in Baku
const back = (minutes) => new Date(NOW - minutes * 60_000).toISOString();
for (const [minutes, text] of [[0, "şimdi"], [0.5, "şimdi"], [1, "1 dk"], [5, "5 dk"], [59, "59 dk"], [59.9, "59 dk"], [60, "1 sa"], [119, "1 sa"], [120, "2 sa"], [23 * 60 + 59, "23 sa"], [24 * 60, "dün"], [30 * 60, "dün"], [37 * 60, "dün"], [39 * 60, "13 Ara"], [72 * 60, "12 Ara"], [-5, "şimdi"]]) {
  test(`a message of ${minutes} minutes ago is "${text}" in the list`, () => {
    assert.equal(format.since(back(minutes), NOW, "Asia/Baku"), text);
  });
}

test("a time that is missing or unreadable shows nothing instead of \"Invalid Date\"", () => {
  for (const value of [null, undefined, "", "soon", "2026-13-45"]) {
    assert.equal(format.since(value, NOW, "Asia/Baku"), "");
    assert.equal(format.dayTitle(value, NOW, "Asia/Baku"), "");
    assert.equal(format.clock(value, "Asia/Baku"), "");
    assert.equal(format.dayAndClock(value, "Asia/Baku"), "");
  }
});

test("times are shown on the clock of the place asked for", () => {
  assert.equal(format.clock("2026-12-15T10:05:00Z", "Asia/Baku"), "14:05");
  assert.equal(format.clock("2026-12-15T10:05:00Z", "UTC"), "10:05");
  assert.equal(format.dayAndClock("2026-12-14T21:05:00Z", "Asia/Baku"), "15 Ara 01:05");
  assert.match(format.clock("2026-12-15T10:05:00Z"), /^\d{2}:\d{2}$/);
});

for (const [iso, title] of [["2026-12-15T10:00:00Z", "Bugün"], ["2026-12-14T20:00:00Z", "Bugün"], ["2026-12-14T19:59:59Z", "Dün"], ["2026-12-13T20:00:00Z", "Dün"], ["2026-12-13T19:59:59Z", "13 Aralık 2026"], ["2026-01-01T00:00:00Z", "1 Ocak 2026"], ["2025-12-31T19:59:00Z", "31 Aralık 2025"], ["2026-12-15T19:59:00Z", "Bugün"]]) {
  test(`messages of ${iso} stand under "${title}" in Baku`, () => {
    assert.equal(format.dayTitle(iso, NOW, "Asia/Baku"), title);
  });
}

test("the day of a message depends on where the reader is", () => {
  assert.equal(format.dayTitle("2026-12-14T21:00:00Z", NOW, "Asia/Baku"), "Bugün");
  assert.equal(format.dayTitle("2026-12-14T21:00:00Z", NOW, "UTC"), "Dün");
});

test("messages are grouped by day in the order they come", () => {
  const message = (id, at) => ({ id, at });
  const days = format.byDay([message(1, "2026-12-13T08:00:00Z"), message(2, "2026-12-14T08:00:00Z"), message(3, "2026-12-14T19:00:00Z"), message(4, "2026-12-14T20:30:00Z"), message(5, "2026-12-15T09:00:00Z")], NOW, "Asia/Baku");
  assert.deepEqual(days.map((day) => [day.day, day.messages.map((item) => item.id)]), [["13 Aralık 2026", [1]], ["Dün", [2, 3]], ["Bugün", [4, 5]]]);
  assert.deepEqual(format.byDay([], NOW, "Asia/Baku"), []);
});

test("one day of messages is one group, and a message without a time does not break the list", () => {
  const days = format.byDay([{ id: 1, at: "2026-12-15T05:00:00Z" }, { id: 2, at: "2026-12-15T06:00:00Z" }, { id: 3, at: "" }], NOW, "Asia/Baku");
  assert.deepEqual(days.map((day) => [day.day, day.messages.length]), [["Bugün", 2], ["", 1]]);
});

const store = (key, change = {}) => ({ key, name: key, mode: "live", power: { on: true, mode: "on", hours: null, offToday: false, text: "" }, connections: { whatsapp: true, shopify: true, ai: true }, today: { orders: 1, confirmed: 2, cancelRequests: 3, undelivered: 4, botReplies: 5 }, waiting: 6, problems: [], ...change });

test("today over all stores is the sum of the stores", () => {
  assert.deepEqual(format.totals([store("a"), store("b"), store("c", { waiting: 0 })]), { orders: 3, confirmed: 6, cancelRequests: 9, undelivered: 12, waiting: 12 });
  assert.deepEqual(format.totals([store("a")]), { orders: 1, confirmed: 2, cancelRequests: 3, undelivered: 4, waiting: 6 });
});

test("without a store there is nothing to count, and nothing breaks", () => {
  assert.deepEqual(format.totals([]), { orders: 0, confirmed: 0, cancelRequests: 0, undelivered: 0, waiting: 0 });
  assert.deepEqual(format.allProblems([]), []);
});

test("every open problem is listed with the store it belongs to", () => {
  const problem = (key) => ({ key, title: key, text: "", since: "2026-12-15T10:00:00Z" });
  const problems = format.allProblems([store("a", { name: "A", problems: [problem("ai-down")] }), store("b", { name: "B" }), store("c", { name: "C", problems: [problem("ai-down"), problem("token")] })]);
  assert.deepEqual(problems.map((item) => [item.id, item.store, item.key]), [["a/ai-down", "A", "ai-down"], ["c/ai-down", "C", "ai-down"], ["c/token", "C", "token"]]);
  assert.equal(new Set(problems.map((item) => item.id)).size, problems.length);
});

for (const [power, text, tone] of [
  [{ on: true, mode: "on", offToday: false }, "Açık", "ok"],
  [{ on: true, mode: "auto", offToday: false }, "Açık", "ok"],
  [{ on: false, mode: "off", offToday: false }, "Kapalı", "bad"],
  [{ on: false, mode: "on", offToday: true }, "Bugünlük kapalı", "warn"],
  [{ on: false, mode: "auto", offToday: true }, "Bugünlük kapalı", "warn"],
  [{ on: false, mode: "auto", offToday: false }, "Çalışma saati dışında", "warn"],
]) {
  test(`a switch that is ${JSON.stringify(power)} is called "${text}"`, () => {
    assert.deepEqual(format.powerLabel(power), { text, tone });
  });
}

for (const [power, choices] of [
  [{ mode: "on", offToday: false }, ["off", "today", "hours"]],
  [{ mode: "off", offToday: false }, ["on", "hours"]],
  [{ mode: "on", offToday: true }, ["on", "off", "hours"]],
  [{ mode: "auto", offToday: false }, ["on", "off", "today", "hours"]],
  [{ mode: "auto", offToday: true }, ["on", "off", "hours"]],
]) {
  test(`a switch that is ${JSON.stringify(power)} offers ${choices.join(", ")}`, () => {
    assert.deepEqual(format.powerChoices(power), choices);
  });
}

for (const [from, to, value] of [["09:00", "18:00", "09:00-18:00"], ["20:00", "09:00", "20:00-09:00"], ["00:00", "23:59", "00:00-23:59"], ["23:59", "00:00", "23:59-00:00"], ["00:00", "00:01", "00:00-00:01"]]) {
  test(`working hours from ${from} to ${to} are fine, also over midnight`, () => {
    assert.equal(format.hoursValue(from, to), value);
  });
}

for (const [from, to] of [["09:00", "09:00"], ["00:00", "00:00"], ["", "18:00"], ["09:00", ""], ["", ""], ["9:00", "18:00"], ["09:00", "24:00"], ["09:60", "18:00"], ["09:00:00", "18:00"], ["09.00", "18.00"], ["0900", "1800"], ["09:00 ", "18:00"], ["ab:cd", "18:00"], ["09:00-18:00", "18:00"]]) {
  test(`working hours from ${JSON.stringify(from)} to ${JSON.stringify(to)} are not sent`, () => {
    assert.equal(format.hoursValue(from, to), null);
  });
}

test("what the hours form sends is what the bot's own check takes", async () => {
  const bot = await demo();
  for (const [from, to] of [["09:00", "18:00"], ["20:00", "09:00"], ["23:59", "00:00"]]) {
    assert.deepEqual(await bot.post("power", { store: "sibotes", action: "hours", hours: format.hoursValue(from, to) }), OK);
  }
});

for (const [hours, ends] of [["09:00–18:00", ["09:00", "18:00"]], ["20:00-09:00", ["20:00", "09:00"]], [" 08:30 – 17:45 ", ["08:30", "17:45"]], ["10:00—19:00", ["10:00", "19:00"]], [null, ["09:00", "18:00"]], [undefined, ["09:00", "18:00"]], ["", ["09:00", "18:00"]], ["always", ["09:00", "18:00"]], ["25:00–26:00", ["09:00", "18:00"]], ["9–18", ["09:00", "18:00"]]]) {
  test(`the hours form opens on ${ends.join(" to ")} when the bot runs ${JSON.stringify(hours)}`, () => {
    assert.deepEqual(format.hoursEnds(hours), ends);
  });
}

// ---------------------------------------------------------------------------------------------
// The store that is chosen for the whole section
// ---------------------------------------------------------------------------------------------

/** A browser's storage, as far as the section uses it. */
function shelf(start = {}) {
  const kept = new Map(Object.entries(start));
  return { kept, getItem: (name) => (kept.has(name) ? kept.get(name) : null), setItem: (name, value) => void kept.set(name, String(value)), removeItem: (name) => void kept.delete(name) };
}
const shop = (key, name = key, more = {}) => ({ key, name, ...more });
const THREE = [shop("sibotes", "Sibotes"), shop("belviamed", "BelviaMed"), shop("numune", "Nümunə Butik")];
const SEVEN = [...THREE, shop("gul_evi", "Gül Evi"), shop("iki_qardas", "İki Qardaş"), shop("store6", "Şəki Halva"), shop("store7", "IŞIQ Optika")];

for (const [count, shape] of [[0, "none"], [1, "none"], [2, "chips"], [3, "chips"], [5, "chips"], [6, "picker"], [7, "picker"], [40, "picker"]]) {
  test(`with ${count} stores the store choice is offered as: ${shape}`, () => {
    assert.equal(stores.storeFilterShape(count), shape);
  });
}

test("up to five stores stand side by side; the sixth turns the chips into a list to search in", () => {
  assert.equal(stores.CHIP_LIMIT, 5);
  assert.equal(stores.storeFilterShape(stores.CHIP_LIMIT), "chips");
  assert.equal(stores.storeFilterShape(stores.CHIP_LIMIT + 1), "picker");
  assert.equal(stores.storeFilterShape(THREE.length), "chips");
  assert.equal(stores.storeFilterShape(SEVEN.length), "picker");
});

test("the chosen store is remembered under one name, as the store's key", () => {
  const box = shelf();
  stores.saveStore("belviamed", box);
  assert.deepEqual([...box.kept], [["mithra-whatsapp-store", "belviamed"]]);
  assert.equal(stores.readStore(box), "belviamed");
  stores.saveStore("sibotes", box);
  assert.deepEqual([...box.kept], [["mithra-whatsapp-store", "sibotes"]]);
});

test("\"all stores\" is remembered by keeping nothing", () => {
  const box = shelf({ "mithra-whatsapp-store": "sibotes", "something-else": "stays" });
  stores.saveStore("", box);
  assert.deepEqual([...box.kept], [["something-else", "stays"]]);
  assert.equal(stores.readStore(box), "");
  assert.equal(stores.readStore(shelf()), "");
});

for (const value of ["Sibotes", "si botes", "si-botes", "1store", "_store", "<script>", "sibotes/1", "sibotes\n", " sibotes", "", "store=1", "ə_store", "a".repeat(5) + "!"]) {
  test(`${JSON.stringify(value)} is not a store's key: it is neither remembered nor read back`, () => {
    const box = shelf({ "mithra-whatsapp-store": "sibotes" });
    stores.saveStore(value, box);
    assert.equal(box.kept.size, 0);
    assert.equal(stores.readStore(shelf({ "mithra-whatsapp-store": value })), "");
  });
}

test("only a text is read back from the storage, whatever else lies there", () => {
  for (const value of [5, true, {}, [], ["sibotes"], null, undefined]) assert.equal(stores.readStore({ getItem: () => value, setItem() {}, removeItem() {} }), "");
});

test("a browser that refuses storage does not break the section", () => {
  const refusing = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("full"); }, removeItem() { throw new Error("denied"); } };
  assert.equal(stores.readStore(refusing), "");
  assert.doesNotThrow(() => stores.saveStore("sibotes", refusing));
  assert.doesNotThrow(() => stores.saveStore("", refusing));
  assert.equal(stores.readStore(null), "");
  assert.doesNotThrow(() => stores.saveStore("sibotes", null));
  // Without a browser at all, as on the server.
  assert.equal(typeof stores.readStore(), "string");
});

test("a remembered store the bot no longer has means all stores", () => {
  const box = shelf({ "mithra-whatsapp-store": "closed_shop" });
  assert.equal(stores.readStore(box), "closed_shop");
  assert.equal(stores.chosenStore(THREE, stores.readStore(box)), "");
  assert.deepEqual(stores.shownStores(THREE, stores.chosenStore(THREE, stores.readStore(box))), THREE);
  // Nothing is thrown away by reading: the store may only be away for a moment.
  assert.equal(box.kept.get("mithra-whatsapp-store"), "closed_shop");
});

for (const [wanted, chosen] of [["sibotes", "sibotes"], ["belviamed", "belviamed"], ["numune", "numune"], ["", ""], ["nostore", ""], ["Sibotes", ""], ["sibotes ", ""], [null, ""], [undefined, ""], [0, ""], [["sibotes"], ""], [{ key: "sibotes" }, ""]]) {
  test(`with three stores, wanting ${JSON.stringify(wanted)} shows ${chosen || "all stores"}`, () => {
    assert.equal(stores.chosenStore(THREE, wanted), chosen);
  });
}

test("with a single store, or none, there is nothing to choose: all of them are shown", () => {
  assert.equal(stores.chosenStore([shop("sibotes")], "sibotes"), "");
  assert.equal(stores.chosenStore([], "sibotes"), "");
  assert.equal(stores.chosenStore([shop("sibotes"), shop("belviamed")], "sibotes"), "sibotes");
});

test("a choice shows that store alone, and no choice shows them all, in the bot's order", () => {
  assert.deepEqual(stores.shownStores(THREE, "belviamed").map((store) => store.key), ["belviamed"]);
  assert.deepEqual(stores.shownStores(THREE, "").map((store) => store.key), ["sibotes", "belviamed", "numune"]);
  assert.deepEqual(stores.shownStores(THREE, "nostore"), []);
  assert.deepEqual(stores.shownStores([], ""), []);
  const all = stores.shownStores(THREE, "");
  assert.notEqual(all, THREE);
  assert.equal(all[0], THREE[0]);
});

for (const [typed, found] of [
  ["", ["sibotes", "belviamed", "numune", "gul_evi", "iki_qardas", "store6", "store7"]],
  ["   ", ["sibotes", "belviamed", "numune", "gul_evi", "iki_qardas", "store6", "store7"]],
  ["belvia", ["belviamed"]],
  ["BELVIA", ["belviamed"]],
  ["  Med ", ["belviamed"]],
  ["nümunə", ["numune"]],
  ["NÜMUNƏ", ["numune"]],
  ["numune", ["numune"]],
  ["gül", ["gul_evi"]],
  ["gul_", ["gul_evi"]],
  ["QARDAŞ", ["iki_qardas"]],
  ["i", ["sibotes", "belviamed", "numune", "gul_evi", "iki_qardas", "store6", "store7"]],
  // The dotted and the dotless i are told apart by nobody who types in a hurry, or in capitals.
  ["işıq", ["store7"]],
  ["ISIQ", []],
  ["IŞIQ", ["store7"]],
  ["ışıq", ["store7"]],
  ["İŞİQ", ["store7"]],
  ["SIBOTES", ["sibotes"]],
  ["sıbotes", ["sibotes"]],
  ["İKİ", ["iki_qardas"]],
  ["iki", ["iki_qardas"]],
  ["store", ["store6", "store7"]],
  ["halva", ["store6"]],
  ["e", ["sibotes", "belviamed", "numune", "gul_evi", "store6", "store7"]],
  ["zzz", []],
  ["sibotes belviamed", []],
]) {
  test(`searching the stores for ${JSON.stringify(typed)} finds ${found.join(", ") || "none"}`, () => {
    assert.deepEqual(stores.searchStores(SEVEN, typed).map((store) => store.key), found);
  });
}

test("searching the stores changes nothing in the list, and survives a store without a name", () => {
  const list = [shop("sibotes", "Sibotes"), { key: "nameless" }, { key: "odd", name: null }];
  assert.deepEqual(stores.searchStores(list, "less").map((store) => store.key), ["nameless"]);
  assert.deepEqual(stores.searchStores(list, "null"), []);
  assert.equal(list.length, 3);
  assert.notEqual(stores.searchStores(list, ""), list);
});

const pipe = (awaiting, confirmed, shipped, toCall) => ({ pipeline: { awaiting, confirmed, shipped, toCall } });

test("the stages over all stores are the sum of the stores", () => {
  assert.deepEqual(stores.pipelineOf([pipe(1, 2, 3, 4), pipe(10, 20, 30, 40), pipe(0, 0, 0, 0)]), { awaiting: 11, confirmed: 22, shipped: 33, toCall: 44 });
  assert.deepEqual(stores.pipelineOf([pipe(1, 2, 3, 4)]), { awaiting: 1, confirmed: 2, shipped: 3, toCall: 4 });
  assert.deepEqual(stores.pipelineOf([pipe(0, 0, 0, 0)]), { awaiting: 0, confirmed: 0, shipped: 0, toCall: 0 });
});

test("an older bot reports no stages: then there is nothing to show, which is not the same as zero", () => {
  assert.equal(stores.pipelineOf([]), null);
  assert.equal(stores.pipelineOf([{}, {}]), null);
  assert.equal(stores.pipelineOf([{ pipeline: undefined }, { pipeline: null }]), null);
  assert.equal(stores.pipelineOf([{ pipeline: "soon" }, { pipeline: 5 }]), null);
});

test("stores of a newer and an older bot side by side count what is reported", () => {
  assert.deepEqual(stores.pipelineOf([{}, pipe(1, 2, 3, 4), { pipeline: null }]), { awaiting: 1, confirmed: 2, shipped: 3, toCall: 4 });
});

test("a stage count that is missing or is no number counts as none", () => {
  assert.deepEqual(stores.pipelineOf([{ pipeline: {} }]), { awaiting: 0, confirmed: 0, shipped: 0, toCall: 0 });
  assert.deepEqual(stores.pipelineOf([{ pipeline: { awaiting: "3", confirmed: null, shipped: -2, toCall: Number.NaN } }]), { awaiting: 0, confirmed: 0, shipped: 0, toCall: 0 });
  assert.deepEqual(stores.pipelineOf([{ pipeline: { awaiting: 2.9, confirmed: Infinity, shipped: 1, toCall: 1, extra: 50 } }]), { awaiting: 2, confirmed: 0, shipped: 1, toCall: 1 });
});

test("summing the stages changes none of the stores", () => {
  const first = pipe(1, 1, 1, 1);
  stores.pipelineOf([first, pipe(2, 2, 2, 2)]);
  assert.deepEqual(first, pipe(1, 1, 1, 1));
});

// ---------------------------------------------------------------------------------------------
// What can be done to an order, and to many at once
// ---------------------------------------------------------------------------------------------

for (const [order, can] of [
  [{ actions: ["ship"] }, ["ship"]],
  [{ actions: ["deliver", "return", "undo"] }, ["deliver", "return", "undo"]],
  [{ actions: ["undo", "return", "deliver"] }, ["deliver", "return", "undo"]],
  [{ actions: ["resend", "confirm"] }, ["confirm", "resend"]],
  [{ actions: ["confirm", "confirm", "ship"] }, ["confirm", "ship"]],
  [{ actions: [] }, []],
  [{ actions: ["refund", "archive"] }, []],
  [{ actions: ["ship", "refund", 5, null, { a: 1 }, "SHIP", " ship"] }, ["ship"]],
  // The list is the newer word: it wins over the flags, also when it is empty.
  [{ actions: [], canConfirm: true, canResend: true }, []],
  [{ actions: ["ship"], canConfirm: true }, ["ship"]],
  // An older bot only has the two flags.
  [{ canConfirm: true, canResend: true }, ["confirm", "resend"]],
  [{ canConfirm: true, canResend: false }, ["confirm"]],
  [{ canConfirm: false, canResend: true }, ["resend"]],
  [{ canConfirm: false, canResend: false }, []],
  [{}, []],
  [{ canConfirm: "yes", canResend: 1 }, []],
  [{ actions: "ship", canConfirm: true }, ["confirm"]],
  [{ actions: null, canResend: true }, ["resend"]],
  [{ actions: { ship: true } }, []],
]) {
  test(`an order that says ${JSON.stringify(order)} takes: ${can.join(", ") || "nothing"}`, () => {
    assert.deepEqual(actions.orderActions(order), can);
  });
}

test("the actions are six, the bulk ones are the routine three, and a return is never among them", () => {
  assert.deepEqual(actions.ORDER_ACTIONS, ["confirm", "resend", "ship", "deliver", "return", "undo"]);
  assert.deepEqual(actions.BULK_ACTIONS, ["confirm", "ship", "deliver"]);
  for (const action of actions.BULK_ACTIONS) assert.ok(actions.ORDER_ACTIONS.includes(action));
});

test("an order is told apart by its store and its number together", () => {
  assert.equal(actions.orderKey({ store: "sibotes", id: "5001046" }), "sibotes/5001046");
  assert.notEqual(actions.orderKey({ store: "sibotes", id: "1" }), actions.orderKey({ store: "belviamed", id: "1" }));
  assert.equal(actions.orderKey({ store: "sibotes", id: "1", name: "#1", extra: true }), "sibotes/1");
});

const shownOrder = (id, can, store = "sibotes") => ({ store, id: String(id), name: `#${id}`, actions: can });
const LIST = [shownOrder(1, ["confirm", "resend"]), shownOrder(2, ["ship"]), shownOrder(3, ["deliver", "return", "undo"]), shownOrder(4, []), shownOrder(5, ["ship"], "belviamed"), shownOrder(6, ["undo"])];

test("an order that left the list after a refresh is no longer chosen", () => {
  assert.deepEqual(actions.keepShown(["sibotes/2", "sibotes/99", "belviamed/5"], LIST), ["sibotes/2", "belviamed/5"]);
  assert.deepEqual(actions.keepShown(["sibotes/99"], LIST), []);
  assert.deepEqual(actions.keepShown([], LIST), []);
  assert.deepEqual(actions.keepShown(["sibotes/1"], []), []);
  // The same number in another store is another order.
  assert.deepEqual(actions.keepShown(["belviamed/2", "sibotes/5"], LIST), []);
});

test("what stays chosen keeps the order in which it was chosen, each order once", () => {
  assert.deepEqual(actions.keepShown(["sibotes/3", "sibotes/1", "sibotes/3", "sibotes/2", "sibotes/1"], LIST), ["sibotes/3", "sibotes/1", "sibotes/2"]);
  const chosen = ["sibotes/1", "sibotes/99"];
  actions.keepShown(chosen, LIST);
  assert.deepEqual(chosen, ["sibotes/1", "sibotes/99"]);
});

test("choosing and releasing orders, one or all that are shown", () => {
  assert.deepEqual(actions.toggleKeys([], ["a"], true), ["a"]);
  assert.deepEqual(actions.toggleKeys(["a"], ["b"], true), ["a", "b"]);
  assert.deepEqual(actions.toggleKeys(["a", "b"], ["a"], false), ["b"]);
  assert.deepEqual(actions.toggleKeys(["a", "b"], ["c"], false), ["a", "b"]);
  // Choosing what is already chosen changes nothing, and each order is chosen once.
  assert.deepEqual(actions.toggleKeys(["b", "a"], ["a"], true), ["b", "a"]);
  assert.deepEqual(actions.toggleKeys(["b"], ["a", "b", "c", "a"], true), ["b", "a", "c"]);
  assert.deepEqual(actions.toggleKeys(["a", "b", "c"], ["a", "b", "c"], false), []);
  assert.deepEqual(actions.toggleKeys(["a"], [], true), ["a"]);
  assert.deepEqual(actions.toggleKeys(["a"], [], false), ["a"]);
  const before = ["a"];
  actions.toggleKeys(before, ["b"], true);
  assert.deepEqual(before, ["a"]);
});

for (const [selected, choices] of [
  [[], []],
  [["sibotes/1"], ["confirm"]],
  [["sibotes/2"], ["ship"]],
  [["sibotes/3"], ["deliver"]],
  [["sibotes/4"], []],
  [["sibotes/6"], []],
  [["sibotes/1", "sibotes/2"], ["confirm", "ship"]],
  [["sibotes/3", "sibotes/1"], ["confirm", "deliver"]],
  [["sibotes/1", "sibotes/2", "sibotes/3", "sibotes/4", "belviamed/5", "sibotes/6"], ["confirm", "ship", "deliver"]],
  [["sibotes/4", "sibotes/6", "belviamed/5"], ["ship"]],
  [["sibotes/99"], []],
  [["belviamed/2"], []],
]) {
  test(`with ${selected.join(", ") || "nothing"} chosen the bulk bar offers: ${choices.join(", ") || "nothing"}`, () => {
    assert.deepEqual(actions.bulkChoices(LIST, selected), choices);
  });
}

test("a bulk action never offers a return, a resend or an undo, even when every chosen order takes them", () => {
  assert.deepEqual(actions.bulkChoices([shownOrder(1, ["resend", "return", "undo"])], ["sibotes/1"]), []);
});

test("an older bot's orders can still be confirmed in bulk, from their flag", () => {
  const old = [{ store: "sibotes", id: "1", canConfirm: true, canResend: true }, { store: "sibotes", id: "2", canConfirm: false, canResend: false }];
  assert.deepEqual(actions.bulkChoices(old, ["sibotes/1", "sibotes/2"]), ["confirm"]);
  assert.deepEqual(actions.bulkPlan(old, ["sibotes/1", "sibotes/2"], "confirm"), { targets: [{ store: "sibotes", id: "1" }], skipped: ["sibotes/2"] });
});

test("a bulk change goes to the chosen orders that take it; the others are passed over, not sent", () => {
  const all = LIST.map(actions.orderKey);
  assert.deepEqual(actions.bulkPlan(LIST, all, "ship"), { targets: [{ store: "sibotes", id: "2" }, { store: "belviamed", id: "5" }], skipped: ["sibotes/1", "sibotes/3", "sibotes/4", "sibotes/6"] });
  assert.deepEqual(actions.bulkPlan(LIST, all, "confirm"), { targets: [{ store: "sibotes", id: "1" }], skipped: ["sibotes/2", "sibotes/3", "sibotes/4", "belviamed/5", "sibotes/6"] });
  assert.deepEqual(actions.bulkPlan(LIST, all, "deliver").targets, [{ store: "sibotes", id: "3" }]);
  assert.deepEqual(actions.bulkPlan(LIST, all, "return").targets, [{ store: "sibotes", id: "3" }]);
});

test("a bulk plan holds only orders that are chosen and still shown, in the order of the list", () => {
  assert.deepEqual(actions.bulkPlan(LIST, ["belviamed/5", "sibotes/2", "sibotes/99"], "ship"), { targets: [{ store: "sibotes", id: "2" }, { store: "belviamed", id: "5" }], skipped: [] });
  assert.deepEqual(actions.bulkPlan(LIST, [], "ship"), { targets: [], skipped: [] });
  assert.deepEqual(actions.bulkPlan([], ["sibotes/2"], "ship"), { targets: [], skipped: [] });
  assert.deepEqual(actions.bulkPlan(LIST, ["sibotes/4"], "ship"), { targets: [], skipped: ["sibotes/4"] });
  // Only what the bot needs to find the order is sent.
  assert.deepEqual(Object.keys(actions.bulkPlan(LIST, ["sibotes/2"], "ship").targets[0]), ["store", "id"]);
});

for (const [length, size, sizes] of [[0, 100, []], [1, 100, [1]], [99, 100, [99]], [100, 100, [100]], [101, 100, [100, 1]], [200, 100, [100, 100]], [250, 100, [100, 100, 50]], [5, 2, [2, 2, 1]], [3, 1, [1, 1, 1]], [3, 0, [1, 1, 1]], [3, -4, [1, 1, 1]], [3, Number.NaN, [1, 1, 1]], [5, 2.9, [2, 2, 1]], [2, 1000, [2]]]) {
  test(`${length} orders in pieces of ${size} are sent as ${JSON.stringify(sizes)}`, () => {
    const list = Array.from({ length }, (_, index) => index);
    const parts = actions.chunks(list, size);
    assert.deepEqual(parts.map((part) => part.length), sizes);
    assert.deepEqual(parts.flat(), list);
  });
}

test("without a size, a long list goes in pieces of a hundred", () => {
  assert.deepEqual(actions.chunks(Array.from({ length: 201 }, (_, index) => index)).map((part) => part.length), [100, 100, 1]);
});

const plan = (targets, skipped = []) => ({ targets: targets.map((id) => ({ store: "sibotes", id: String(id) })), skipped });
const done = (id, store = "sibotes") => ({ store, id: String(id), ok: true });
const refusedBy = (id, error = "Yalnız təsdiqlənmiş sifariş karqoya verilə bilər.", code = "not-allowed") => ({ store: "sibotes", id: String(id), ok: false, code, error });

test("a bulk change that went through everywhere leaves nothing chosen", () => {
  assert.deepEqual(actions.bulkOutcome(plan([1, 2, 3]), [done(1), done(2), done(3)]), { done: 3, left: 0, keep: [], error: null });
});

test("what a bulk change did not reach stays chosen: the orders passed over and the orders refused", () => {
  assert.deepEqual(actions.bulkOutcome(plan([1, 2, 3], ["sibotes/8", "sibotes/9"]), [done(1), refusedBy(2), done(3)]), {
    done: 2,
    left: 3,
    keep: ["sibotes/8", "sibotes/9", "sibotes/2"],
    error: "Yalnız təsdiqlənmiş sifariş karqoya verilə bilər.",
  });
});

test("the reason shown for a bulk change is the bot's sentence about the first order it refused", () => {
  assert.equal(actions.bulkOutcome(plan([1, 2, 3]), [refusedBy(3, "üçüncü"), refusedBy(1, "birinci"), refusedBy(2, "ikinci")]).error, "birinci");
  assert.equal(actions.bulkOutcome(plan([1, 2]), [refusedBy(1, "   "), refusedBy(2, "  ikinci  ")]).error, "ikinci");
  assert.equal(actions.bulkOutcome(plan([1, 2]), [refusedBy(1, ""), refusedBy(2, null)]).error, null);
  assert.equal(actions.bulkOutcome(plan([1]), [{ store: "sibotes", id: "1", ok: false, error: 5 }]).error, null);
  // What the bot says about an order that went through is not a reason.
  assert.equal(actions.bulkOutcome(plan([1]), [{ ...done(1), error: "yaxşı" }]).error, null);
});

test("an order the bot said nothing about counts as not changed", () => {
  assert.deepEqual(actions.bulkOutcome(plan([1, 2]), [done(1)]), { done: 1, left: 1, keep: ["sibotes/2"], error: null });
  assert.deepEqual(actions.bulkOutcome(plan([1, 2]), []), { done: 0, left: 2, keep: ["sibotes/1", "sibotes/2"], error: null });
});

test("an answer that is not a list, or holds things that are no answers, changes nothing", () => {
  for (const results of [undefined, null, "ok", 5, {}, [null, 5, "x", {}, { store: "sibotes" }, { id: "1", ok: true }, { store: 1, id: 1, ok: true }]]) {
    assert.deepEqual(actions.bulkOutcome(plan([1]), results), { done: 0, left: 1, keep: ["sibotes/1"], error: null });
  }
});

test("only a plain yes counts as done, and the first answer about an order is the one that counts", () => {
  for (const ok of ["true", 1, null, undefined, "yes"]) assert.equal(actions.bulkOutcome(plan([1]), [{ store: "sibotes", id: "1", ok }]).done, 0);
  assert.deepEqual(actions.bulkOutcome(plan([1]), [refusedBy(1, "yox"), done(1)]), { done: 0, left: 1, keep: ["sibotes/1"], error: "yox" });
  assert.equal(actions.bulkOutcome(plan([1]), [done(1), refusedBy(1, "yox")]).done, 1);
});

test("answers about orders that were not asked about are not counted", () => {
  assert.deepEqual(actions.bulkOutcome(plan([1]), [done(1), done(2), done(1, "belviamed"), refusedBy(7, "başqa")]), { done: 1, left: 0, keep: [], error: null });
});

test("a bulk change with nothing to send only reports what it passed over", () => {
  assert.deepEqual(actions.bulkOutcome(plan([], ["sibotes/4"]), []), { done: 0, left: 1, keep: ["sibotes/4"], error: null });
  assert.deepEqual(actions.bulkOutcome(plan([]), []), { done: 0, left: 0, keep: [], error: null });
});

test("a whole bulk change, from the choice to what stays chosen", () => {
  const selected = LIST.map(actions.orderKey);
  const made = actions.bulkPlan(LIST, selected, "ship");
  const outcome = actions.bulkOutcome(made, [done(2), { store: "belviamed", id: "5", ok: false, code: "gone", error: "Bu sifariş artıq yoxdur." }]);
  assert.deepEqual(outcome, { done: 1, left: 5, keep: ["sibotes/1", "sibotes/3", "sibotes/4", "sibotes/6", "belviamed/5"], error: "Bu sifariş artıq yoxdur." });
  // After the refresh the order that is gone is not in the list any more, and so not chosen either.
  assert.deepEqual(actions.keepShown(outcome.keep, LIST.filter((order) => order.id !== "5")), ["sibotes/1", "sibotes/3", "sibotes/4", "sibotes/6"]);
});

// Sending a bulk change

const refs = (length) => Array.from({ length }, (_, index) => ({ store: "sibotes", id: String(index + 1) }));
/** Plays the bridge for bulk changes: answers every order with a yes, or as `answer` says. */
function bulkBridge(answer = (body) => ({ ok: true, results: body.orders.map((order) => ({ ...order, ok: true })) })) {
  const sent = [];
  let open = 0;
  const post = async (path, body) => {
    sent.push({ path, body, open: ++open });
    await new Promise((next) => setTimeout(next, 1));
    open--;
    return answer(body, sent.length);
  };
  return { sent, post };
}

test("a bulk change of up to a hundred orders is one call with the action and the orders", async () => {
  const { sent, post } = bulkBridge();
  const results = await client.sendBulk("ship", refs(3), post);
  assert.deepEqual(sent.map(({ path, body }) => [path, body]), [["orders/bulk", { action: "ship", orders: refs(3) }]]);
  assert.deepEqual(results, refs(3).map((order) => ({ ...order, ok: true })));
});

for (const [length, sizes] of [[1, [1]], [100, [100]], [101, [100, 1]], [250, [100, 100, 50]]]) {
  test(`a bulk change of ${length} orders goes to the bot as ${JSON.stringify(sizes)}, one piece after another`, async () => {
    const { sent, post } = bulkBridge();
    const results = await client.sendBulk("confirm", refs(length), post);
    assert.deepEqual(sent.map(({ body }) => body.orders.length), sizes);
    assert.ok(sent.every(({ body }) => body.action === "confirm" && body.orders.length <= actions.BULK_LIMIT));
    // Never two pieces at once: the bot changes them in the order they were chosen.
    assert.ok(sent.every(({ open }) => open === 1));
    assert.deepEqual(results.map(({ store, id }) => ({ store, id })), refs(length));
  });
}

test("a bulk change of no orders asks the bot nothing", async () => {
  const { sent, post } = bulkBridge();
  assert.deepEqual(await client.sendBulk("ship", [], post), []);
  assert.equal(sent.length, 0);
});

test("a bulk change the bot refuses as a whole fails like any other change", async () => {
  for (const code of ["not-found", "bad-request", "expired", "offline", "asleep"]) {
    const { post } = bulkBridge(() => { throw new client.BotError(code); });
    const error = await failure(() => client.sendBulk("ship", refs(2), post));
    assert.ok(error instanceof client.BotError);
    assert.equal(error.code, code);
  }
});

test("an older bot that does not know bulk changes gets the sentence about an older bot", async () => {
  bridgeAnswers({ status: 404, json: { code: "not-found" } });
  const error = await failure(() => client.sendBulk("ship", refs(2)));
  assert.equal(error.code, "not-found");
  assert.equal(error.message, new client.BotError("outdated").message);
  assert.match(error.message, /desteklemiyor/);
});

test("a piece that fails after others went through does not hide what they did", async () => {
  const { sent, post } = bulkBridge((body, call) => {
    if (call === 2) throw new client.BotError("offline");
    return { ok: true, results: body.orders.map((order) => ({ ...order, ok: true })) };
  });
  const results = await client.sendBulk("ship", refs(250), post);
  assert.equal(sent.length, 3);
  assert.equal(results.length, 250);
  assert.deepEqual([results.slice(0, 100).every((result) => result.ok), results.slice(100, 200).every((result) => !result.ok && result.code === "offline" && result.error.trim()), results.slice(200).every((result) => result.ok)], [true, true, true]);
  const outcome = actions.bulkOutcome({ targets: refs(250), skipped: [] }, results);
  assert.deepEqual([outcome.done, outcome.left, outcome.keep.length, outcome.error], [150, 100, 100, new client.BotError("offline").message]);
});

test("a failure that is no bot error is still reported in words", async () => {
  const { post } = bulkBridge((body, call) => {
    if (call === 2) throw new TypeError("boom");
    return { ok: true, results: body.orders.map((order) => ({ ...order, ok: true })) };
  });
  const results = await client.sendBulk("ship", refs(101), post);
  assert.deepEqual([results[100].ok, results[100].code, results[100].error], [false, "failed", new client.BotError("failed").message]);
  assert.ok(!results[100].error.includes("boom"));
});

test("an answer without a list of results is taken as no answer about any order", async () => {
  for (const answer of [{}, { ok: true }, { ok: true, results: "all" }, { ok: true, results: null }, null, undefined]) {
    const { post } = bulkBridge(() => answer);
    assert.deepEqual(await client.sendBulk("ship", refs(2), post), []);
  }
  const { post } = bulkBridge(() => ({ ok: true }));
  assert.deepEqual(actions.bulkOutcome({ targets: refs(2), skipped: [] }, await client.sendBulk("ship", refs(2), post)), { done: 0, left: 2, keep: ["sibotes/1", "sibotes/2"], error: null });
});

test("a bulk change reaches the bridge as one POST with JSON", async () => {
  const calls = bridgeAnswers({ json: { ok: true, results: [{ store: "sibotes", id: "1", ok: true }, { store: "sibotes", id: "2", ok: false, code: "gone", error: "Bu sifariş artıq yoxdur." }] } });
  const results = await client.sendBulk("deliver", refs(2));
  assert.deepEqual([calls.length, calls[0].url, calls[0].method, calls[0].headers["content-type"], calls[0].body], [1, "/api/whatsapp/orders/bulk", "POST", "application/json", JSON.stringify({ action: "deliver", orders: refs(2) })]);
  assert.deepEqual(results.map((result) => result.ok), [true, false]);
});

test("a bulk change through the bridge reaches the example bot and comes back per order", async () => {
  const bot = await demo();
  const post = async (path, body) => {
    const { status, json } = await bot.post(path, body);
    if (status !== 200) throw new client.BotError(json.code, json.error);
    return json;
  };
  const { orders } = (await bot.get("orders")).json;
  const selected = orders.map(actions.orderKey);
  assert.deepEqual(actions.bulkChoices(orders, selected), ["confirm", "ship", "deliver"]);
  const made = actions.bulkPlan(orders, selected, "ship");
  assert.deepEqual(made.targets.map(actions.orderKey), ["numune/5003012", "sibotes/5001046", "sibotes/5001044", "belviamed/5002016"]);
  const outcome = actions.bulkOutcome(made, await client.sendBulk("ship", made.targets, post));
  assert.deepEqual([outcome.done, outcome.left, outcome.keep.length, outcome.error], [4, 13, 13, null]);
  const after = (await bot.get("orders")).json;
  assert.deepEqual([after.counts.confirmed, after.counts.shipped], [0, 6]);
  // What stays chosen is still in the list, and none of it takes the same step again.
  assert.deepEqual(actions.keepShown(outcome.keep, after.orders), outcome.keep);
  assert.deepEqual(actions.bulkPlan(after.orders, outcome.keep, "ship").targets, []);
});

// ---------------------------------------------------------------------------------------------
// The orders of a filter as a file
// ---------------------------------------------------------------------------------------------

const BOM = "\uFEFF";
const HEAD = "Mağaza,Sipariş no,Tarih,Müşteri,Telefon,Ürünler,Tutar,Durum,Konum,Not";
/** Reads a file the way a spreadsheet does: quoted cells may hold separators, quotes and line breaks. */
function readCsv(text, separator = ",") {
  const rows = [];
  let cells = [];
  let cell = "";
  let quoted = false;
  for (let at = 0; at < text.length; at++) {
    const letter = text[at];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (text[at + 1] === '"') { cell += '"'; at++; }
      else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === separator) { cells.push(cell); cell = ""; }
    else if (letter === "\r" && text[at + 1] === "\n") { cells.push(cell); rows.push(cells); cells = []; cell = ""; at++; }
    else cell += letter;
  }
  assert.equal(cell, "");
  assert.equal(cells.length, 0);
  return rows;
}
const sold = (change = {}) => ({
  store: "sibotes", storeName: "Sibotes", id: "5001046", name: "#1046", customer: "Nigar", phone: "994500000003", items: "Kollagen krem × 1, Gecə maskası × 1", total: "72.00 AZN",
  at: "2026-12-15T10:05:00.000Z", status: "confirmed", location: "https://maps.google.com/?q=40.4093,49.8671", locatedAt: null, tracking: null, chatId: null, adminUrl: null, canConfirm: false, canResend: false,
  note: null, stale: false, history: null, actions: ["ship"], stageAt: null, ...change,
});
const fileOf = (orders, separator) => csv.ordersCsv(orders, "Asia/Baku", separator);
const rowsOf = (orders, separator) => readCsv(fileOf(orders, separator).slice(1), separator);

test("the file starts with the mark that tells Excel it is UTF-8, then the headings", () => {
  const file = fileOf([]);
  assert.equal(file.charCodeAt(0), 0xfeff);
  assert.equal(file, `${BOM}${HEAD}\r\n`);
  assert.equal([...Buffer.from(file, "utf8").subarray(0, 3)].map((byte) => byte.toString(16)).join(""), "efbbbf");
  assert.equal(file.split(BOM).length, 2);
});

test("a filter without orders is a file with the headings alone", () => {
  assert.deepEqual(rowsOf([]), [HEAD.split(",")]);
});

test("every order is one line, in the order given, each line ended with CR LF", () => {
  const file = fileOf([sold(), sold({ name: "#1044", id: "5001044" }), sold({ name: "#1042", id: "5001042" })]);
  assert.equal(file.split("\r\n").length, 5);
  assert.ok(file.endsWith("\r\n") && !file.endsWith("\r\n\r\n"));
  assert.ok(!/[^\r]\n/.test(file));
  assert.deepEqual(readCsv(file.slice(1)).map((cells) => cells[1]), ["Sipariş no", "#1046", "#1044", "#1042"]);
});

test("an order's line holds the store, the number, the time, the customer, the phone with its plus, the items, the total, the status, the location and the note", () => {
  const file = fileOf([sold({ note: "Müştəri zəng gözləyir." })]);
  assert.equal(file, `${BOM}${HEAD}\r\nSibotes,#1046,2026-12-15 14:05,Nigar,+994500000003,"Kollagen krem × 1, Gecə maskası × 1",72.00 AZN,Onaylandı,"https://maps.google.com/?q=40.4093,49.8671",Müştəri zəng gözləyir.\r\n`);
});

test("the time in the file is on the reader's clock, in a shape every spreadsheet sorts", () => {
  assert.equal(readCsv(csv.ordersCsv([sold()], "Asia/Baku").slice(1))[1][2], "2026-12-15 14:05");
  assert.equal(readCsv(csv.ordersCsv([sold()], "UTC").slice(1))[1][2], "2026-12-15 10:05");
  assert.equal(readCsv(csv.ordersCsv([sold({ at: "2026-12-31T21:30:00Z" })], "Asia/Baku").slice(1))[1][2], "2027-01-01 01:30");
  assert.match(readCsv(csv.ordersCsv([sold()]).slice(1))[1][2], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  for (const at of ["", "soon", null, undefined, 5]) assert.equal(rowsOf([sold({ at })])[1][2], "");
});

for (const [value, written] of [
  ["Aysel", "Aysel"],
  ["", ""],
  ["Aysel Məmmədova", "Aysel Məmmədova"],
  ["Məmmədova, Aysel", '"Məmmədova, Aysel"'],
  ['Aysel "Ay" Məmmədova', '"Aysel ""Ay"" Məmmədova"'],
  ['"', '""""'],
  ['""', '""""""'],
  ["birinci sətir\nikinci sətir", '"birinci sətir\nikinci sətir"'],
  ["birinci\r\nikinci", '"birinci\r\nikinci"'],
  ["sonda sətir\r", '"sonda sətir\r"'],
  ['a,"b"\nc', '"a,""b""\nc"'],
  ["nöqtəli; vergül", "nöqtəli; vergül"],
  ["  boşluqlu  ", "  boşluqlu  "],
  ["tab\tiçində", "tab\tiçində"],
  ["emoji 🙂 və ə ü ö ğ ı ş ç", "emoji 🙂 və ə ü ö ğ ı ş ç"],
  [72, "72"],
  [0, "0"],
  [1.5, "1.5"],
]) {
  test(`the cell ${JSON.stringify(value)} is written as ${JSON.stringify(written)}`, () => {
    assert.equal(csv.cell(value), written);
    assert.deepEqual(readCsv(`${written}\r\n`), [[String(value)]]);
  });
}

test("a value that is neither text nor a number becomes an empty cell", () => {
  for (const value of [null, undefined, true, false, {}, [], ["a"], Number.NaN, Infinity, -Infinity, () => "x", Symbol.iterator]) assert.equal(csv.cell(value), "", String(value));
});

for (const [value, safe] of [
  ["=1+1", "'=1+1"],
  ["=HYPERLINK(\"https://evil.test\")", "'=HYPERLINK(\"https://evil.test\")"],
  ["=cmd|' /C calc'!A0", "'=cmd|' /C calc'!A0"],
  ["+1+1", "'+1+1"],
  ["-1+1", "'-1+1"],
  ["-5 AZN", "'-5 AZN"],
  ["- qeyd", "'- qeyd"],
  ["@SUM(A1:A9)", "'@SUM(A1:A9)"],
  ["\t=1+1", "'\t=1+1"],
  ["\r=1+1", "'\r=1+1"],
  ["\tAysel", "'\tAysel"],
  ["\rAysel", "'\rAysel"],
  [" =1+1", "' =1+1"],
  ["   +1", "'   +1"],
  ["\n=1+1", "'\n=1+1"],
  [" \t @x", "' \t @x"],
  ["==", "'=="],
  ["=", "'="],
  ["+", "'+"],
  ["-", "'-"],
  ["@", "'@"],
]) {
  test(`the cell ${JSON.stringify(value)} could run as a formula: it is written as plain text, ${JSON.stringify(safe)}`, () => {
    assert.equal(csv.plain(value), safe);
    assert.equal(readCsv(`${csv.cell(value)}\r\n`)[0][0], safe);
    assert.ok(!/^[=+\-@\t\r]/.test(readCsv(`${csv.cell(value)}\r\n`)[0][0]));
  });
}

for (const value of ["Aysel", "", " ", "a=b", "1+1", "5-3", "e-poçt: a@b.test", "#1046", "72.00 AZN", "'=1+1", "(=1)", "\"=1\"", "ünvan = Yasamal", "1046", "Nigar\t=1", "Nigar\r\n=1"]) {
  test(`the cell ${JSON.stringify(value)} cannot run as a formula and stays as it is`, () => {
    assert.equal(csv.plain(value), value);
  });
}

test("a cell that is made safe is still quoted when it needs to be", () => {
  assert.equal(csv.cell('=A1,"B1"'), `"'=A1,""B1"""`);
  assert.equal(csv.cell("=1\n=2"), `"'=1\n=2"`);
  assert.equal(csv.cell("\r=1"), `"'\r=1"`);
  assert.equal(csv.cell(-5), "'-5");
});

for (const [value, written] of [
  ["994500000003", "+994500000003"],
  ["994551234567", "+994551234567"],
  ["1234567", "+1234567"],
  ["123456789012345", "+123456789012345"],
  // Anything but digits gets no plus, and is made as safe as any other cell.
  ["+994500000003", "'+994500000003"],
  ["=994500000003", "'=994500000003"],
  ["-994500000003", "'-994500000003"],
  ["@994500000003", "'@994500000003"],
  ["994500000003+1", "994500000003+1"],
  ["994 50 000 00 03", "994 50 000 00 03"],
  ["050 000 00 03", "050 000 00 03"],
  ["123456", "123456"],
  ["1234567890123456", "1234567890123456"],
  ["zəng edin", "zəng edin"],
  ["=1+1", "'=1+1"],
  ['a,"b"', '"a,""b"""'],
  ["", ""],
  [null, ""],
  [undefined, ""],
  [994500000003, "994500000003"],
  [{}, ""],
]) {
  test(`the phone ${JSON.stringify(value)} is written as ${JSON.stringify(written)}`, () => {
    assert.equal(csv.phoneCell(value), written);
    assert.equal(rowsOf([sold({ phone: value })])[1][4], readCsv(`${written}\r\n`)[0][0]);
  });
}

test("the only cells of a file that start with a sign are phone numbers, which are a plus and digits and nothing else", () => {
  const nasty = sold({
    storeName: "=Sibotes", name: "+1046", customer: "@Nigar", phone: "-994500000003", items: "=1+1", total: "-72.00 AZN", status: "=confirmed", location: "https://maps.google.com/?q=1,2", note: "\t=SUM(A1)",
  });
  const rows = rowsOf([nasty, sold({ note: "-" }), sold({ phone: "+994500000003", customer: " =x" })]);
  for (const cells of rows.slice(1)) {
    assert.equal(cells.length, 10);
    for (const [index, cell] of cells.entries()) {
      if (/^\+/.test(cell)) assert.match(cell, /^\+\d{7,15}$/, cell);
      assert.ok(!/^\s*[=\-@]|^[\t\r]/.test(cell), `${index}: ${JSON.stringify(cell)}`);
    }
  }
  assert.deepEqual(rows[1], ["'=Sibotes", "'+1046", "2026-12-15 14:05", "'@Nigar", "'-994500000003", "'=1+1", "'-72.00 AZN", "'=confirmed", "https://maps.google.com/?q=1,2", "'=SUM(A1)"]);
});

test("whatever a customer or a shop wrote, a line keeps its ten cells and reads back as it was written", () => {
  const order = sold({ storeName: 'Sibotes, "Bakı"', customer: 'Aysel "Ay"\nMəmmədova', items: "Krem × 1\r\nSerum × 2, \"hədiyyə\"", total: "72,00 AZN", note: 'Qeyd: "zəng edin", sonra\nyazın;' });
  const rows = rowsOf([order, sold()]);
  assert.deepEqual(rows.map((cells) => cells.length), [10, 10, 10]);
  assert.deepEqual(rows[1], ['Sibotes, "Bakı"', "#1046", "2026-12-15 14:05", 'Aysel "Ay"\nMəmmədova', "+994500000003", "Krem × 1\r\nSerum × 2, \"hədiyyə\"", "72,00 AZN", "Onaylandı", "https://maps.google.com/?q=40.4093,49.8671", 'Qeyd: "zəng edin", sonra\nyazın;']);
});

test("an order of an older bot, without the newer fields, is a full line with empty cells", () => {
  const old = { store: "sibotes", storeName: "Sibotes", id: "5001046", name: "#1046", customer: null, phone: null, items: "Krem × 1", total: "34.90 AZN", at: "2026-12-15T10:05:00.000Z", status: "awaiting", location: null, locatedAt: null, tracking: null, chatId: null, adminUrl: null, canConfirm: true, canResend: true };
  assert.deepEqual(rowsOf([old])[1], ["Sibotes", "#1046", "2026-12-15 14:05", "", "", "Krem × 1", "34.90 AZN", "Konum bekliyor", "", ""]);
});

test("an order with next to nothing in it is still a line of ten cells", () => {
  assert.deepEqual(rowsOf([{ store: "sibotes", id: "7" }])[1], ["sibotes", "7", "", "", "", "", "", "?", "", ""]);
  assert.deepEqual(rowsOf([{ store: "sibotes", id: "7", storeName: "  ", name: "", customer: 5, items: ["a"], total: {}, status: null, location: 5, note: false }])[1], ["sibotes", "7", "", "5", "", "", "", "?", "", ""]);
});

test("the store is called by its name and the order by its number, and by their keys when those are missing", () => {
  assert.deepEqual(rowsOf([sold({ storeName: "Nümunə Butik", store: "numune" })])[1].slice(0, 2), ["Nümunə Butik", "#1046"]);
  assert.deepEqual(rowsOf([sold({ storeName: undefined, name: undefined })])[1].slice(0, 2), ["sibotes", "5001046"]);
  assert.deepEqual(rowsOf([sold({ storeName: null, name: "  " })])[1].slice(0, 2), ["sibotes", "5001046"]);
});

for (const [status, text] of Object.entries(STATUS_NAMES)) {
  test(`in the file an order that is ${status} is called "${text[0]}"`, () => {
    assert.equal(rowsOf([sold({ status })])[1][7], text[0]);
  });
}

test("a status this page has no name for is written as the bot sent it, made safe", () => {
  assert.equal(rowsOf([sold({ status: "on-hold" })])[1][7], "on-hold");
  assert.equal(rowsOf([sold({ status: "=on-hold" })])[1][7], "'=on-hold");
  assert.equal(rowsOf([sold({ status: "" })])[1][7], "?");
  assert.equal(rowsOf([sold({ status: "constructor" })])[1][7], "constructor");
});

for (const location of ["http://maps.google.com/?q=1,2", "javascript:alert(1)", "maps.google.com", "=HYPERLINK(\"https://evil.test\")", "geo:40.4,49.8", "", null, undefined, 5, "https://"]) {
  test(`a location of ${JSON.stringify(location)} is no safe address and stays out of the file`, () => {
    assert.equal(rowsOf([sold({ location })])[1][8], "");
  });
}

test("the note is written whole, however long", () => {
  const note = "WhatsApp mesajı çatdıra bilmədi: bu nömrədə hesab tapılmadı. ".repeat(40).trim();
  assert.equal(rowsOf([sold({ note })])[1][9], note);
  assert.equal(rowsOf([sold({ note: "  boşluqlu qeyd \n" })])[1][9], "boşluqlu qeyd");
  for (const none of [null, undefined, "", "   ", 0, false, {}]) assert.equal(rowsOf([sold({ note: none })])[1][9], none === 0 ? "0" : "");
});

test("the headings and the statuses of the file follow the language chosen in Mithra", () => {
  for (const [language, index] of [["az", 0], ["en", 1], ["ru", 2]]) {
    const rows = inLanguage(language, () => rowsOf([sold(), sold({ status: "returned" }), sold({ status: "delivered" })]));
    assert.deepEqual(rows[0], HEAD.split(",").map((heading) => MESSAGES[heading][index]), language);
    assert.deepEqual(rows.slice(1).map((cells) => cells[7]), [MESSAGES["Onaylandı"][index], MESSAGES["İade edildi"][index], MESSAGES["Teslim edildi"][index]], language);
  }
  assert.deepEqual(inLanguage("en", () => rowsOf([])[0]).slice(0, 5), ["Store", "Order", "Date", "Customer", "Phone"]);
  assert.equal(rowsOf([])[0].join(","), HEAD);
});

test("with another separator the cells are quoted for that one", () => {
  const order = sold({ customer: "Məmmədova; Aysel", total: "72,00 AZN" });
  const file = fileOf([order], ";");
  assert.ok(file.startsWith(`${BOM}${HEAD.replaceAll(",", ";")}\r\n`));
  assert.ok(file.includes(';"Məmmədova; Aysel";') && file.includes(";72,00 AZN;"));
  assert.deepEqual(rowsOf([order], ";")[1], ["Sibotes", "#1046", "2026-12-15 14:05", "Məmmədova; Aysel", "+994500000003", "Kollagen krem × 1, Gecə maskası × 1", "72,00 AZN", "Onaylandı", "https://maps.google.com/?q=40.4093,49.8671", ""]);
  assert.equal(csv.cell("a;b", ";"), '"a;b"');
  assert.equal(csv.cell("a,b", ";"), "a,b");
  assert.equal(csv.phoneCell("a;b", ";"), '"a;b"');
});

test("making the file changes none of the orders", () => {
  const orders = [sold(), sold({ note: "=1" })];
  const before = JSON.stringify(orders);
  fileOf(orders);
  assert.equal(JSON.stringify(orders), before);
});

test("two thousand orders make a file of two thousand and one lines", () => {
  const many = Array.from({ length: 2000 }, (_, index) => sold({ id: String(index), name: `#${index}` }));
  const rows = rowsOf(many);
  assert.equal(rows.length, 2001);
  assert.ok(rows.every((cells) => cells.length === 10));
  assert.deepEqual([rows[1][1], rows[2000][1]], ["#0", "#1999"]);
});

test("the whole example export makes a file a spreadsheet reads back cell by cell", async () => {
  const { orders } = (await (await demo()).get("orders/export")).json;
  const rows = rowsOf(orders);
  assert.equal(rows.length, 18);
  assert.ok(rows.every((cells) => cells.length === 10));
  assert.deepEqual(rows.slice(1).map((cells) => cells[1]), names(orders));
  assert.deepEqual([...new Set(rows.slice(1).map((cells) => cells[0]))], ["Sibotes", "BelviaMed", "Nümunə Butik"]);
  const at = (name) => rows.find((cells) => cells[1] === name);
  assert.deepEqual([at("#1048")[3], at("#1048")[4], at("#1048")[7], at("#1048")[8]], ["Aysel", "+994500000001", "Konum bekliyor", ""]);
  // An order without a phone number has an empty cell, not a lone plus.
  assert.deepEqual([at("#3011")[3], at("#3011")[4], at("#3011")[7]], ["Könül", "", "Kargoda"]);
  assert.equal(at("#3012")[5], orders.find((order) => order.name === "#3012").items);
  assert.equal(at("#1045")[9], orders.find((order) => order.name === "#1045").note);
  assert.deepEqual([at("#3009")[7], at("#1040")[7]], ["Teslim edildi", "İade edildi"]);
  assert.match(at("#1046")[8], /^https:\/\/maps\.google\.com\//);
  for (const cells of rows.slice(1)) assert.match(cells[2], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

for (const [store, now, name] of [
  ["", "2026-12-15T10:00:00Z", "whatsapp-orders-all-2026-12-15.csv"],
  ["sibotes", "2026-12-15T10:00:00Z", "whatsapp-orders-sibotes-2026-12-15.csv"],
  ["belvia_med2", "2026-01-05T00:00:00Z", "whatsapp-orders-belvia_med2-2026-01-05.csv"],
  // The day is the reader's day: late in the evening in UTC it is already tomorrow in Baku.
  ["numune", "2026-12-31T21:00:00Z", "whatsapp-orders-numune-2027-01-01.csv"],
  // A name that could leave the folder or carry a command is cut down to what a store key may hold.
  ["../../etc/passwd", "2026-12-15T10:00:00Z", "whatsapp-orders-etcpasswd-2026-12-15.csv"],
  ["Sibotes Mağaza", "2026-12-15T10:00:00Z", "whatsapp-orders-ibotesaaza-2026-12-15.csv"],
  ["<>:\"/\\|?*", "2026-12-15T10:00:00Z", "whatsapp-orders-all-2026-12-15.csv"],
  ["a b.csv", "2026-12-15T10:00:00Z", "whatsapp-orders-abcsv-2026-12-15.csv"],
]) {
  test(`the file of ${JSON.stringify(store)} made at ${now} is called ${name}`, () => {
    assert.equal(csv.csvName(store, Date.parse(now), "Asia/Baku"), name);
    assert.match(csv.csvName(store, Date.parse(now), "Asia/Baku"), /^[a-z0-9_.-]+\.csv$/);
  });
}

test("the name of the file needs no time or place to be given", () => {
  assert.match(csv.csvName(""), /^whatsapp-orders-all-\d{4}-\d{2}-\d{2}\.csv$/);
  assert.match(csv.csvName("sibotes"), /^whatsapp-orders-sibotes-\d{4}-\d{2}-\d{2}\.csv$/);
});

// ---------------------------------------------------------------------------------------------
// Stages, counts and histories as the page shows them
// ---------------------------------------------------------------------------------------------

test("the statuses are ten, in the order of an order's life, and the orders to call are not one of them", () => {
  assert.deepEqual(format.ORDER_STATUSES, ["awaiting", "confirmed", "cancel-requested", "undelivered", "not-sent", "queued", "shipped", "delivered", "returned", "cancelled"]);
  assert.equal(format.TO_CALL, "to-call");
  assert.ok(!format.ORDER_STATUSES.includes(format.TO_CALL));
  assert.deepEqual(format.orderLabel(format.TO_CALL), { text: "to-call", tone: "neutral" });
});

for (const [language, delivered, returned] of [["tr", "Teslim edildi", "İade edildi"], ["az", "Çatdırıldı", "Geri qayıtdı"], ["en", "Delivered", "Returned"], ["ru", "Доставлен", "Возвращён"]]) {
  test(`in ${language} a delivered order is "${delivered}" and one that came back is "${returned}"`, () => {
    assert.deepEqual(inLanguage(language, () => [format.orderLabel("delivered"), format.orderLabel("returned")]), [{ text: delivered, tone: "ok" }, { text: returned, tone: "bad" }]);
  });
}

const OLD_COUNTS = { awaiting: 3, confirmed: 3, "cancel-requested": 1, queued: 1, undelivered: 1, "not-sent": 1, cancelled: 1, shipped: 1 };
const NEW_COUNTS = { ...OLD_COUNTS, delivered: 4, returned: 2, "to-call": 3 };

test("an older bot does not count the newer chips: they show 0, and the others show what it counted", () => {
  for (const status of ["delivered", "returned", "to-call"]) assert.equal(format.countOf(OLD_COUNTS, status), 0, status);
  for (const [status, count] of Object.entries(OLD_COUNTS)) assert.equal(format.countOf(OLD_COUNTS, status), count, status);
  assert.equal(format.countAll(OLD_COUNTS), 12);
});

test("a newer bot counts every chip", () => {
  for (const [status, count] of Object.entries(NEW_COUNTS)) assert.equal(format.countOf(NEW_COUNTS, status), count, status);
});

test("the orders to call are counted beside the statuses, never on top of them", () => {
  assert.equal(format.countAll(NEW_COUNTS), 18);
  assert.equal(format.countAll({ "to-call": 5 }), 0);
  assert.equal(format.countAll({ awaiting: 2, "to-call": 2 }), 2);
  assert.equal(format.countOf({ awaiting: 2, "to-call": 2 }, "to-call"), 2);
});

for (const counts of [undefined, null, {}, { delivered: "4" }, { delivered: null }, { delivered: -1 }, { delivered: Number.NaN }, { delivered: {} }, { Delivered: 4 }]) {
  test(`with the counts ${JSON.stringify(counts)} the chip of delivered orders shows 0`, () => {
    assert.equal(format.countOf(counts, "delivered"), 0);
  });
}

test("a count is a whole number of orders, and a name that every object has is not a status", () => {
  assert.equal(format.countOf({ shipped: 2.7 }, "shipped"), 2);
  assert.equal(format.countOf({ shipped: Infinity }, "shipped"), 0);
  assert.equal(format.countOf({}, "constructor"), 0);
  assert.equal(format.countOf({}, "toString"), 0);
});

for (const [history, shown] of [
  [{ orders: 3, delivered: 2, returned: 1 }, { earlier: 3, returned: 1 }],
  [{ orders: 1, delivered: 1, returned: 0 }, { earlier: 1, returned: 0 }],
  [{ orders: 0, delivered: 0, returned: 0 }, { earlier: 0, returned: 0 }],
  [{ orders: 2 }, { earlier: 2, returned: 0 }],
  [{ returned: 2 }, { earlier: 0, returned: 2 }],
  [{ orders: "3", returned: "1" }, { earlier: 0, returned: 0 }],
  [{ orders: -3, returned: -1 }, { earlier: 0, returned: 0 }],
  [{ orders: 2.9, returned: Number.NaN }, { earlier: 2, returned: 0 }],
  [{}, { earlier: 0, returned: 0 }],
  [null, { earlier: 0, returned: 0 }],
  [undefined, { earlier: 0, returned: 0 }],
  ["3 orders", { earlier: 0, returned: 0 }],
  [5, { earlier: 0, returned: 0 }],
]) {
  test(`a history of ${JSON.stringify(history)} shows ${shown.earlier} earlier orders and ${shown.returned} not taken`, () => {
    assert.deepEqual(format.historyOf({ history }), shown);
  });
}

test("an order of an older bot has no history, no note and no stage, and nothing breaks", () => {
  const old = { store: "sibotes", id: "1", name: "#1", status: "shipped", canConfirm: false, canResend: false };
  assert.deepEqual(format.historyOf(old), { earlier: 0, returned: 0 });
  assert.equal(format.stageLine(old, "Asia/Baku"), "");
  assert.deepEqual(actions.orderActions(old), []);
  assert.deepEqual(actions.bulkChoices([old], ["sibotes/1"]), []);
  assert.deepEqual(format.historyOf({}), { earlier: 0, returned: 0 });
});

for (const [status, line] of [["shipped", "Kargoya verildi: 15 Ara 14:05"], ["delivered", "Teslim edildi: 15 Ara 14:05"], ["returned", "İade edildi: 15 Ara 14:05"]]) {
  test(`under an order that is ${status} stands when: "${line}"`, () => {
    assert.equal(format.stageLine({ status, stageAt: "2026-12-15T10:05:00Z" }, "Asia/Baku"), line);
    for (const stageAt of [null, undefined, "", "soon"]) assert.equal(format.stageLine({ status, stageAt }, "Asia/Baku"), "");
  });
}

test("the stages before the courier have no line of their own, whatever time comes with them", () => {
  for (const status of ["awaiting", "confirmed", "cancel-requested", "queued", "undelivered", "not-sent", "cancelled", "on-hold", "constructor", "", undefined, null, 5]) {
    assert.equal(format.stageLine({ status, stageAt: "2026-12-15T10:05:00Z" }, "Asia/Baku"), "", String(status));
  }
  assert.equal(format.stageLine({}, "Asia/Baku"), "");
});

test("the stage line follows the language and the reader's clock", () => {
  const order = { status: "shipped", stageAt: "2026-12-15T10:05:00Z" };
  assert.ok(inLanguage("az", () => format.stageLine(order, "Asia/Baku")).startsWith("Karqoya verildi: "));
  assert.ok(inLanguage("en", () => format.stageLine(order, "Asia/Baku")).startsWith("Handed to the courier: "));
  assert.ok(inLanguage("ru", () => format.stageLine(order, "Asia/Baku")).startsWith("Передан курьеру: "));
  assert.ok(format.stageLine(order, "UTC").endsWith("10:05"));
});

for (const [iso, zone, text] of [
  ["2026-12-15T10:05:00Z", "Asia/Baku", "2026-12-15 14:05"],
  ["2026-12-15T10:05:00Z", "UTC", "2026-12-15 10:05"],
  ["2026-12-15T10:05:59.999Z", "UTC", "2026-12-15 10:05"],
  ["2026-12-14T20:00:00Z", "Asia/Baku", "2026-12-15 00:00"],
  ["2026-12-14T19:59:59Z", "Asia/Baku", "2026-12-14 23:59"],
  ["2026-01-01T00:00:00Z", "UTC", "2026-01-01 00:00"],
  ["2026-03-08T09:07:00Z", "America/New_York", "2026-03-08 05:07"],
]) {
  test(`the moment ${iso} is stamped "${text}" in ${zone}`, () => {
    assert.equal(format.stamp(iso, zone), text);
  });
}

test("a moment that is missing or unreadable is stamped with nothing", () => {
  for (const value of [null, undefined, "", "soon", "2026-13-45"]) assert.equal(format.stamp(value, "Asia/Baku"), "");
  assert.match(format.stamp("2026-12-15T10:05:00Z"), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});

// ---------------------------------------------------------------------------------------------
// Texts and languages
// ---------------------------------------------------------------------------------------------

test("every text of the section exists in all four languages with the same slots", () => {
  const slots = (text) => [...text.matchAll(/\{\d+\}/g)].map(([slot]) => slot).sort();
  assert.ok(Object.keys(MESSAGES).length > 220);
  for (const [source, translations] of Object.entries(MESSAGES)) {
    assert.equal(translations.length, 3, source);
    for (const text of translations) {
      assert.equal(typeof text, "string", source);
      assert.ok(text.trim(), source);
      assert.equal(text, text.trim(), source);
      assert.deepEqual(slots(text), slots(source), source);
    }
  }
});

test("no text of the section has an em dash, a double space or a line break", () => {
  for (const [source, translations] of Object.entries(MESSAGES)) {
    for (const text of [source, ...translations]) assert.ok(!/—|\s{2,}|\n/.test(text), text);
  }
});

test("Azerbaijani, English and Russian are really there, not the Turkish text copied over", () => {
  const same = Object.entries(MESSAGES).filter(([source, [az, en, ru]]) => source.length > 12 && (az === source || en === source || ru === source)).map(([source]) => source);
  assert.deepEqual(same, []);
  for (const [source, [, , ru]] of Object.entries(MESSAGES)) {
    if (/\p{L}{4,}/u.test(source) && !/^(Bot|Bot \(AI\)|Bot: \{0\})$/.test(source)) assert.match(ru, /\p{Script=Cyrillic}/u, source);
  }
});

test("a text is shown in the language asked for, and values go into their slots", () => {
  assert.equal(t("Giriş yap"), "Giriş yap");
  assert.equal(t("Giriş yap", undefined, "az"), "Daxil ol");
  assert.equal(t("Giriş yap", undefined, "en"), "Sign in");
  assert.equal(t("Giriş yap", undefined, "ru"), "Войти");
  assert.equal(t("{0} / {1} karakter", [3900, 4000], "az"), "3900 / 4000 simvol");
  assert.equal(t("Bot açıldı: {0}", ["Sibotes"], "en"), "Bot switched on: Sibotes");
  assert.equal(t("Alıcı: {0}.", ["Aysel"], "ru"), "Получатель: Aysel.");
});

test("a customer's name is shown as it is, also when it looks like a slot or a pattern", () => {
  assert.equal(t("Alıcı: {0}.", ["{0} $& {1}"], "en"), "To: {0} $& {1}.");
  assert.equal(t("Sohbet: {0}", ["<b>Aysel</b>"], "az"), "Söhbət: <b>Aysel</b>");
  assert.equal(t("{0} / {1} karakter", [5], "en"), "5 / {1} characters");
  assert.equal(t("{0} müşteri yanıt bekliyor", undefined, "az"), "{0} müştəri cavab gözləyir");
});

test("the section follows the language chosen in Mithra", () => {
  const at = "2026-12-14T21:05:00Z"; // the 15th in Baku
  const expected = {
    tr: ["WhatsApp Siparişleri", "Konum bekliyor", "5 dk", "Dün", "Bot: Salam", "Bugünlük kapalı", "Instagram müşterisi", "15 Ara 01:05", "13 Aralık 2026"],
    az: ["WhatsApp Sifarişləri", "Lokasiya gözləyir", "5 dəq", "Dünən", "Bot: Salam", "Bu günlük söndürülüb", "Instagram müştərisi", "15 dekabr 01:05", "13 dekabr 2026"],
    en: ["WhatsApp Orders", "Awaiting location", "5 min", "Yesterday", "Bot: Salam", "Off for today", "Instagram customer", "Dec 15 01:05", "December 13, 2026"],
    ru: ["Заказы WhatsApp", "Ждёт локацию", "5 мин", "Вчера", "Бот: Salam", "Выключен на сегодня", "Клиент из Instagram", "15 дек. 01:05", "13 декабря 2026 г."],
  };
  for (const [language, texts] of Object.entries(expected)) {
    inLanguage(language, () => {
      assert.deepEqual([
        t("WhatsApp Siparişleri"),
        format.orderLabel("awaiting").text,
        format.since(back(5), NOW, "Asia/Baku"),
        format.dayTitle(back(24 * 60), NOW, "Asia/Baku"),
        format.lastLine({ lastText: "Salam", lastAuthor: "bot" }),
        format.powerLabel({ on: false, mode: "on", offToday: true }).text,
        format.chatName({ name: null, phone: null, channel: "instagram" }),
        format.dayAndClock(at, "Asia/Baku"),
        format.dayTitle("2026-12-13T08:00:00Z", NOW, "Asia/Baku"),
      ], texts, language);
    });
  }
});

test("the section's short sentences stay out of Mithra's catalogue, which matches finished texts by pattern", () => {
  const { TRANSLATIONS } = load("../translations.ts");
  const shared = Object.keys(MESSAGES).filter((source) => /\{\d+\}/.test(source) && Object.hasOwn(TRANSLATIONS, source));
  assert.deepEqual(shared, []);
});

const SECTION = ["src/components/whatsapp", "src/lib/whatsapp"];
const sources = () => SECTION.flatMap((folder) => readdirSync(resolve(folder)).map((file) => ({ file: `${folder}/${file}`, text: readFileSync(resolve(folder, file), "utf8") })));
/** Every text literal of a source file, as written. */
function literals({ file, text }) {
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = new Set();
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) found.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

test("no text of the catalogue is left over: each one is used somewhere in the section, the sidebar or the dashboard", () => {
  const used = new Set();
  const files = [...sources().filter(({ file }) => !file.endsWith("messages.ts")), ...["src/components/sidebar.tsx", "src/components/dashboard.tsx"].map((file) => ({ file, text: readFileSync(resolve(file), "utf8") }))];
  for (const source of files) for (const literal of literals(source)) used.add(literal);
  assert.deepEqual(Object.keys(MESSAGES).filter((source) => !used.has(source)), []);
});

test("no page of the section shows a text that skips the catalogue", () => {
  const allowed = new Set(["·", "/", ":", ",", ")", "("]);
  const left = [];
  const folder = resolve("src/components/whatsapp");
  for (const file of readdirSync(folder)) {
    const tree = ts.createSourceFile(file, readFileSync(resolve(folder, file), "utf8"), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (ts.isJsxText(node) && /\p{L}/u.test(node.text) && !allowed.has(node.text.trim())) left.push(`${file}: ${node.text.trim()}`);
      const name = ts.isJsxAttribute(node) ? node.name.getText(tree) : "";
      if (["title", "label", "text", "note", "description", "action", "placeholder", "aria-label", "alt"].includes(name) && node.initializer && ts.isStringLiteral(node.initializer) && !(name === "text" && node.parent.parent.tagName?.getText(tree) === "Phrase")) {
        left.push(`${file}: ${name}=${node.initializer.text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  assert.deepEqual(left, []);
});

// ---------------------------------------------------------------------------------------------
// The pages themselves, as far as they can be checked without a browser
// ---------------------------------------------------------------------------------------------

const pages = () => sources().filter(({ file }) => file.endsWith(".tsx"));

test("nothing the bot sends is ever put on the page as HTML", () => {
  for (const { file, text } of sources()) assert.ok(!/dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML|document\.write/.test(text), file);
});

test("a link's address is never written by hand or pieced together on the page: it comes from a checked value", () => {
  const made = [];
  for (const { file, text } of pages()) {
    const tree = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (ts.isJsxAttribute(node) && node.name.getText(tree) === "href") {
        const value = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        made.push(`${file.split("/").at(-1)}: ${value.getText(tree)}`);
        assert.ok(!ts.isStringLiteral(value) && !ts.isTemplateExpression(value) && !ts.isNoSubstitutionTemplateLiteral(value) && !ts.isBinaryExpression(value), `${file}: ${value.getText(tree)}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  assert.deepEqual([...new Set(made)].sort(), ["chats.tsx: call", "chats.tsx: place", "chats.tsx: safeUrl(order.adminUrl)", "chats.tsx: whatsApp", "orders.tsx: href", "orders.tsx: parcel.href", "orders.tsx: place", "orders.tsx: safeUrl(order.adminUrl)", "ui.tsx: href"]);
});

test("each of those values is made by a check: safeUrl, telLink, whatsAppLink or tracking", () => {
  const text = Object.fromEntries(pages().map(({ file, text: source }) => [file.split("/").at(-1), source]));
  assert.match(text["chats.tsx"], /const call = telLink\(chat\.phone\);/);
  assert.match(text["chats.tsx"], /const whatsApp = whatsAppLink\(chat\.phone\);/);
  assert.match(text["chats.tsx"], /const place = safeUrl\(order\.location\);/);
  assert.match(text["orders.tsx"], /const href = telLink\(order\.phone\);/);
  assert.match(text["orders.tsx"], /const parcel = tracking\(order\.tracking\);/);
  assert.match(text["orders.tsx"], /const place = safeUrl\(order\.location\);/);
  assert.match(text["ui.tsx"], /if \(!href\) return <>\{children\}<\/>;/);
});

test("a link that leaves Mithra opens in a new tab that cannot reach back", () => {
  let outside = 0;
  for (const { file, text } of pages()) {
    for (const [tag] of text.matchAll(/<a\s[^>]*target="_blank"[^>]*>/g)) {
      outside++;
      assert.match(tag, /rel="noopener noreferrer"/, file);
    }
  }
  assert.equal(outside, 1);
});

test("the pages talk to the bot only through the bridge's client, never by themselves", () => {
  for (const { file, text } of pages()) {
    assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon/.test(text), file);
    assert.ok(!/onrender\.com|WHATSAPP_BOT_URL|process\.env/.test(text), file);
  }
});

test("nothing of a customer is kept in the browser: the only thing remembered there is which store was chosen", () => {
  for (const { file, text } of sources()) {
    assert.ok(!/sessionStorage|indexedDB|document\.cookie|caches\.open/.test(text), file);
    if (/localStorage/.test(text)) assert.equal(file, "src/lib/whatsapp/stores.ts");
  }
  // One place reaches for the storage, under one name, and what goes in must look like a store's key.
  const source = readFileSync(resolve("src/lib/whatsapp/stores.ts"), "utf8");
  assert.equal(source.match(/localStorage/g).length, 2);
  assert.equal(source.match(/\.setItem\(/g).length, 1);
  assert.match(source, /if \(KEY\.test\(store\)\) storage\?\.setItem\(STORE_STORAGE_KEY, store\);/);
  assert.equal(stores.STORE_STORAGE_KEY, "mithra-whatsapp-store");
  for (const { file, text } of pages()) assert.ok(!/\.setItem\(|\.getItem\(/.test(text), file);
});

test("the store is chosen once, above the tabs, and every tab shows that same choice", () => {
  const text = Object.fromEntries(pages().map(({ file, text: source }) => [file.split("/").at(-1), source]));
  assert.match(text["index.tsx"], /<StoreFilter stores=\{stores\} value=\{chosen\} onChange=\{choose\} \/>\s*<div role="tablist"/);
  assert.equal(text["index.tsx"].match(/<StoreFilter\b/g).length, 1);
  for (const tab of ["OverviewTab", "OrdersTab", "ChatsTab"]) assert.match(text["index.tsx"], new RegExp(`<${tab} stores=\\{stores\\} store=\\{chosen\\} `), tab);
  assert.match(text["index.tsx"], /const \[store, setStore\] = useState\(readStore\);/);
  assert.match(text["index.tsx"], /const chosen = chosenStore\(stores, store\);/);
  assert.match(text["index.tsx"], /saveStore\(next\);/);
  // A chat of another store does not stay open under a store it does not belong to.
  assert.match(text["index.tsx"], /if \(next && chat && chat\.store !== next\) setChat\(null\);/);
  // No tab has a store choice of its own any more.
  for (const [file, source] of Object.entries(text)) {
    assert.ok(!/StoreSelect|onStore\b/.test(source), file);
    if (file !== "ui.tsx") assert.ok(!/<select\b[^>]*aria-label=\{t\("Mağaza"\)\}/.test(source) && !source.includes("\"Tüm mağazalar\""), file);
  }
});

test("the store choice works without a mouse and says what it is", () => {
  const ui = readFileSync(resolve("src/components/whatsapp/ui.tsx"), "utf8");
  for (const mark of [
    'role="group" aria-label={t("Mağaza")}', "aria-pressed={!value}", "aria-pressed={value === store.key}", 'aria-haspopup="listbox"', "aria-expanded={open}", 'role="combobox"', "aria-activedescendant=",
    'role="listbox"', 'role="option"', "aria-selected={option.key === value}", 'aria-label={t("Mağaza ara")}', '"ArrowDown"', '"ArrowUp"', '"Enter"', '"Escape"', "button.current?.focus()", "overflow-x-auto",
  ]) assert.ok(ui.includes(mark), mark);
  assert.match(ui, /const shape = storeFilterShape\(props\.stores\.length\);\s*if \(shape === "none"\) return null;/);
});

test("the page offers for an order only what the bot says the order takes", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /const can = orderActions\(order\);/);
  assert.ok(!/canConfirm|canResend/.test(orders));
  for (const action of ["confirm", "resend"]) assert.ok(orders.includes(`can.includes("${action}")`), action);
  assert.match(orders, /const steps = STEPS\.filter\(\(action\) => can\.includes\(action\)\);/);
  assert.match(orders, /const STEPS = \["ship", "deliver", "return", "undo"\] as const;/);
});

test("marking a return asks first; handing over, delivering and undoing are one press", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /\(action === "return" \? onAsk\(\{ order, action \}\) : onAct\(order, action\)\)/);
  assert.match(orders, /const QUESTION: Record<"confirm" \| "resend" \| "return",/);
  assert.match(orders, /danger=\{asking\.action === "return"\}/);
  // In bulk only the confirmation asks, as it does for one order.
  assert.match(orders, /action === "confirm" \? setAsking\(\{ order: null, action, count: [^}]+\}\) : void actOnMany\(action\)/);
});

test("while a change runs every button that changes an order waits, so a second press does nothing", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  const changing = [...orders.matchAll(/<(?:Button|IconButton)\b[^>]*onClick=\{\(\) => (?:onAsk|step|void exportAll|void actOnMany|\(action === "confirm")[^>]*>/g)].map(([tag]) => tag);
  assert.ok(changing.length >= 8, String(changing.length));
  for (const tag of changing) assert.match(tag, /disabled=\{(waits|busy !== null[^}]*)\}/, tag);
});

test("an order the bot says is gone leaves the list at once", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /if \(!done\.ok && done\.code === "gone"\) setGone\(\(keys\) => \[\.\.\.keys, orderKey\(order\)\]\);/);
  assert.match(orders, /\.filter\(\(order\) => !gone\.includes\(orderKey\(order\)\)\)/);
});

test("what is chosen belongs to one store, status and search, and to orders that are still shown", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /const scope = `\$\{store\}\\n\$\{filter\.status\}\\n\$\{filter\.q\}`;/);
  assert.match(orders, /const selected = settled && picked\.scope === scope \? keepShown\(picked\.keys, orders\) : \[\];/);
  // The tab itself is left when another one is opened, and with it what was chosen.
  assert.match(readFileSync(resolve("src/components/whatsapp/index.tsx"), "utf8"), /\{tab === "orders" && <OrdersTab /);
});

test("the bulk bar stays in the page's flow at the bottom of the window, and every box to tick has a name", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /<section aria-label=\{t\("Toplu işlemler"\)\} className="sticky bottom-3 /);
  assert.ok(!/\bfixed\b/.test(orders));
  assert.equal(orders.match(/type="checkbox"/g).length, 2);
  assert.match(orders, /type="checkbox" checked=\{selected\} aria-label=\{t\("Seç: \{0\}", \[order\.name \|\| order\.id\]\)\}/);
  assert.match(orders, /<label [^>]*>\s*<input\s+type="checkbox"[\s\S]*?\/>\s*\{t\("Gösterilenlerin tümünü seç"\)\}\s*<\/label>/);
});

test("the export asks for the whole filter and makes its file on the page", () => {
  const orders = readFileSync(resolve("src/components/whatsapp/orders.tsx"), "utf8");
  assert.match(orders, /read<OrderExport>\(ask\("orders\/export", \{ store, status: filter\.status, q: filter\.q \}\)\)/);
  assert.match(orders, /saveFile\(csvName\(store\), ordersCsv\(found\), "text\/csv;charset=utf-8"\);/);
  assert.match(orders, /if \(answer\.data\?\.truncated === true\) toast\.warning\(/);
  const ui = readFileSync(resolve("src/components/whatsapp/ui.tsx"), "utf8");
  assert.match(ui, /URL\.createObjectURL\(new Blob\(\[text\], \{ type \}\)\)/);
  assert.match(ui, /URL\.revokeObjectURL\(url\)/);
  // The file never leaves the browser: nothing is uploaded, and no address is opened.
  for (const { file, text } of pages()) assert.ok(!/window\.open|location\.(href|assign)|\.submit\(/.test(text), file);
});

test("the overview shows the stages only when the bot reports them, and each number opens its orders", () => {
  const overview = readFileSync(resolve("src/components/whatsapp/overview.tsx"), "utf8");
  assert.match(overview, /const stores = shownStores\(all, store\);/);
  assert.match(overview, /const pipeline = pipelineOf\(stores\);/);
  assert.match(overview, /\{pipeline && \(/);
  for (const [value, status] of [["pipeline.awaiting", '"awaiting"'], ["pipeline.confirmed", '"confirmed"'], ["pipeline.shipped", '"shipped"'], ["pipeline.toCall", "TO_CALL"]]) {
    assert.ok(new RegExp(`value=\\{${value.replace(".", "\\.")}\\}[^>]*onOpen=\\{\\(\\) => onOrders\\(${status}\\)\\}`).test(overview), value);
  }
  assert.match(readFileSync(resolve("src/components/whatsapp/index.tsx"), "utf8"), /const openOrders = \(status: OrderFilter\["status"\]\) => \{\s*setOrderFilter\(\{ status, q: "" \}\);\s*setTab\("orders"\);/);
});

test("the bot's address and the demo setting are read on the server only", () => {
  for (const { file, text } of sources()) {
    // The route hands the settings in; no file of the section reaches for them itself.
    assert.ok(!text.includes("process.env") && !text.includes("NEXT_PUBLIC_"), file);
    if (/env\.WHATSAPP_/.test(text)) assert.equal(file, "src/lib/whatsapp/proxy.ts");
  }
  const route = readFileSync(resolve("src/app/api/whatsapp/[...path]/route.ts"), "utf8");
  assert.match(route, /handle\(request, process\.env\)/);
  assert.match(route, /export \{ route as GET, route as POST, route as DELETE \};/);
  assert.ok(!/\b(PUT|PATCH|HEAD|OPTIONS)\b/.test(route));
});

test("the example bot is loaded only when it is switched on", () => {
  const proxy = readFileSync(resolve("src/lib/whatsapp/proxy.ts"), "utf8");
  assert.match(proxy, /demoOn\(env\) \? \(await import\("\.\/demo"\)\)\.demoBot : null/);
  assert.ok(!/^import .*demo/m.test(proxy));
  for (const { file, text } of sources()) if (!file.endsWith("proxy.ts")) assert.ok(!/from "(\.|@\/lib\/whatsapp)\/demo"/.test(text), file);
});

test("costly or destructive changes ask first", () => {
  const text = Object.fromEntries(pages().map(({ file, text: source }) => [file.split("/").at(-1), source]));
  for (const [file, questions] of Object.entries({
    "overview.tsx": ["Bot kapatılsın mı?", "Bot bugünlük kapatılsın mı?", "Bot tüm mağazalarda kapatılsın mı?"],
    "orders.tsx": ["Sipariş onaylansın mı?", "Sipariş mesajı yeniden gönderilsin mi?", "Sipariş iade edildi olarak işaretlensin mi?", "{0} sipariş onaylansın mı?"],
    "chats.tsx": ["Sipariş mesajları durdurulsun mu?", "Sipariş mesajları yeniden açılsın mı?"],
  })) {
    assert.match(text[file], /<Confirm\b/, file);
    for (const question of questions) assert.ok(text[file].includes(`"${question}"`), question);
  }
});

test("every icon-only control has a name that is read out", () => {
  for (const { file, text } of pages()) {
    for (const [tag] of text.matchAll(/<IconButton\b[^>]*>/g)) assert.match(tag, /\blabel=\{/, `${file}: ${tag}`);
  }
});

test("the section is in the menu right under Brand Publisher, with its name from its own catalogue", () => {
  const sidebar = readFileSync(resolve("src/components/sidebar.tsx"), "utf8");
  assert.match(sidebar, /export type View = [^;]*"publisher" \| "whatsapp"[^;]*;/);
  const publisher = sidebar.indexOf("Brand Publisher</button>");
  const whatsapp = sidebar.indexOf("setView(\"whatsapp\")");
  assert.ok(publisher > 0 && whatsapp > publisher);
  assert.equal(sidebar.slice(publisher, whatsapp).split("<button").length, 2);
  assert.match(sidebar, /whatsApp\("WhatsApp Siparişleri"\)/);
  assert.match(sidebar, /aria-current=\{view === "whatsapp" \? "page" : undefined\}/);
});

test("the dashboard shows the section, and hides the store picker and the \"no store\" notice there", () => {
  const dashboard = readFileSync(resolve("src/components/dashboard.tsx"), "utf8");
  assert.match(dashboard, /\{view === "whatsapp" && <WhatsAppView \/>\}/);
  assert.match(dashboard, /view !== "publisher" && view !== "whatsapp" && !isImportCost && <StorePicker/);
  assert.match(dashboard, /view !== "settings" && view !== "publisher" && view !== "whatsapp" &&/);
});

test("the settings a deployer needs are written down, with no value in them", () => {
  const example = readFileSync(resolve(".env.example"), "utf8");
  assert.match(example, /^WHATSAPP_BOT_URL=\r?$/m);
  assert.match(example, /^WHATSAPP_DEMO=false\r?$/m);
  const readme = readFileSync(resolve("README.md"), "utf8");
  for (const word of ["## WhatsApp Siparişleri", "WHATSAPP_BOT_URL", "WHATSAPP_DEMO", "/api/whatsapp/"]) assert.ok(readme.includes(word), word);
});

test("no real phone number, address or secret is written into the section or its tests", () => {
  const files = [...sources(), { file: "tests/whatsapp.test.mjs", text: readFileSync(resolve("tests/whatsapp.test.mjs"), "utf8") }];
  for (const { file, text } of files) {
    for (const [number] of text.matchAll(/(?<![\d.])994\d{9}(?!\d)/g)) assert.match(number, /^9945(0000000\d|51234567)$/, `${file}: ${number}`);
    const secret = new RegExp(["(sk|pk|rk)_(live|test)_", "EAA[A-Za-z0-9]{20,}", "shp" + "at_", "AIza[0-9A-Za-z_-]{20,}", "-{5}BEGIN"].join("|"));
    assert.ok(!secret.test(text), file);
  }
});

// What the bot spends: paid WhatsApp template messages and AI replies, in US dollars.
const spend = load("spend.ts");
const part = (messages, whatsapp, replies, ai, exact = true) => ({
  whatsapp: { messages, amount: whatsapp, exact },
  ai: { replies, inputTokens: replies * 1000, cachedTokens: replies * 500, outputTokens: replies * 100, amount: ai },
  total: whatsapp === null || ai === null ? null : Math.round((whatsapp + ai) * 10_000) / 10_000,
});

test("money is written in dollars, small amounts keep their digits and an unknown amount is a dash", () => {
  assert.equal(spend.usd(0), "$0.00");
  assert.equal(spend.usd(0.0212), "$0.02");
  assert.equal(spend.usd(0.004), "$0.0040");
  assert.equal(spend.usd(0.00004), "$0.0000");
  assert.equal(spend.usd(0.01), "$0.01");
  assert.equal(spend.usd(12.345), "$12.35");
  assert.equal(spend.usd(1234.5), "$1234.50");
  for (const unknown of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY, -1, "5", {}]) assert.equal(spend.usd(unknown), "—", String(unknown));
});

test("the spending of several stores is added up, and one unknown amount makes the sum unknown", () => {
  const a = { spend: { today: part(2, 0.0424, 3, 0.0012), month: part(40, 0.848, 60, 0.024) } };
  const b = { spend: { today: part(1, 0.0212, 0, 0, false), month: part(10, 0.212, 5, 0.002, false) } };
  const sum = spend.spendOf([a, b]);
  assert.deepEqual(sum.today.whatsapp, { messages: 3, amount: 0.0636, exact: false });
  assert.deepEqual(sum.month.whatsapp, { messages: 50, amount: 1.06, exact: false });
  assert.deepEqual([sum.month.ai.replies, sum.month.ai.amount, sum.month.ai.inputTokens, sum.month.ai.cachedTokens, sum.month.ai.outputTokens], [65, 0.026, 65000, 32500, 6500]);
  assert.equal(sum.month.total, 1.086);
  assert.equal(spend.spendOf([a]).month.whatsapp.exact, true);

  const unpriced = { spend: { today: part(1, null, 2, null), month: part(7, null, 9, null) } };
  const mixed = spend.spendOf([a, unpriced]);
  assert.deepEqual([mixed.month.whatsapp.messages, mixed.month.whatsapp.amount, mixed.month.ai.replies, mixed.month.ai.amount, mixed.month.total], [47, null, 69, null, null]);
});

test("an older bot reports no spending: then nothing is shown, and a broken report counts as unknown, never as free", () => {
  assert.equal(spend.spendOf([]), null);
  assert.equal(spend.spendOf([{}, { spend: undefined }, { spend: null }, { spend: "soon" }]), null);
  const broken = spend.spendOf([{ spend: {} }, { spend: { today: "x", month: { whatsapp: { messages: -3, amount: "1", exact: "yes" }, ai: null, total: Number.NaN } } }]);
  assert.deepEqual(broken.month, { whatsapp: { messages: 0, amount: null, exact: false }, ai: { replies: 0, inputTokens: 0, cachedTokens: 0, outputTokens: 0, amount: null }, total: null });
  // Stores without a report do not turn the others' numbers into unknown.
  const one = spend.spendOf([{}, { spend: { today: part(1, 0.02, 1, 0.001), month: part(1, 0.02, 1, 0.001) } }]);
  assert.equal(one.month.total, 0.021);
});

test("the budget warns from 80 percent and is over from 100; without a budget there is nothing to show", () => {
  assert.equal(spend.budgetOf(undefined), null);
  assert.equal(spend.budgetOf(null), null);
  assert.equal(spend.budgetOf({ currency: "USD", monthly: null, spent: 3 }), null);
  assert.equal(spend.budgetOf({ currency: "USD", monthly: 0, spent: 3 }), null);
  assert.equal(spend.budgetOf({ currency: "USD", monthly: -5, spent: 3 }), null);
  assert.deepEqual(spend.budgetOf({ currency: "USD", monthly: 25, spent: 0 }), { monthly: 25, spent: 0, percent: 0, tone: "ok" });
  assert.deepEqual(spend.budgetOf({ currency: "USD", monthly: 25, spent: 19.99 }), { monthly: 25, spent: 19.99, percent: 79, tone: "ok" });
  assert.deepEqual(spend.budgetOf({ currency: "USD", monthly: 25, spent: 20 }), { monthly: 25, spent: 20, percent: 80, tone: "warn" });
  assert.equal(spend.budgetOf({ currency: "USD", monthly: 25, spent: 24.999 }).tone, "warn");
  assert.deepEqual(spend.budgetOf({ currency: "USD", monthly: 25, spent: 25 }), { monthly: 25, spent: 25, percent: 100, tone: "bad" });
  assert.equal(spend.budgetOf({ currency: "USD", monthly: 25, spent: 80 }).percent, 320);
  // The bot could not price something: the budget is shown, the share is not guessed.
  assert.deepEqual(spend.budgetOf({ currency: "USD", monthly: 25, spent: null }), { monthly: 25, spent: null, percent: null, tone: "neutral" });
});

test("the example overview reports spending per store and one budget, and the numbers add up", async () => {
  const bot = await demo();
  const { stores: all, budget } = (await bot.get("overview")).json;
  assert.equal(all.length, 3);
  for (const store of all) {
    const { today, month } = store.spend;
    for (const span of [today, month]) {
      assert.equal(span.total, Math.round((span.whatsapp.amount + span.ai.amount) * 10_000) / 10_000, store.key);
      assert.ok(span.whatsapp.messages >= 1 && span.whatsapp.amount > 0 && span.ai.amount >= 0, store.key);
    }
    assert.ok(month.total > today.total, store.key);
    assert.equal(today.whatsapp.exact, false, "today's messages are still on their way in the example");
    assert.equal(month.whatsapp.exact, true);
  }
  const sum = spend.spendOf(all);
  assert.equal(budget.monthly, 25);
  assert.equal(budget.currency, "USD");
  assert.equal(budget.spent, sum.month.total);
  const state = spend.budgetOf(budget);
  assert.ok(state.percent > 0 && state.percent < 100, String(state.percent));
  // One store's numbers are its own, smaller than all together.
  assert.ok(spend.spendOf(stores.shownStores(all, "belviamed")).month.total < sum.month.total);
});

test("the overview shows the spending only when the bot reports it, follows the chosen store and keeps the budget for all stores", () => {
  const overview = readFileSync(resolve("src/components/whatsapp/overview.tsx"), "utf8");
  assert.match(overview, /const spend = spendOf\(stores\);/);
  assert.match(overview, /const limit = budgetOf\(budget\);/);
  assert.match(overview, /\{spend && \(/);
  assert.match(overview, /\{limit && \(/);
  for (const value of ["spend.month.total", "spend.month.whatsapp.amount", "spend.month.ai.amount", "limit.spent", "limit.monthly"]) assert.ok(overview.includes(`usd(${value})`), value);
  // No amount is written without going through usd(), so an unknown one is a dash and never "null" or "$0.00".
  assert.doesNotMatch(overview, /\{spend\.(today|month)\.[a-z.]*(amount|total)\}/);
  assert.match(overview, /spend\.month\.total === null \? t\("Fiyat tanımlı değil"\)/);
  assert.match(overview, /role="progressbar"[^>]*aria-valuenow=\{Math\.min\(100, limit\.percent\)\}/);
  assert.match(readFileSync(resolve("src/components/whatsapp/index.tsx"), "utf8"), /<OverviewTab stores=\{stores\} store=\{chosen\} budget=\{data\.budget\}/);
});

test("the bridge asks the bot for nothing new to show the spending", () => {
  // The spending comes with the overview: no new path means nothing new to let through.
  const proxy = readFileSync(resolve("src/lib/whatsapp/proxy.ts"), "utf8");
  assert.doesNotMatch(proxy, /spend|budget|usage/i);
});

// ---------------------------------------------------------------------------------------------
// A customer's voice message or photo inside the chat
// ---------------------------------------------------------------------------------------------

const BASE64 = Buffer.from("abc").toString("base64");

test("a voice message and a photo of the customer open in the chat; everything else stays a note", () => {
  const message = (more) => ({ author: "customer", file: true, fileType: null, ...more });
  assert.equal(files.opensHere(message({ fileType: "audio" })), "audio");
  assert.equal(files.opensHere(message({ fileType: "image" })), "image");
  for (const fileType of ["video", "document", "sticker", "", null, undefined]) assert.equal(files.opensHere(message({ fileType })), null, String(fileType));
  // An older bot does not say what the file is; a message without a file has nothing to open; only the customer's files are asked for.
  assert.equal(files.opensHere({ author: "customer", file: true }), null);
  assert.equal(files.opensHere(message({ fileType: "audio", file: false })), null);
  assert.equal(files.opensHere(message({ fileType: "audio", author: "human" })), null);
  assert.equal(files.opensHere(message({ fileType: "image", author: "bot" })), null);
});

test("the bot's answer becomes a file the browser can play, with the bytes as they were", async () => {
  const voice = files.fileBlob({ type: "audio", mime: "audio/ogg", data: BASE64 }, "audio");
  assert.equal(voice.type, "audio/ogg");
  assert.equal(Buffer.from(await voice.arrayBuffer()).toString(), "abc");
  const every = Uint8Array.from({ length: 256 }, (_, index) => index);
  const photo = files.fileBlob({ type: "image", mime: "image/jpeg", data: Buffer.from(every).toString("base64") }, "image");
  assert.equal(photo.type, "image/jpeg");
  assert.deepEqual([...new Uint8Array(await photo.arrayBuffer())], [...every]);
});

for (const [why, answer, wanted] of [
  ["a photo where a voice message was asked for", { type: "image", mime: "image/jpeg", data: BASE64 }, "audio"],
  ["a voice message where a photo was asked for", { type: "audio", mime: "audio/ogg", data: BASE64 }, "image"],
  ["an image that can carry a script", { type: "image", mime: "image/svg+xml", data: BASE64 }, "image"],
  ["a page called an image", { type: "image", mime: "text/html", data: BASE64 }, "image"],
  ["a page called a sound", { type: "audio", mime: "text/html", data: BASE64 }, "audio"],
  ["a kind with extras after it", { type: "audio", mime: "audio/ogg; codecs=opus", data: BASE64 }, "audio"],
  ["a kind in capitals", { type: "audio", mime: "AUDIO/OGG", data: BASE64 }, "audio"],
  ["no kind", { type: "audio", data: BASE64 }, "audio"],
  ["a video", { type: "video", mime: "video/mp4", data: BASE64 }, "audio"],
  ["text that is not base64", { type: "audio", mime: "audio/ogg", data: "not base64!" }, "audio"],
  ["base64 of a wrong length", { type: "audio", mime: "audio/ogg", data: "YWJ" }, "audio"],
  ["base64 with padding in the middle", { type: "audio", mime: "audio/ogg", data: "YW==Jj==" }, "audio"],
  ["an empty file", { type: "audio", mime: "audio/ogg", data: "" }, "audio"],
  ["a file that is not text", { type: "audio", mime: "audio/ogg", data: 123 }, "audio"],
  ["a file longer than the bot ever sends", { type: "audio", mime: "audio/ogg", data: "A".repeat(4_200_004) }, "audio"],
  ["a refusal", { code: "gone", error: "Bu fayl artıq yoxdur." }, "audio"],
  ["nothing", null, "audio"],
  ["a list", [], "audio"],
  ["a word", "audio", "audio"],
]) {
  test(`${why} is not opened as a file`, () => {
    assert.equal(files.fileBlob(answer, wanted), null);
  });
}

test("the file of a chat is read through the bridge with the session's token, like every other read", async () => {
  const calls = bot({ json: { type: "audio", mime: "audio/ogg", data: BASE64 } });
  const response = await call("GET", "chats/sibotes/101/files/7");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(files.fileBlob(await response.json(), "audio").size, 3);
  assert.equal(calls[0].headers.authorization, `Bearer ${TOKEN}`);
  // Without a session nothing is asked of the bot.
  const locked = bot({});
  assert.equal((await call("GET", "chats/sibotes/101/files/7", { cookie: "" })).status, 401);
  assert.equal(locked.length, 0);
});
