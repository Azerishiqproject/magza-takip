import { authorized } from "@/operations/server/session";
import { change } from "@/operations/server/vault";
import { applyFinance } from "@/operations/server/finance";
import { z } from "zod";

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ msg: "Oturum gerekli." }, { status: 401 });
  const data = z
    .object({ action: z.string().max(40), args: z.array(z.unknown()).max(3), version: z.number().int() })
    .safeParse(await req.json().catch(() => null));
  if (!data.success) return Response.json({ msg: "Alanları kontrol edin." }, { status: 400 });
  const { action, args, version } = data.data;
  try {
    const result = await change(async (rows) => {
      if (version !== (rows["meta/pilot"]?.version ?? 0))
        throw Error("Kayıtlar güncellendi. Kontrol edip tekrar deneyin.");
      return applyFinance(rows, action, args);
    });
    return Response.json({ result });
  } catch (e) {
    const msg =
      e instanceof Error && !(e instanceof z.ZodError) && /^[\p{L} ,.-]+[.]$/u.test(e.message)
        ? e.message
        : "Kaydedilemedi. Alanları kontrol edin.";
    return Response.json({ msg }, { status: 409 });
  }
}
