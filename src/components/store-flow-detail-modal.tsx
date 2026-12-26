"use client";

import { useI18n } from "./language-provider";
import { getDateLocale } from "@/lib/language-format";

import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { OFFICE, type CurrencyReport } from "@/lib/store-analytics";
import type { Category, Store, TransactionType } from "@/lib/types";
import { PagedRows } from "./pagination";
import { Modal } from "./modal";

type Props = {
  point: CurrencyReport["timeline"][number];
  type: TransactionType;
  granularity: CurrencyReport["granularity"];
  currency: Store["currency"];
  storeCount: number;
  stores: Store[];
  categories: Category[];
  onClose: () => void;
};

export function StoreFlowDetailModal({ point, type, granularity, currency, storeCount, stores, categories, onClose }: Props) {
  const { t, reportMoney } = useI18n();
  const summary = useRef<HTMLDivElement>(null);
  const items = point.transactions.filter((item) => item.type === type).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const storeNames = new Map(stores.map((store) => [store.id, store.name]));
  const categoryNames = new Map(categories.map((category) => [category.id, category]));
  const income = type === "income";
  const title = income ? t("Gelir detayları") : t("Gider detayları");
  const dateLabel = granularity === "year" ? point.id : format(new Date(`${point.id}${granularity === "month" ? "-01" : ""}T12:00:00`), granularity === "month" ? "MMMM yyyy" : "d MMMM yyyy", { locale: getDateLocale() });

  useEffect(() => {
    const previousFocus = document.activeElement;
    summary.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "Tab") {
        const dialog = summary.current?.closest('[role="dialog"]');
        const controls = dialog?.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
        const first = controls?.[0]; const last = controls?.[controls.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && (document.activeElement === first || document.activeElement === summary.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || document.activeElement === summary.current)) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const originLabel = t("{0} {1} detaylarını aç", [point.id, type === "income" ? t("gelir") : t("gider")]);
      const origin = [...document.querySelectorAll<SVGElement>('g[role="button"]')].find((node) => node.getAttribute("aria-label") === originLabel);
      const target = origin ?? previousFocus;
      if ((target instanceof HTMLElement || target instanceof SVGElement) && target.isConnected) target.focus({ preventScroll: true });
    };
  }, [onClose, point.id, type, t]);

  return <Modal open size="wide" title={`${dateLabel} · ${title}`} description={t("{0} seçili mağaza · {1} kayıt · {2}", [storeCount, items.length, currency])} onClose={onClose}>
    <div ref={summary} tabIndex={-1} className={`mb-4 rounded-lg border p-4 outline-none ${income ? "border-success/25 bg-success-soft" : "border-danger/30 bg-danger-soft"}`}>
      <p className="text-xs text-muted">{income ? t("Toplam gelir") : t("Toplam gider")}</p>
      <p className={`mt-2 text-2xl font-semibold ${income ? "text-success" : "text-danger"}`}>{reportMoney(point[type], currency)}</p>
      <p className="mt-2 text-xs leading-5 text-muted">{t("Grafikteki bu noktaya dahil edilen kayıtlar. Seçili mağaza, dönem, kategori ve para birimi filtreleri uygulanır.")}</p>
    </div>
    {items.length ? <PagedRows items={items}>{rows => <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs">
      <caption className="sr-only">{dateLabel} {income ? t("gelir") : t("gider")} {t(" kayıtları")}</caption>
      <thead className="text-muted"><tr className="border-b border-line">{[t("Tarih"), t("Mağaza"), t("İşlem / açıklama"), t("Kategori"), t("Tutar")].map((label) => <th key={label} scope="col" className={`pb-3 pr-3 font-medium ${label === t("Tutar") ? "text-right" : ""}`}>{label}</th>)}</tr></thead>
      <tbody>{rows.map((item) => {
        const category = categoryNames.get(item.categoryId);
        return <tr key={item.id} className="border-b border-line last:border-0">
          <td className="whitespace-nowrap py-3 pr-3 text-muted">{format(new Date(`${item.date}T12:00:00`), "dd.MM.yyyy")}</td>
          <td className="py-3 pr-3 font-medium text-ink">{item.storeId === OFFICE.id ? t(OFFICE.name) : storeNames.get(item.storeId) ?? t("Mağaza")}</td>
          <td className="max-w-[280px] break-words py-3 pr-3"><p className="text-ink">{item.title || t("İşlem")}</p>{item.note && <p className="mt-1 leading-5 text-muted">{item.note}</p>}</td>
          <td className="py-3 pr-3 text-muted">{category?.storeId === item.storeId ? category.name : t("Kategorisiz")}</td>
          <td className={`whitespace-nowrap py-3 pr-3 text-right font-semibold ${income ? "text-success" : "text-danger"}`}>{reportMoney(item.amount, currency)}</td>
        </tr>;
      })}</tbody>
    </table></div>}</PagedRows> : <p className="py-10 text-center text-sm text-muted">{t("Bu noktada ")}{income ? t("gelir") : t("gider")} {t(" kaydı bulunmuyor.")}</p>}
  </Modal>;
}
