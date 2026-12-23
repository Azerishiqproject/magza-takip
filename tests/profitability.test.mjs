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
  const loadedModule = { exports: {} }; cache.set(file, loadedModule);
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "module", "exports", code)((id) => id.startsWith(".") ? load(resolve(dirname(file), `${id}.ts`)) : require(id), loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const { calculateProfitability: calculate, breakEvenRoas, suggestedProfitCategories, validateProfitSettings } = load(resolve("src/lib/profitability.ts"));
const { calculateOrderProfitability: orderCost } = load(resolve("src/lib/order-profitability.ts"));
const { buildStoresProfitability } = load(resolve("src/lib/stores-profitability.ts"));
const categories = [
  { id: "sales", storeId: "s1", name: "Sipariş gelirleri", type: "income" },
  { id: "other", storeId: "s1", name: "Diğer gelir", type: "income" },
  { id: "ads", storeId: "s1", name: "Meta", type: "expense" },
  { id: "ads2", storeId: "s1", name: "Reklam", type: "expense" },
  { id: "stock", storeId: "s1", name: "Mehsul", type: "expense" },
  { id: "shipping", storeId: "s1", name: "Kargo", type: "expense" },
  { id: "fees", storeId: "s1", name: "Paket", type: "expense" },
];
const settings = { advertisingCategoryIds: ["ads"], salesCategoryIds: ["sales"] };
const store = { id: "s1", name: "Store", currency: "AZN", profitSettings: settings };
const products = [
  { id: "main", storeId: "s1", name: "Ana ürün", price: 30, purchasePrice: 7 },
  { id: "corner", storeId: "s1", name: "Künclük", price: 4, purchasePrice: 1.4 },
  { id: "sock", storeId: "s1", name: "Çorap", price: 7, purchasePrice: 1.6 },
];
const tx = (id, categoryId, type, amount, extra = {}) => ({ id, storeId: "s1", categoryId, type, amount, date: "2026-10-27", ...extra });
const order = (id, items = [["main", 1], ["corner", 1], ["sock", 1]], extra = {}) => ({
  id, storeId: "s1", customerName: "Demo", product: "Paket", amount: 40, shippingCost: 1,
  stage: "delivered", status: "completed", createdAt: "2026-10-01T10:00:00Z", completedAt: "2026-10-02T10:00:00Z", updatedAt: "2026-10-02T10:00:00Z",
  items: items.map(([productId, quantity]) => ({ productId, quantity, product: products.find(p => p.id === productId)?.name ?? productId })), ...extra,
});
const sale = (id, amount = 40, extra = {}) => tx(`order-income-${id}`, "sales", "income", amount, { orderId: id, ...extra });
const calculateBundle = () => calculate(store, categories, [sale("o1"), tx("ad", "ads", "expense", 10)], [order("o1")], products);

test("40 AZN mixed bundle costs 15 AZN: products plus one shipping and packaging fee", () => {
  const r = calculateBundle();
  assert.equal(r.revenue, 40); assert.equal(r.purchaseCost, 10); assert.equal(r.shippingCost, 4); assert.equal(r.packagingCost, 1); assert.equal(r.productCost, 15);
  assert.equal(r.profit, 15); assert.equal(r.roas, 4); assert.equal(r.breakEven, 40 / 25);
  assert.equal(r.orderCount, 1); assert.equal(r.soldUnits, 3); assert.equal(r.costComplete, true);
  assert.equal(r.orderResults[0].contribution, 25); assert.equal(r.orderResults[0].breakEven, 40 / 25);
});

test("each package pays shipping and packaging once for one, two or six units", () => {
  for (const quantity of [1, 2, 6]) {
    const r = orderCost(store, order("o1", [["main", quantity]], { amount: 30 * quantity }), products);
    assert.equal(r.purchaseCost, 7 * quantity); assert.equal(r.shippingCost, 4); assert.equal(r.packagingCost, 1); assert.equal(r.totalCost, 7 * quantity + 5);
  }
});

test("aggregate threshold uses total contribution rather than averaging order ratios", () => {
  const r = calculate(store, categories, [sale("o1"), sale("o2", 60), tx("ad", "ads", "expense", 20)], [order("o1"), order("o2", [["main", 2]], { amount: 60 })], products);
  assert.equal(r.revenue, 100); assert.equal(r.purchaseCost, 24); assert.equal(r.shippingCost, 8); assert.equal(r.packagingCost, 2); assert.equal(r.productCost, 34);
  assert.equal(r.profit, 46); assert.equal(r.breakEven, 100 / 66); assert.equal(r.orderCount, 2); assert.equal(r.soldUnits, 5);
});

test("changing stock purchase price recalculates historical orders without changing revenue or stored orders", () => {
  const orders = [order("o1")]; const records = [sale("o1"), tx("ad", "ads", "expense", 10)];
  const before = JSON.stringify([orders, records, products]);
  const first = calculate(store, categories, records, orders, products);
  const changed = products.map(p => p.id === "main" ? { ...p, purchasePrice: 9 } : p);
  const next = calculate(store, categories, records, orders, changed);
  assert.equal(next.productCost - first.productCost, 2); assert.equal(first.profit - next.profit, 2);
  assert.equal(next.revenue, first.revenue); assert.equal(next.roas, first.roas); assert.notEqual(next.breakEven, first.breakEven);
  assert.equal(JSON.stringify([orders, records, products]), before);
});

test("purchase cost always comes from stock even if a legacy record has its own cost", () => {
  const o = order("o1"); o.items.forEach(i => { i.unitCost = 999; }); o.unitCost = 999;
  assert.equal(orderCost(store, o, products).totalCost, 15);
});

test("legacy average sale and cost settings no longer influence the calculation", () => {
  const legacy = { ...store, profitSettings: { ...settings, averageUnitCost: 9999, averageSalePrice: 1, estimatedOrderCost: 999, productPurchaseCategoryIds: ["stock"] } };
  assert.deepEqual(calculate(legacy, categories, [sale("o1")], [order("o1")], products), calculate(store, categories, [sale("o1")], [order("o1")], products));
});

test("sale price edits affect neither historical revenue nor purchase cost", () => {
  const changed = products.map(p => ({ ...p, price: 10000 }));
  assert.deepEqual(calculate(store, categories, [sale("o1")], [order("o1")], changed), calculate(store, categories, [sale("o1")], [order("o1")], products));
});

test("only selected financial income supplies revenue, even when order amount differs", () => {
  const r = calculate(store, categories, [sale("o1", 45), tx("other-income", "other", "income", 900, { orderId: "o1" })], [order("o1", undefined, { amount: 999 })], products);
  assert.equal(r.revenue, 45); assert.equal(r.productCost, 15); assert.equal(r.profit, 30); assert.equal(r.orderCount, 1);
});

test("unselected income cannot cause product costs to be charged", () => {
  const r = calculate(store, categories, [sale("o1", 40, { categoryId: "other" })], [order("o1")], products);
  assert.equal(r.revenue, 0); assert.equal(r.productCost, 0); assert.equal(r.orderCount, 0);
});

test("unrelated expenses, stock purchases and recorded cargo are not charged again", () => {
  const records = [sale("o1"), tx("ad", "ads", "expense", 10)];
  const extras = [tx("domain", "fees", "expense", 500), tx("purchase", "stock", "expense", 500), tx("cargo", "shipping", "expense", 500), tx("other-ad", "ads2", "expense", 500)];
  assert.deepEqual(calculate(store, categories, [...records, ...extras], [order("o1")], products), calculate(store, categories, records, [order("o1")], products));
});

test("advertising is chosen by category ID regardless of its name", () => {
  const cats = categories.map(c => c.id === "ads" ? { ...c, name: "Seçilen gider" } : c);
  const r = calculate(store, cats, [sale("o1"), tx("ad", "ads", "expense", 10), tx("other-ad", "ads2", "expense", 500)], [order("o1")], products);
  assert.equal(r.adSpend, 10); assert.equal(r.roas, 4); assert.equal(r.profit, 15);
});

test("additional receipts for the same order charge the package only once", () => {
  const r = calculate(store, categories, [sale("o1", 35), tx("extra", "sales", "income", 5, { orderId: "o1" })], [order("o1")], products);
  assert.equal(r.revenue, 40); assert.equal(r.productCost, 15); assert.equal(r.shippingCost, 4); assert.equal(r.packagingCost, 1); assert.equal(r.saleRecords, 2); assert.equal(r.orderCount, 1);
});

test("duplicate snapshots cannot duplicate revenue, costs or shipping", () => {
  const s = sale("o1");
  const r = calculate(store, categories, [s, s], [order("o1"), order("o1")], products);
  assert.equal(r.revenue, 40); assert.equal(r.productCost, 15); assert.equal(r.saleRecords, 1); assert.equal(r.orderCount, 1);
});

test("missing purchase prices suppress profit instead of treating unknown costs as zero", () => {
  const r = calculate(store, categories, [sale("o1"), tx("ad", "ads", "expense", 10)], [order("o1")], products.map(p => p.id === "main" ? { ...p, purchasePrice: undefined } : p));
  assert.equal(r.roas, 4); assert.equal(r.profit, null); assert.equal(r.productCost, null); assert.equal(r.breakEven, null);
  assert.equal(r.missingCostOrders, 1); assert.deepEqual(r.missingProducts, ["Ana ürün"]); assert.equal(r.costComplete, false);
});

test("zero purchase prices are valid and shipping is still charged", () => {
  const r = orderCost(store, order("o1"), products.map(p => ({ ...p, purchasePrice: 0 })));
  assert.equal(r.purchaseCost, 0); assert.equal(r.totalCost, 5); assert.equal(r.breakEven, 40 / 35);
});

test("deleted products, foreign store products and invalid quantities cannot create profit", () => {
  for (const ps of [[], products.map(p => ({ ...p, storeId: "foreign" }))]) assert.equal(orderCost(store, order("o1"), ps).totalCost, null);
  for (const q of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) assert.equal(orderCost(store, order("o1", [["main", q]]), products).totalCost, null);
  assert.equal(orderCost(store, order("o1", [["main", Number.MAX_SAFE_INTEGER]]), products).totalCost, null);
});

test("invalid purchase prices are unknown; they cannot produce a negative or fractional-cent cost", () => {
  for (const purchasePrice of [-1, NaN, Infinity, 0.001]) {
    assert.equal(orderCost(store, order("o1"), products.map(p => ({ ...p, purchasePrice }))).totalCost, null);
  }
});

test("legacy linked single-product orders use their explicit quantity or one by default", () => {
  for (const quantity of [undefined, 2]) {
    const o = order("o1", [], { items: undefined, productId: "main", quantity });
    assert.equal(orderCost(store, o, products).totalCost, 7 * (quantity ?? 1) + 5);
  }
  assert.equal(orderCost(store, order("o1", [], { items: undefined, productId: null }), products).totalCost, null);
});

test("unlinked financial revenue is visible but never assigned a guessed product cost", () => {
  const r = calculate(store, categories, [sale("o1"), tx("manual", "sales", "income", 20)], [order("o1")], products);
  assert.equal(r.revenue, 60); assert.equal(r.unmatchedRevenue, 20); assert.equal(r.unmatchedRecords, 1); assert.equal(r.profit, null); assert.equal(r.breakEven, null);
});

test("active, cancelled and foreign orders cannot supply costs for completed sales income", () => {
  for (const extra of [{ status: "active" }, { status: "cancelled" }, { storeId: "s2" }]) {
    const r = calculate(store, categories, [sale("o1")], [order("o1", undefined, extra)], products);
    assert.equal(r.unmatchedRecords, 1); assert.equal(r.profit, null);
  }
});

test("financial period determines which order's cost is included", () => {
  const included = calculate(store, categories, [sale("o1", 40, { date: "2026-11-04" })], [order("o1")], products);
  assert.equal(included.productCost, 15);
  const empty = calculate(store, categories, [], [order("o1")], products);
  assert.equal(empty.revenue, 0); assert.equal(empty.productCost, 0); assert.equal(empty.shippingCost, 0); assert.equal(empty.packagingCost, 0); assert.equal(empty.orderCount, 0);
});

test("no advertising spend yields no ROAS; ads without sales show the loss", () => {
  const noAds = calculate(store, categories, [sale("o1")], [order("o1")], products);
  assert.equal(noAds.roas, null); assert.equal(noAds.profit, 25);
  const noSales = calculate(store, categories, [tx("ad", "ads", "expense", 10)], [order("o1")], products);
  assert.equal(noSales.roas, 0); assert.equal(noSales.profit, -10); assert.equal(noSales.breakEven, null);
});

test("losing bundles retain their full cost instead of capping it to revenue", () => {
  const r = calculate(store, categories, [sale("o1", 1)], [order("o1", undefined, { amount: 1 })], products);
  assert.equal(r.productCost, 15); assert.equal(r.profit, -14); assert.equal(r.breakEven, null); assert.equal(r.noContribution, true);
});

test("currencies are isolated and 4 AZN is not silently converted to USD, EUR or TRY", () => {
  for (const currency of ["USD", "EUR", "TRY"]) {
    const r = orderCost({ ...store, currency }, order("o1", undefined, { shippingCost: 2.5 }), products);
    assert.equal(r.shippingCost, 2.5); assert.equal(r.packagingCost, 0); assert.equal(r.totalCost, 12.5);
    assert.equal(orderCost({ ...store, currency }, order("o1", undefined, { shippingCost: undefined }), products).totalCost, null);
  }
  const r = calculate(store, categories, [sale("o1"), tx("foreign", "sales", "income", 999, { storeId: "s2" })], [order("o1")], products);
  assert.equal(r.revenue, 40);
});

test("invalid dates and amounts are excluded from revenue and advertising", () => {
  const extra = [tx("bad-date", "sales", "income", 10, { date: "2026-02-31" }), tx("nan", "ads", "expense", NaN), tx("infinite", "ads", "expense", Infinity), tx("negative", "sales", "income", -1)];
  assert.deepEqual(calculate(store, categories, [sale("o1"), ...extra], [order("o1")], products), calculate(store, categories, [sale("o1")], [order("o1")], products));
});

test("integer cents avoid rounding drift in multi-item costs", () => {
  const ps = [{ ...products[0], purchasePrice: 0.1 }, { ...products[1], purchasePrice: 0.2 }];
  const r = orderCost(store, order("o1", [["main", 3], ["corner", 3]]), ps);
  assert.equal(r.purchaseCost, 0.9); assert.equal(r.totalCost, 5.9);
});

test("settings require category choices but no longer require average prices", () => {
  assert.doesNotThrow(() => validateProfitSettings(settings, "s1", categories));
  assert.doesNotThrow(() => validateProfitSettings({ ...settings, averageUnitCost: 12, averageSalePrice: 31 }, "s1", categories));
  for (const edit of [{ advertisingCategoryIds: [] }, { advertisingCategoryIds: ["sales"] }, { advertisingCategoryIds: ["foreign"] }, { salesCategoryIds: [] }, { salesCategoryIds: ["ads"] }]) assert.throws(() => validateProfitSettings({ ...settings, ...edit }, "s1", categories));
  assert.deepEqual(suggestedProfitCategories("s1", categories), { advertisingCategoryIds: [], salesCategoryIds: ["sales"] });
});

test("newly created order income categories remain available after setup", () => {
  const r = calculate({ ...store, profitSettings: { ...settings, salesCategoryIds: [] } }, categories, [sale("o1")], [order("o1")], products);
  assert.equal(r.revenue, 40); assert.equal(r.productCost, 15); assert.equal(r.noSalesCategory, false);
});

test("missing/retyped source categories cannot silently supply ROAS or profit", () => {
  const r = calculate(store, categories.filter(c => c.id !== "ads"), [sale("o1"), tx("ad", "ads", "expense", 10)], [order("o1")], products);
  assert.equal(r.noAdvertisingCategory, true); assert.equal(r.roas, null); assert.equal(r.profit, null);
  const missingSales = calculate(store, categories.filter(c => c.id !== "sales"), [sale("o1")], [order("o1")], products);
  assert.equal(missingSales.noSalesCategory, true); assert.equal(missingSales.revenue, 0);
});

test("break even requires positive contribution", () => {
  assert.equal(breakEvenRoas(40, 14), 40 / 26); assert.equal(breakEvenRoas(30, 11), 30 / 19);
  assert.equal(breakEvenRoas(10, 10), null); assert.equal(breakEvenRoas(10, 11), null); assert.equal(breakEvenRoas(0, 0), null);
});

test("packaging is charged once per completed order, including duplicate receipts and mixed bundles", () => {
  const s = sale("o1", 30);
  const r = calculate(store, categories, [s, s, tx("extra", "sales", "income", 10, { orderId: "o1" }), sale("o2", 60)], [order("o1"), order("o2", [["main", 2]])], products);
  assert.equal(r.packagingCost, 2); assert.equal(r.orderCount, 2);
  assert.equal(r.shippingCost, 8); assert.equal(r.productCost, 34); assert.equal(r.profit, 66);
  assert.equal(r.orderResults[0].packagingCost, 1); assert.equal(r.orderResults[1].packagingCost, 1);
});

test("packaging does not add income, change advertising ROAS or modify orders and ledger entries", () => {
  const o = order("o1"); const records = [sale("o1"), tx("ad", "ads", "expense", 10), tx("packet-purchase", "fees", "expense", 100)];
  const before = JSON.stringify([o, records]);
  const r = calculate(store, categories, records, [o], products);
  assert.equal(r.revenue, 40); assert.equal(r.adSpend, 10); assert.equal(r.roas, 4);
  assert.equal(r.packagingCost, 1); assert.equal(r.profit, 15); assert.equal(r.breakEven, 1.6);
  assert.equal(JSON.stringify([o, records]), before);
});

const { legacyQuantity, legacyPackageCount } = load(resolve("src/lib/legacy-sales.ts"));
const legacyOrder = (label, extra = {}) => order("legacy", [], { items: undefined, productId: null, quantity: undefined, product: label, ...extra });
const singleProduct = [products[0]];

test("legacy quantities accept explicit Azerbaijani labels and reject ambiguous names, sizes and mixed descriptions", () => {
  for (const [label, quantity] of [["2 eded", 2], ["1eded", 1], ["1 ədəd yastıq", 1], ["4 adet", 4], ["2", 2]]) assert.equal(legacyQuantity(label), quantity);
  for (const label of ["Mərdəkan", "3 dede", "2 xl dizlik", "3 Sifaris", "1 eded + 2 eded", "0 eded", "1.5 eded", "-2 eded", "9007199254740992 eded"]) assert.equal(legacyQuantity(label), null);
  assert.equal(legacyPackageCount("3 Sifariş"), 3); assert.equal(legacyPackageCount("2 eded"), null);
});

test("legacy completed orders use explicit quantity and the store's single current product price without changing stock", () => {
  const o = legacyOrder("2 eded"); const before = JSON.stringify([o, singleProduct]);
  const r = calculate(store, categories, [sale("legacy", 72)], [o], singleProduct);
  assert.equal(r.revenue, 72); assert.equal(r.purchaseCost, 14); assert.equal(r.productCost, 19); assert.equal(r.profit, 53); assert.equal(r.legacyResolvedCount, 1);
  assert.equal(JSON.stringify([o, singleProduct]), before);
  const changed = calculate(store, categories, [sale("legacy", 72)], [o], [{ ...products[0], purchasePrice: 8 }]);
  assert.equal(changed.purchaseCost, 16); assert.equal(changed.profit, 51);
});

test("equal-cost size variants support legacy orders without guessing a SKU", () => {
  const variants = [{ ...products[0], id: "xl2", purchasePrice: 10 }, { ...products[0], id: "xl3", purchasePrice: 10, active: false }];
  const r = orderCost(store, legacyOrder("2 eded dizlik"), variants);
  assert.equal(r.purchaseCost, 20); assert.equal(r.totalCost, 25); assert.equal(r.units, 2); assert.equal(r.legacyResolved, true);
  for (const alternative of [{ ...variants[1], purchasePrice: 11 }, { ...variants[1], purchasePrice: undefined }]) assert.equal(orderCost(store, legacyOrder("2 eded"), [variants[0], alternative]).totalCost, null);
});

test("a broken explicit product link never falls back to an unrelated product with a known cost", () => {
  const o = legacyOrder("2 eded", { productId: "deleted-product", quantity: 2 });
  assert.equal(orderCost(store, o, singleProduct).totalCost, null);
});

test("manual legacy sales with explicit product quantities are costed once and remain separate from order counts", () => {
  const manual = tx("manual", "sales", "income", 72, { title: "2 eded" });
  const r = calculate(store, categories, [manual, manual, tx("ad", "ads", "expense", 10)], [], singleProduct);
  assert.equal(r.revenue, 72); assert.equal(r.purchaseCost, 14); assert.equal(r.shippingCost, 4); assert.equal(r.packagingCost, 1); assert.equal(r.profit, 43);
  assert.equal(r.manualIncomeCount, 1); assert.equal(r.linkedOrderCount, 0); assert.equal(r.soldUnits, 2); assert.equal(r.costComplete, true);
});

test("order counts and sale amounts cannot silently become product quantities or package counts", () => {
  const r = calculate(store, categories, [tx("manual", "sales", "income", 100, { title: "2 Sifaris" })], [], singleProduct);
  assert.equal(r.profit, null); assert.equal(r.unmatchedRecords, 1);
  assert.equal(r.costIssues[0].suggestedQuantity, 2); assert.equal(r.costIssues[0].suggestedPackages, 2);
  assert.equal(orderCost(store, legacyOrder("Mərdəkan", { amount: 72 }), singleProduct).totalCost, null);
});

test("user-confirmed legacy mappings distinguish a multi-product package from separate historical orders", () => {
  const mapped = { ...store, profitSettings: { ...settings, costMappings: {
    "order:legacy": { items: [{ productId: "main", quantity: 2 }], packageCount: 1 },
    "income:manual": { items: [{ productId: "main", quantity: 3 }], packageCount: 3 },
  } } };
  const r = calculate(mapped, categories, [sale("legacy", 72), tx("manual", "sales", "income", 82, { title: "3 Sifaris" })], [legacyOrder("Mərdəkan")], singleProduct);
  assert.equal(r.revenue, 154); assert.equal(r.purchaseCost, 35); assert.equal(r.shippingCost, 16); assert.equal(r.packagingCost, 4); assert.equal(r.profit, 99);
  assert.equal(r.orderCount, 4); assert.equal(r.soldUnits, 5); assert.equal(r.costIssues.length, 0); assert.equal(r.costReview.length, 2);
});

test("explicit transfer exclusions affect only ROAS and remain visible and reversible", () => {
  const records = [tx("manual", "sales", "income", 45, { title: "1 eded" }), tx("transfer", "sales", "income", 12, { title: "Mehsul transferi" }), tx("ad", "ads", "expense", 10)];
  const before = JSON.stringify(records);
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "income:transfer": { excluded: true } } } };
  const r = calculate(mapped, categories, records, [], singleProduct);
  assert.equal(r.revenue, 45); assert.equal(r.roas, 4.5); assert.equal(r.excludedRevenue, 12); assert.equal(r.excludedRecords, 1); assert.equal(r.profit, 23);
  assert.equal(r.costReview[0].sourceKey, "income:transfer"); assert.equal(JSON.stringify(records), before);
  const restored = calculate(store, categories, records, [], singleProduct);
  assert.equal(restored.revenue, 57); assert.equal(restored.excludedRecords, 0); assert.equal(restored.profit, null);
});

test("legacy cost mappings validate store ownership, package counts and explicit exclusions", () => {
  const good = { ...settings, costMappings: { "income:manual": { items: [{ productId: "main", quantity: 3 }], packageCount: 3 }, "income:transfer": { excluded: true } } };
  assert.doesNotThrow(() => validateProfitSettings(good, "s1", categories, singleProduct));
  for (const entry of [
    { "income:manual": { items: [{ productId: "foreign", quantity: 1 }], packageCount: 1 } },
    { "income:manual": { items: [{ productId: "main", quantity: 1 }], packageCount: 2 } },
    { "income:manual": { items: [{ productId: "main", quantity: -1 }], packageCount: 1 } },
    { "income:manual": { items: [], packageCount: 1 } },
    { "order:legacy": { items: [{ productId: "main", quantity: 2 }], packageCount: 2 } },
    { "order:legacy": { excluded: true } }, { "invalid": { excluded: true } },
  ]) assert.throws(() => validateProfitSettings({ ...settings, costMappings: entry }, "s1", categories, singleProduct));
});

test("bare numbers on manual income may be invoice IDs and are never inferred as units", () => {
  const r = calculate(store, categories, [tx("invoice", "sales", "income", 72, { title: "2026" })], [], singleProduct);
  assert.equal(r.costComplete, false); assert.equal(r.profit, null); assert.equal(r.unmatchedRecords, 1);
});

test("explicit same-currency source store uses current common stock price without assigning a SKU", () => {
  const source = { id: "s2", name: "Sibotes", currency: "AZN" };
  const sourceProducts = ["small", "large"].map(id => ({ id, storeId: "s2", name: id, purchasePrice: 10 }));
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "order:o1": { items: [{ sourceStoreId: "s2", quantity: 1 }], packageCount: 1 } } } };
  const oldOrder = order("o1", [], { product: "1 ədəd sibotes", items: undefined });
  const allProducts = [...products, ...sourceProducts];
  const unchanged = structuredClone({ oldOrder, allProducts, mapped });
  const records = [sale("o1", 45), tx("ad", "ads", "expense", 10)];
  const first = calculate(mapped, categories, records, [oldOrder], allProducts, [mapped, source]);
  assert.equal(first.costComplete, true); assert.equal(first.purchaseCost, 10);
  assert.equal(first.productCost, 15); assert.equal(first.profit, 20); assert.equal(first.breakEven, 1.5);
  const updated = allProducts.map(p => p.storeId === source.id ? { ...p, purchasePrice: 12 } : p);
  assert.equal(calculate(mapped, categories, records, [oldOrder], updated, [mapped, source]).profit, 18);
  assert.equal(orderCost(mapped, oldOrder, allProducts, 45, "order:o1", [mapped, source]).totalCost, 15);
  assert.deepEqual({ oldOrder, allProducts, mapped }, unchanged);
  assert.doesNotThrow(() => validateProfitSettings(mapped.profitSettings, store.id, categories, allProducts, [mapped, source]));
});

test("foreign common cost requires explicit source and verified matching currency", () => {
  const source = { id: "s2", currency: "AZN" };
  const foreignProducts = [{ id: "foreign", storeId: "s2", purchasePrice: 10 }];
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "order:o1": { items: [{ sourceStoreId: "s2", quantity: 1 }], packageCount: 1 } } } };
  const oldOrder = order("o1", [], { product: "1 ədəd sibotes", items: undefined });
  for (const stores of [[mapped], [mapped, { ...source, currency: "USD" }]]) {
    assert.equal(orderCost(mapped, oldOrder, foreignProducts, 45, "order:o1", stores).totalCost, null);
    assert.throws(() => validateProfitSettings(mapped.profitSettings, store.id, categories, foreignProducts, stores));
  }
  assert.equal(orderCost(store, oldOrder, foreignProducts, 45, "order:o1", [store, source]).totalCost, null);
  const foreignId = { ...mapped, profitSettings: { ...settings, costMappings: { "order:o1": { items: [{ productId: "foreign", quantity: 1 }], packageCount: 1 } } } };
  assert.equal(orderCost(foreignId, oldOrder, foreignProducts, 45, "order:o1", [foreignId, source]).totalCost, null);
});

test("diverging or missing source stock prices prevent misleading profit", () => {
  const source = { id: "s2", currency: "AZN" };
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "order:o1": { items: [{ sourceStoreId: "s2", quantity: 1 }], packageCount: 1 } } } };
  for (const sourceProducts of [[], [{ id: "p1", storeId: "s2" }], [{ id: "p1", storeId: "s2", purchasePrice: 10 }, { id: "p2", storeId: "s2", purchasePrice: 12 }]]) {
    const result = calculate(mapped, categories, [sale("o1", 45), tx("ad", "ads", "expense", 10)], [order("o1")], [...products, ...sourceProducts], [mapped, source]);
    assert.equal(result.costComplete, false); assert.equal(result.profit, null); assert.equal(result.breakEven, null); assert.equal(result.roas, 4.5);
  }
});

test("a cost item cannot combine a product and a source store", () => {
  const source = { id: "s2", currency: "AZN" };
  const profitSettings = { ...settings, costMappings: { "order:o1": { items: [{ productId: "main", sourceStoreId: "s2", quantity: 1 }], packageCount: 1 } } };
  const mapped = { ...store, profitSettings };
  const allProducts = [...products, { id: "foreign", storeId: "s2", purchasePrice: 100 }];
  assert.throws(() => validateProfitSettings(profitSettings, store.id, categories, allProducts, [mapped, source]));
  assert.equal(orderCost(mapped, order("o1"), allProducts, 40, "order:o1", [mapped, source]).totalCost, null);
});

const kneeVariants = [
  { id: "knee-2xl", storeId: "s1", name: "Dizlik 2 xl", purchasePrice: 10 },
  { id: "knee-3xl", storeId: "s1", name: "3 xl dizlik", purchasePrice: 10 },
];
const cream = { id: "cream", storeId: "s1", name: "Agrı Mazı", purchasePrice: 1.5 };
const kneeMapping = { items: [{ productIds: kneeVariants.map(p => p.id), quantity: 2 }], packageCount: 1 };
const kneeStore = { ...store, profitSettings: { ...settings, costMappings: { "order:legacy": kneeMapping } } };

test("selected legacy variants keep their common cost when a different product is added", () => {
  const orders = [legacyOrder("2 eded dizlik", { amount: 64 })];
  const records = [sale("legacy", 64), tx("ad", "ads", "expense", 10)];
  const original = structuredClone({ orders, records, kneeVariants, kneeStore });
  const before = calculate(kneeStore, categories, records, orders, kneeVariants);
  const after = calculate(kneeStore, categories, records, orders, [...kneeVariants, cream]);
  assert.deepEqual(after, before);
  assert.equal(after.purchaseCost, 20); assert.equal(after.shippingCost, 4); assert.equal(after.packagingCost, 1);
  assert.equal(after.soldUnits, 2); assert.equal(after.orderCount, 1); assert.equal(after.profit, 29); assert.equal(after.breakEven, 64 / 39);
  assert.deepEqual({ orders, records, kneeVariants, kneeStore }, original);
});

test("variant group is a live cost reference and never an average or a bundle", () => {
  const o = legacyOrder("2 eded");
  const updated = kneeVariants.map(p => ({ ...p, purchasePrice: 12 }));
  assert.equal(orderCost(kneeStore, o, updated).purchaseCost, 24);
  for (const changed of [
    [kneeVariants[0], { ...kneeVariants[1], purchasePrice: 12 }],
    [kneeVariants[0]],
    [{ ...kneeVariants[0], purchasePrice: undefined }, kneeVariants[1]],
  ]) {
    const result = calculate(kneeStore, categories, [sale("legacy", 64), tx("ad", "ads", "expense", 10)], [o], changed);
    assert.equal(result.profit, null); assert.equal(result.breakEven, null); assert.equal(result.roas, 6.4);
  }
});

test("manual legacy quantities use selected variants once per package without creating orders", () => {
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "income:manual": kneeMapping } } };
  const records = [tx("manual", "sales", "income", 64, { title: "2 eded" })];
  const before = structuredClone(records);
  const r = calculate(mapped, categories, records, [], [...kneeVariants, cream]);
  assert.equal(r.purchaseCost, 20); assert.equal(r.soldUnits, 2); assert.equal(r.orderCount, 1); assert.equal(r.linkedOrderCount, 0); assert.equal(r.manualIncomeCount, 1);
  assert.equal(r.profit, 39); assert.deepEqual(records, before);
});

test("variant group references reject duplicates, missing products, mixed owners and ambiguous shapes", () => {
  const all = [...kneeVariants, { id: "foreign", storeId: "s2", purchasePrice: 10 }];
  assert.doesNotThrow(() => validateProfitSettings(kneeStore.profitSettings, store.id, categories, all));
  for (const item of [
    { productIds: [], quantity: 1 }, { productIds: ["knee-2xl", "knee-2xl"], quantity: 1 },
    { productIds: ["knee-2xl", "foreign"], quantity: 1 }, { productIds: ["missing"], quantity: 1 },
    { productIds: ["knee-2xl"], productId: "knee-2xl", quantity: 1 },
    { productIds: ["knee-2xl"], sourceStoreId: "s2", quantity: 1 },
  ]) assert.throws(() => validateProfitSettings({ ...settings, costMappings: { "order:legacy": { items: [item], packageCount: 1 } } }, store.id, categories, all, [store, { id: "s2", currency: "AZN" }]));
});

test("explicit foreign variant group remains stable after its store adds another product", () => {
  const source = { id: "s2", currency: "AZN" };
  const sourceProducts = [...kneeVariants, cream].map(p => ({ ...p, storeId: source.id }));
  const mapped = { ...store, profitSettings: { ...settings, costMappings: { "order:legacy": { items: [{ ...kneeMapping.items[0], sourceStoreId: source.id }], packageCount: 1 } } } };
  assert.doesNotThrow(() => validateProfitSettings(mapped.profitSettings, store.id, categories, sourceProducts, [mapped, source]));
  assert.equal(orderCost(mapped, legacyOrder("2 eded sibotes"), sourceProducts, 72, "order:legacy", [mapped, source]).purchaseCost, 20);
  assert.equal(orderCost(mapped, legacyOrder("2 eded sibotes"), sourceProducts, 72, "order:legacy", [mapped, { ...source, currency: "USD" }]).totalCost, null);
});

test("new mixed knee and cream orders use actual items independently of legacy variant groups", () => {
  const o = order("new", [["knee-2xl", 2], ["cream", 1]], { amount: 64 });
  const r = calculate(kneeStore, categories, [sale("new", 64)], [o], [...kneeVariants, cream]);
  assert.equal(r.purchaseCost, 21.5); assert.equal(r.shippingCost, 4); assert.equal(r.packagingCost, 1); assert.equal(r.soldUnits, 3); assert.equal(r.profit, 37.5);
});

test("profit margin is the share of sales income left after products, shipping, packaging and selected ads", () => {
  const r = calculate(store, categories, [sale("o1"), tx("ad", "ads", "expense", 10), tx("unrelated", "fees", "expense", 999)], [order("o1")], products);
  // 40 income - 10 products - 4 shipping - 1 packaging - 10 ads = 15 profit.
  assert.equal(r.profitMargin, 37.5); assert.equal(r.profit, 15);
  assert.equal(r.roas, 4); assert.equal(r.breakEven, 1.6);
});

test("aggregate profit margin weights actual revenue instead of averaging order margins", () => {
  const r = calculate(store, categories, [sale("o1", 40), sale("o2", 60), tx("ad", "ads", "expense", 20)], [order("o1"), order("o2", [["main", 2]], { amount: 60 })], products);
  assert.equal(r.profit, 46); assert.equal(r.profitMargin, 46);
});

test("profit margin preserves zero and negative profit and remains undefined without income or a complete profit", () => {
  const orders = [order("o1")];
  for (const [ads, expected] of [[0, 62.5], [25, 0], [35, -25]]) {
    assert.equal(calculate(store, categories, [sale("o1"), tx("ad", "ads", "expense", ads)], orders, products).profitMargin, expected);
  }
  const onlyAds = calculate(store, categories, [tx("ad", "ads", "expense", 10)], [], products);
  assert.equal(onlyAds.profit, -10); assert.equal(onlyAds.profitMargin, null);
  assert.equal(calculate(store, categories, [sale("o1")], orders, []).profitMargin, null);
  assert.equal(calculate({ ...store, profitSettings: { ...settings, advertisingCategoryIds: [] } }, categories, [sale("o1")], orders, products).profitMargin, null);
});

const comparisonRange = { start: "2026-10-01", end: "2026-10-31", error: null };
function comparisonFixture() {
  const secondStore = { ...store, id: "s2", name: "Second", profitSettings: { advertisingCategoryIds: ["s2-ads"], salesCategoryIds: ["s2-sales"] } };
  return {
    stores: [store, secondStore],
    categories: [...categories, { id: "s2-sales", storeId: "s2", name: "Satış", type: "income" }, { id: "s2-ads", storeId: "s2", name: "Reklam", type: "expense" }],
    products: [...products, { id: "s2-product", storeId: "s2", purchasePrice: 20 }],
    orders: [order("o1"), order("o2", [["s2-product", 1]], { storeId: "s2", amount: 100 })],
    transactions: [sale("o1"), tx("ad", "ads", "expense", 10), tx("s2-sale", "s2-sales", "income", 100, { storeId: "s2", orderId: "o2" }), tx("s2-ad", "s2-ads", "expense", 40, { storeId: "s2" })],
  };
}
function compare(fixture, selected = fixture.stores, range = comparisonRange) {
  return buildStoresProfitability(selected, fixture.stores, fixture.categories, fixture.transactions, fixture.orders, fixture.products, range);
}

test("selected-store totals weight ROAS and profit margin by actual amounts and reconcile all costs", () => {
  const f = comparisonFixture(); const [r] = compare(f);
  assert.equal(r.revenue, 140); assert.equal(r.adSpend, 50); assert.equal(r.profit, 50);
  assert.equal(r.purchaseCost, 30); assert.equal(r.shippingCost, 8); assert.equal(r.packagingCost, 2);
  assert.equal(r.roas, 140 / 50); assert.equal(r.profitMargin, 50 / 140 * 100);
  assert.notEqual(r.profitMargin, r.rows.reduce((s, row) => s + row.result.profitMargin, 0) / 2);
  assert.equal(r.incompleteStores.length, 0);
  assert.equal(compare(f, [f.stores[1]])[0].profit, 35);
  assert.equal(compare(f, [f.stores[0], f.stores[0]])[0].revenue, 40);
  assert.deepEqual(compare(f, []), []);
});

test("comparison keeps currencies separate and includes paused stores when selected", () => {
  const f = comparisonFixture();
  f.stores[1] = { ...f.stores[1], currency: "USD", status: "paused" };
  const reports = compare(f);
  assert.deepEqual(reports.map((r) => r.currency), ["AZN", "USD"]);
  assert.equal(reports[0].revenue, 40); assert.equal(reports[1].revenue, 100);
  assert.equal(reports[1].shippingCost, 1); assert.equal(reports[1].packagingCost, 0);
  assert.equal(reports[1].profit, 39);
});

test("comparison uses inclusive financial dates, deduplicates receipts, and ignores out-of-period sales", () => {
  const f = comparisonFixture();
  f.transactions = [sale("o1", 40, { date: "2026-10-01" }), tx("ad", "ads", "expense", 10, { date: "2026-10-31" }), sale("o1", 40, { date: "2026-10-01" }), sale("old", 200, { date: "2026-09-30" }), tx("future", "ads", "expense", 999, { date: "2026-11-01" })];
  const [r] = compare(f, [store]);
  assert.equal(r.revenue, 40); assert.equal(r.adSpend, 10); assert.equal(r.profit, 15);
  assert.deepEqual(compare(f, [store], { ...comparisonRange, error: "Invalid" }), []);
  assert.deepEqual(compare(f, [store], { start: "2026-10-31", end: "2026-10-01", error: null }), []);
  assert.deepEqual(compare(f, [store], { ...comparisonRange, start: "2026-02-30" }), []);
});

test("missing costs suppress combined profit without excluding the incomplete store or hiding valid ROAS", () => {
  const f = comparisonFixture(); f.products = products;
  const [r] = compare(f);
  assert.equal(r.revenue, 140); assert.equal(r.roas, 2.8);
  assert.equal(r.profit, null); assert.equal(r.profitMargin, null); assert.equal(r.purchaseCost, null);
  assert.equal(r.rows.length, 2); assert.equal(r.incompleteStores[0].store.id, "s2");
});

test("missing sales or advertising configuration cannot produce misleading aggregate ratios", () => {
  for (const field of ["salesCategoryIds", "advertisingCategoryIds"]) {
    const f = comparisonFixture(); f.stores[1].profitSettings[field] = [];
    const [r] = compare(f);
    assert.equal(r.roas, null); assert.equal(r.profit, null); assert.equal(r.profitMargin, null);
    assert.equal(field === "salesCategoryIds" ? r.revenue : r.adSpend, null);
    assert.equal(r.incompleteStores.length, 1);
  }
});

test("comparison preserves negative and zero profit and handles absent revenue or ad spend", () => {
  for (const [ads, profit] of [[25, 0], [35, -10], [0, 25]]) {
    const f = comparisonFixture(); f.transactions = [sale("o1"), tx("ad", "ads", "expense", ads)];
    const [r] = compare(f, [store]);
    assert.equal(r.profit, profit); assert.equal(r.profitMargin, profit / 40 * 100);
    assert.equal(r.roas, ads ? 40 / ads : null);
  }
  const f = comparisonFixture(); f.transactions = [tx("ad", "ads", "expense", 10)];
  const [r] = compare(f, [store]);
  assert.equal(r.profit, -10); assert.equal(r.profitMargin, null); assert.equal(r.roas, 0);
});

test("unselected same-currency cost source remains available without adding its revenue", () => {
  const f = comparisonFixture();
  f.stores[0] = { ...store, profitSettings: { ...settings, costMappings: { "order:o1": { items: [{ sourceStoreId: "s2", quantity: 1 }], packageCount: 1 } } } };
  const [r] = compare(f, [f.stores[0]]);
  assert.equal(r.rows.length, 1); assert.equal(r.revenue, 40); assert.equal(r.purchaseCost, 20); assert.equal(r.profit, 5);
});

test("changing the selected stores recalculates both ROAS numerator and denominator without stale totals", () => {
  const f = comparisonFixture();
  for (const [selection, revenue, ads, profit] of [
    [f.stores, 140, 50, 50],
    [[f.stores[0]], 40, 10, 15],
    [[f.stores[1]], 100, 40, 35],
    [[], null, null, null],
    [f.stores, 140, 50, 50],
  ]) {
    const [r] = compare(f, selection);
    if (!selection.length) { assert.equal(r, undefined); continue; }
    assert.equal(r.revenue, revenue); assert.equal(r.adSpend, ads); assert.equal(r.roas, revenue / ads);
    assert.equal(r.profit, profit); assert.equal(r.profitMargin, profit / revenue * 100);
    assert.deepEqual(r.rows.map(({ store }) => store.id), selection.map((store) => store.id));
  }
});

test("deselected stores cannot change ROAS, block profitability, or add a currency group", () => {
  const f = comparisonFixture();
  f.stores[1] = { ...f.stores[1], currency: "USD", profitSettings: undefined };
  f.transactions.push(tx("unselected-spend", "s2-ads", "expense", 99999, { storeId: "s2" }));
  const reports = compare(f, [f.stores[0]]);
  assert.equal(reports.length, 1); assert.equal(reports[0].currency, "AZN");
  assert.equal(reports[0].roas, 4); assert.equal(reports[0].profit, 15);
  assert.equal(reports[0].incompleteStores.length, 0);
});

test("9000 sales at 10 percent and 1000 at 50 percent produce 14 percent overall profitability", () => {
  const f = comparisonFixture();
  f.products = f.products.map((p) => ({ ...p, purchasePrice: p.id === "main" ? 8000 : p.id === "s2-product" ? 400 : p.purchasePrice }));
  f.orders = [order("o1", [["main", 1]], { amount: 9000 }), order("o2", [["s2-product", 1]], { storeId: "s2", amount: 1000 })];
  f.transactions = [sale("o1", 9000), tx("ad", "ads", "expense", 95), tx("s2-sale", "s2-sales", "income", 1000, { storeId: "s2", orderId: "o2" }), tx("s2-ad", "s2-ads", "expense", 95, { storeId: "s2" })];
  const [r] = compare(f);
  assert.equal(r.revenue, 10000); assert.equal(r.profit, 1400); assert.ok(Math.abs(r.profitMargin - 14) < 1e-10);
  assert.deepEqual(r.rows.map((row) => row.result.profitMargin), [10, 50]);
  assert.deepEqual(r.rows.map((row) => row.salesShare), [90, 10]);
  assert.deepEqual(r.rows.map((row) => row.marginContribution), [9, 5]);
  assert.equal(r.rows.reduce((sum, row) => sum + row.salesShare, 0), 100);
  assert.ok(Math.abs(r.rows.reduce((sum, row) => sum + row.marginContribution, 0) - r.profitMargin) < 1e-10);
  assert.equal(compare(f, [f.stores[1]])[0].rows[0].salesShare, 100);
  assert.equal(compare(f, [f.stores[1]])[0].profitMargin, 50);
});

test("a zero-sales store's advertising loss still reduces weighted total profitability", () => {
  const f = comparisonFixture();
  f.transactions = [sale("o1"), tx("ad", "ads", "expense", 10), tx("s2-ad", "s2-ads", "expense", 5, { storeId: "s2" })];
  const [r] = compare(f);
  assert.equal(r.profit, 10); assert.equal(r.profitMargin, 25);
  assert.deepEqual(r.rows.map((row) => row.salesShare), [100, 0]);
  assert.deepEqual(r.rows.map((row) => row.marginContribution), [37.5, -12.5]);
  assert.equal(r.rows.reduce((sum, row) => sum + row.marginContribution, 0), r.profitMargin);
  f.transactions = [tx("ad", "ads", "expense", 10)];
  assert.ok(compare(f)[0].rows.every((row) => row.salesShare === null && row.marginContribution === null));
  f.transactions = [sale("o1")]; f.products = [];
  const [incomplete] = compare(f);
  assert.ok(incomplete.rows.every((row) => row.marginContribution === null));
  assert.deepEqual(incomplete.rows.map((row) => row.salesShare), [100, 0]);
});

test("ROAS timeline uses selected-store amounts, preserves empty days, and reconciles with totals", () => {
  const f = comparisonFixture();
  f.transactions.push(f.transactions[0], tx("outside", "ads", "expense", 999, { date: "2026-11-01" }));
  const [r] = compare(f);
  const point = r.timeline.find((p) => p.id === "2026-10-27");
  assert.equal(r.granularity, "day"); assert.equal(r.timeline.length, 31);
  assert.equal(point.revenue, 140); assert.equal(point.adSpend, 50); assert.equal(point.roas, 2.8); assert.equal(point.profit, 50);
  assert.equal(r.timeline.reduce((s, p) => s + p.revenue, 0), r.revenue);
  assert.equal(r.timeline.reduce((s, p) => s + p.adSpend, 0), r.adSpend);
  assert.deepEqual(r.timeline[0], { id: "2026-10-01", label: "01.10.2026", revenue: 0, adSpend: 0, profit: 0, roas: null });
  const [single] = compare(f, [store]);
  assert.equal(single.timeline[26].roas, 4); assert.equal(single.timeline[26].profit, 15);
  f.stores[1] = { ...f.stores[1], currency: "USD" };
  assert.deepEqual(compare(f).map((r) => r.timeline[26].revenue), [40, 100]);
  assert.deepEqual(compare(f).map((r) => r.timeline[26].profit), [15, 39]);
});

test("ROAS timeline keeps split receipts on their financial dates and excludes non-sales mappings", () => {
  const f = comparisonFixture();
  f.stores[0] = { ...store, profitSettings: { ...settings, costMappings: { "income:excluded": { excluded: true } } } };
  f.transactions = [sale("o1", 30, { date: "2026-10-01" }), tx("extra", "sales", "income", 10, { orderId: "o1", date: "2026-10-02" }), tx("ad", "ads", "expense", 5, { date: "2026-10-02" }), tx("excluded", "sales", "income", 200, { date: "2026-10-02" }), tx("stock", "stock", "expense", 999)];
  const [r] = compare(f, [f.stores[0]]);
  assert.equal(r.timeline[0].revenue, 30); assert.equal(r.timeline[0].roas, null);
  assert.equal(r.timeline[1].revenue, 10); assert.equal(r.timeline[1].adSpend, 5); assert.equal(r.timeline[1].roas, 2);
  assert.equal(r.revenue, 40); assert.equal(r.adSpend, 5);
  assert.deepEqual(r.timeline.slice(0, 2).map((p) => p.profit), [15, 5]);
  assert.equal(r.timeline.reduce((sum, p) => sum + p.profit, 0), r.profit);
});

test("daily profits reconcile with weighted margin across stores, losses and idle days", () => {
  const f = comparisonFixture();
  f.transactions[2].date = "2026-10-28";
  f.transactions[3].date = "2026-10-30";
  const [r] = compare(f);
  assert.deepEqual(r.timeline.slice(26).map((p) => p.profit), [15, 75, 0, -40, 0]);
  assert.equal(r.timeline.reduce((sum, p) => sum + p.profit, 0), r.profit);
  assert.equal(r.profitMargin, 50 / 140 * 100);
});

test("ROAS timeline distinguishes zero sales from zero spend and unavailable configuration", () => {
  const f = comparisonFixture();
  f.transactions = [tx("ad", "ads", "expense", 10)];
  assert.equal(compare(f, [store])[0].timeline[26].roas, 0);
  assert.equal(compare(f, [store])[0].timeline[26].profit, -10);
  f.transactions = [sale("o1")]; f.products = [];
  const [r] = compare(f, [store]);
  assert.ok(r.timeline.every((p) => p.profit === null));
  assert.equal(r.timeline[26].revenue, 40); assert.equal(r.timeline[26].roas, null);
  for (const field of ["salesCategoryIds", "advertisingCategoryIds"]) {
    const missing = { ...store, profitSettings: { ...settings, [field]: ["deleted-category"] } };
    const [incomplete] = compare(f, [missing]);
    assert.ok(incomplete.timeline.every((p) => p.roas === null && p.profit === null));
    assert.ok(incomplete.timeline.every((p) => p[field === "salesCategoryIds" ? "revenue" : "adSpend"] === null));
  }
});

test("long ROAS ranges use monthly and yearly weighted buckets, clipping partial boundaries", () => {
  const f = comparisonFixture();
  f.transactions = [sale("o1", 40, { date: "2026-10-27" }), tx("ad", "ads", "expense", 10, { date: "2026-10-28" }), sale("outside", 500, { date: "2026-10-26" }), tx("future", "ads", "expense", 500, { date: "2027-02-03" })];
  const [monthly] = compare(f, [store], { start: "2026-10-27", end: "2027-02-02", error: null });
  assert.equal(monthly.granularity, "month"); assert.equal(monthly.timeline.length, 5);
  assert.equal(monthly.timeline[0].roas, 4); assert.equal(monthly.timeline[0].revenue, 40);
  assert.equal(monthly.timeline[4].adSpend, 0);
  assert.equal(monthly.timeline[0].profit, 15);
  const [yearly] = compare(f, [store], { start: "2020-01-01", end: "2026-10-28", error: null });
  assert.equal(yearly.granularity, "year"); assert.equal(yearly.timeline.length, 7);
  assert.equal(yearly.timeline[6].roas, 54);
  assert.equal(yearly.timeline[6].profit, yearly.profit);
});
