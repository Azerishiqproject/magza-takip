import { localDb, InputError } from "./db";
import { hash, message, record } from "./orders";
import { businessTime, defaults, sampleReply, type Settings, type Operation } from "../model";
import { z } from "zod";
import { normalizePhone } from "./shopify";

export const inbound = z.object({
  id: z.string().min(1),
  from: z.string().optional(),
  from_user_id: z.string().optional(),
  context: z.object({ id: z.string().optional() }).optional(),
  type: z.string(),
  text: z.object({ body: z.string().max(5000) }).optional(),
  location: z
    .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
    .optional(),
});
export async function receive(
  raw: z.infer<typeof inbound>,
  manualId?: string,
  reviewId?: string,
  verifiedNumber?: string,
) {
  const db = localDb(),
    at = new Date().toISOString();
  const key = "wa-" + hash(raw.id),
    event = db.doc("deliveries/" + key);
  return db.runTransaction(async (t) => {
    const receipt = await t.get(event);
    if (receipt.exists && (!reviewId || receipt.get("status") !== "review" || reviewId !== key)) return;
    // Only a new, signed inbound event may mark the configured line as seen.
    function markInbound() {
      if (verifiedNumber && !reviewId) {
        t.set(db.doc("meta/waInbound"), { number: verifiedNumber, at });
      }
    }
    const phone = normalizePhone(raw.from ?? "");
    const contact = phone ? (await t.get(db.doc("phoneIndex/" + hash(phone)))).get("code") : null;
    const options = contact
      ? (
          await t.get(
            db.collection("orders").where("customerId", "==", contact).where("status", "==", "active"),
          )
        ).docs
      : [];
    const context = raw.context?.id
      ? (await t.get(db.doc("contexts/" + hash(raw.context.id)))).get("orderId")
      : null;
    const target = manualId ?? (raw.context?.id ? context : options.length === 1 ? options[0].id : null);
    const order = options.find((o) => o.id === target)?.data() as Operation | undefined;
    if (!order || !contact) {
      if (manualId) throw new InputError("Bu numarada seçilen açık sipariş bulunamadı.");
      markInbound();
      t.create(event, { status: "review", raw });
      t.create(db.doc("reviews/" + key), {
        state: "pending",
        at,
        reason: options.length > 1 ? "Birden fazla açık sipariş" : "WhatsApp eşleşmesi bulunamadı",
        options: options.map((o) => o.id),
        preview: raw.location ? "Konum paylaşıldı" : (raw.text?.body ?? raw.type),
      });
      record(t, "WhatsApp", "Eşleştirme gerekiyor", key);
      return;
    }
    const [customer, settings] = await t.getAll(
      db.doc("customers/" + contact),
      db.doc("operations/" + order.brand),
    );
    const config = (settings.data() ?? defaults) as Settings;
    const loc = raw.type === "location" ? raw.location : null;
    const text = loc ? "📍 Konum alındı" : (raw.text?.body ?? "Desteklenmeyen mesaj türü");
    const updates: Partial<Operation> = { updatedAt: at };
    const human = customer.get("blocked") || order.paused || order.attention || (!raw.text && !loc);
    if (loc && !order.courierAt && !order.location) {
      updates.stage = "addressed";
      updates.location = { lat: loc.latitude, lng: loc.longitude };
      updates.addressNote = "https://www.google.com/maps?q=" + loc.latitude + "," + loc.longitude;
    } else if (!loc && order.stage !== "addressed") {
      updates.stage = "responded";
      updates.responseNote = text;
    }
    if (human || order.courierAt || order.location) updates.attention = true;
    else if (businessTime(config)) {
      if (loc && config.thanks) message(t, order.id, "Çox sağ olun, lokasiyanızı qeyd etdik 🙏", "draft", 1);
      if (raw.text && config.ai && config.limit > 0)
        message(t, order.id, sampleReply(text, config), "draft", 1);
      if (raw.text && (!config.ai || !config.limit)) updates.attention = true;
    } else if (!loc) updates.attention = true;
    markInbound();
    t.update(db.doc("orders/" + order.id), updates);
    message(t, order.id, text, "client");
    t.set(event, { orderId: order.id, status: "processed" });
    if (reviewId) t.update(db.doc("reviews/" + reviewId), { state: "resolved" });
    record(t, "WhatsApp", loc ? "Konum alındı" : "Yanıt alındı", order.code);
  });
}

export async function checkReminders() {
  const db = localDb();
  const pending = await db.collection("orders").where("stage", "==", "contacted").get();
  for (const row of pending.docs) {
    await db.runTransaction(async (t) => {
      const o = (await t.get(row.ref)).data() as Operation;
      if (
        !o?.shopifyId ||
        o.paused ||
        o.reminded ||
        o.attention ||
        o.status !== "active" ||
        o.stage !== "contacted"
      )
        return;
      const [client, setting] = await t.getAll(
        db.doc("customers/" + o.customerId),
        db.doc("operations/" + o.brand),
      );
      const c = setting.data() as Settings;
      if (
        !c?.reminder ||
        !c.location ||
        client.get("blocked") ||
        !businessTime(c) ||
        Date.now() - Date.parse(o.updatedAt) < c.reminder * 60000
      )
        return;
      message(t, o.id, "Salam! Çatdırılma üçün lokasiyanızı göndərə bilərsiniz?", "draft");
      t.update(row.ref, { reminded: true });
      record(t, "Otomasyon", "Hatırlatma taslağı", o.code);
    });
  }
}
