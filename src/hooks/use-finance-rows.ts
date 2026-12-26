"use client";

import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { financeQueries, type Scope } from "@/lib/finance-queries";
import type { Order, Transaction } from "@/lib/types";

export type ReadStatus = "loading" | "ready" | "error";
type Result<T> = { key: string; rows: T[]; status: ReadStatus; fallback: boolean };
const missingIndexes = new Set<string>();
function indexFor(scope: Scope) {
  return scope.source + (scope.page ? (scope.status ? "-status-page" : "-page") : "-dates");
}

// Never publish a mix of incomplete cache hits, different scopes or half a
// batch of linked order IDs as a complete financial report.
export function useFinanceRows<T extends Order | Transaction>(request: Scope | null, demoRows: T[]) {
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  // When the store is already loaded, moving the cursor only slices local rows.
  const scopeKey = request?.page && missingIndexes.has(indexFor(request)) ? { ...request, page: {} } : request;
  const key = scopeKey && !demo ? JSON.stringify(scopeKey) : "";
  const [result, setResult] = useState<Result<T> | null>(null);
  useEffect(() => {
    if (!key) return;
    const scope: Scope = JSON.parse(key);
    const index = indexFor(scope);
    const canFallback = scope.storeIds?.length === 1 && (scope.page || scope.start);
    let generation = 0;
    let stops: (() => void)[] = [];
    const stop = () => { generation++; stops.forEach(unsubscribe => unsubscribe()); stops = []; };
    const listen = (fallback: boolean) => {
      const version = generation;
      const queries = financeQueries(scope, fallback);
      const groups = new Map<number, T[]>();
      const publish = () => {
        if (version !== generation || groups.size !== queries.length) return;
        const rows = [...groups.values()].flat();
        setResult({ key, rows, status: "ready", fallback });
      };
      if (!queries.length) { publish(); return; }
      stops = queries.map((q, n) => onSnapshot(q, { includeMetadataChanges: true }, snapshot => {
        if (version !== generation || snapshot.metadata.fromCache) return;
        groups.set(n, snapshot.docs.map(d => ({ ...d.data(), id: d.id } as T)));
        publish();
      }, error => {
        if (version !== generation) return;
        stop();
        if (!fallback && canFallback && error.code === "failed-precondition" && /index/i.test(error.message)) {
          missingIndexes.add(index);
          listen(true);
        } else setResult({ key, rows: [], status: "error", fallback });
      }));
    };
    const timer = setTimeout(() => {
      setResult(old => old?.key === key && old.status === "ready" ? old : { key, rows: [], status: "error", fallback: false });
    }, 15000);
    const start = setTimeout(() => listen(Boolean(canFallback && missingIndexes.has(index))), 100);
    return () => { clearTimeout(start); clearTimeout(timer); stop(); };
  }, [key]);
  if (!key) return { rows: request && demo ? demoRows : [], status: "ready" as const, fallback: true };
  return result?.key === key ? result : { rows: [] as T[], status: "loading" as const, fallback: false };
}

export function linkedOrders(records: Transaction[]): Scope | null {
  const linked = [...new Set(records.flatMap(row => row.type === "income" && row.orderId ? [row.orderId] : []))].sort();
  return linked.length ? { source: "orders", linked } : null;
}
