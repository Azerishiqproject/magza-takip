import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { get, head, put, BlobPreconditionFailedError } from "@vercel/blob";
import { subkey } from "./session";
import { brandKeys, brands, defaults } from "../model";

export type Rows = Record<string, Record<string, unknown>>;
const path = "pilot/v1.bin";
export function initial() {
  const data: Rows = { "team/owner": { name: "Yönetici", role: "admin" } };
  for (const id of brandKeys) {
    data["links/" + id] = { storeId: id };
    data["stores/" + id] = { name: brands[id].name, status: "active", currency: "AZN" };
    data["operations/" + id] = { ...defaults, enabled: false };
  }
  return data;
}
export function seal(data: Rows) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", subkey("vault-v1"), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}
export function openVault(raw: Buffer): Rows {
  const d = createDecipheriv("aes-256-gcm", subkey("vault-v1"), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  const rows = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString());
  if (!rows["team/owner"]) throw Error("Invalid vault");
  return rows;
}
async function load() {
  const file = await get(path, { access: "private", useCache: false });
  if (!file) return { rows: initial(), etag: undefined };
  if (file.statusCode !== 200 || !file.blob.etag) throw Error("Unavailable");
  return {
    rows: openVault(Buffer.from(await new Response(file.stream).arrayBuffer())),
    etag: file.blob.etag,
  };
}
export async function readRows() {
  return (await load()).rows;
}
const normalize = (tag: string) => tag.replace(/^W\//, "").replace(/^"|"$/g, "");
export async function change<T>(fn: (rows: Rows) => Promise<T> | T) {
  for (let attempt = 0; ; attempt++) {
    const { rows, etag } = await load();
    const before = JSON.stringify(rows);
    const result = await fn(rows);
    if (before === JSON.stringify(rows)) return result;
    rows["meta/pilot"] = { version: Number(rows["meta/pilot"]?.version ?? 0) + 1 };
    try {
      // Private GET returns an HTTP ETag, while put expects the storage API's tag.
      // Compare both before using the canonical tag to avoid accepting a newer version.
      const canonical = etag ? (await head(path)).etag : undefined;
      if (etag && (!canonical || normalize(canonical) !== normalize(etag))) {
        if (attempt < 3) continue;
        throw Error("Version mismatch");
      }
      await put(path, seal(rows), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: canonical,
        contentType: "application/octet-stream",
      });
      return result;
    } catch (e) {
      if (attempt >= 3 || !(e instanceof BlobPreconditionFailedError || (!etag && (await load()).etag))) {
        console.error(
          "Vault write failed",
          e instanceof Error ? e.constructor.name : "unknown",
          e instanceof Error && e.message === "Version mismatch" ? "version" : "storage",
        );
        throw e;
      }
    }
  }
}
export function panel(rows: Rows) {
  const allowed = [
    "stores",
    "storeFolders",
    "categories",
    "transactions",
    "team",
    "operations",
    "usage",
    "orders",
    "customers",
    "reviews",
    "messages",
    "audit",
    "products",
  ];
  const visible = Object.fromEntries(
    allowed.map((name) => {
      const list = Object.entries(rows)
        .filter(([key, row]) => key.startsWith(name + "/") && (name !== "reviews" || row.state === "pending"))
        .map(([key, row]) => {
          const id = key.split("/")[1];
          const brand = brandKeys.find((k) => k === id);
          const fields =
            name === "stores" && brand
              ? {
                  color: brands[brand].color,
                  domain: rows["keys/" + brand]?.domain ?? "",
                }
              : {};
          return { ...fields, ...row, id };
        });
      return [name, name === "audit" ? list.reverse().slice(0, 75) : list];
    }),
  );
  return Object.assign(visible, { version: [Number(rows["meta/pilot"]?.version ?? 0)] });
}
