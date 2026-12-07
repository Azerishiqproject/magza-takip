"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUpRight, Percent, Target } from "lucide-react";
import { reportMoney, type ReportRange } from "@/lib/store-analytics";
import type { StoresProfitabilityReport } from "@/lib/stores-profitability";
import type { Store } from "@/lib/types";
import { Modal } from "./modal";

const percent = (value: number | null) => value === null ? "—" : `%${value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ratio = (value: number | null) => value === null ? "—" : `${value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
const tone = (value: number | null) => value === null ? "text-[#9caab4]" : value < 0 ? "text-[#ff9b92]" : "text-[#7be0bc]";

export function StoresProfitabilityModal({ reports, range, onClose, onSelect }: {
  reports: StoresProfitabilityReport[];
  range: ReportRange;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const [currency, setCurrency] = useState<Store["currency"]>(reports[0]?.currency ?? "AZN");
  const summary = useRef<HTMLDivElement>(null);
  const report = reports.find((item) => item.currency === currency) ?? reports[0];

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    summary.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key !== "Tab") return;
      const controls = summary.current?.closest('[role="dialog"]')?.querySelectorAll<HTMLElement>('button:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]');
      const first = controls?.[0], last = controls?.[controls.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === summary.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === summary.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [onClose]);

  if (!report) return null;
  const amount = (value: number | null) => value === null ? "—" : reportMoney(value, report.currency);
  const storeCount = reports.reduce((total, item) => total + item.rows.length, 0);
  const costs = [{ label: "Ürün alış maliyeti", value: report.purchaseCost }, { label: "Kargo maliyeti", value: report.shippingCost }, { label: "Paket maliyeti", value: report.packagingCost }];
  return <Modal open size="wide" title="Seçili mağazalar · ROAS ve kârlılık" description={`${range.start.split("-").reverse().join(".")} — ${range.end.split("-").reverse().join(".")} · ${storeCount} seçili mağaza`} onClose={onClose}>
    <div ref={summary} tabIndex={-1} className="outline-none">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-lg text-xs leading-5 text-[#99aab3]">Seçili mağazalar ve dönem kullanılır. Her mağazanın satış ve reklam kategorileri kendi ROAS ayarlarından alınır.</p>
        {reports.length > 1 && <label className="flex items-center gap-2 text-xs text-[#aab7c0]">Para birimi<select aria-label="Kârlılık para birimi" value={report.currency} onChange={(event) => setCurrency(event.target.value as Store["currency"])} className="input !w-auto !py-2">{reports.map((item) => <option key={item.currency} value={item.currency}>{item.currency} · {item.rows.length} mağaza</option>)}</select></label>}
      </div>
      <div className="rounded-2xl border border-[#315547] bg-gradient-to-br from-[#152d24] to-[#101c1a] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div><p className="flex items-center gap-2 text-sm font-medium text-[#b6d5c6]"><Percent size={16}/>Toplam kârlılık oranı</p><p className={`mt-3 text-4xl font-semibold tracking-tight sm:text-5xl ${tone(report.profitMargin)}`}>{percent(report.profitMargin)}</p><p className="mt-3 text-xs leading-5 text-[#96b0a2]">Toplam ürün kârı / toplam satış geliri × 100</p></div>
          <div className="sm:text-right"><p className="text-xs text-[#a1b9ad]">Toplam ürün kârı</p><p className={`mt-2 text-2xl font-semibold ${tone(report.profit)}`}>{amount(report.profit)}</p><p className="mt-2 text-xs text-[#96b0a2]">{report.rows.length} mağaza · {report.currency}</p></div>
        </div>
        {report.profitMargin === null && <p className="mt-4 border-t border-[#2a4438] pt-3 text-xs leading-5 text-[#c5baa0]">{report.incompleteStores.length ? "Eksik bilgiler tamamlandığında toplam kâr ve oran hesaplanır." : "Kârlılık oranı için bu dönemde satış geliri bulunmalı."}</p>}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Metric label="Toplam satış geliri" value={amount(report.revenue)}/>
        <Metric label="Toplam reklam harcaması" value={amount(report.adSpend)}/>
        <Metric label="Toplam ROAS" value={ratio(report.roas)} hint={report.adSpend === 0 ? "Bu dönemde reklam harcaması yok." : "Toplam satış geliri / toplam reklam harcaması"}/>
      </div>
      {report.incompleteStores.length > 0 && <div role="status" className="mt-4 rounded-xl border border-[#665031] bg-[#282116] p-4 text-xs leading-5 text-[#e6c48e]">
        <p className="flex items-center gap-2 font-semibold"><AlertCircle size={15}/>Bilgisi tamamlanması gereken mağazalar</p>
        <ul className="mt-2 space-y-1">{report.incompleteStores.map(({ store, result }) => <li key={store.id}><span className="font-medium">{store.name}:</span> {[result.noSalesCategory && "satış geliri kategorisi seçilmeli", result.noAdvertisingCategory && "reklam kategorisi seçilmeli", !result.costComplete && "ürün/adet veya maliyet bilgileri tamamlanmalı"].filter(Boolean).join("; ")}.</li>)}</ul>
        <p className="mt-2">Eksik maliyetler sıfır sayılmaz; mağazalar toplamdan çıkarılmaz. Mağazayı açarak ROAS ayarlarını ve ürün maliyetlerini tamamlayabilirsiniz.</p>
      </div>}
      <div className="mt-6 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Target size={16} className="text-[#7bd8c7]"/>Mağaza karşılaştırması</h3><span className="text-xs text-[#8c9ca6]">{report.currency}</span></div>
      <div tabIndex={0} role="region" aria-label="Mağazaların ROAS ve kârlılık tablosu" className="mt-3 overflow-x-auto rounded-xl border border-[#2b373d] focus:outline-none focus:ring-2 focus:ring-[#2dd4bf]/40">
        <table className="w-full min-w-[740px] text-left text-xs">
          <caption className="sr-only">Seçili mağazaların satış geliri, reklam harcaması, ROAS, ürün kârı ve kâr marjı</caption>
          <thead className="bg-[#111b20] text-[#91a4ae]"><tr>{["Mağaza", "Satış geliri", "Reklam", "ROAS", "Ürün kârı", "Kâr marjı"].map((label, index) => <th key={label} scope="col" className={`px-4 py-3 font-medium ${index ? "text-right" : ""}`}>{label}</th>)}</tr></thead>
          <tbody>{report.rows.map(({ store, result }) => <tr key={store.id} className="border-t border-[#26323a]">
            <th scope="row" className="px-4 py-4 font-medium"><button type="button" onClick={() => onSelect(store.id)} aria-label={`${store.name} mağazasını aç`} className="flex items-center gap-2 text-[#cadbd6] hover:text-[#7be0bc]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: store.color }}/><span className="max-w-40 break-words text-left">{store.name}</span><ArrowUpRight size={12} className="shrink-0"/></button><p className="mt-1.5 pl-4 text-[10px] font-normal text-[#8c9ca6]">{result.noSalesCategory || result.noAdvertisingCategory ? "Kategori ayarı eksik" : !result.costComplete ? "Maliyet bilgisi eksik" : result.revenue === 0 ? "Bu dönemde satış yok" : store.status === "paused" ? "Duraklatıldı" : "Aktif"}</p></th>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noSalesCategory ? null : result.revenue)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noAdvertisingCategory ? null : result.adSpend)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right text-[#8cddd1]">{ratio(result.noSalesCategory || result.noAdvertisingCategory ? null : result.roas)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profit)}`}>{amount(result.noSalesCategory ? null : result.profit)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profitMargin)}`}>{percent(result.noSalesCategory ? null : result.profitMargin)}</td>
          </tr>)}</tbody>
          <tfoot className="border-t border-[#3a5149] bg-[#13221d] font-semibold"><tr><th scope="row" className="px-4 py-4">Toplam</th>{[amount(report.revenue), amount(report.adSpend), ratio(report.roas), amount(report.profit), percent(report.profitMargin)].map((value, index) => <td key={index} className={`whitespace-nowrap px-4 py-4 text-right ${index >= 3 ? tone(report.profit) : "text-[#c5dfd3]"}`}>{value}</td>)}</tr></tfoot>
        </table>
      </div>
      <dl className="mt-4 grid gap-3 rounded-xl bg-[#111a1e] p-4 text-xs sm:grid-cols-3">{costs.map(({ label, value }) => <div key={label}><dt className="text-[#91a4ae]">{label}</dt><dd className="mt-2 font-semibold text-[#c5d7d1]">{amount(value)}</dd></div>)}</dl>
      <p className="mt-4 text-[11px] leading-5 text-[#8c9ea6]">Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam. Diğer işletme giderleri bu hesaba dahil değildir. Toplam oranlar tutarlardan hesaplanır; mağaza yüzdelerinin ortalaması alınmaz. Para birimleri ayrı gösterilir. Kategori ve sipariş durumu filtreleri bu hesaba uygulanmaz.</p>
    </div>
  </Modal>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-xl border border-[#29383e] bg-[#111a1f] p-4"><p className="text-xs text-[#9bafb7]">{label}</p><p className="mt-2 text-xl font-semibold text-[#cee4dc]">{value}</p>{hint && <p className="mt-2 text-[11px] leading-5 text-[#8c9ea6]">{hint}</p>}</div>;
}
