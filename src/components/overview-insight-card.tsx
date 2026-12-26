"use client";

import { DataNotice } from "./pagination";
import type { ReadStatus } from "@/hooks/use-finance-rows";
import { useI18n } from "./language-provider";
import { formatPercentage } from "@/lib/language-format";
import { getIntlLocale } from "@/lib/i18n";

import { useMemo, useState } from "react";
import { ArrowUpRight, ChartPie, ChevronDown, ReceiptText, Target } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { buildExpenseBreakdown } from "@/lib/expense-breakdown";
import { calculateProfitability } from "@/lib/profitability";
import type { Category, Order, Product, Store, Transaction } from "@/lib/types";
import { profitPercent, RoasGauge } from "./profitability-panel";

type Insight = "expenses" | "roas";
type Props = { status: ReadStatus; view: Insight; setView: (view: Insight) => void; stores: Store[]; store: Store; categories: Category[]; transactions: Transaction[]; orders: Order[]; products: Product[]; onOpenRoas: () => void };
const ratio = (value: number | null) => value === null ? "—" : `${value.toLocaleString(getIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
const percent = (value: number) => formatPercentage(value, { minimumFractionDigits: 0, maximumFractionDigits: 1 });

export function OverviewInsightCard({ view, setView, stores, store, categories, transactions, orders, status, products, onOpenRoas }: Props) {
  const { t, reportMoney } = useI18n();
  const [showAll, setShowAll] = useState(false);
  const expenses = useMemo(() => buildExpenseBreakdown(store.id, categories, transactions), [store.id, categories, transactions]);
  const roas = useMemo(() => calculateProfitability(store, categories, transactions, orders, products, stores), [store, stores, categories, transactions, orders, products]);
  const amount = (value: number) => reportMoney(value, store.currency);
  const listed = showAll ? expenses.items : expenses.items.slice(0, 4);
  return <section aria-label={t("Gider dağılımı ve ROAS özeti")} className="panel flex min-w-0 flex-col rounded-xl p-4 md:p-5">
    <div role="group" aria-label={t("Özet kartı görünümü")} className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-muted p-1">
      <button aria-pressed={view === "expenses"} onClick={() => setView("expenses")} className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold transition ${view === "expenses" ? "bg-surface-muted text-warning" : "text-muted hover:text-ink"}`}><ChartPie size={13}/>{t("Gider dağılımı")}</button>
      <button aria-pressed={view === "roas"} onClick={() => setView("roas")} className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold transition ${view === "roas" ? "bg-success-soft text-success" : "text-muted hover:text-ink"}`}><Target size={13}/>ROAS</button>
    </div>
    {view === "expenses" ? <div aria-label={t("Gider dağılımı görünümü")} className="flex flex-1 flex-col">
      <div className="mt-4 flex justify-between gap-2 text-[12px] text-muted"><span>{t("Seçili dönemin giderleri")}</span><span>{expenses.items.length} {t("kategori")} · {expenses.count} {t(" kayıt")}</span></div>
      {expenses.total > 0 ? <>
        <div className="relative mx-auto mt-1 h-[174px] w-full max-w-[260px]">
          <ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={false} data={expenses.items} dataKey="value" nameKey="name" innerRadius={61} outerRadius={79} strokeWidth={0} paddingAngle={expenses.items.length > 1 ? 4 : 0}>{expenses.items.map((item) => <Cell key={item.id ?? "uncategorized"} fill={item.color}/>)}</Pie><Tooltip content={({ active, payload }) => {
            const item = payload?.[0]?.payload as (typeof expenses.items)[number] | undefined;
            return active && item ? <div className="rounded-lg border border-line bg-surface-muted p-3 text-xs shadow-xl"><p className="font-semibold text-ink">{item.name}</p><p className="mt-1 text-ink">{amount(item.value)} · {percent(item.share)}</p></div> : null;
          }}/></PieChart></ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-14 text-center"><p className="text-[12px] text-muted">{t("Toplam gider")}</p><p className="mt-1 max-w-full break-words text-[17px] font-semibold leading-6 text-ink">{amount(expenses.total)}</p></div>
        </div>
        <div className={`${showAll ? "max-h-60 overflow-y-auto pr-1" : ""} space-y-3`}>
          {listed.map((item) => <div key={item.id ?? "uncategorized"}>
            <div className="mb-1.5 flex items-center gap-2 text-[12px]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }}/><span className="min-w-0 flex-1 truncate text-ink" title={item.name}>{item.name}</span><span className="shrink-0 font-medium text-ink">{amount(item.value)}</span><span className="w-10 shrink-0 text-right text-muted">{percent(item.share)}</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full" style={{ width: `${item.share}%`, backgroundColor: item.color }}/></div>
          </div>)}
        </div>
        {expenses.items.length > 4 && <button onClick={() => setShowAll(!showAll)} aria-expanded={showAll} className="mt-4 flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-[12px] font-medium text-muted hover:bg-ink/[.03]">{showAll ? t("Daha az göster") : t("Tüm kategoriler ({0})", [expenses.items.length])}<ChevronDown size={13} className={showAll ? "rotate-180" : ""}/></button>}
      </> : <div className="flex min-h-64 flex-1 flex-col items-center justify-center text-center"><ReceiptText size={29} className="text-muted"/><p className="mt-3 text-sm font-medium text-ink">{t("Bu dönemde gider yok")}</p><p className="mt-1 text-xs leading-5 text-muted">{t("Gider kaydettiğinizde kategori dağılımını burada görebilirsiniz.")}</p></div>}
    </div> : <div aria-label={t("Küçük ROAS görünümü")} className="flex flex-1 flex-col">
      {status !== "ready" ? <DataNotice status={status}/> : roas.configured ? <>
        <div className="mt-5 flex items-start justify-between gap-2"><div><p className="text-[12px] text-muted">{t("Mevcut ROAS")}</p><p className="mt-1.5 text-[32px] font-semibold tracking-tight text-success">{ratio(roas.roas)}</p></div><div className="text-right"><span className={`mt-1 inline-block rounded-lg px-2 py-1 text-[12px] font-medium ${roas.profit !== null && roas.profit >= 0 ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>{roas.profit === null ? t("Hesap eksik") : roas.revenue === 0 ? t("Henüz satış yok") : roas.profit !== null && roas.profit >= 0 ? t("Kâr bölgesi") : t("Zarar bölgesi")}</span><p className="mt-2 text-[12px] text-muted">{t("Kâr marjı")}</p><p className={`mt-1 text-xl font-semibold ${roas.profitMargin !== null && roas.profitMargin < 0 ? "text-danger" : "text-success"}`}>{profitPercent(roas.profitMargin)}</p></div></div>
        <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-lg border border-line bg-surface-muted p-3"><p className="text-[12px] text-muted">{t("Başa baş ROAS")}</p><p className="mt-1.5 text-[17px] font-semibold text-warning">{ratio(roas.breakEven)}</p></div><div className="rounded-lg border border-success/25 bg-success-soft p-3"><p className="text-[12px] text-muted">{t("Ürün kârı")}</p><p className={`mt-1.5 break-words text-[15px] font-semibold ${roas.profit !== null && roas.profit < 0 ? "text-danger" : "text-success"}`}>{roas.profit === null ? "—" : amount(roas.profit)}</p></div></div>
        <RoasGauge result={roas} compact/>
        {!roas.costComplete && <p className="mt-2 text-[12px] leading-5 text-warning">{roas.missingCostOrders > 0 ? t("{0} siparişin alış fiyatı veya ürün bilgisi eksik. ", [roas.missingCostOrders]) : ""}{roas.unmatchedRecords > 0 ? t("{0} gelir kaydı siparişe bağlı değil. ", [roas.unmatchedRecords]) : ""}{t("Maliyet tamamlanana kadar kâr gösterilmez.")}</p>}
        <p className="mt-3 text-[12px] leading-5 text-muted">{t("Sipariş geliri − satılan ürünlerin alış maliyeti − sipariş kargosu − paket − reklam. Kâr marjı, bu kârın sipariş gelirine oranıdır.")}</p>
        {(roas.noAdvertisingCategory || roas.noSalesCategory) && <p className="mt-2 text-[12px] leading-5 text-warning">{t("Hesabı tamamlamak için gelir ve reklam kategorilerini kontrol edin.")}</p>}
      </> : <div className="flex min-h-64 flex-1 flex-col items-center justify-center px-2 text-center"><span className="grid h-12 w-12 place-items-center rounded-xl bg-success-soft text-success"><Target size={24}/></span><h3 className="mt-4 text-sm font-semibold text-ink">{t("ROAS hesabını başlatın")}</h3><p className="mt-2 text-xs leading-6 text-muted">{t("Ürünler ve stok bölümünde alış fiyatlarını girin, bu mağazanın reklam kategorisini seçin.")}</p></div>}
      <button onClick={onOpenRoas} aria-haspopup="dialog" className="mt-4 flex min-h-10 items-center justify-center gap-2 rounded-lg border border-success/25 bg-success-soft px-3 text-xs font-semibold text-success hover:bg-success-soft">{roas.configured ? t("Ayrıntılı ROAS") : t("ROAS ayarlarını aç")}<ArrowUpRight size={14}/></button>
    </div>}
  </section>;
}
