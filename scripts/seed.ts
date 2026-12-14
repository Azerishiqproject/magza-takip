import { localAuth, localDb } from "../src/operations/server/db";
import { ingest, message } from "../src/operations/server/orders";
import { brands, brandKeys, defaults } from "../src/operations/model";

async function seed() {
  const db = localDb(),
    auth = localAuth();
  for (const role of ["admin", "agent"]) {
    const email = role + "@mithra.test";
    const user = await auth.getUserByEmail(email).catch(async (e) => {
      if (e.code !== "auth/user-not-found") throw e;
      return auth.createUser({
        email,
        password: "Mithra-Test-26",
        displayName: role === "admin" ? "Demo Yönetici" : "Demo Destek",
      });
    });
    await auth.setCustomUserClaims(user.uid, { role });
    await db.doc("team/" + user.uid).set({ name: user.displayName, role });
  }
  if ((await db.doc("seed/ready").get()).exists) return;
  const time = new Date().toISOString();
  const items = ["Boyun yastığı", "Dizlik", "Bel desteği", "Seyahat seti"];
  const batch = db.batch();
  for (const [i, key] of brandKeys.entries()) {
    const storeId = "sample-" + key;
    batch.create(db.doc("stores/" + storeId), {
      ...brands[key],
      currency: "AZN",
      status: "active",
      domain: key.toLowerCase() + ".example",
    });
    batch.create(db.doc("links/" + key), { storeId });
    batch.create(db.doc("operations/" + key), defaults);
    batch.create(db.doc("products/" + storeId), {
      storeId,
      name: items[i],
      sku: key + "-01",
      price: 40 + i * 5,
      purchasePrice: 12,
      stock: 50,
      active: true,
      createdAt: time,
      updatedAt: time,
    });
  }
  await batch.commit();
  for (const [i, name] of [
    "Aysel Əliyeva",
    "Murad Quliyev",
    "Lalə Həsənova",
    "Elvin Abbasov",
    "Nigar Məmmədova",
    "Aysel Əliyeva",
    "Zaur Həsənli",
    "Səbinə Muradova",
  ].entries()) {
    const brand = brandKeys[i % 4],
      shopifyId = String(4100 + i),
      id = "shop-" + brand + "-" + shopifyId;
    await ingest(
      {
        brand,
        shopifyId,
        customerName: name,
        phone: "+99400000000" + (i === 5 ? 0 : i),
        amount: 40 + (i % 4) * 5,
        currency: "AZN",
        lines: [{ sku: brand + "-01", quantity: 1 }],
        createdAt: new Date(Date.now() - (8 - i) * 3600000).toISOString(),
      },
      "Örnek",
    );
    await db.runTransaction(async (t) => {
      const d = db.doc("orders/" + id);
      const old = Date.now() - (8 - i) * 3600000;
      t.update(d, {
        updatedAt: new Date(old).toISOString(),
        stage: ["contacted", "addressed", "responded", "new", "addressed", "contacted", "responded", "new"][
          i
        ],
        ...(i === 1 || i === 4
          ? { location: { lat: 40.4093, lng: 49.8671 }, addressNote: "Örnek konum · Bakü" }
          : {}),
        ...(i === 4 ? { courierAt: time } : {}),
        attention: i === 2,
        paused: i === 2,
      });
      if (i !== 3 && i !== 7)
        message(
          t,
          id,
          "Salam! Zəhmət olmasa, çatdırılma üçün lokasiyanızı göndərərdiniz.",
          "team",
          old - Date.now(),
        );
      if (i === 1 || i === 4 || i === 6 || i === 2)
        message(
          t,
          id,
          i === 1 || i === 4 ? "📍 Bakı · Örnek konum" : "Sabah çatdırmaq olar?",
          "client",
          old - Date.now() + 300000,
        );
    });
  }
  await db.doc("seed/ready").create({ time });
}
seed()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
