import { z } from "zod";
import { authorized } from "@/operations/server/session";
import { change, readRows, type Rows } from "@/operations/server/vault";
import { InputError, audit } from "@/operations/server/db";
import { testAssistant } from "@/operations/server/assistant";
import { brandKeys, brandSchema } from "@/operations/model";

const providers = ["ai", "wa", ...brandKeys];
const credential = z.string().trim().min(12).max(4096).regex(/^\S+$/);
const schema = z.union([
  z.object({ kind: z.literal("ai"), token: credential.regex(/^sk-[A-Za-z0-9_-]{16,}$/).optional() }),
  z.object({
    kind: z.literal("wa"),
    secret: credential,
    verify: credential,
    number: z
      .string()
      .trim()
      .regex(/^\d{5,30}$/),
  }),
  z.object({
    kind: brandSchema,
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .transform((s) => s.replace(/^https?:\/\//, "").replace(/\/$/, ""))
      .pipe(z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/)),
    secret: credential,
  }),
]);
function status(rows: Rows) {
  return Object.fromEntries(
    providers.map((kind) => {
      const entry = rows["keys/" + kind];
      const last = rows["meta/waInbound"];
      const lastInbound =
        kind === "wa" && entry && last && last.number === entry.number &&
        typeof last.at === "string" && typeof entry.at === "string" && last.at >= entry.at
          ? last.at
          : undefined;
      return [
        kind,
        entry
          ? { at: entry.at, domain: entry.domain, number: entry.number, hasToken: !!entry.token, lastInbound }
          : null,
      ];
    }),
  );
}
const reply = (body: unknown, code = 200) =>
  Response.json(body, { status: code, headers: { "Cache-Control": "private, no-store" } });
export async function GET(r: Request) {
  if (!authorized(r)) return reply({ msg: "Giriş gerekli." }, 401);
  try {
    return reply({ links: status(await readRows()) });
  } catch {
    return reply({ msg: "Bağlantı kayıtlarına ulaşılamadı." }, 503);
  }
}
function providerError(e: unknown) {
  if (e instanceof InputError) return e.message;
  const msg = e instanceof Error ? e.message : "";
  if (msg.endsWith("(401)")) return "OpenAI anahtarı kabul etmedi. Anahtarı kontrol edin.";
  if (msg.endsWith("(429)")) return "OpenAI kotası veya hız sınırı aşıldı. API bakiyesini kontrol edin.";
  if (/\(40[34]\)$/.test(msg)) return "Bu projede model erişimini ve anahtar izinlerini kontrol edin.";
  return "OpenAI testi tamamlanamadı. Bağlantıyı ve model erişimini kontrol edin.";
}
export async function POST(r: Request) {
  if (!authorized(r)) return reply({ msg: "Yeniden giriş yapın." }, 401);
  const data = schema.safeParse(await r.json().catch(() => null));
  if (!data.success)
    return reply(
      {
        msg: "Alanları kontrol edin. Anahtar boşluk içermemeli. Shopify adresi mağazanızın myshopify.com alan adı olmalı.",
      },
      400,
    );
  const input = data.data;
  const path = "keys/" + input.kind;
  try {
    const existing = (await readRows())[path];
    const version = existing?.at;
    let answer = "";
    if (input.kind === "ai") {
      const token = input.token ?? existing?.token;
      if (!token || typeof token !== "string") return reply({ msg: "OpenAI API anahtarını girin." }, 400);
      try {
        answer = await testAssistant(
          "BEL",
          "Salam, sifariş verdim. Sizə nə göndərim?",
          "Yönetici",
          token,
          fetch,
          true,
        );
      } catch (e) {
        return reply({ msg: providerError(e) }, 422);
      }
      input.token = token;
    }
    const links = await change((rows) => {
      if (rows[path]?.at !== version) throw new InputError("Bağlantı değişti. Sayfayı yenileyin.");
      if (
        "domain" in input &&
        brandKeys.some((k) => k !== input.kind && rows["keys/" + k]?.domain === input.domain)
      )
        throw new InputError("Alan adı başka bir mağazada kayıtlı.");
      rows[path] = { ...input, at: new Date().toISOString() };
      rows["audit/" + crypto.randomUUID()] = audit(
        "Yönetici",
        answer ? "OpenAI testi başarılı" : "Bağlantı ayarları kaydedildi",
        input.kind,
      );
      return status(rows);
    });
    return reply({ links, answer });
  } catch (e) {
    return e instanceof InputError
      ? reply({ msg: e.message }, 409)
      : reply({ msg: "Ayarlar kaydedilemedi. Lütfen tekrar deneyin." }, 503);
  }
}
export async function DELETE(r: Request) {
  if (!authorized(r)) return reply({ msg: "Yeniden giriş yapın." }, 401);
  const data = await r.json().catch(() => null);
  if (!providers.includes(data?.kind) || !data?.at) return reply({}, 400);
  try {
    const links = await change((rows) => {
      const path = "keys/" + data.kind;
      if (rows[path]?.at !== data.at) throw new InputError("Bağlantı değişti. Sayfayı yenileyin.");
      delete rows[path];
      rows["audit/" + crypto.randomUUID()] = audit("Yönetici", "Bağlantı kaldırıldı", data.kind);
      return status(rows);
    });
    return reply({ links });
  } catch (e) {
    if (e instanceof InputError) return reply({ msg: e.message }, 409);
    return reply({ msg: "Bağlantı kaldırılamadı. Tekrar deneyin." }, 503);
  }
}
