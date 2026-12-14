import { createHash } from "node:crypto";
import type { Transaction } from "firebase-admin/firestore";
import type { Store, Product } from "../../lib/types";
import { applyStockChange, orderStockChanges } from "../../lib/order-stock";
import { reconcileOrderTransactions } from "../../lib/order-transactions";
import {
  businessTime,
  defaults,
  type Settings,
  type Operation,
  type Customer,
  type Brand,
  type Incoming,
} from "../model";
import { localDb, audit, InputError } from "./db";

const pad = (n: number) => String(n).padStart(6, "0");
export const keyFor = (brand: Brand, id: string) => "shop-" + brand + "-" + id;
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export function record(t: Transaction, actor: string, action: string, target: string) {
  t.create(localDb().collection("audit").doc(), audit(actor, action, target));
}
export function message(
  t: Transaction,
  orderId: string,
  text: string,
  from: "client" | "team" | "draft",
  offset = 0,
) {
  t.create(localDb().collection("messages").doc(), {
    orderId,
    text,
    from,
    at: new Date(Date.now() + offset).toISOString(),
  });
}
export async function ingest(input: Incoming, actor: string, approve = false) {
  const db = localDb(),
    { brand, shopifyId, phone, customerName, amount, lines } = input;
  const id = keyFor(brand, shopifyId);
  return db.runTransaction(async (t) => {
    const orderRef = db.doc("orders/" + id),
      reviewRef = db.doc("reviews/" + id);
    const [old, r, link, settings] = await t.getAll(
      orderRef,
      reviewRef,
      db.doc("links/" + brand),
      db.doc("operations/" + brand),
    );
    if (old.exists || r.get("state") === "cancelled" || (r.exists && !approve)) return "duplicate";
    if (approve && !r.exists) throw new InputError("İnceleme kaydı bulunamadı.");
    const at = new Date().toISOString(),
      storeId = link.get("storeId") as string;
    const config = (settings.data() ?? defaults) as Settings;
    function hold(reason: string) {
      t.set(reviewRef, { brand, shopifyId, at, state: "pending", input, reason });
      record(t, actor, reason, id);
      return "review";
    }
    if (!storeId) return hold("Mağaza eşleştirilmedi");
    if (!config.enabled && !approve) return hold("Otomatik aktarım kapalı");
    if (!customerName || !phone || amount <= 0 || lines.length === 0)
      return hold("Ad, telefon veya tutar eksik");
    const store = (await t.get(db.doc("stores/" + storeId))).data() as Store | undefined;
    if (!store || store.status !== "active" || store.currency !== input.currency)
      return hold("Mağaza veya para birimi uyuşmuyor");
    const catalog = await t.get(db.collection("products").where("storeId", "==", storeId));
    const products = catalog.docs.map((d) => ({ ...d.data(), id: d.id }) as Product);
    const items = [];
    for (const line of lines) {
      const found = products.filter(
        (p) => line.sku && p.sku?.trim().toUpperCase() === line.sku.toUpperCase(),
      );
      if (found.length !== 1) return hold("Ürün kodunu kontrol edin · " + (line.sku || "boş"));
      const p = found[0];
      items.push({ productId: p.id, product: p.name, quantity: line.quantity, unitPrice: p.price });
    }
    const phoneRef = db.doc("phoneIndex/" + hash(phone)),
      counter = db.doc("counters/" + brand),
      global = db.doc("counters/customers");
    const [index, b, g] = await t.getAll(phoneRef, counter, global);
    const customerId = index.get("code") ?? "M-" + pad((g.get("n") ?? 0) + 1);
    const customer = db.doc("customers/" + customerId);
    const prev = (await t.get(customer)).data() as Customer | undefined;
    if (index.exists !== Boolean(prev) || (prev && prev.phone !== phone))
      return hold("Müşteri eşleştirmesi belirsiz");
    if (prev && prev.name.toLowerCase() !== customerName.toLowerCase() && !approve)
      return hold("Aynı numarada farklı müşteri adı");
    const n = (b.get("n") ?? 0) + 1,
      code = brand + "-" + pad(n);
    const order: Operation = {
      id,
      storeId,
      shopifyId,
      brand,
      code,
      customerId,
      customerName,
      items,
      amount,
      createdAt: input.createdAt,
      updatedAt: at,
      product: items.map((p) => p.product).join(" + "),
      productId: items.length === 1 ? items[0].productId : null,
      quantity: items.reduce((s, i) => s + i.quantity, 0),
      stage: "new",
      status: "active",
      stockDeducted: true,
      shippingCost: store.currency === "AZN" ? 4 : 0,
      paused: !!prev?.blocked,
      attention: !!prev?.blocked,
      assigned: "",
    };
    let changed;
    try {
      changed = [...orderStockChanges(null, order)].map(([pid, delta]) =>
        applyStockChange(products.find((p) => p.id === pid)!, delta, storeId),
      );
    } catch (e) {
      return hold((e as Error).message);
    }
    for (const p of changed) t.update(db.doc("products/" + p.id), { stock: p.stock, updatedAt: at });
    if (!prev) {
      t.create(customer, { name: customerName, phone, note: "", blocked: false });
      t.create(phoneRef, { code: customerId });
      t.set(global, { n: (g.get("n") ?? 0) + 1 });
    }
    t.set(counter, { n });
    t.create(orderRef, order);
    if (r.exists) t.update(reviewRef, { state: "resolved" });
    if (config.initial && !prev?.blocked && businessTime(config)) {
      const greeting =
        "Salam, " +
        customerName.split(" ")[0] +
        "! " +
        store.name +
        " mağazasından yazırıq. Sifarişinizi aldıq." +
        (config.location ? " Zəhmət olmasa, çatdırılma üçün lokasiyanızı göndərərdiniz." : "");
      message(t, id, greeting, "draft");
    }
    record(t, actor, "Sipariş alındı", code);
    return code;
  });
}

// A cancellation received before creation is a tombstone, never an instruction to recreate later.
export async function finish(
  id: string,
  actor: string,
  cancel: boolean,
  source?: { brand: Brand; shopifyId: string },
) {
  const db = localDb();
  return db.runTransaction(async (t) => {
    const ref = db.doc("orders/" + id),
      review = db.doc("reviews/" + id);
    const [row, r] = await t.getAll(ref, review);
    if (!row.exists && cancel && source) {
      if (r.get("state") !== "cancelled") {
        t.set(review, {
          ...source,
          state: "cancelled",
          at: new Date().toISOString(),
          reason: "Shopify iptali",
        });
        record(t, actor, "İptal geldi", id);
      }
      return;
    }
    const old = row.data() as Operation;
    if (!old?.shopifyId) throw new InputError("Sipariş bulunamadı.");
    if (old.status !== "active") {
      if (cancel && old.status === "completed" && source && r.get("state") !== "pending") {
        t.set(review, {
          ...source,
          state: "pending",
          at: new Date().toISOString(),
          reason: "Teslimat sonrası iptal · iade kontrolü",
        });
        record(t, actor, "İade kontrolü", old.code);
      }
      return;
    }
    if (!cancel && !old.courierAt) throw new InputError("Önce kuryeye girin.");
    const at = new Date().toISOString();
    const next: Operation = cancel
      ? { ...old, updatedAt: at, status: "cancelled", cancelledAt: at, stockDeducted: false }
      : { ...old, updatedAt: at, status: "completed", stage: "delivered", completedAt: at };
    const changed = [];
    for (const [pid, delta] of orderStockChanges(old, next)) {
      if (!delta) continue;
      const product = await t.get(db.doc("products/" + pid));
      if (!product.exists) throw new InputError("Ürün bulunamadı.");
      changed.push(applyStockChange({ ...product.data(), id: pid } as Product, delta, old.storeId));
    }
    const entries = reconcileOrderTransactions(next, old, []);
    const categories = await Promise.all(entries.map((e) => t.get(db.doc("categories/" + e.categoryId))));
    for (const p of changed) t.update(db.doc("products/" + p.id), { stock: p.stock, updatedAt: at });
    entries.forEach((e, i) => {
      if (!categories[i].exists)
        t.create(categories[i].ref, {
          storeId: e.storeId,
          name: e.type === "income" ? "Sipariş gelirleri" : "Kargo",
          type: e.type,
          color: e.type === "income" ? "#2dd4bf" : "#f4b860",
        });
      t.create(db.doc("transactions/" + e.id), e);
    });
    t.set(ref, next);
    record(t, actor, cancel ? "İptal edildi" : "Teslim edildi", old.code);
  });
}
