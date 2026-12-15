import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test, { afterEach } from "node:test";
import ts from "typescript";

const cache = new Map();
function load(file, from = resolve("src/lib/brand-publisher")) {
  const path = resolve(from, file);
  if (cache.has(path)) return cache.get(path).exports;
  const loaded = { exports: {} };
  cache.set(path, loaded);
  const source = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "module", "exports", source)((id) => load(`${id}.ts`, dirname(path)), loaded, loaded.exports);
  return loaded.exports;
}
const { handle, publisherUrl } = load("proxy.ts");
const { MESSAGES } = load("messages.ts");
const { t } = load("text.ts");
const { applyLanguage } = load("../i18n.ts");
const { brandState, byDay, captionSize, dayAndClock, fileProblem, fileSize, nextPost, plannedTimes, slotLabel, soonest, stockText, targetLabel } = load("format.ts");

const ENV = { BRAND_PUBLISHER_URL: "https://publisher.test" };
const TOKEN = "1799999999999.abc_DEF-1";
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Plays Brand Publisher and keeps every call it receives. */
function publisher(answer) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, ...init, body: init.body && JSON.parse(init.body) });
    const { status = 200, json, text, type = "application/json" } = answer;
    if (answer instanceof Error) throw answer;
    return new Response(text ?? JSON.stringify(json ?? {}), { status, headers: { "content-type": type } });
  };
  return calls;
}
const page = { host: "mithra.test", origin: "https://mithra.test", "sec-fetch-site": "same-origin", "content-type": "application/json" };
const call = (method, path, { headers = {}, body, cookie = `mithra_bp=${TOKEN}` } = {}) =>
  handle(new Request(`https://mithra.test/api/brand-publisher/${path}`, { method, headers: { ...(method === "GET" ? { host: "mithra.test" } : page), ...(cookie ? { cookie } : {}), ...headers }, ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }) }), ENV);

test("only the deployed app reaches the live Brand Publisher without being told to", () => {
  assert.equal(publisherUrl({}), null);
  assert.equal(publisherUrl({ VERCEL: "1" }), "https://brand-publisher-production.up.railway.app");
  assert.equal(publisherUrl({ VERCEL: "1", BRAND_PUBLISHER_URL: "http://127.0.0.1:3199/" }), "http://127.0.0.1:3199");
  assert.equal(publisherUrl({ BRAND_PUBLISHER_URL: "file:///etc/passwd" }), null);
});

test("signing in keeps the token in a cookie that scripts and other sites cannot use", async () => {
  const calls = publisher({ json: { token: TOKEN, expiresAt: new Date(Date.now() + 3_600_000).toISOString() } });
  const response = await call("POST", "session", { body: { password: "p" }, cookie: "" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(calls[0].url, "https://publisher.test/api/v1/login");
  assert.deepEqual(calls[0].body, { password: "p" });
  const cookie = response.headers.get("set-cookie");
  for (const part of [`mithra_bp=${TOKEN}`, "Path=/api/brand-publisher", "HttpOnly", "SameSite=Strict", "Secure"]) assert.ok(cookie.includes(part), part);
  assert.match(cookie, /Max-Age=3(599|600)/);
});

test("a wrong password sets no cookie and says why", async () => {
  publisher({ status: 401, json: { code: "wrong-password", error: "Parol yanlışdır." } });
  const response = await call("POST", "session", { body: { password: "x" }, cookie: "" });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal((await response.json()).code, "wrong-password");
});

test("nothing is asked of Brand Publisher without a token", async () => {
  const calls = publisher({});
  for (const cookie of ["", "mithra_bp=", "mithra_bp=a b", "mithra_bp=x\"y", "other=1"]) {
    assert.equal((await call("GET", "overview", { cookie })).status, 401);
    assert.equal((await call("POST", "brands/1/publish-now", { cookie })).status, 401);
  }
  assert.equal(calls.length, 0);
});

test("passes allowed calls on with the token and forgets a token that no longer works", async () => {
  let calls = publisher({ json: { brands: [] } });
  const response = await call("GET", "overview");
  assert.deepEqual(await response.json(), { brands: [] });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(calls[0].headers.authorization, `Bearer ${TOKEN}`);
  calls = publisher({ status: 401, json: { code: "unauthorized" } });
  assert.match((await call("GET", "overview")).headers.get("set-cookie"), /^mithra_bp=; .*Max-Age=0/);
});

test("other sites and plain forms cannot change anything", async () => {
  const calls = publisher({});
  const attacks = [
    { origin: "https://evil.test" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" },
    { "content-type": "text/plain" }, { "content-type": "application/x-www-form-urlencoded" }, { origin: "" },
  ];
  for (const headers of attacks) {
    assert.equal((await call("POST", "brands/1/publish-now", { headers })).status, 403, JSON.stringify(headers));
    assert.equal((await call("DELETE", "session", { headers })).status, 403);
  }
  assert.equal(calls.length, 0);
});

test("only listed addresses are reachable", async () => {
  const calls = publisher({});
  for (const path of ["setup", "login", "brands/1/../../setup", "brands/x", "brands/1/pause", "overview/x", "local-uploads/x", "session", "%2e%2e/setup"]) {
    assert.equal((await call("GET", path)).status, 404, `GET ${path}`);
  }
  for (const path of ["overview", "login", "setup/password", "brands/1", "brands/1/unknown", "accounts/1/delete", "brands/1%2Fpause"]) {
    assert.equal((await call("POST", path)).status, 404, `POST ${path}`);
  }
  assert.equal((await call("DELETE", "brands/1/pause")).status, 404);
  assert.equal(calls.length, 0);
});

test("the page itself is named as the origin of an upload, whatever the body says", async () => {
  const calls = publisher({ json: { url: "https://www.googleapis.com/upload/x", name: "a.mp4" } });
  await call("POST", "brands/1/uploads", { body: { name: "a.mp4", size: 5, type: "video/mp4", origin: "https://evil.test" } });
  assert.equal(calls[0].body.origin, "https://mithra.test");
});

test("tells an old, a silent and a missing Brand Publisher apart", async () => {
  publisher({ status: 302, text: "", type: "text/html" });
  assert.deepEqual([(await call("GET", "overview")).status, (await (await call("GET", "overview")).json()).code], [502, "outdated"]);
  publisher(new TypeError("fetch failed"));
  assert.equal((await (await call("GET", "overview")).json()).code, "unreachable");
  const response = await handle(new Request("https://mithra.test/api/brand-publisher/overview", { headers: { cookie: `mithra_bp=${TOKEN}` } }), {});
  assert.equal((await response.json()).code, "not-linked");
});

test("refuses a body that is too large or is not an object", async () => {
  const calls = publisher({});
  assert.equal((await call("POST", "brands/1/captions", { body: { text: "x".repeat(70_000) } })).status, 400);
  assert.equal((await call("POST", "brands/1/captions", { body: [1] })).status, 400);
  assert.equal(calls.length, 0);
});

const schedule = { postsPerDay: 3, windowStart: "10:00", windowEnd: "22:00", timezone: "Asia/Baku" };
const brand = (change = {}) => ({ id: 1, name: "A", present: true, paused: false, queue: 7, captions: 2, lowStock: false, schedule, accounts: [{ id: 1, status: "active" }], slots: [{ id: 1, at: "2026-12-15T06:00:00Z", status: "done" }, { id: 2, at: "2026-12-15T10:05:00Z", status: "pending" }, { id: 3, at: "2026-12-15T15:00:00Z", status: "pending" }], ...change });

test("says when the next video goes out, in the brand's own time, or why none will", () => {
  assert.deepEqual(nextPost(brand(), "reel.mp4"), { tone: "ok", title: "Bugün 14:05", detail: "reel.mp4" });
  assert.equal(nextPost(brand({ present: false, paused: true })).title, "Drive klasörü bulunamadı");
  assert.equal(nextPost(brand({ paused: true, queue: 0 })).title, "Duraklatıldı");
  assert.equal(nextPost(brand({ schedule: { ...schedule, postsPerDay: 0 } })).title, "Otomatik yayın kapalı");
  assert.equal(nextPost(brand({ queue: 0 })).title, "Kuyruk boş");
  assert.equal(nextPost(brand({ captions: 0 })).title, "Açıklama metni yok");
  for (const accounts of [[], [{ id: 1, status: "needs_reconnect" }]]) assert.equal(nextPost(brand({ accounts })).title, "Etkin hesap yok");
  assert.equal(nextPost(brand({ slots: [] })).title, "Yarın 10:00 sonrası");
});

test("finds the soonest publication among running brands", () => {
  const early = (change) => brand({ id: 2, slots: [{ id: 9, at: "2026-12-15T08:00:00Z", status: "pending" }], ...change });
  assert.equal(soonest([brand(), early()]).brand.id, 2);
  for (const change of [{ paused: true }, { queue: 0 }, { present: false }, { captions: 0 }, { accounts: [] }]) assert.equal(soonest([brand(), early(change)]).brand.id, 1);
  assert.equal(soonest([]), null);
});

test("gives waiting videos today's remaining times in order and skips the one being published", () => {
  const videos = ["t", "a", "b", "c"].map((id) => ({ id, name: id, size: 1, at: "", taken: id === "t" }));
  assert.deepEqual([...plannedTimes(videos, brand())], [["a", "14:05"], ["b", "19:00"]]);
  assert.equal(plannedTimes(videos, brand({ paused: true })).size, 0);
});

test("describes stock, sizes and states", () => {
  assert.deepEqual([stockText(brand()), stockText(brand({ queue: 2 })), stockText(brand({ queue: 0 }))], ["Yaklaşık 2 gün yeter", "1 günden az yeter", "Video ekleyin"]);
  assert.deepEqual([fileSize(0), fileSize(10), fileSize(5 * 1024 ** 2), fileSize(1.5 * 1024 ** 3)], ["0 KB", "1 KB", "5,0 MB", "1,5 GB"]);
  assert.equal(brandState(brand({ paused: true })).text, "Duraklatıldı");
  assert.deepEqual(targetLabel({ status: "published", draft: true }), { text: "taslak gönderildi", tone: "ok" });
  assert.deepEqual(targetLabel({ status: "processing", draft: false }), { text: "işleniyor", tone: "neutral" });
});

test("counts captions like Brand Publisher and checks files before they are sent", () => {
  assert.deepEqual(captionSize("  Salam\r\n#decobra #yeni_il #ə1 # \n"), { characters: 29, hashtags: 3 });
  const max = 300 * 1024 ** 2;
  assert.equal(fileProblem({ name: "a.MOV", size: 5, type: "" }, max), null);
  assert.match(fileProblem({ name: "a.pdf", size: 5, type: "application/pdf" }, max), /MP4/);
  assert.match(fileProblem({ name: "a.mp4", size: max + 1, type: "video/mp4" }, max), /300 MB/);
  assert.match(fileProblem({ name: "a.mp4", size: 0, type: "video/mp4" }, max), /boş/);
});

test("groups the log by the day it was in Baku", () => {
  const event = (id, at) => ({ id, at, level: "info", message: "" });
  const days = byDay([event(3, "2026-12-14T21:00:00Z"), event(2, "2026-12-14T19:59:00Z"), event(1, "2026-12-14T08:00:00Z")], "Asia/Baku");
  assert.deepEqual(days.map((item) => [item.day, item.events.length]), [["15 Aralık 2026", 1], ["14 Aralık 2026", 2]]);
});

test("every text of the section exists in all four languages with the same slots", () => {
  const slots = (text) => [...text.matchAll(/\{\d+\}/g)].map(([slot]) => slot).sort();
  for (const [source, translations] of Object.entries(MESSAGES)) {
    assert.equal(translations.length, 3, source);
    for (const text of translations) {
      assert.ok(text.trim(), source);
      assert.deepEqual(slots(text), slots(source), source);
    }
  }
  // A file name is shown as it is, also when it looks like a slot.
  assert.equal(t("{0}: yayın biçimi", ["{0} $&"], "en"), "{0} $&: publishing mode");
  assert.equal(t("{0} takvimi beklemeden gönderilir.", undefined, "ru"), "{0} будет отправлено, не дожидаясь расписания.");
});

test("the section's short sentences stay out of Mithra's catalogue, which matches finished texts by pattern", () => {
  const { TRANSLATIONS } = load("../translations.ts");
  const shared = Object.keys(MESSAGES).filter((source) => /\{\d+\}/.test(source) && Object.hasOwn(TRANSLATIONS, source));
  assert.deepEqual(shared, []);
});

test("no page of the section shows a text that skips the catalogue", () => {
  const allowed = new Set(["Brand Publisher", "·", "/", "/ ", "↗", ":", ",", ")", "("]);
  const left = [];
  const folder = resolve("src/components/brand-publisher");
  for (const file of readdirSync(folder)) {
    const tree = ts.createSourceFile(file, readFileSync(resolve(folder, file), "utf8"), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (ts.isJsxText(node) && /\p{L}/u.test(node.text) && !allowed.has(node.text.trim())) left.push(`${file}: ${node.text.trim()}`);
      const name = ts.isJsxAttribute(node) ? node.name.getText(tree) : "";
      if (["title", "label", "text", "note", "description", "action", "placeholder", "aria-label"].includes(name) && node.initializer && ts.isStringLiteral(node.initializer) && !(name === "text" && node.parent.parent.tagName?.getText(tree) === "Phrase")) {
        left.push(`${file}: ${name}=${node.initializer.text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  assert.deepEqual(left, []);
});

test("states, dates and sizes follow the language chosen in Mithra", () => {
  const at = "2026-12-14T21:05:00Z"; // the 15th in Baku
  const expected = {
    tr: ["01:05 atlandı", "15 Ara 01:05", "5,0 MB", "Yaklaşık 2 gün yeter"],
    az: ["01:05 ötürüldü", "15 dekabr 01:05", "5,0 MB", "Təxminən 2 günə çatır"],
    en: ["01:05 skipped", "Dec 15 01:05", "5.0 MB", "Days left: about 2"],
    ru: ["01:05 пропущено", "15 дек. 01:05", "5,0 МБ", "Хватит примерно на 2 дн."],
  };
  globalThis.window = {};
  try {
    for (const [language, texts] of Object.entries(expected)) {
      applyLanguage(language);
      assert.deepEqual([slotLabel({ at, status: "skipped_late" }, "Asia/Baku").text, dayAndClock(at, "Asia/Baku"), fileSize(5 * 1024 ** 2), stockText(brand())], texts);
    }
  } finally {
    applyLanguage("tr");
    delete globalThis.window;
  }
});
