import { cloud } from "./session";
import { pilotDb } from "./pilot-db";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export const projectId = process.env.MITHRA_OPS_TEST === "1" ? "demo-mithra-tests" : "demo-mithra-v2";
const app = getApps().find((a) => a.name === projectId) ?? initializeApp({ projectId }, projectId);

export function localDb() {
  if (cloud) return pilotDb;
  if (
    process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8184" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9194" ||
    process.env.VERCEL
  )
    throw new Error("Yalnızca yerel test ortamında çalışır.");
  return getFirestore(app);
}
export function localAuth() {
  if (cloud) throw new Error("Emulator disabled");
  localDb();
  return getAuth(app);
}

export class InputError extends Error {}
export function audit(actor: string, action: string, target: string) {
  return { actor, action, target, at: new Date().toISOString() };
}
