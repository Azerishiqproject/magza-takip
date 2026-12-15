"use client";

import { useI18n } from "./language-provider";
import { formatPercentage, formatReportDate } from "@/lib/language-format";
import { getIntlLocale } from "@/lib/i18n";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ArrowUpRight, Percent, Target } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type ReportRange } from "@/lib/store-analytics";
import type { StoresProfitabilityReport } from "@/lib/stores-profitability";
import type { Store, StoreFolder } from "@/lib/types";
import { Modal } from "./modal";
import { ReportStoreSelect } from "./report-store-select";

const percent = formatPercentage;
const ratio = (value: number | null) => value === null ? "—" : `${value.toLocaleString(getIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;
const tone = (value: number | null) => value === null ? "text-muted" : value < 0 ? "text-danger" : "text-success";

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
  const { t, reportMoney } = useI18n();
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
  const costs = report ? [{ label: t("Ürün alış maliyeti"), value: report.purchaseCost }, { label: t("Kargo maliyeti"), value: report.shippingCost }, { label: t("Paket maliyeti"), value: report.packagingCost }] : [];
  return <Modal open size="wide" title={t("Seçili mağazalar · ROAS ve kârlılık")} description={t("{0} — {1} · {2} seçili mağaza", [range.start.split("-").reverse().join("."), range.end.split("-").reverse().join("."), storeCount])} onClose={onClose}>
    <div ref={summary} tabIndex={-1} className="outline-none">
      <div className="mb-5 grid items-end gap-3 rounded-lg border border-line bg-success-soft p-4 sm:grid-cols-2">
        <ReportStoreSelect stores={stores} folders={folders} selectedIds={selectedIds} onChange={onSelectionChange} triggerLabel={t("ROAS mağazaları")} fitToField/>
        <p className="text-xs leading-5 text-muted">{t("ROAS ve kârlılık yalnızca seçtiğiniz mağazalardan hesaplanır. Seçimi değiştirdiğinizde tüm toplamlar anında güncellenir.")}</p>
      </div>
      {range.error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-xs text-danger">{t(range.error)}</p> : !report ? <div className="rounded-lg border border-dashed border-line px-4 py-12 text-center"><Target size={26} className="mx-auto text-muted"/><p className="mt-3 text-sm font-medium text-ink">{t("Hesaplama için mağaza seçin")}</p><p className="mt-2 text-xs text-muted">{t("Yukarıdaki menüden bir veya birkaç mağaza ekleyebilirsiniz.")}</p></div> : <>
      {reports.length > 1 && <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-muted">{t("Farklı para birimleri ayrı hesaplanır.")}</p>
        <label className="flex items-center gap-2 text-xs text-muted">{t("Para birimi")}<select aria-label={t("Kârlılık para birimi")} value={report.currency} onChange={(event) => setCurrency(event.target.value as Store["currency"])} className="input !w-auto !py-2">{reports.map((item) => <option key={item.currency} value={item.currency}>{item.currency} · {item.rows.length} {t(" mağaza")}</option>)}</select></label>
      </div>}
      <div className="rounded-xl border border-success/25 bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div><p className="flex items-center gap-2 text-sm font-medium text-ink"><Percent size={16}/>{t("Toplam kârlılık oranı")}</p><p className={`mt-3 text-4xl font-semibold tracking-tight sm:text-5xl ${tone(report.profitMargin)}`}>{percent(report.profitMargin)}</p><p className="mt-3 text-xs font-medium text-ink">{t("Satış hacmine göre ağırlıklı kârlılık")}</p><p className="mt-1 text-xs leading-5 text-muted">{t("Toplam ürün kârı / toplam satış geliri × 100")}</p></div>
          <div className="sm:text-right"><p className="text-xs text-muted">{t("Toplam ürün kârı")}</p><p className={`mt-2 text-2xl font-semibold ${tone(report.profit)}`}>{amount(report.profit)}</p><p className="mt-2 text-xs text-muted">{report.rows.length} {t(" mağaza · ")}{report.currency}</p></div>
        </div>
        {report.profitMargin === null && <p className="mt-4 border-t border-success/25 pt-3 text-xs leading-5 text-muted">{report.incompleteStores.length ? t("Eksik bilgiler tamamlandığında toplam kâr ve oran hesaplanır.") : t("Kârlılık oranı için bu dönemde satış geliri bulunmalı.")}</p>}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Metric label={t("Toplam satış geliri")} value={amount(report.revenue)}/>
        <Metric label={t("Toplam reklam harcaması")} value={amount(report.adSpend)}/>
        <Metric label={t("Seçili mağazaların ROAS’ı")} value={ratio(report.roas)} hint={report.adSpend === 0 ? t("Bu dönemde reklam harcaması yok.") : t("{0} seçili mağazanın satış geliri / reklam harcaması", [report.rows.length])}/>
      </div>
      <RoasChart report={report}/>
      {report.incompleteStores.length > 0 && <div role="status" className="mt-4 rounded-lg border border-warning/30 bg-warning-soft p-4 text-xs leading-5 text-warning">
        <p className="flex items-center gap-2 font-semibold"><AlertCircle size={15}/>{t("Bilgisi tamamlanması gereken mağazalar")}</p>
        <ul className="mt-2 space-y-1">{report.incompleteStores.map(({ store, result }) => <li key={store.id}><span className="font-medium">{store.name}:</span> {[result.noSalesCategory && t("satış geliri kategorisi seçilmeli"), result.noAdvertisingCategory && t("reklam kategorisi seçilmeli"), !result.costComplete && t("ürün/adet veya maliyet bilgileri tamamlanmalı")].filter(Boolean).join("; ")}.</li>)}</ul>
        <p className="mt-2">{t("Eksik maliyetler sıfır sayılmaz; mağazalar toplamdan çıkarılmaz. Mağazayı açarak ROAS ayarlarını ve ürün maliyetlerini tamamlayabilirsiniz.")}</p>
      </div>}
      <div className="mt-6 flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Target size={16} className="text-success"/>{t("Mağaza karşılaştırması")}</h3><span className="text-xs text-muted">{report.currency}</span></div>
      <div tabIndex={0} role="region" aria-label={t("Mağazaların ROAS ve kârlılık tablosu")} className="mt-3 overflow-x-auto rounded-lg border border-line focus:outline-none focus:ring-2 focus:ring-accent/40">
        <table className="w-full min-w-[820px] text-left text-xs">
          <caption className="sr-only">{t("Seçili mağazaların satış geliri, satış payı, reklam harcaması, ROAS, ürün kârı, kâr marjı ve toplam kârlılığa katkısı")}</caption>
          <thead className="bg-surface text-muted"><tr>{[t("Mağaza"), t("Satış geliri"), t("Satış payı"), t("Reklam"), "ROAS", t("Ürün kârı"), t("Kâr marjı")].map((label, index) => <th key={label} scope="col" className={`px-4 py-3 font-medium ${index ? "text-right" : ""}`}>{label}</th>)}</tr></thead>
          <tbody>{report.rows.map(({ store, result, salesShare, marginContribution }) => <tr key={store.id} className="border-t border-line">
            <th scope="row" className="px-4 py-4 font-medium"><button type="button" onClick={() => onSelect(store.id)} aria-label={t("{0} mağazasını aç", [store.name])} className="flex items-center gap-2 text-ink hover:text-success"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: store.color }}/><span className="max-w-40 break-words text-left">{store.name}</span><ArrowUpRight size={12} className="shrink-0"/></button><p className="mt-1.5 pl-4 text-[12px] font-normal text-muted">{result.noSalesCategory || result.noAdvertisingCategory ? t("Kategori ayarı eksik") : !result.costComplete ? t("Maliyet bilgisi eksik") : result.revenue === 0 ? t("Bu dönemde satış yok") : store.status === "paused" ? t("Duraklatıldı") : t("Aktif")}</p></th>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noSalesCategory ? null : result.revenue)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right text-muted">{percent(salesShare)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right">{amount(result.noAdvertisingCategory ? null : result.adSpend)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-right text-success">{ratio(result.noSalesCategory || result.noAdvertisingCategory ? null : result.roas)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profit)}`}>{amount(result.noSalesCategory ? null : result.profit)}</td>
            <td className={`whitespace-nowrap px-4 py-4 text-right font-semibold ${tone(result.noSalesCategory ? null : result.profitMargin)}`}>{percent(result.noSalesCategory ? null : result.profitMargin)}{marginContribution !== null && <p className="mt-1 text-[12px] font-normal text-muted">{t("Toplama etkisi:")} {marginContribution > 0 ? "+" : ""}{marginContribution.toLocaleString(getIntlLocale(), { maximumFractionDigits: 2 })} {t("puan")}</p>}</td>
          </tr>)}</tbody>
          <tfoot className="border-t border-line-strong bg-success-soft font-semibold"><tr><th scope="row" className="px-4 py-4">{t("Toplam")}</th>{[amount(report.revenue), percent(report.revenue !== null && report.revenue > 0 ? 100 : null), amount(report.adSpend), ratio(report.roas), amount(report.profit), percent(report.profitMargin)].map((value, index) => <td key={index} className={`whitespace-nowrap px-4 py-4 text-right ${index >= 4 ? tone(report.profit) : "text-ink"}`}>{value}</td>)}</tr></tfoot>
        </table>
      </div>
      <dl className="mt-4 grid gap-3 rounded-lg bg-surface-muted p-4 text-xs sm:grid-cols-3">{costs.map(({ label, value }) => <div key={label}><dt className="text-muted">{label}</dt><dd className="mt-2 font-semibold text-ink">{amount(value)}</dd></div>)}</dl>
      <div className="mt-4 rounded-lg border border-success/25 bg-success-soft p-4 text-xs leading-6 text-muted"><p className="font-medium text-ink">{t("Satış payı toplam kârlılığı nasıl etkiler?")}</p><p className="mt-1">{t("9.000 satışta %10 kâr ve 1.000 satışta %50 kâr: toplam satış 10.000, toplam kâr 1.400, toplam kârlılık %14 olur. Büyük satış hacmine sahip mağazanın etkisi daha fazladır.")}</p><p className="mt-1 text-[12px]">{t("Tablodaki katkı puanı = mağaza kârı / toplam satış geliri × 100. Katkı puanlarının toplamı, üstteki kârlılık oranıdır. Satışı olmayan mağazanın reklam zararı da hesaba katılır.")}</p></div>
      <p className="mt-4 text-[12px] leading-5 text-muted">{t("Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam. Diğer işletme giderleri bu hesaba dahil değildir. Mağazaların kayıtlı ROAS ayarları kullanılır. Para birimleri ayrı gösterilir. Kategori ve sipariş durumu filtreleri bu hesaba uygulanmaz.")}</p>
      </>}
    </div>
  </Modal>;
}

function RoasChart({ report }: { report: StoresProfitabilityReport }) {
  const { t } = useI18n();
  const gradientId = useId();
  const configured = report.revenue !== null && report.adSpend !== null;
  const hasRecords = report.timeline.some((point) => (point.revenue ?? 0) > 0 || (point.adSpend ?? 0) > 0);
  return <section aria-label={t("Seçili tarih aralığının ROAS grafiği")} className="mt-4 rounded-lg border border-line bg-surface-muted p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-ink">{t("ROAS değişimi")}</h3><span className="text-xs text-muted">{report.granularity === "year" ? t("Yıllık") : report.granularity === "month" ? t("Aylık") : t("Günlük")} · {report.currency}</span></div>
    <p className="mt-2 text-xs leading-5 text-muted">{t("Detaylar için noktaların üzerine gelin veya grafiğe dokunun. Her dönemin ROAS’ı, seçili mağazaların toplam satış geliri / toplam reklam harcamasıdır.")}</p>
    {!configured || !hasRecords ? <p role="status" className="grid min-h-48 place-items-center text-center text-xs text-muted">{!configured ? t("Grafik için seçili mağazaların satış ve reklam kategorilerini tamamlayın.") : t("Seçili tarih aralığında satış veya reklam kaydı bulunmuyor.")}</p> : <>
      <div className="mt-4 h-64 min-w-0" data-testid="stores-roas-chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={report.timeline.map((point) => ({ ...point, label: formatReportDate(point.id, report.granularity, true) }))} margin={{ top: 12, right: 14, left: 0, bottom: 4 }} accessibilityLayer>
            <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--success)" stopOpacity={0.4}/><stop offset="100%" stopColor="var(--success)" stopOpacity={0.04}/></linearGradient></defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={32} tick={{ fill: "var(--muted)", fontSize: 11 }}/>
            <YAxis width={48} domain={[0, "auto"]} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value: number) => `${value.toLocaleString(getIntlLocale(), { maximumFractionDigits: 1 })}x`}/>
            <Tooltip content={<RoasTooltip currency={report.currency}/>} filterNull={false} cursor={{ stroke: "var(--muted)", strokeDasharray: "4 4" }}/>
            <Area type="linear" dataKey="roas" name="ROAS" stroke="var(--success)" strokeWidth={2.5} fill={`url(#${gradientId})`} fillOpacity={1} baseValue={0} dot={{ r: 3, fill: "var(--success)", stroke: "var(--panel)", strokeWidth: 1.5 }} activeDot={{ r: 6, stroke: "var(--success)", strokeWidth: 2 }} connectNulls isAnimationActive={false}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] leading-5 text-muted">{t("Çizgi, ROAS hesaplanan dönemleri birleştirir. Reklam harcaması olmayan dönemlerin detayında ROAS “—” olarak gösterilir.")}</p>
    </>}
  </section>;
}

function RoasTooltip({ active, payload, currency }: { active?: boolean; payload?: readonly { payload?: StoresProfitabilityReport["timeline"][number] }[]; currency: Store["currency"] }) {
  const { t, reportMoney } = useI18n();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return <div className="min-w-48 rounded-lg border border-success/25 bg-success-soft p-3 text-xs shadow-xl">
    <p className="font-semibold text-ink">{point.label}</p>
    <dl className="mt-3 space-y-2">
      <div className="flex justify-between gap-5"><dt className="text-muted">ROAS</dt><dd className="font-semibold text-success">{ratio(point.roas)}</dd></div>
      <div className="flex justify-between gap-5"><dt className="text-muted">{t("Satış geliri")}</dt><dd className="text-ink">{point.revenue === null ? "—" : reportMoney(point.revenue, currency)}</dd></div>
      <div className="flex justify-between gap-5"><dt className="text-muted">{t("Reklam harcaması")}</dt><dd className="text-ink">{point.adSpend === null ? "—" : reportMoney(point.adSpend, currency)}</dd></div>
    </dl>
    {point.adSpend === 0 && <p className="mt-3 text-[12px] text-muted">{t("Bu dönemde reklam harcaması yok.")}</p>}
  </div>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-lg border border-line bg-surface-muted p-4"><p className="text-xs text-muted">{label}</p><p className="mt-2 text-xl font-semibold text-ink">{value}</p>{hint && <p className="mt-2 text-[12px] leading-5 text-muted">{hint}</p>}</div>;
}
