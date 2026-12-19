import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync("src/lib/import-cost.ts", "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const api = {};
new Function("exports", code)(api);
const { calculateImportCost, convertUnitPrice, parseAmount, parseQuantity } = api;

test("the same USD and AZN order produces identical totals and one set of fees", () => {
  const usd = calculateImportCost(10, "USD", 100, 170, 1.7);
  assert.deepEqual(usd, {
    products: 1700, freight: 289, customs: 795.6, declaration: 170, exportFee: 170,
    documents: 34, clearance: 100, fixed: 474, total: 3258.6, unit: 32.59,
  });
  assert.deepEqual(calculateImportCost(17, "AZN", 100, 170, 1.7), usd);
  assert.equal(convertUnitPrice(10, "USD", 1.7), 17);
  assert.equal(convertUnitPrice(17, "AZN", 1.7), 10);
});

test("changing the rate leaves AZN prices and local clearance alone", () => {
  const result = calculateImportCost(12.5, "AZN", 20, 0, 2);
  assert.equal(result.products, 250);
  assert.equal(result.customs, 100);
  assert.equal(result.total, 890);
  assert.equal(result.unit, 44.5);
});

test("rounds only the final amounts, including half a qəpik", () => {
  const result = calculateImportCost(0.25, "USD", 1, 0, 1.7);
  assert.equal(result.total, 474.60);
  assert.equal(result.products, 0.43);
  assert.equal(calculateImportCost(0.001, "AZN", 1000, 0, 1.7).products, 1);
});

test("accepts both decimal separators and rejects invalid amounts and quantities", () => {
  assert.equal(parseAmount("12,50"), 12.5);
  assert.equal(parseAmount("12.50"), 12.5);
  for (const value of ["", "-2", "1,2.3", "1e2"]) assert.ok(Number.isNaN(parseAmount(value)));
  for (const value of ["", "0", "1.1", "-1", "100000000"]) assert.ok(Number.isNaN(parseQuantity(value)));
  assert.equal(calculateImportCost(10, "AZN", 0, 170, 1.7), null);
  assert.equal(calculateImportCost(10, "USD", 5, 170, 0), null);
});
