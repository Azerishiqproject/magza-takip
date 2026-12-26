"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { PAGE_SIZE, type Cursor, type Scope } from "@/lib/finance-queries";
import { useFinanceRows, type ReadStatus } from "@/hooks/use-finance-rows";
import type { Order, Transaction } from "@/lib/types";
import { useI18n } from "./language-provider";

export function DataNotice({ status }: { status: ReadStatus }) {
  const { t } = useI18n();
  if (status === "ready") return null;
  return <div className="panel my-4 rounded-xl p-5 text-sm text-muted" role={status === "error" ? "alert" : "status"}>
    {status === "loading" ? t("Kayıtlar yükleniyor…") : <>
      <p>{t("Veriler doğrulanamadı. Bağlantıyı veya Firebase kotasını kontrol edin.")}</p>
      <button type="button" className="mt-3 font-semibold text-accent" onClick={() => window.location.reload()}>{t("Tekrar dene")}</button>
    </>}
  </div>;
}

type Pager = { page: number; previous: () => void; next: () => void; more: boolean };

export function Pagination({ page, previous, next, more }: Pager) {
  const { t } = useI18n();
  if (!page && !more) return null;
  const button = "flex min-h-10 items-center gap-1 rounded-lg border border-line px-3 font-medium hover:bg-surface-muted disabled:opacity-40";
  return <nav aria-label={t("Sayfalar")} className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
    <button type="button" className={button} onClick={previous} disabled={!page}><ChevronLeft size={15}/>{t("Önceki")}</button>
    <span aria-live="polite" className="text-muted">{t("Sayfa {0}", [page + 1])}</span>
    <button type="button" className={button} onClick={next} disabled={!more}>{t("Sonraki")}<ChevronRight size={15}/></button>
  </nav>;
}

// Search is over the complete selected store, never just the current page.
// For an ordinary list Firestore returns at most one extra row as a next-page hint.
export function useHistoryPage<T extends Order | Transaction>(
  scope: Scope, demoRows: T[], filterKey: string, localFilter: boolean, matches: (row: T) => boolean
) {
  const key = JSON.stringify([scope, filterKey]);
  const [position, setPosition] = useState<{ key: string; cursors: Cursor[] }>({ key, cursors: [] });
  if (position.key !== key) setPosition({ key, cursors: [] });
  const cursors = position.cursors;
  const request = localFilter ? scope : { ...scope, page: { after: cursors.at(-1) } };
  const result = useFinanceRows(request, demoRows);
  const page = cursors.length;
  const offset = result.fallback || localFilter ? page * PAGE_SIZE : 0;
  const date = (row: T) => "updatedAt" in row ? row.updatedAt : row.date;
  const sorted = result.rows.filter(matches);
  if (result.fallback || localFilter) sorted.sort((a, b) => date(b).localeCompare(date(a)) || b.id.localeCompare(a.id));
  const rows = sorted.slice(offset, offset + PAGE_SIZE);
  const last = rows.at(-1);
  const pager = {
    page, more: sorted.length > offset + PAGE_SIZE,
    previous: () => setPosition({ key, cursors: cursors.slice(0, -1) }),
    next: () => { if (last) setPosition({ key, cursors: [...cursors, { value: date(last), id: last.id }] }); },
  };
  return { rows, pager, status: result.status, reset: () => setPosition({ key, cursors: [] }) };
}

export function PagedRows<T>({ items, children }: { items: T[]; children: (rows: T[]) => React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const page = Math.min(index, Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1));
  return <>{children(items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE))}
    <Pagination page={page} more={items.length > (page + 1) * PAGE_SIZE} previous={() => setIndex(page - 1)} next={() => setIndex(page + 1)}/>
  </>;
}
