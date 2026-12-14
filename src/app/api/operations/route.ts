import { authorized, cloud } from "@/operations/server/session";
import { readRows } from "@/operations/server/vault";
import { testAssistant } from "@/operations/server/assistant";
import { z, ZodError } from "zod";
import { localAuth, localDb, InputError, audit } from "@/operations/server/db";
import { ingest, finish, message, record } from "@/operations/server/orders";
import { checkReminders, inbound, receive } from "@/operations/server/conversation";
import { brandSchema, configSchema, defaults, type Operation, type Settings } from "@/operations/model";
import { normalizePhone } from "@/operations/server/shopify";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,120}$/);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("suggest"), brand: brandSchema, text: z.string().trim().min(1).max(500) }),
  z.object({ type: z.literal("settings"), brand: brandSchema, value: configSchema }),
  z.object({ type: z.literal("customer"), id, note: z.string().max(1000), blocked: z.boolean() }),
  z.object({ type: z.literal("decision"), id, order: id }),
  z.object({ type: z.literal("approve"), id, sku: z.array(z.string().trim().min(1).max(180)).max(100) }),
  z.object({
    type: z.literal("simulate"),
    brand: brandSchema,
    number: z.string().regex(/^\d{1,12}$/),
    name: z.string().trim().min(1).max(100),
    phone: z.string().max(30),
    sku: z.string().trim().max(150),
    qty: z.number().int().min(1).max(100),
    amount: z.number().positive().max(1000000).multipleOf(0.01),
  }),
  z.object({
    type: z.literal("flow"),
    id,
    op: z.enum([
      "wait",
      "take",
      "resume",
      "courier",
      "assign",
      "text",
      "cancel",
      "deliver",
      "location",
      "reply",
    ]),
    value: z.string().trim().max(1500).default(""),
  }),
  z.object({ type: z.literal("reminders") }),
  z.object({
    type: z.literal("team"),
    email: z.email(),
    name: z.string().trim().min(1).max(60),
    password: z.string().min(10).max(100),
    role: z.enum(["admin", "agent"]),
  }),
]);
const json = (msg: string, status = 200) => Response.json({ msg }, { status });
export async function POST(req: Request) {
  if (cloud && !authorized(req)) return json("Oturum gerekli.", 401);
  const db = localDb(),
    auth = cloud ? null : localAuth();
  const user = !auth
    ? { name: "Yönetici", role: "admin", uid: "owner" }
    : await auth
        .verifyIdToken((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""))
        .catch(() => null);
  if (!user || !["admin", "agent"].includes(user.role)) return json("Oturum gerekli.", 401);
  const actor = user.name || user.uid,
    admin = user.role === "admin";
  try {
    const a = action.parse(await req.json());
    if (!admin && (a.type !== "flow" || !["wait", "take", "text", "resume", "courier"].includes(a.op)))
      return json("Yönetici yetkisi gerekli.", 403);
    switch (a.type) {
      case "suggest": {
        const token = cloud ? (await readRows())["keys/ai"]?.token : process.env.MITHRA_PREVIEW_AI_KEY;
        if (typeof token !== "string" || !token)
          return json("Entegrasyonlardan OpenAI anahtarını bağlayın.", 409);
        const answer = await testAssistant(a.brand, a.text, actor, token, fetch);
        return Response.json({ answer });
      }
      case "team": {
        if (!auth) return json("Pilot tek yöneticili.", 403);
        const u = await auth.createUser({ email: a.email, password: a.password, displayName: a.name });
        await auth.setCustomUserClaims(u.uid, { role: a.role });
        const b = db.batch();
        b.create(db.doc("team/" + u.uid), { name: a.name, role: a.role });
        b.create(db.collection("audit").doc(), audit(actor, "Hesap eklendi", a.name));
        await b.commit();
        break;
      }
      case "settings": {
        const b = db.batch();
        b.set(db.doc("operations/" + a.brand), a.value);
        b.create(db.collection("audit").doc(), audit(actor, "Mağaza ayarları güncellendi", a.brand));
        await b.commit();
        break;
      }
      case "customer": {
        const b = db.batch();
        b.update(db.doc("customers/" + a.id), { note: a.note, blocked: a.blocked });
        b.create(
          db.collection("audit").doc(),
          audit(actor, a.blocked ? "Kara listeye alındı" : "Müşteri güncellendi", a.id),
        );
        await b.commit();
        break;
      }
      case "simulate": {
        if (cloud) return json("Simülasyon kapalı.", 403);
        const result = await ingest(
          {
            brand: a.brand,
            shopifyId: a.number,
            customerName: a.name,
            phone: normalizePhone(a.phone),
            lines: [{ sku: a.sku, quantity: a.qty }],
            amount: a.amount,
            currency: "AZN",
            createdAt: new Date().toISOString(),
          },
          actor,
        );
        return json(
          result === "review"
            ? "İncelemeye ayrıldı."
            : result === "duplicate"
              ? "Bu sipariş daha önce işlendi."
              : result + " oluşturuldu.",
        );
      }
      case "decision": {
        const raw = (await db.doc("deliveries/" + a.id).get()).get("raw");
        await receive(inbound.parse(raw), a.order, a.id);
        await db.collection("audit").add(audit(actor, "Mesaj eşleştirildi", a.order));
        break;
      }
      case "approve": {
        const row = await db.doc("reviews/" + a.id).get(),
          input = row.get("input");
        if (!input || row.get("state") !== "pending" || input.lines.length !== a.sku.length)
          throw new InputError("Kaydı kontrol edin.");
        const result = await ingest(
          { ...input, lines: a.sku.map((sku, i) => ({ sku, quantity: input.lines[i].quantity })) },
          actor,
          true,
        );
        if (result === "review") return json("Eşleşme hâlâ eksik. İnceleme nedenini kontrol edin.", 409);
        break;
      }
      case "reminders":
        await checkReminders();
        break;
      case "flow": {
        const ref = db.doc("orders/" + a.id);
        if (a.op === "deliver" || a.op === "cancel") {
          await finish(a.id, actor, a.op === "cancel");
          break;
        }
        if (a.op === "location" || a.op === "reply") {
          if (cloud) return json("Simülasyon kapalı.", 403);
          const o = (await ref.get()).data() as Operation;
          if (!o?.customerId || o.status !== "active") throw new InputError("Aktif sipariş gerekli.");
          const phone = (await db.doc("customers/" + o.customerId).get()).get("phone");
          await receive({
            from: phone,
            id: crypto.randomUUID(),
            ...(a.op === "location"
              ? { type: "location", location: { latitude: 40.4093, longitude: 49.8671 } }
              : { type: "text", text: { body: a.value || "Sabah çatdırmaq olar?" } }),
          });
          break;
        }
        await db.runTransaction(async (t) => {
          const row = await t.get(ref),
            o = row.data() as Operation;
          if (!o?.shopifyId || o.status !== "active") throw new InputError("Aktif sipariş gerekli.");
          const [client, conf] = await t.getAll(
            db.doc("customers/" + o.customerId),
            db.doc("operations/" + o.brand),
          );
          const c = (conf.data() ?? defaults) as Settings;
          const changes: Partial<Operation> = { updatedAt: new Date().toISOString() };
          if (a.op === "wait") {
            if (o.stage !== "new" || client.get("blocked"))
              throw new InputError("Bu sipariş beklemeye alınamıyor.");
            changes.stage = "contacted";
          }
          if (a.op === "take" || a.op === "resume") {
            if (a.op === "resume" && client.get("blocked")) throw new InputError("Kara listedeki müşteri.");
            changes.paused = a.op === "take";
            changes.attention = false;
            changes.assigned = a.op === "take" ? user.uid : "";
          }
          if (a.op === "assign") {
            if (!id.safeParse(a.value).success || !(await t.get(db.doc("team/" + a.value))).exists)
              throw new InputError("Ekip üyesi bulunamadı.");
            changes.assigned = a.value;
            changes.paused = true;
            changes.attention = false;
          }
          if (a.op === "text") {
            if (!a.value || client.get("blocked")) throw new InputError("Metin boş veya iletişim kapalı.");
            message(t, o.id, a.value, "team");
            if (o.stage === "new") changes.stage = "contacted";
            if (c.handoff) {
              changes.paused = true;
              changes.assigned = user.uid;
              changes.attention = false;
            }
          }
          if (a.op === "courier") {
            if (o.stage !== "addressed" || !o.location || o.courierAt || o.attention)
              throw new InputError("Önce konumu ve varsa uyarıları kontrol edin.");
            changes.courierAt = changes.updatedAt;
            changes.paused = true;
          }
          t.update(ref, changes);
          const labels = {
            wait: "İletişim kaydı",
            take: "Devraldı",
            resume: "Otomasyona döndü",
            assign: "Atama",
            text: "Test mesajı",
            courier: "Kuryeye girildi",
          };
          record(t, actor, labels[a.op as keyof typeof labels], o.code);
        });
      }
    }
    return json("Kaydedildi.");
  } catch (e) {
    if (e instanceof InputError) return json(e.message, 409);
    if (e instanceof ZodError) return json("Alanları ve saat aralığını kontrol edin.", 400);
    if ((e as { code: string }).code === "auth/email-already-exists")
      return json("Bu e-posta zaten kayıtlı.", 409);
    return json("İşlem tamamlanamadı. Kaydı kontrol edin.", 500);
  }
}
