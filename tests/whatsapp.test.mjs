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
  assert.equal((await response.json()).stores.length, 2);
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
    for (const [method, path] of [["GET", "overview"], ["GET", "orders"], ["GET", "chats/sibotes/1"], ["POST", "power"], ["POST", "chats/sibotes/1/reply"]]) {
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

for (const path of ["overview", "orders", "chats", "chats/sibotes/101", "chats/belvia_med2/7", "chats/s/0"]) {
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

for (const path of ["power", "orders/sibotes/5001048/confirm", "orders/sibotes/5001048/resend", "chats/sibotes/101/reply", "chats/sibotes/101/release", "chats/belvia_med2/7/opt-out"]) {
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
    for (const path of ["power", "chats/sibotes/1/reply", "orders/sibotes/1/confirm", "overview", "chats/sibotes/1"]) {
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
  ...["awaiting", "confirmed", "cancel-requested", "queued", "undelivered", "not-sent", "cancelled", "shipped"].map((status) => [`orders?status=${status}`, `status=${status}`]),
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
  "chats/sibotes/1?limit=5", "chats/sibotes/1?before=2026-12-15T10:00:00Z",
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
});

test("the paths the page builds are paths the bridge lets through", () => {
  const paths = [
    client.ask("orders", { store: "", status: "", q: "", limit: 50 }),
    client.ask("orders", { store: "sibotes", status: "cancel-requested", q: "Rəşad bəy #1047", limit: 50 }),
    client.ask("chats", { store: "", filter: "waiting", q: "" }),
    client.ask("chats", { store: "belviamed", filter: "all", q: "+994 50" }),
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
    for (const [method, path] of [["POST", "power"], ["POST", "chats/sibotes/1/reply"], ["POST", "orders/sibotes/1/confirm"], ["POST", "session"], ["DELETE", "session"], ["POST", "not-listed"]]) {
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
    for (const path of ["power", "chats/sibotes/1/reply"]) {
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

for (const [path, body] of [["power", { store: "sibotes", action: "hours", hours: "20:00-09:00" }], ["power", { action: "off" }], ["chats/sibotes/101/opt-out", { on: false }], ["orders/sibotes/5001048/confirm", {}]]) {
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

test("the example overview has two stores: one live and on, one in test mode, off and with a problem", async () => {
  const { json } = await (await demo()).get("overview");
  assert.equal(json.company, "Mithra");
  assert.equal(json.number, "994500000000");
  // The page says "sample data" on this mark alone, so nobody takes the made-up customers for real ones.
  assert.equal(json.demo, true);
  assert.deepEqual(json.stores.map((store) => [store.key, store.name, store.mode, store.power.on, store.power.mode]), [["sibotes", "Sibotes", "live", true, "on"], ["belviamed", "BelviaMed", "test", false, "off"]]);
  assert.deepEqual(json.stores.map((store) => store.connections.ai), [true, false]);
  assert.deepEqual(json.stores.map((store) => store.problems.map((problem) => problem.key)), [[], ["ai-down"]]);
  assert.deepEqual(json.stores.map((store) => store.waiting), [2, 2]);
  for (const store of json.stores) {
    assert.ok(store.power.text.trim());
    for (const count of Object.values(store.today)) assert.ok(Number.isInteger(count) && count >= 0);
  }
});

test("the example orders come newest first, with every status among them", async () => {
  const { json } = await (await demo()).get("orders");
  assert.equal(json.orders.length, 12);
  assert.equal(json.more, false);
  assert.deepEqual(json.orders.map((order) => order.at), json.orders.map((order) => order.at).sort().reverse());
  assert.deepEqual(json.counts, { awaiting: 3, confirmed: 3, "cancel-requested": 1, queued: 1, undelivered: 1, "not-sent": 1, cancelled: 1, shipped: 1 });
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
  ["status=awaiting", ["#1048", "#2017", "#2014"]],
  ["status=shipped", ["#1042"]],
  ["store=belviamed&status=confirmed", ["#2016"]],
  ["q=aysel", ["#1048"]],
  ["q=AYSEL", ["#1048"]],
  ["q=1047", ["#1047"]],
  ["q=%231046", ["#1046"]],
  ["q=994500000007", ["#1045"]],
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
  assert.equal(format.countAll(all), 8);
});

test("the example orders can be read page by page without a gap or a repeat", async () => {
  const bot = await demo();
  const first = (await bot.get("orders?limit=5")).json;
  assert.deepEqual([first.orders.length, first.more], [5, true]);
  const pages = await client.readOrders("orders?limit=5", 3, async (path) => (await bot.get(path)).json);
  assert.equal(pages.orders.length, 12);
  assert.equal(new Set(pages.orders.map((order) => order.id)).size, 12);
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
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [false, false]);
  assert.deepEqual(await bot.post("power", { action: "on" }), OK);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [true, true]);
});

test("the example switch refuses an unknown action and an unknown store", async () => {
  const bot = await demo();
  for (const body of [{}, { action: "toggle" }, { action: "ON" }, { store: "sibotes" }]) {
    assert.deepEqual([(await bot.post("power", body)).status, (await bot.post("power", body)).json.code], [400, "bad-request"], JSON.stringify(body));
  }
  const gone = await bot.post("power", { store: "nostore", action: "off" });
  assert.deepEqual([gone.status, gone.json.code], [409, "gone"]);
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.power.on), [true, false]);
});

const orderOf = async (bot, name) => (await bot.get("orders")).json.orders.find((order) => order.name === name);

test("confirming an example order by hand confirms it once", async () => {
  const bot = await demo();
  assert.deepEqual(await bot.post("orders/sibotes/5001048/confirm"), OK);
  const order = await orderOf(bot, "#1048");
  assert.deepEqual([order.status, order.canConfirm, order.canResend], ["confirmed", false, false]);
  assert.ok(!Number.isNaN(Date.parse(order.locatedAt)));
  const counts = (await bot.get("orders")).json.counts;
  assert.deepEqual([counts.awaiting, counts.confirmed], [2, 4]);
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
  assert.deepEqual((await bot.get("overview")).json.stores.map((store) => store.waiting), [1, 2]);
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
  const second = await demo();
  assert.deepEqual((await second.get("overview")).json.stores.map((store) => store.power.on), [true, false]);
  assert.equal((await second.get("chats/sibotes/101")).json.messages.length, 4);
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

const STATUS_NAMES = { awaiting: ["Konum bekliyor", "warn"], confirmed: ["Onaylandı", "ok"], "cancel-requested": ["İptal isteği", "bad"], undelivered: ["Ulaşmadı", "bad"], "not-sent": ["Gönderilmedi", "neutral"], queued: ["Sırada", "neutral"], shipped: ["Kargoda", "ok"], cancelled: ["İptal", "neutral"] };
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
// Texts and languages
// ---------------------------------------------------------------------------------------------

test("every text of the section exists in all four languages with the same slots", () => {
  const slots = (text) => [...text.matchAll(/\{\d+\}/g)].map(([slot]) => slot).sort();
  assert.ok(Object.keys(MESSAGES).length > 150);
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

test("nothing of the section is kept in the browser: no storage, no cookies written by the page", () => {
  for (const { file, text } of sources()) assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(text), file);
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
    "orders.tsx": ["Sipariş onaylansın mı?", "Sipariş mesajı yeniden gönderilsin mi?"],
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
