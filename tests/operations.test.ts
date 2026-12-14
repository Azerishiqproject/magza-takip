import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { localDb, projectId } from "../src/operations/server/db";
import { ingest, finish, keyFor } from "../src/operations/server/orders";
import { signatureOK, parseOrder } from "../src/operations/server/shopify";
import type { Incoming } from "../src/operations/model";

test("Raw signatures, AZ phone normalization and invalid bundle rejection", () => {
  const body = Buffer.from("test");
  const mac = createHmac("sha256", "dev").update(body).digest("base64");
  assert.ok(signatureOK(body, mac, "dev"));
  assert.ok(!signatureOK(Buffer.from("test "), mac, "dev"));
  const payload = {
    id: 42,
    phone: "050 123 45 67",
    total_price: "42.00",
    currency: "AZN",
    created_at: new Date().toISOString(),
    line_items: [{ sku: "A", quantity: 2 }],
  };
  assert.equal(parseOrder("BEL", payload).phone, "+994501234567");
  assert.throws(() => parseOrder("BEL", { ...payload, line_items: [{ quantity: 0 }] }));
});

test("Only a disposable emulator project can receive tests", async () => {
  const db = localDb();
  assert.equal(projectId, "demo-mithra-tests");
  const uid = randomUUID(),
    a = "t" + uid,
    b = "p" + uid;
  const input: Incoming = {
    brand: "BEL",
    shopifyId: uid,
    customerName: "Test",
    phone: "test-" + uid,
    currency: "AZN",
    amount: 35,
    createdAt: new Date().toISOString(),
    lines: [{ sku: uid, quantity: 2 }],
  };
  const storeId = "sandbox";
  await db.doc("links/BEL").set({ storeId });
  await db.doc("stores/" + storeId).set({ currency: "AZN", status: "active", name: "Test" });
  const p = db.doc("products/" + a),
    q = db.doc("products/" + b);
  const sample = { storeId, name: "Test", price: 12, sku: uid, stock: 4, active: true };
  await Promise.all([p.create(sample), q.create({ ...sample, sku: b, stock: 1 })]);
  const stock = async () => (await p.get()).get("stock");
  const id = keyFor("BEL", uid);
  await ingest({ ...input, shopifyId: uid + "x", lines: [...input.lines, { sku: b, quantity: 2 }] }, "test");
  assert.equal(await stock(), 4);
  await Promise.all([ingest(input, "test"), ingest(input, "test")]);
  assert.equal(await stock(), 2);
  const row = await db.doc("orders/" + id).get();
  assert.match(row.get("code"), /^BEL-\d{6}$/);
  await finish(id, "test", true);
  await finish(id, "test", true);
  assert.equal(await stock(), 4);
  assert.equal(await ingest(input, "test"), "duplicate");
  const pre = { ...input, shopifyId: uid + "z" };
  await finish(keyFor("BEL", pre.shopifyId), "test", true, pre);
  assert.equal(await ingest(pre, "test"), "duplicate");
  assert.equal(await stock(), 4);
  const id2 = id + "y";
  await ingest({ ...input, shopifyId: uid + "y" }, "test");
  assert.equal((await db.doc("orders/" + id2).get()).get("customerId"), row.get("customerId"));
  await assert.rejects(finish(id2, "test", false));
  await db.doc("orders/" + id2).update({ courierAt: "ok", stage: "addressed" });
  await finish(id2, "test", false);
  await finish(id2, "test", false);
  assert.equal(await stock(), 2);
  const records = await db.collection("transactions").where("orderId", "==", id2).get();
  assert.deepEqual(
    records.docs.map((x) => x.get("amount")).sort((a, b) => a - b),
    [4, 35],
  );
});

import { receive } from "../src/operations/server/conversation";
import { hash } from "../src/operations/server/orders";
import { whatsapp } from "../src/operations/server/providers";
import { testAssistant, usageDay } from "../src/operations/server/assistant";
import { defaults } from "../src/operations/model";
test("Two stores one number: unresolved location stays pending until matched, repeated webhook ignored", async () => {
  const db = localDb(),
    uid = randomUUID(),
    phone = "+99400" + String(Date.now()).slice(-7);
  const data: Incoming = {
    brand: "BEL",
    shopifyId: uid,
    customerName: "Shared",
    phone,
    currency: "AZN",
    amount: 25,
    lines: [{ sku: uid, quantity: 1 }],
    createdAt: new Date().toISOString(),
  };
  for (const brand of ["BEL", "SIB"] as const) {
    const storeId = brand + "-" + uid;
    await db.doc("stores/" + storeId).set({ status: "active", currency: "AZN", name: brand });
    await db.doc("links/" + brand).set({ storeId });
    await db
      .doc("products/" + storeId)
      .create({ storeId, sku: uid, stock: 5, price: 25, active: true, name: "Test" });
    await ingest({ ...data, brand }, "fixture");
  }
  const a = db.doc("orders/" + keyFor("BEL", uid)),
    b = db.doc("orders/" + keyFor("SIB", uid));
  const msg = { from: phone, id: uid, type: "location", location: { latitude: 40.1, longitude: 49.1 } };
  await receive(msg);
  await receive(msg);
  assert.equal((await a.get()).get("stage"), "new");
  assert.equal((await b.get()).get("stage"), "new");
  const review = "wa-" + hash(uid);
  assert.equal((await db.doc("reviews/" + review).get()).get("options").length, 2);
  await receive(msg, b.id, review);
  await receive(msg);
  assert.equal((await a.get()).get("stage"), "new");
  assert.equal((await b.get()).get("stage"), "addressed");
  assert.equal((await db.doc("reviews/" + review).get()).get("state"), "resolved");
  const messages = await db.collection("messages").where("orderId", "==", b.id).get();
  assert.equal(messages.docs.filter((d) => d.get("from") === "client").length, 1);
});
test("Provider boundaries: outside 24 hours no free text, message response ID retained", async () => {
  let calls = 0;
  const stub = async () => {
    calls++;
    return Response.json({ messages: [{ id: "test-id" }] });
  };
  const acc = { token: "fixture", number: "123", version: "v25.0" };
  await assert.rejects(whatsapp(stub, acc, "+994000000001", { text: "Test", lastInbound: 0 }));
  assert.equal(calls, 0);
  assert.equal(
    await whatsapp(stub, acc, "+994000000001", { template: "order", language: "az", params: ["Test"] }),
    "test-id",
  );
});
test("Daily AI budget: concurrent requests share allowance, no HTTP when limit reached", async () => {
  const db = localDb(),
    ref = db.doc("usage/VEL-" + usageDay());
  await ref.set({ input: 0, output: 0, held: 0 });
  await db.doc("operations/VEL").set({ ...defaults, tone: "", shipping: "", ai: true, limit: 700 });
  let calls = 0;
  const stub = async () => {
    calls++;
    return Response.json({
      status: "completed",
      output: [{ type: "message", content: [{ type: "output_text", text: "Test" }] }],
      usage: { input_tokens: 200, output_tokens: 10 },
    });
  };
  const result = await Promise.allSettled(
    [1, 2].map(() => testAssistant("VEL", "Test", "Test", "fake", stub)),
  );
  assert.equal(result.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(calls, 1);
  assert.equal((await ref.get()).get("held"), 0);
});

import { POST as shop } from "../src/app/api/shopify/[brand]/route";
import { POST as meta } from "../src/app/api/whatsapp/route";

test("Webhook endpoints: domain and signature gate, payment amount, location, cancel once", async () => {
  const db = localDb(),
    product = randomUUID(),
    storeId = "fixture-" + product;
  const number = Date.now(),
    phone = "+99400" + String(number).slice(-7);
  await db.doc("stores/" + storeId).set({ status: "active", currency: "AZN", name: "Webhook" });
  await db.doc("links/DEC").set({ storeId });
  await db
    .doc("products/" + product)
    .create({ storeId, sku: product, stock: 4, price: 25, active: true, name: "Test" });
  process.env.MITHRA_DEC_SHOP = "dec.example";
  process.env.MITHRA_DEC_SECRET = "test-secret";
  const body = JSON.stringify({
    id: number,
    phone,
    shipping_address: { first_name: "Test", last_name: "Test" },
    currency: "AZN",
    total_price: "44.75",
    created_at: new Date().toISOString(),
    line_items: [{ sku: product, quantity: 2 }],
  });
  const mac = createHmac("sha256", "test-secret").update(body).digest("base64");
  const send = (domain = "dec.example", sig = mac, topic = "orders/create") =>
    shop(
      new Request("http://localhost/api/shopify/DEC", {
        method: "POST",
        headers: { "x-shopify-shop-domain": domain, "x-shopify-hmac-sha256": sig, "x-shopify-topic": topic },
        body,
      }),
      { params: Promise.resolve({ brand: "DEC" }) },
    );
  assert.equal((await send("wrong.example")).status, 401);
  assert.equal((await send("dec.example", "invalid")).status, 401);
  const ref = db.doc("orders/" + keyFor("DEC", String(number)));
  assert.equal((await ref.get()).exists, false);
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 200);
  assert.equal((await ref.get()).get("amount"), 44.75);
  assert.equal((await db.doc("products/" + product).get()).get("stock"), 2);
  process.env.MITHRA_WA_PHONE_ID = "123";
  process.env.MITHRA_WA_SECRET = "secret";
  const payload = JSON.stringify({
    entry: [
      {
        changes: [
          {
            value: {
              metadata: { phone_number_id: "123" },
              messages: [
                { from: phone, id: product, type: "location", location: { latitude: 40.5, longitude: 49 } },
              ],
            },
          },
        ],
      },
    ],
  });
  const sendLocation = (sig: string) =>
    meta(
      new Request("http://localhost/api/whatsapp", {
        method: "POST",
        body: payload,
        headers: { "x-hub-signature-256": sig },
      }),
    );
  assert.equal((await sendLocation("invalid")).status, 401);
  assert.equal(
    (await sendLocation("sha256=" + createHmac("sha256", "secret").update(payload).digest("hex"))).status,
    200,
  );
  assert.equal((await ref.get()).get("stage"), "addressed");
  for (let i = 0; i < 2; i++) assert.equal((await send("dec.example", mac, "orders/cancelled")).status, 200);
  assert.equal((await db.doc("products/" + product).get()).get("stock"), 4);
});

test("Only signed messages for the selected line advance its receipt time", async () => {
  const { POST } = await import("../src/app/api/whatsapp/route");
  const db = localDb();
  assert.equal(projectId, "demo-mithra-tests");
  const secret = randomUUID();
  const line = String(Date.now());
  process.env.MITHRA_WA_SECRET = secret;
  process.env.MITHRA_WA_PHONE_ID = line;
  const marker = db.doc("meta/waInbound");
  const before = (await marker.get()).data();
  const message = { id: randomUUID(), type: "text", text: { body: "Test" } };
  async function send(number: string, key: string, messages: object[] = [message]) {
    const value = { metadata: { phone_number_id: number }, messages };
    const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value }] }] });
    const sig = createHmac("sha256", key).update(body).digest("hex");
    return POST(new Request("http://localhost/api/whatsapp", {
      method: "POST",
      headers: { "x-hub-signature-256": "sha256=" + sig },
      body,
    }));
  }
  assert.equal((await send(line, "wrong")).status, 401);
  assert.equal((await send("sample", secret)).status, 200);
  assert.equal((await send(line, secret, [])).status, 200);
  assert.deepEqual((await marker.get()).data(), before);
  assert.equal((await send(line, secret)).status, 200);
  const first = (await marker.get()).data();
  assert.equal(first?.number, line);
  assert.ok(first?.at);
  assert.equal((await send(line, secret)).status, 200);
  assert.deepEqual((await marker.get()).data(), first);
});
