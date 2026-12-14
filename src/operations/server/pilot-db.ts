import { randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import { change, readRows, type Rows } from "./vault";

// The pilot only implements the document operations used by the order and chat workflows.
// A conditional write commits the complete transaction. A conflicting transaction reruns.
type Ref = { path: string };
type Query = { name: string; filters: [string, unknown][] };
type Value = Rows[string];
function snapshot(rows: Rows, ref: Ref) {
  const data = rows[ref.path];
  return {
    ref,
    id: ref.path.split("/")[1],
    exists: !!data,
    data: () => data,
    get: (key: string) => data?.[key],
  };
}
function query(rows: Rows, { name, filters }: Query) {
  const docs = Object.keys(rows)
    .filter((path) => path.startsWith(name + "/") && filters.every(([k, v]) => rows[path][k] === v))
    .map((path) => snapshot(rows, { path }));
  return { docs, empty: !docs.length, size: docs.length };
}
function doc(path: string) {
  return { path, get: async () => snapshot(await readRows(), { path }) };
}
function collection(name: string, filters: Query["filters"] = []) {
  return {
    name,
    filters,
    doc: (id: string = randomUUID()) => doc(name + "/" + id),
    where: (key: string, op: string, value: unknown): ReturnTypeQuery => {
      if (op !== "==") throw Error("Unsupported operator");
      return collection(name, [...filters, [key, value]]);
    },
    get: async () => query(await readRows(), { name, filters }),
    add: async (value: Value) => {
      const path = name + "/" + randomUUID();
      await change((rows) => {
        rows[path] = value;
      });
      return doc(path);
    },
  };
}
type ReturnTypeQuery = Query & { get: () => Promise<ReturnType<typeof query>> };
export function transaction(rows: Rows) {
  return {
    get: async (ref: Ref | Query) => ("path" in ref ? snapshot(rows, ref) : query(rows, ref)),
    getAll: async (...refs: Ref[]) => refs.map((r) => snapshot(rows, r)),
    create: ({ path }: Ref, value: Value) => {
      if (rows[path]) throw Error("Exists");
      rows[path] = value;
    },
    update: ({ path }: Ref, value: Value) => {
      if (!rows[path]) throw Error("Missing");
      rows[path] = { ...rows[path], ...value };
    },
    set: ({ path }: Ref, value: Value, options?: { merge?: boolean }) => {
      rows[path] = options?.merge ? { ...rows[path], ...value } : value;
    },
  };
}
function batch() {
  const writes: ((rows: Rows) => void)[] = [];
  return {
    create: (ref: Ref, data: Value) => writes.push((rows) => transaction(rows).create(ref, data)),
    update: (ref: Ref, data: Value) => writes.push((rows) => transaction(rows).update(ref, data)),
    set: (ref: Ref, data: Value) => writes.push((rows) => transaction(rows).set(ref, data)),
    commit: () => change((rows) => writes.forEach((write) => write(rows))),
  };
}
export const pilotDb = {
  doc,
  collection,
  batch,
  runTransaction: <T>(fn: (t: ReturnType<typeof transaction>) => Promise<T>) =>
    change((rows) => fn(transaction(rows))),
} as unknown as Firestore;
