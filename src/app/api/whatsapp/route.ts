import { signatureOK } from "@/operations/server/shopify";
import { inbound, receive } from "@/operations/server/conversation";
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const token = process.env.MITHRA_WA_VERIFY;
  return token && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === token
    ? new Response(q.get("hub.challenge"))
    : new Response(null, { status: 403 });
}
export async function POST(req: Request) {
  const secret = process.env.MITHRA_WA_SECRET,
    number = process.env.MITHRA_WA_PHONE_ID;
  if (!secret || !number) return new Response(null, { status: 503 });
  const body = Buffer.from(await req.arrayBuffer());
  if (!signatureOK(body, req.headers.get("x-hub-signature-256"), secret, true))
    return new Response(null, { status: 401 });
  try {
    const data = JSON.parse(body.toString());
    for (const entry of data.entry ?? [])
      for (const { value } of entry.changes ?? []) {
        if (value.metadata?.phone_number_id !== number) continue;
        for (const m of value.messages ?? []) await receive(inbound.parse(m));
      }
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
