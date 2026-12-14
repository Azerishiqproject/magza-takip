import { localDb, InputError } from "./db";
import { suggest } from "./providers";
import { record } from "./orders";
import { defaults, type Brand, type Settings } from "../model";

export function usageDay() {
  return new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10);
}

// Hold budget before I/O so simultaneous requests cannot both spend the last tokens.
export async function testAssistant(
  brand: Brand,
  input: string,
  actor: string,
  token: string,
  send: Parameters<typeof suggest>[0],
  probe = false,
) {
  const db = localDb();
  const usage = db.doc("usage/" + (probe ? "test" : brand) + "-" + usageDay());
  const { config, reserved } = await db.runTransaction(async (t) => {
    const [row, profile] = await t.getAll(usage, db.doc("operations/" + brand));
    const config = probe
      ? { ...defaults, ai: true, tone: "Müştəridən çatdırılma üçün WhatsApp lokasiyasını nəzakətlə istə." }
      : (profile.data() as Settings);
    if (!config?.ai) throw new InputError("Önce AI taslaklarını açın ve kaydedin.");
    const reserved =
      Buffer.byteLength([config.tone, config.shipping, config.faq, config.examples, input].join("\n")) + 640;
    const used = (row.get("input") ?? 0) + (row.get("output") ?? 0) + (row.get("held") ?? 0);
    if (used + reserved > config.limit) throw new InputError("Günlük token sınırı yetersiz.");
    t.set(usage, { held: (row.get("held") ?? 0) + reserved }, { merge: true });
    return { config, reserved };
  });
  let result: Awaited<ReturnType<typeof suggest>> | undefined;
  try {
    result = await suggest(send, token, config, input, reserved);
    return result.text;
  } finally {
    await db.runTransaction(async (t) => {
      const row = await t.get(usage);
      t.update(usage, {
        held: Math.max(0, row.get("held") - reserved),
        input: (row.get("input") ?? 0) + (result?.inputTokens ?? 0),
        output: (row.get("output") ?? 0) + (result?.outputTokens ?? 0),
      });
      record(t, actor, result ? "AI denemesi" : "AI isteği başarısız", probe ? "Bağlantı testi" : brand);
    });
  }
}
