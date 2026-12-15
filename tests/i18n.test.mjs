import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const loaded = { exports: {} }; cache.set(file, loaded);
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "module", "exports", code)((id) => id.startsWith(".") ? load(resolve(dirname(file), `${id}.ts`)) : require(id), loaded, loaded.exports);
  return loaded.exports;
}
const { LANGUAGES, translate, isLanguage, getIntlLocale, getLanguage, applyLanguage } = load(resolve("src/lib/i18n.ts"));
const { TRANSLATIONS } = load(resolve("src/lib/translations.ts"));
const { formatPercentage, formatReportDate } = load(resolve("src/lib/language-format.ts"));
const { money, shortDate } = load(resolve("src/lib/format.ts"));

test("language selection accepts only the four supported identifiers and has an isolated Turkish server default", () => {
  assert.deepEqual(LANGUAGES.map((l) => l.id), ["tr", "az", "en", "ru"]);
  for (const value of ["en-US", "de", "", undefined, null, {}, "__proto__"]) assert.equal(isLanguage(value), false);
  for (const { id, intl } of LANGUAGES) { assert.equal(isLanguage(id), true); assert.equal(getIntlLocale(id), intl); }
  applyLanguage("ru");
  assert.equal(getLanguage(), "tr");
});

test("all catalog languages have complete text and preserve every interpolation slot", () => {
  const slots = (s) => [...s.matchAll(/\{\d+\}/g)].map(([slot]) => slot).sort();
  for (const [source, translations] of Object.entries(TRANSLATIONS)) {
    assert.equal(translations.length, 3, source);
    for (const translated of translations) {
      assert.ok(translated.trim(), source);
      assert.deepEqual(slots(translated), slots(source), source);
    }
  }
});

test("navigation and order actions translate into each language", () => {
  assert.equal(translate("Siparişler", "az"), "Sifarişlər");
  assert.equal(translate("Siparişler", "en"), "Orders");
  assert.equal(translate("Siparişler", "ru"), "Заказы");
  assert.equal(translate("Siparişler", "tr"), "Siparişler");
  assert.equal(translate("  Siparişler ", "en"), "  Orders ");
});

test("interpolation preserves user names literally without recursively replacing their contents", () => {
  const name = "Belvia $& {1} <Магазин>";
  assert.equal(translate("{0} mağazasını aç", "en", [name]), `Open store ${name}`);
  assert.equal(translate("{0} mağazasını aç", "tr", [name]), `${name} mağazasını aç`);
  assert.equal(translate("Unknown {0}", "ru", [name]), `Unknown ${name}`);
  assert.equal(translate("A custom customer note", "ru"), "A custom customer note");
  for (const value of ["constructor", "toString", "__proto__"]) assert.equal(translate(value, "en"), value);
});

test("expanded business errors translate at the display boundary while retaining their data", () => {
  assert.equal(translate("Sibotes için yeterli stok yok. Mevcut stok: 2.", "en"), "Not enough stock for Sibotes. Available: 2.");
  assert.equal(translate("Ürün bulunamadı.", "ru"), "Товар не найден.");
});

test("display locales change currency, dates and percentage placement without changing numeric values", () => {
  for (const { id, intl } of LANGUAGES) {
    assert.equal(money(1234, "AZN", false, intl), new Intl.NumberFormat(intl, { style: "currency", currency: "AZN", maximumFractionDigits: 0 }).format(1234));
    assert.equal(shortDate("2026-12-15", intl), new Intl.DateTimeFormat(intl, { day: "numeric", month: "short" }).format(new Date("2026-12-15T12:00:00")));
    // Emulate only the language environment; no React, financial records or browser storage is touched.
    globalThis.window = {};
    applyLanguage(id);
    assert.equal(formatPercentage(14.5), new Intl.NumberFormat(intl, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(.145));
    assert.equal(formatReportDate("2026-12", "month"), new Intl.DateTimeFormat(intl, { month: "short", year: "numeric" }).format(new Date("2026-12-01T12:00:00")));
    assert.equal(formatPercentage(null), "—");
    delete globalThis.window;
  }
  applyLanguage("tr");
});
