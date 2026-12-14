import { authorized, cloud, cookie, lifetime, loginOk, sign, trusted } from "@/operations/server/session";
import { panel, readRows } from "@/operations/server/vault";
import { NextResponse } from "next/server";
const fail = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
export async function GET(r: Request) {
  if (!authorized(r)) return fail(401);
  try {
    return Response.json(panel(await readRows()), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return fail(503);
  }
}
export async function POST(r: Request) {
  if (!cloud || !trusted(r)) return fail(403);
  const body = await r.json().catch(() => null);
  const logout = body?.logout === true;
  if (!logout && !loginOk(body?.password)) return fail(401);
  const out = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  out.cookies.set(cookie, logout ? "" : sign(Date.now() + lifetime * 1000), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: logout ? 0 : lifetime,
  });
  return out;
}
