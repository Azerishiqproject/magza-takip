"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ArrowUpRight, Percent, Target } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { reportMoney, type ReportRange } from "@/lib/store-analytics";
import type { StoresProfitabilityReport } from "@/lib/stores-profitability";
import type { Store, StoreFolder } from "@/lib/types";
import { Modal } from "./modal";
import { ReportStoreSelect } from "./report-store-select";

const percent = (value: number | null) => value === null ? "—" : `%${value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ratio = (value: number | null) => value === null ? "—" : `${value.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
const tone = (value: number | null) => value === null ? "text-[#9caab4]" : value < 0 ? "text-[#ff9b92]" : "text-[#7be0bc]";

export function StoresProfitabilityModal({ reports, range, stores, folders, selectedIds, onSelectionChange, onClose, onSelect }: {
  reports: StoresProfitabilityReport[];
  range: ReportRange;
  stores: Store[];
  folders: StoreFolder[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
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
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (event.target instanceof Element && event.target.closest('[role="dialog"]') !== summary.current?.closest('[role="dialog"]')) return;
        event.preventDefault(); onClose();
      }
      if (event.key !== "Tab") return;
      const controls = summary.current?.closest('[role="dialog"]')?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]');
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

  const amount = (value: number | null) => value === null ? "—" : reportMoney(value, report?.currency ?? currency);
  const chosen = stores.filter((store) => selectedIds.includes(store.id));
  const storeCount = chosen.length;
  const costs = report ? [{ label: "Ürün alış maliyeti", value: report.purchaseCost }, { label: "Kargo maliyeti", value: report.shippingCost }, { label: "Paket maliyeti", value: report.packagingCost }] : [];
  return <Modal open size="wide" title="Seçili mağazalar · ROAS ve kârlılık" description={`${range.start.split("-").reverse().join(".")} — ${range.end.split("-").reverse().join(".")} · ${storeCount} seçili mağaza`} onClose={onClose}>
    <div ref={summary} tabIndex={-1} className="outline-none">
      <div className="mb-5 grid items-end gap-3 rounded-xl border border-[#2b3b35] bg-[#101c17] p-4 sm:grid-cols-2">
        <ReportStoreSelect stores={stores} folders={folders} selectedIds={selectedIds} onChange={onSelectionChange} triggerLabel="ROAS mağazaları" fitToField/>
        <p className="text-xs leading-5 text-[#99b2a4]">ROAS ve kârlılık yalnızca seçtiğiniz mağazalardan hesaplanır. Seçimi değiştirdiğinizde tüm toplamlar anında güncellenir.</p>
      </div>
      {range.error ? <p role="alert" className="rounded-xl border border-[#63332f] bg-[#271817] p-4 text-xs text-[#ff887d]">{range.error}</p> : !report ? <div className="rounded-xl border border-dashed border-[#35473e] px-4 py-12 text-center"><Target size={26} className="mx-auto text-[#7aa58e]"/><p className="mt-3 text-sm font-medium text-[#c4d7ca]">Hesaplama için mağaza seçin</p><p className="mt-2 text-xs text-[#91a69a]">Yukarıdaki menüden bir veya birkaç mağaza ekleyebilirsiniz.</p></div> : <>
      {reports.length > 1 && <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-[#99aab3]">Farklı para birimleri ayrı hesaplanır.</p>
        <label className="flex items-center gap-2 text-xs text-[#aab7c0]">Para birimi<select aria-label="Kârlılık para birimi" value={report.currency} onChange={(event) => setCurrency(event.target.value as Store["currency"])} className="input !w-auto !py-2">{reports.map((item) => <option key={item.currency} value={item.currency}>{item.currency} · {item.rows.length} mağaza</option>)}</select></label>
      </div>}
      <div className="rounded-2xl border border-[#315547] bg-gradient-to-br from-[#152d24] to-[#101c1a] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div><p className="flex items-center gap-2 text-sm font-medium text-[#b6d5c6]"><Percent size={16}/>Toplam kârlılık oranı</p><p className={`mt-3 text-4xl font-semibold tracking-tight sm:text-5xl ${tone(report.profitMargin)}`}>{percent(report.profitMargin)}</p><p className="mt-3 text-xs font-medium text-[#b0d5bf]">Satış hacmine göre ağırlıklı kârlılık</p><p className="mt-1 text-xs leading-5 text-[#96b0a2]">Toplam ürün kârı / toplam satış geliri × 100</p></div>
          <div className="sm:text-right"><p className="text-xs text-[#a1b9ad]">Toplam ürün kârı</p><p className={`mt-2 text-2xl font-semibold ${tone(report.profit)}`}>{amount(report.profit)}</p><p className="mt-2 text-xs text-[#96b0a2]">{report.rows.length} mağaza · {report.currency}</p></div>
        </div>
        {report.profitMargin === null && <p className="mt-4 border-t border-[#2a4438] pt-3 text-xs leading-5 text-[#c5baa0]">{report.incompleteStores.length ? "Eksik bilgiler tamamlandığında toplam kâr ve oran hesaplanır." : "Kârlılık oranı için bu dönemde satış geliri bulunmalı."}</p>}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Metric label="Toplam satış geliri" value={amount(report.revenue)}/>
        <Metric label="Toplam reklam harcaması" value={amount(report.adSpend)}/>
        <Metric label="Seçili mağazaların ROAS’ı" value={ratio(report.roas)} hint={report.adSpend === 0 ? "Bu dönemde reklam harcaması yok." : `${report.rows.length} seçili mağazanın satış geliri / reklam harcaması`}/>
      </div>
      <RoasChart report={report}/>
      {report.incompleteStores.length > 0 && <div role="status" className="mt-4 rounded-xl border border-[#665031] bg-[#282116] p-4 text-xs leading-5 text-[#e6c48e]">
        <p className="flex items-center gap-2 font-semibold"><AlertCircle size={15}/>Bilgisi tamamlanması gereken mağazalar</p>
        <ul className="mt-2 space-y-1">{report.incompleteStores.map(({ store, result }) => <li key={store.id}><span className="font-medium">{store.name}:</span> {[result.noSalesCategory && "satış geliri kategorisi seçilmeli", result.noAdvertisingCategory && "reklam kategorisi seçilmeli", !result.costComplete && "ürün/adet veya maliyet bilgileri tamamlanmalı"].filter(Boolean).join("; ")}.</li>)}</ul>
        <p className="mt-2">Eksik maliyetler sıfır sayılmaz; mağazalar toplamdan çıkarılmaz. Mağazayı açarak ROAS ayarlarını ve ürün maliyetlerini tamamlayabilirsiniz.</p>
      </div>}
      <div className="mt-6 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Target size={16} className="text-[#7bd8c7]"/>Mağaza karşılaştırması</h3><span className="text-xs text-[#8c9ca6]">{report.currency}</span></div>
      <div tabIndex={0} role="region" aria-label="Mağazaların ROAS ve kârlılık tablosu" className="mt-3 overflow-x-auto rounded-xl border border-[#2b373d] focus:outline-none focus:ring-2 focus:ring-[#2dd4bf]/40">
        <table className="w-full min-w-[820px] text-left text-xs">
          <caption className="sr-only">Seçili mağazaların satış geliri, satış payı, reklam harcaması, ROAS, ürün kârı, kâr marjı ve toplam kârlılığa katkısı</caption>
          <thead className="bg-[#111b20] text-[#91a4ae]"><tr>{["Mağaza", "Satış geliri", "Satış payı", "Reklam", "ROAS", "Ürün kârı", "Kâr marjı"].map((label, index) => <th key={label} scope="col" className={`px-4 py-3 font-medium ${index ? "text-right" : ""}`}>{label}</th>)}</tr></thead>
          <tbody>{report.rows.map(({ store, result, salesShare, marginContribution }) => <tr key={store.id} className="border-t border-[#26323a]">
            <th scope="row" className="px-4 py-4 font-medium"><button type="button" onClick={() => onSelect(store.id)} aria-label={`${store.name} mağazasını aç`} className="flex items-center gap-2 text-[#cadbd6] hover:text-[#7be0bc]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: store.color }}/><span className="max-w-40 break-words text-left">{store.name}</span><ArrowUpRight size={12} className="shrink-0"/></button><p className="mt-1.5 pl-4 text-[10px] font-normal text-[#8c9ca6]">{result.noSalesCategory || result.noAdvertisingCategory ? "Kategori ayarı eksik" : !result.costComplete ? "Maliyet bilgisi eksik" : result.revenue === 0 ? "Bu dönemde satış yok" : store.status === "paused" ? "Duraklatıldı" : "Aktif"}</p></th>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noSalesCategory ? null : result.revenue)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right text-[#a6cabc]">{percent(salesShare)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noAdvertisingCategory ? null : result.adSpend)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right text-[#8cddd1]">{ratio(result.noSalesCategory || result.noAdvertisingCategory ? null : result.roas)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profit)}`}>{amount(result.noSalesCategory ? null : result.profit)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profitMargin)}`}>{percent(result.noSalesCategory ? null : result.profitMargin)}{marginContribution !== null && <p className="mt-1 text-[10px] font-normal text-[#93a99f]">Toplama etkisi: {marginContribution > 0 ? "+" : ""}{marginContribution.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} puan</p>}</td>
          </tr>)}</tbody>
          <tfoot className="border-t border-[#3a5149] bg-[#13221d] font-semibold"><tr><th scope="row" className="px-4 py-4">Toplam</th>{[amount(report.revenue), percent(report.revenue !== null && report.revenue > 0 ? 100 : null), amount(report.adSpend), ratio(report.roas), amount(report.profit), percent(report.profitMargin)].map((value, index) => <td key={index} className={`whitespace-nowrap px-4 py-4 text-right ${index >= 4 ? tone(report.profit) : "text-[#c5dfd3]"}`}>{value}</td>)}</tr></tfoot>
        </table>
      </div>
      <dl className="mt-4 grid gap-3 rounded-xl bg-[#111a1e] p-4 text-xs sm:grid-cols-3">{costs.map(({ label, value }) => <div key={label}><dt className="text-[#91a4ae]">{label}</dt><dd className="mt-2 font-semibold text-[#c5d7d1]">{amount(value)}</dd></div>)}</dl>
      <div className="mt-4 rounded-xl border border-[#2c4036] bg-[#101c16] p-4 text-xs leading-6 text-[#a4bcae]"><p className="font-medium text-[#c7dfd0]">Satış payı toplam kârlılığı nasıl etkiler?</p><p className="mt-1">9.000 satışta %10 kâr ve 1.000 satışta %50 kâr: toplam satış 10.000, toplam kâr 1.400, toplam kârlılık %14 olur. Büyük satış hacmine sahip mağazanın etkisi daha fazladır.</p><p className="mt-1 text-[11px]">Tablodaki katkı puanı = mağaza kârı / toplam satış geliri × 100. Katkı puanlarının toplamı, üstteki kârlılık oranıdır. Satışı olmayan mağazanın reklam zararı da hesaba katılır.</p></div>
      <p className="mt-4 text-[11px] leading-5 text-[#8c9ea6]">Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam. Diğer işletme giderleri bu hesaba dahil değildir. Mağazaların kayıtlı ROAS ayarları kullanılır. Para birimleri ayrı gösterilir. Kategori ve sipariş durumu filtreleri bu hesaba uygulanmaz.</p>
      </>}
    </div>
  </Modal>;
}

function RoasChart({ report }: { report: StoresProfitabilityReport }) {
  const gradientId = useId();
  const configured = report.revenue !== null && report.adSpend !== null;
  const hasRecords = report.timeline.some((point) => (point.revenue ?? 0) > 0 || (point.adSpend ?? 0) > 0);
  return <section aria-label="Seçili tarih aralığının ROAS grafiği" className="mt-4 rounded-xl border border-[#29383e] bg-[#0e171c] p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-[#cee4dc]">ROAS değişimi</h3><span className="text-xs text-[#91a6af]">{report.granularity === "year" ? "Yıllık" : report.granularity === "month" ? "Aylık" : "Günlük"} · {report.currency}</span></div>
    <p className="mt-2 text-xs leading-5 text-[#91a6af]">Detaylar için noktaların üzerine gelin veya grafiğe dokunun. Her dönemin ROAS’ı, seçili mağazaların toplam satış geliri / toplam reklam harcamasıdır.</p>
    {!configured || !hasRecords ? <p role="status" className="grid min-h-48 place-items-center text-center text-xs text-[#a4b7bf]">{!configured ? "Grafik için seçili mağazaların satış ve reklam kategorilerini tamamlayın." : "Seçili tarih aralığında satış veya reklam kaydı bulunmuyor."}</p> : <>
      <div className="mt-4 h-64 min-w-0" data-testid="stores-roas-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={report.timeline} margin={{ top: 12, right: 14, left: 0, bottom: 4 }} accessibilityLayer>
            <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#79dfc3" stopOpacity={0.4}/><stop offset="100%" stopColor="#79dfc3" stopOpacity={0.04}/></linearGradient></defs>
            <CartesianGrid stroke="#26343c" strokeDasharray="3 5" vertical={false}/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={32} tick={{ fill: "#91a6af", fontSize: 11 }}/>
            <YAxis width={48} domain={[0, "auto"]} axisLine={false} tickLine={false} tick={{ fill: "#91a6af", fontSize: 11 }} tickFormatter={(value: number) => `${value.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}x`}/>
            <Tooltip content={<RoasTooltip currency={report.currency}/>} filterNull={false} cursor={{ stroke: "#53786b", strokeDasharray: "4 4" }}/>
            <Area type="linear" dataKey="roas" name="ROAS" stroke="#79dfc3" strokeWidth={2.5} fill={`url(#${gradientId})`} fillOpacity={1} baseValue={0} dot={{ r: 3, fill: "#79dfc3", stroke: "#0e171c", strokeWidth: 1.5 }} activeDot={{ r: 6, stroke: "#d9fff1", strokeWidth: 2 }} connectNulls isAnimationActive={false}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-[#91a6af]">Çizgi, ROAS hesaplanan dönemleri birleştirir. Reklam harcaması olmayan dönemlerin detayında ROAS “—” olarak gösterilir.</p>
    </>}
  </section>;
}

function RoasTooltip({ active, payload, currency }: { active?: boolean; payload?: readonly { payload?: StoresProfitabilityReport["timeline"][number] }[]; currency: Store["currency"] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return <div className="min-w-48 rounded-xl border border-[#365348] bg-[#111f1b] p-3 text-xs shadow-xl">
    <p className="font-semibold text-[#d3e8df]">{point.label}</p>
    <dl className="mt-3 space-y-2">
      <div className="flex justify-between gap-5"><dt className="text-[#a2b9ad]">ROAS</dt><dd className="font-semibold text-[#79dfc3]">{ratio(point.roas)}</dd></div>
      <div className="flex justify-between gap-5"><dt className="text-[#a2b9ad]">Satış geliri</dt><dd className="text-[#d3e8df]">{point.revenue === null ? "—" : reportMoney(point.revenue, currency)}</dd></div>
      <div className="flex justify-between gap-5"><dt className="text-[#a2b9ad]">Reklam harcaması</dt><dd className="text-[#d3e8df]">{point.adSpend === null ? "—" : reportMoney(point.adSpend, currency)}</dd></div>
    </dl>
    {point.adSpend === 0 && <p className="mt-3 text-[11px] text-[#a2b9ad]">Bu dönemde reklam harcaması yok.</p>}
  </div>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-xl border border-[#29383e] bg-[#111a1f] p-4"><p className="text-xs text-[#9bafb7]">{label}</p><p className="mt-2 text-xl font-semibold text-[#cee4dc]">{value}</p>{hint && <p className="mt-2 text-[11px] leading-5 text-[#8c9ea6]">{hint}</p>}</div>;
}
