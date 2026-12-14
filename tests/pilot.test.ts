import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { initial, panel, seal, openVault } from "../src/operations/server/vault";
import { applyFinance } from "../src/operations/server/finance";
import { suggest } from "../src/operations/server/providers";
import { defaults } from "../src/operations/model";

test("Pilot data stays separate, no credential in panel, tampering fails", () => {
  process.env.MITHRA_MASTER = randomBytes(32).toString("hex");
  const rows = initial();
  const token = randomBytes(40).toString("hex");
  rows["keys/ai"] = { token };
  const raw = seal(rows);
  assert.ok(!raw.includes(token));
  assert.deepEqual(openVault(raw), rows);
  assert.ok(!JSON.stringify(panel(rows)).includes(token));
  raw[raw.length - 1] ^= 1;
  assert.throws(() => openVault(raw));
});
test("Pilot retains Mithra order and inventory behavior and protects linked stores", async () => {
  const rows = initial();
  const data = panel(rows);
  assert.equal(data.stores.length, 4);
  await applyFinance(rows, "addProduct", [
    { storeId: "BEL", price: 20, purchasePrice: 5, stock: 4, sku: "test", name: "test" },
  ]);
  const productId = panel(rows).products[0].id;
  await applyFinance(rows, "addOrder", [
    { storeId: "BEL", amount: 40, items: [{ productId, quantity: 2 }], customerName: "test" },
  ]);
  assert.equal(rows["products/" + productId].stock, 2);
  const orderId = panel(rows).orders[0].id;
  await applyFinance(rows, "cancelOrder", [orderId, false]);
  assert.equal(rows["products/" + productId].stock, 4);
  await assert.rejects(applyFinance(rows, "deleteStore", ["BEL"]));
  rows["orders/shop-BEL-1"] = { shopifyId: "1", storeId: "BEL" };
  await assert.rejects(applyFinance(rows, "deleteOrder", ["shop-BEL-1"]));
});
test("OpenAI test uses an injected transport, no storage, bounded output", async () => {
  const result = await suggest(
    async (url, init) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      const data = JSON.parse(String(init.body));
      assert.equal(data.store, false);
      assert.equal(data.max_output_tokens, 160);
      assert.equal(data.input, "Salam");
      return Response.json({
        output: [{ type: "message", content: [{ type: "output_text", text: "Salam!" }] }],
        status: "completed",
        usage: { input_tokens: 96, output_tokens: 4 },
      });
    },
    "test",
    defaults,
    "Salam",
    10000,
  );
  assert.equal(result.text, "Salam!");
  assert.equal(result.inputTokens, 96);
  await assert.rejects(
    suggest(async () => new Response(null, { status: 401 }), "test", defaults, "Salam", 10000),
    /401/,
  );
});
