import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const cloud = !!process.env.VERCEL || process.env.MITHRA_CLOUD === "1";
export const lifetime = 8 * 3600;
export const cookie = "__Host-mithra";
export function subkey(label: string) {
  const master = process.env.MITHRA_MASTER?.trim();
  if (!master || !/^[a-f0-9]{64}$/.test(master)) throw Error("Missing master");
  return createHmac("sha256", Buffer.from(master, "hex")).update(label).digest();
}
function equal(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function loginOk(value: unknown) {
  return (
    typeof value === "string" &&
    value.length <= 100 &&
    equal(
      createHash("sha256").update(value.trim()).digest("hex"),
      process.env.MITHRA_ADMIN_HASH?.trim() || "",
    )
  );
}
export function sign(expires: number) {
  return (
    expires +
    "." +
    createHmac("sha256", subkey("session"))
      .update(String(expires) + ":" + process.env.MITHRA_ADMIN_HASH)
      .digest("hex")
  );
}
export function trusted(r: Request) {
  return (
    r.headers.get("origin") === new URL(r.url).origin &&
    r.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
export function authorized(r: Request) {
  if (!cloud || (r.method !== "GET" && !trusted(r))) return false;
  const value =
    r.headers
      .get("cookie")
      ?.split(/;\s*/)
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "";
  const exp = Number(value.split(".")[0]);
  return exp > Date.now() && equal(value, sign(exp));
}
