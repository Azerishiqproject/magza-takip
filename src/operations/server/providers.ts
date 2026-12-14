import type { Settings } from "../model";
import { z } from "zod";

// Transport is injected. The local workspace has no live delivery route.
type Requester = (url: string, init: RequestInit) => Promise<Response>;
async function post(send: Requester, url: string, token: string, payload: unknown) {
  const response = await send(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Bağlantı hatası (" + response.status + ")");
  return response.json();
}
export async function whatsapp(
  send: Requester,
  account: { token: string; number: string; version: string },
  to: string,
  content: { template: string; language: string; params: string[] } | { text: string; lastInbound: number },
) {
  if (!/^v\d+\.\d+$/.test(account.version) || !/^\d+$/.test(account.number) || !account.token)
    throw new Error("Gönderici yapılandırılmadı.");
  if (
    "text" in content &&
    !(content.lastInbound <= Date.now() && Date.now() - content.lastInbound < 86400000)
  )
    throw new Error("Onaylı şablon gerekli.");
  const payload =
    "template" in content
      ? {
          type: "template",
          template: {
            name: content.template,
            language: { code: content.language },
            components: content.params.length
              ? [{ type: "body", parameters: content.params.map((text) => ({ type: "text", text })) }]
              : [],
          },
        }
      : { type: "text", text: { body: content.text } };
  const data = await post(
    send,
    "https://graph.facebook.com/" + account.version + "/" + account.number + "/messages",
    account.token,
    { messaging_product: "whatsapp", to: to.replace(/^\+/, ""), ...payload },
  );
  return z.string().min(1).parse(data.messages?.[0]?.id);
}

export async function suggest(send: Requester, token: string, c: Settings, input: string, remaining: number) {
  const instructions = [
    "Azərbaycan dilində bir qısa cavab yaz. Qiymət, çatdırılma və ödəniş barədə fakt uydurma. Məlumat yoxdursa yalnız ADMIN yaz.",
    c.tone,
    c.shipping,
    c.faq,
    "Nümunələr:",
    c.examples,
  ].join("\n");
  const maxOut = 160;
  if (remaining < Buffer.byteLength(instructions + input) + maxOut + 128)
    throw new Error("Günlük token limiti yetersiz.");
  const data = await post(send, "https://api.openai.com/v1/responses", token, {
    model: "gpt-6-luna",
    store: false,
    reasoning: { effort: "none" },
    instructions,
    input,
    max_output_tokens: maxOut,
  });
  const output = z
    .array(
      z.object({
        type: z.string(),
        content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
      }),
    )
    .parse(data.output);
  const text = output
    .flatMap((m) => m.content ?? [])
    .find((m) => m.type === "output_text")
    ?.text?.trim();
  if (!text || data.status !== "completed") throw new Error("Yanıt inceleme gerektiriyor.");
  return { text, inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens };
}
