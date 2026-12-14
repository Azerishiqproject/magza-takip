import { cloud } from "@/operations/server/session";
import { readRows } from "@/operations/server/vault";
import { brandSchema } from "@/operations/model";
import { parseOrder, signatureOK, cancelShape } from "@/operations/server/shopify";
import { finish, ingest, keyFor } from "@/operations/server/orders";
import { ZodError } from "zod";
export async function POST(req: Request, { params }: { params: Promise<{ brand: string }> }) {
  const key = brandSchema.safeParse((await params).brand);
  if (!key.success) return new Response(null, { status: 404 });
  const brand = key.data;
  const link = cloud ? (await readRows())["keys/" + brand] : null;
  const domain = cloud ? link?.domain : process.env["MITHRA_" + brand + "_SHOP"];
  const secret = cloud ? link?.secret : process.env["MITHRA_" + brand + "_SECRET"];
  if (typeof secret !== "string" || !secret || !domain) return new Response(null, { status: 503 });
  const body = Buffer.from(await req.arrayBuffer());
  if (
    req.headers.get("x-shopify-shop-domain") !== domain ||
    !signatureOK(body, req.headers.get("x-shopify-hmac-sha256"), secret)
  )
    return new Response(null, { status: 401 });
  try {
    const raw = JSON.parse(body.toString());
    const topic = req.headers.get("x-shopify-topic");
    if (topic === "orders/create" && !raw.cancelled_at) await ingest(parseOrder(brand, raw), "Shopify");
    else if (topic === "orders/cancelled" || (topic === "orders/create" && raw.cancelled_at)) {
      const shopifyId = cancelShape.parse(raw).id;
      await finish(keyFor(brand, shopifyId), "Shopify", true, { brand, shopifyId });
    } else return new Response(null, { status: 400 });
    return new Response(null, { status: 200 });
  } catch (e) {
    return new Response(null, { status: e instanceof ZodError || e instanceof SyntaxError ? 422 : 503 });
  }
}
