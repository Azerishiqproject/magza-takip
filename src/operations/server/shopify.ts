import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Brand, Incoming } from "../model";
export function signatureOK(body: Buffer, signature: string | null, secret: string, meta = false) {
  if (!secret || !signature) return false;
  const h = createHmac("sha256", secret).update(body);
  const expected = Buffer.from(meta ? "sha256=" + h.digest("hex") : h.digest("base64"));
  return (
    expected.length === Buffer.byteLength(signature) && timingSafeEqual(expected, Buffer.from(signature))
  );
}
const id = z.union([z.number().int().positive(), z.string().regex(/^\d{1,24}$/)]).transform(String);
const address = z
  .object({
    first_name: z.string().nullish(),
    last_name: z.string().nullish(),
    phone: z.string().nullish(),
    name: z.string().nullish(),
  })
  .nullish();
const shape = z.object({
  id,
  created_at: z.iso.datetime({ offset: true }),
  currency: z.string().length(3),
  total_price: z.string().regex(/^\d{1,9}(\.\d{1,2})?$/),
  phone: z.string().nullish(),
  customer: address,
  shipping_address: address,
  billing_address: address,
  line_items: z
    .array(z.object({ sku: z.string().max(180).nullish(), quantity: z.number().int().positive().max(10000) }))
    .min(1)
    .max(100),
});
export function normalizePhone(s: string) {
  let p = s
    .replace(/[\s().-]/g, "")
    .replace(/^\+/, "")
    .replace(/^00/, "");
  if (/^0\d{9}$/.test(p)) p = "994" + p.slice(1);
  return /^994\d{9}$/.test(p) ? "+" + p : "";
}
export function parseOrder(brand: Brand, raw: unknown): Incoming {
  const o = shape.parse(raw);
  const people = [o.shipping_address, o.customer, o.billing_address];
  const customerName =
    people
      .map((p) => p?.name?.trim() || [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim())
      .find(Boolean) ?? "";
  const phone = normalizePhone(
    o.shipping_address?.phone || o.phone || o.customer?.phone || o.billing_address?.phone || "",
  );
  return {
    brand,
    shopifyId: o.id,
    customerName,
    phone,
    amount: Number(o.total_price),
    currency: o.currency,
    lines: o.line_items.map((l) => ({ sku: l.sku?.trim() ?? "", quantity: l.quantity })),
    createdAt: new Date(o.created_at).toISOString(),
  };
}
export const cancelShape = z.object({ id });
