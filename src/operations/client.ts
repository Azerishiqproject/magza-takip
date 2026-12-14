import { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy, limit, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { toast } from "sonner";

export function useRows<T>(name: string, enabled = true) {
  const [rows, setRows] = useState<T[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const ref = collection(db, name);
    const source =
      name === "audit"
        ? query(ref, orderBy("at", "desc"), limit(75))
        : name === "reviews"
          ? query(ref, where("state", "==", "pending"))
          : ref;
    return onSnapshot(
      source,
      (s) => setRows(s.docs.map((d) => ({ ...d.data(), id: d.id }) as T)),
      () => toast.error("Veri okunamadı · " + name),
    );
  }, [name, enabled]);
  return rows;
}
export async function command(action: Record<string, unknown>) {
  try {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(action),
    });
    const result = await res.json();
    if (!res.ok) {
      toast.error(result.msg);
      return false;
    }
    toast.success(result.msg);
    return true;
  } catch {
    toast.error("Sunucuya ulaşılamadı.");
    return false;
  }
}
export function dateLabel(s: string) {
  return new Date(s).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Baku",
  });
}
export const fold = (s: string) =>
  s.toLowerCase().replace(/[ıİ]/g, "i").replace(/ə/g, "e").replace(/\s/g, "");
