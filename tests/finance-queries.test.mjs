import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const firestore = {
  collection: (_, name) => name,
  documentId: () => "__name__",
  query: (name, ...constraints) => ({ name, constraints }),
  ...Object.fromEntries(["where", "orderBy", "startAfter", "limit"].map(op => [op, (...args) => [op, ...args]])),
};
const source = ts.transpileModule(readFileSync("src/lib/finance-queries.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const api = {};
new Function("require", "exports", source)(id =>
  id === "firebase/firestore" ? firestore : id === "./firebase" ? { db: {} } : require(id), api);
const { financeQueries, PAGE_SIZE } = api;
const store = { source: "transactions", storeIds: ["a"] };

test("overview reads only the selected store and days, including the 31st", () => {
  const groups = financeQueries({ ...store, start: "2026-12-01", end: "2026-12-31" });
  assert.equal(groups.length, 2);
  for (const { name, constraints } of groups) {
    assert.equal(name, "transactions");
    assert.deepEqual(constraints[0], ["where", "storeId", "==", "a"]);
    assert.deepEqual(constraints[1].slice(0, 3), ["where", "date", "in"]);
    assert.ok(constraints[1][3].length <= 30);
  }
  const days = groups.flatMap(q => q.constraints[1][3]);
  assert.equal(new Set(days).size, 31);
  assert.equal(days.at(-1), "2026-12-31");
  assert.deepEqual(financeQueries({ ...store, start: "2026-12-31", end: "2026-12-01" }), []);
  assert.deepEqual(financeQueries({ ...store, storeIds: [] }), []);
});

test("tied timestamps use the document ID and a lookahead instead of offsets", () => {
  assert.equal(PAGE_SIZE, 25);
  for (const [source, field] of [["orders", "updatedAt"], ["transactions", "date"]]) {
    const page = { after: { value: "2026-01-01", id: "b" } };
    const [q] = financeQueries({ ...store, source, page });
    assert.deepEqual(q.constraints, [
      ["where", "storeId", "==", "a"], ["orderBy", field, "desc"], ["orderBy", "__name__", "desc"],
      ["startAfter", "2026-01-01", "b"], ["limit", 26],
    ]);
  }
});

test("order status is applied before limiting, index fallback stays store scoped", () => {
  const scope = { ...store, source: "orders", page: {}, status: "active" };
  assert.deepEqual(financeQueries(scope)[0].constraints[1], ["where", "status", "==", "active"]);
  assert.deepEqual(financeQueries(scope, true)[0].constraints[0], ["where", "storeId", "==", "a"]);
  assert.deepEqual(financeQueries(store)[0].constraints, [["where", "storeId", "==", "a"]]);
});

test("combined reports use an inclusive date window and linked order batches", () => {
  assert.deepEqual(financeQueries({ source: "transactions", start: "2026-01-01", end: "2026-12-26" })[0].constraints,
    [["where", "date", ">=", "2026-01-01"], ["where", "date", "<=", "2026-12-26"]]);
  const linked = Array.from({ length: 61 }, (_, n) => String(n));
  const groups = financeQueries({ source: "orders", linked });
  assert.deepEqual(groups.map(q => q.constraints[0][3].length), [30, 30, 1]);
  assert.deepEqual(groups.flatMap(q => q.constraints[0][3]), linked);
  assert.deepEqual(financeQueries({ source: "orders", linked: [] }), []);
});

test("a missing paging index triggers one store read and local page changes", async () => {
  const hooks = ts.transpileModule(readFileSync("src/hooks/use-finance-rows.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const calls = [];
  let state, key, cleanup;
  const react = {
    useState: () => [state, next => { state = next; }],
    useEffect: (start, [scope]) => {
      if (key === scope) return;
      cleanup?.();
      key = scope;
      cleanup = start();
    },
  };
  const listeners = {
    onSnapshot: (q, _options, receive, fail) => {
      calls.push({ q, receive, fail });
      return () => {};
    },
  };
  const out = {};
  const mocks = { react, "firebase/firestore": listeners, "@/lib/finance-queries": api };
  new Function("require", "exports", "process", hooks)(id => mocks[id], out, { env: {} });
  const render = after => out.useFinanceRows({ ...store, page: { after } }, []);
  try {
    assert.equal(render().status, "loading");
    await new Promise(resolve => setTimeout(resolve, 150));
    calls[0].fail({ code: "failed-precondition", message: "Missing index" });
    assert.deepEqual(calls[1].q.constraints, [["where", "storeId", "==", "a"]]);
    calls[1].receive({ metadata: { fromCache: true }, docs: [] });
    assert.equal(render().status, "loading");
    calls[1].receive({ metadata: { fromCache: false }, docs: [{ id: "one", data: () => ({ storeId: "a" }) }] });
    assert.equal(render().status, "ready");
    assert.equal(render({ value: "2026-01-01", id: "one" }).rows.length, 1);
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.equal(calls.length, 2);
  } finally { cleanup?.(); }
});
