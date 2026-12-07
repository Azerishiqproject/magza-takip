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
const { productStockValue, calculateInventoryValue, buildInventoryValueReports } = load(resolve("src/lib/inventory-value.ts"));
const product = (id, stock, purchasePrice, extra = {}) => ({ id, storeId: "s1", stock, purchasePrice, price: 999, active: true, name: id, ...extra });

test("inventory capital uses purchase price and current remaining stock including inactive products", () => {
  const products = [product("pillow", 5, 12), product("band", 8, 2, { active: false })];
  const result = calculateInventoryValue(products);
  assert.equal(result.totalValue, 76); assert.equal(result.knownValue, 76);
  assert.deepEqual(result.missingProducts, []);
  assert.equal(calculateInventoryValue(products.map((p) => ({ ...p, price: 10000 }))).totalValue, 76);
});

test("stock and purchase price changes immediately recalculate capital without changing source records", () => {
  const p = product("p", 10, 12); const initial = structuredClone(p);
  assert.equal(productStockValue(p), 120);
  assert.equal(productStockValue({ ...p, stock: 7 }), 84);
  assert.equal(productStockValue({ ...p, stock: 10, purchasePrice: 14 }), 140);
  assert.equal(productStockValue({ ...p, stock: 0 }), 0);
  assert.deepEqual(p, initial);
});

test("unknown costs prevent a misleading grand total while retaining the known subtotal", () => {
  const products = [product("known", 3, 10), product("unknown", 2, undefined)];
  const r = calculateInventoryValue(products);
  assert.equal(r.totalValue, null); assert.equal(r.knownValue, 30);
  assert.deepEqual(r.missingProducts.map((p) => p.id), ["unknown"]);
});

test("empty stock carries zero capital even without a price and explicit zero purchase prices are valid", () => {
  const result = calculateInventoryValue([product("empty", 0, undefined), product("free", 20, 0)]);
  assert.equal(result.totalValue, 0); assert.equal(result.missingProducts.length, 0);
  assert.equal(calculateInventoryValue([]).totalValue, 0);
});

test("money is calculated in integer cents and repeated product snapshots are not counted twice", () => {
  const p = product("a", 3, 0.1);
  assert.equal(productStockValue(p), 0.3);
  assert.equal(calculateInventoryValue([p, p, product("b", 2, 0.2)]).totalValue, 0.7);
});

test("invalid stock, invalid prices and unsafe amounts never produce a finite-looking inventory total", () => {
  for (const p of [product("x", -1, 10), product("x", 1.5, 10), product("x", NaN, 10), product("x", 1, -1), product("x", 1, 0.001), product("x", 1, Infinity), product("x", 1, NaN), product("x", Number.MAX_SAFE_INTEGER, 100)]) {
    assert.equal(productStockValue(p), null);
    assert.equal(calculateInventoryValue([p]).totalValue, null);
  }
});

test("all-store valuation keeps currencies and stores isolated and includes paused-store stock", () => {
  const stores = [{ id: "s1", currency: "AZN" }, { id: "s2", currency: "AZN", status: "paused" }, { id: "s3", currency: "USD" }];
  const products = [product("a", 5, 12), product("b", 8, 2, { storeId: "s2" }), product("c", 2, 3, { storeId: "s3" }), product("orphan", 1000, 1000, { storeId: "deleted" })];
  const reports = buildInventoryValueReports(stores, products);
  assert.deepEqual(reports.map((r) => [r.currency, r.totalValue]), [["AZN", 76], ["USD", 6]]);
  assert.deepEqual(reports[0].rows.map((r) => r.totalValue), [60, 16]);
  assert.equal(buildInventoryValueReports([stores[0]], products)[0].totalValue, 60);
  assert.deepEqual(buildInventoryValueReports([], products), []);
  products[1].purchasePrice = undefined;
  const incomplete = buildInventoryValueReports(stores, products);
  assert.equal(incomplete[0].totalValue, null); assert.equal(incomplete[0].knownValue, 60); assert.equal(incomplete[1].totalValue, 6);
});
