"use client";

import { useEffect, useState } from "react";
import { collection, count, getAggregateFromServer, getCountFromServer, getDocsFromServer, query, sum, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Order, Store } from "@/lib/types";

type Counts = { active: number; completed: number; cancelled: number };
type Totals = { orders: number; transactions: number; net: number };
const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

function ordersFor(storeId: string) {
  return query(collection(db, "orders"), where("storeId", "==", storeId));
}

export function useOrderCounts(storeId: string, local: Order[], revision: number) {
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    if (demo) return;
    let current = true;
    const timer = setTimeout(() => {
      Promise.all(["active", "completed", "cancelled"].map(async status =>
        (await getCountFromServer(query(ordersFor(storeId), where("status", "==", status)))).data().count
      )).then(([active, completed, cancelled]) => {
        if (current) setCounts({ active, completed, cancelled });
      }).catch(() => { if (current) setCounts(null); });
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [storeId, revision]);
  return demo ? {
    active: local.filter(o => o.status === "active").length,
    completed: local.filter(o => o.status === "completed").length,
    cancelled: local.filter(o => o.status === "cancelled").length,
  } : counts;
}

async function storeTotals(id: string): Promise<Totals> {
  const records = query(collection(db, "transactions"), where("storeId", "==", id));
  const orders = (await getCountFromServer(ordersFor(id))).data().count;
  try {
    const [income, expense] = await Promise.all(["income", "expense"].map(async type =>
      (await getAggregateFromServer(query(records, where("type", "==", type)), { total: sum("amount"), size: count() })).data()
    ));
    return { orders, transactions: income.size + expense.size, net: income.total - expense.total };
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "failed-precondition" || !/index/i.test(error.message)) throw error;
    const rows = await getDocsFromServer(records);
    return { orders, transactions: rows.size, net: rows.docs.reduce((total, doc) => {
      const row = doc.data();
      return total + (row.type === "income" ? row.amount : -row.amount);
    }, 0) };
  }
}

// Management only needs counts and totals. Defer these until that tab opens.
export function useStoreTotals(stores: Store[], visible: boolean) {
  const key = visible && !demo ? JSON.stringify(stores.map(s => s.id).sort()) : "";
  const [result, setResult] = useState<{ key: string; totals: Map<string, Totals> | null }>();
  useEffect(() => {
    if (!key) return;
    let current = true;
    const ids: string[] = JSON.parse(key);
    const timer = setTimeout(() => {
      Promise.all(ids.map(async id => [id, await storeTotals(id)] as const)).then(rows => {
        if (current) setResult({ key, totals: new Map(rows) });
      }).catch(() => { if (current) setResult({ key, totals: null }); });
    }, 100);
    return () => { current = false; clearTimeout(timer); };
  }, [key]);
  return result?.key === key ? result.totals : undefined;
}
