import { collection, documentId, limit, orderBy, query, startAfter, where, type Query, type QueryConstraint } from "firebase/firestore";
import { addDays, differenceInCalendarDays, eachDayOfInterval, format } from "date-fns";
import { db } from "./firebase";
import type { OrderStatus } from "./types";

export const PAGE_SIZE = 25;
export type History = "transactions" | "orders";
export type Cursor = { value: string; id: string };
export type Scope = {
  source: History;
  storeIds?: string[];
  start?: string;
  end?: string;
  linked?: string[];
  status?: OrderStatus;
  page?: { after?: Cursor };
};

function chunks<T>(items: T[]) {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += 30) groups.push(items.slice(i, i + 30));
  return groups;
}

// Single-field indexes suffice for date windows and linked receipts. A scoped
// fallback keeps older deployments usable until their ordering indexes are ready.
export function financeQueries(scope: Scope, fallback = false): Query[] {
  const { source, storeIds, start, end, linked, status, page } = scope;
  const base = collection(db, source);
  if (linked) return chunks(linked).map(ids => query(base, where(documentId(), "in", ids)));
  if (storeIds && !storeIds.length) return [];
  const stores = (ids: string[]) => ids.length === 1 ? where("storeId", "==", ids[0]) : where("storeId", "in", ids);
  const filters: QueryConstraint[] = status ? [where("status", "==", status)] : [];
  if (page && storeIds?.length === 1 && !fallback) {
    const field = source === "orders" ? "updatedAt" : "date";
    const cursor = page.after ? [startAfter(page.after.value, page.after.id)] : [];
    return [query(base, stores(storeIds), ...filters, orderBy(field, "desc"), orderBy(documentId(), "desc"), ...cursor, limit(PAGE_SIZE + 1))];
  }
  if (start && end && !fallback) {
    const from = new Date(`${start}T00:00:00`);
    const to = new Date(`${end}T00:00:00`);
    const days = differenceInCalendarDays(to, from);
    if (days < 0 || !Number.isFinite(days)) return [];
    if (source === "transactions" && storeIds?.length === 1 && days < 62) {
      const dates = eachDayOfInterval({ start: from, end: to }).map(day => format(day, "yyyy-MM-dd"));
      return chunks(dates).map(group => query(base, stores(storeIds), where("date", "in", group)));
    }
    if (!storeIds || (storeIds.length > 1 && days < 93)) {
      if (source === "transactions") return [query(base, where("date", ">=", start), where("date", "<=", end))];
      // Legacy orders can carry UTC offsets or date-only values. The view
      // checks the exact local creation day after reading this padded window.
      return [query(base, where("createdAt", ">=", format(addDays(from, -1), "yyyy-MM-dd")),
        where("createdAt", "<", format(addDays(to, 2), "yyyy-MM-dd")))];
    }
  }
  if (storeIds) return chunks(storeIds).map(ids => query(base, stores(ids), ...filters));
  return [query(base, ...filters)];
}
