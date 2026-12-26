"use client";

import { getIntlLocale } from "@/lib/i18n";
import { formatReportDate } from "@/lib/language-format";
import { useI18n } from "./language-provider";

import { useCallback, useId, useMemo, useState } from "react";
import { format, subDays } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SlidersHorizontal, Store as StoreIcon, Target } from "lucide-react";
import { linkedOrders, useFinanceRows } from "@/hooks/use-finance-rows";
import { DataNotice } from "./pagination";
import { PeriodNavigation, usePeriod } from "./period-navigation";
import { OFFICE, buildSalesReport, buildStoreReports, getReportRange, matchesSalesStatus, orderCreatedDate, reportCategoryOptions, scopedReportStores, type CurrencyReport, type ReportMetric, type ReportPeriod, type ReportView, type SalesStatus, type StatusScope } from "@/lib/store-analytics";
import type { Category, Order, Product, Store, StoreFolder, Transaction, TransactionType } from "@/lib/types";
import { buildStoresProfitability } from "@/lib/stores-profitability";
import { ReportStoreSelect } from "./report-store-select";
import { ReportDetails } from "./report-details";
import { StoreSalesReport } from "./store-sales-report";
import { Field } from "./modal";
import { StoreFlowDetailModal } from "./store-flow-detail-modal";
import { StoresProfitSummary } from "./stores-profit-summary";
import { StoresProfitabilityModal } from "./stores-profitability-modal";

const METRICS: { id: ReportMetric; label: string }[] = [{ id: "flow", label: "Gelir ve gider akışı" }, { id: "roasProfit", label: "ROAS kazancı" }, { id: "all", label: "Finans özeti" }, { id: "sales", label: "Satış adedi" }, { id: "income", label: "Gelir" }, { id: "expense", label: "Gider" }, { id: "profit", label: "Kâr / zarar" }];
const VIEWS: { id: ReportView; label: string }[] = [{ id: "time", label: "Zaman" }, { id: "stores", label: "Mağazalar" }, { id: "folders", label: "Klasörler" }, { id: "categories", label: "Kategoriler" }];
const SERIES = [{ key: "income", label: "Gelir", color: "var(--success)" }, { key: "expense", label: "Gider", color: "var(--danger)" }, { key: "profit", label: "Kâr / zarar", color: "var(--info)" }] as const;

export function StoresAnalytics({ stores, folders, categories, transactions: localTransactions, orders: localOrders, products, onSelect, visible = true }: { visible?: boolean; orders: Order[]; products: Product[]; stores: Store[]; folders: StoreFolder[]; categories: Category[]; transactions: Transaction[]; onSelect: (id: string) => void }) {
  const { t, reportMoney } = useI18n();
  const [status, setStatus] = useState<StatusScope>("all");
  const [included, setIncluded] = useState<string[] | null>(null);
  const [officeChoice, setOfficeChoice] = useState<boolean | null>(null);
  const navigation = usePeriod<ReportPeriod>("month");
  const { period, setPeriod, offset } = navigation;
  const [customStart, setCustomStart] = useState(() => format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [customEnd, setCustomEnd] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [currency, setCurrency] = useState<Store["currency"]>(stores[0]?.currency ?? "AZN");
  const [categoryFilter, setCategory] = useState("all");
  const [metric, setMetric] = useState<ReportMetric>("flow");
  const [view, setView] = useState<ReportView>("time");
  const [salesStatus, setSalesStatus] = useState<SalesStatus>("valid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [profitabilityOpen, setProfitabilityOpen] = useState(false);
  const closeProfitability = useCallback(() => setProfitabilityOpen(false), []);
  const filtersId = useId();
  const isSales = metric === "sales";
  const isRoas = metric === "roasProfit";
  const showProfitability = profitabilityOpen || isRoas;
  const scoped = useMemo(() => scopedReportStores(stores, folders, "all", status), [stores, folders, status]);
  const selected = useMemo(() => scoped.filter((store) => included === null || included.includes(store.id)), [scoped, included]);
  // Keep the original defaults until the user explicitly includes or excludes shared expenses.
  const canIncludeOffice = selected.some(store => store.currency === OFFICE.currency);
  const includeOffice = canIncludeOffice && (officeChoice ?? (status === "all" && included === null));
  const officeLabel = includeOffice ? t(OFFICE.name) : undefined;
  const bounds = getReportRange(period, customStart, customEnd, [], new Date(), offset);
  const windowDates = period === "all" ? {} : { start: bounds.start, end: bounds.end };
  const load = visible && !!selected.length && !bounds.error;
  const reportIds = selected.map(store => store.id).sort();
  // Broad reports share a single date window across store and office toggles.
  // The report builders apply the exact selection before computing totals.
  const broad = selected.length > 1 && selected.length >= stores.length / 2;
  const ledger = useFinanceRows<Transaction>(load && (!isSales || showProfitability) ? {
    source: "transactions", ...windowDates,
    storeIds: broad ? undefined
      : [...reportIds, ...(includeOffice && !isRoas ? [OFFICE.id] : [])],
  } : null, localTransactions);
  const transactions = ledger.rows;
  const sales = useFinanceRows<Order>(load && isSales ? {
    source: "orders", ...windowDates, storeIds: broad ? undefined : reportIds,
  } : null, localOrders);
  const selectedIds = useMemo(() => new Set(selected.map((store) => store.id)), [selected]);
  const receipts = useFinanceRows<Order>(load && showProfitability && ledger.status === "ready"
    ? linkedOrders(transactions.filter(row => selectedIds.has(row.storeId) &&
      (period === "all" || (row.date >= bounds.start && row.date <= bounds.end)))) : null, localOrders);
  const orders = sales.rows;
  const statusOfData = [ledger.status, sales.status, receipts.status].find(item => item !== "ready") ?? "ready";
  const categoryOptions = useMemo(() => reportCategoryOptions(includeOffice ? [...stores, OFFICE] : stores, categories, transactions), [stores, categories, transactions, includeOffice]);
  // A previously selected office-only category should not leave an empty report when unchecking office.
  const officeCategories = useMemo(() => reportCategoryOptions([OFFICE], categories, transactions), [categories, transactions]);
  const category = !includeOffice && officeCategories.some(item => item.key === categoryFilter) &&
    !categoryOptions.some(item => item.key === categoryFilter) ? "all" : categoryFilter;
  const profitabilityRange = useMemo(() => getReportRange(period, customStart, customEnd, transactions.filter((item) => selectedIds.has(item.storeId)), new Date(), offset), [period, customStart, customEnd, transactions, selectedIds, offset]);
  const profitabilityReports = useMemo(() => showProfitability ? buildStoresProfitability(selected, stores, categories, transactions, receipts.rows, products, profitabilityRange) : [], [showProfitability, selected, stores, categories, transactions, receipts.rows, products, profitabilityRange]);
  const range = useMemo(() => {
    if (period !== "all" || isRoas) return profitabilityRange;
    const records = isSales
      ? orders.filter(item => selectedIds.has(item.storeId) && matchesSalesStatus(item, salesStatus)).map(item => ({ date: orderCreatedDate(item) ?? "" }))
      : transactions.filter(item => selectedIds.has(item.storeId) || (includeOffice && item.storeId === OFFICE.id));
    return getReportRange("all", "", "", records);
  }, [period, selectedIds, isSales, isRoas, orders, salesStatus, profitabilityRange, transactions, includeOffice]);
  const reports = useMemo(() => isSales || isRoas ? [] : buildStoreReports(selected, categories, transactions, range, category, folders, officeLabel), [selected, categories, transactions, range, category, folders, isSales, isRoas, officeLabel]);
  const salesReport = useMemo(() => isSales ? buildSalesReport(selected, folders, orders, range, salesStatus) : null, [isSales, selected, folders, orders, range, salesStatus]);
  const report = reports.find((item) => item.currency === currency) ?? reports[0];
  const officePoint = report?.byStore.find(point => point.id === OFFICE.id);
  const profitReport = profitabilityReports.find((item) => item.currency === currency) ?? profitabilityReports[0];
  const currencyReports = isRoas ? profitabilityReports : reports;
  const selectedCategory = categoryOptions.find((item) => item.key === category);
  const includedIds = stores.filter((store) => included === null || included.includes(store.id)).map((store) => store.id);

  // Keep selections mounted while avoiding chart measurements in the hidden management view.
  if (!visible) return null;

  const arrows = <PeriodNavigation {...navigation} range={range}/>;
  const activeFilters = [
    status !== "all" ? status === "active" ? t("Aktif mağazalar") : t("Duraklatılmış mağazalar") : null,
    isSales ? salesStatus !== "valid" ? ({ all: t("İptaller dahil"), active: t("Devam eden siparişler"), completed: t("Teslim edilen siparişler"), cancelled: t("İptal edilen siparişler") } as const)[salesStatus] : null : !isRoas && category !== "all" ? selectedCategory?.name ?? t("Silinmiş kategori") : null,
  ].filter(Boolean);
  const resetFilters = () => { setStatus("all"); setCategory("all"); setSalesStatus("valid"); };

  return <section aria-label={t("Mağazalar finans raporu")} className="panel rounded-xl p-4 sm:p-6">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="text-base font-semibold">{isSales ? t("Satış özeti") : isRoas ? t("ROAS kazancı") : t("Finans özeti")}</h3><p className="mt-1 text-xs leading-5 text-muted">{isSales ? t("Her gün kaç sipariş geldiğini takip edin.") : isRoas ? t("Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam.") : t("Mağazalarınızın gelir, gider ve kârını birlikte inceleyin.")}</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" aria-haspopup="dialog" disabled={!scoped.length || Boolean(profitabilityRange.error)} onClick={() => setProfitabilityOpen(true)} className="flex min-h-10 items-center gap-2 rounded-lg border border-success/25 bg-success-soft px-3 text-xs font-semibold text-success hover:bg-success-soft disabled:cursor-not-allowed disabled:opacity-40"><Target size={15}/>{t("ROAS ve kârlılık")}</button><button type="button" aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen(!filtersOpen)} className={`flex min-h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition ${filtersOpen || activeFilters.length ? "border-success/25 bg-success-soft text-success" : "border-line text-muted hover:bg-ink/5"}`}><SlidersHorizontal size={15}/>{t("Filtreler")}{activeFilters.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-md bg-success-soft px-1 text-[12px]">{activeFilters.length}</span>}</button></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <ReportStoreSelect stores={stores} folders={folders} selectedIds={includedIds}
        onChange={ids => {
          setIncluded(ids.length === stores.length ? null : ids);
          if (!ids.length) setOfficeChoice(null);
        }}
        office={isSales || isRoas ? undefined : { checked: includeOffice, disabled: !canIncludeOffice, onChange: setOfficeChoice }}/>
      <Field label={t("Dönem")}><select aria-label={t("Rapor dönemi")} className="input" value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)}><option value="day">{t(period === "day" && offset ? "Gün" : "Bugün")}</option><option value="week">{t(period === "week" && offset ? "Hafta" : "Bu hafta")}</option><option value="month">{t(period === "month" && offset ? "Ay" : "Bu ay")}</option><option value="year">{t(period === "year" && offset ? "Yıl" : "Bu yıl")}</option><option value="all">{t("Tüm zamanlar")}</option><option value="custom">{t("Özel tarih aralığı")}</option></select></Field>
      <Field label={t("Göster")}><select aria-label={t("Grafik metriği")} className="input" value={metric} onChange={(event) => { const next = event.target.value as ReportMetric; setMetric(next); if (next === "flow" || (next === "sales" && view === "categories")) setView("time"); }}>{METRICS.map((item) => <option key={item.id} value={item.id}>{t(item.label)}</option>)}</select></Field>
    </div>
    {period === "custom" && <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label={t("Başlangıç")}><input aria-label={t("Rapor başlangıç tarihi")} className="input" type="date" value={customStart} max={customEnd || undefined} onChange={(event) => setCustomStart(event.target.value)}/></Field><Field label={t("Bitiş")}><input aria-label={t("Rapor bitiş tarihi")} className="input" type="date" value={customEnd} min={customStart || undefined} onChange={(event) => setCustomEnd(event.target.value)}/></Field></div>}
    <div id={filtersId} hidden={!filtersOpen} className="mt-4 rounded-lg border border-line bg-surface p-4">
      <div className="mb-4 flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{t("Ek filtreler")}</h4><button type="button" onClick={resetFilters} className="min-h-9 rounded-lg px-2 text-xs text-success hover:bg-ink/5">{t("Sıfırla")}</button></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("Mağaza durumu")}><select aria-label={t("Rapor mağaza durumu")} className="input" value={status} onChange={(event) => setStatus(event.target.value as StatusScope)}><option value="all">{t("Tüm mağaza durumları")}</option><option value="active">{t("Yalnızca aktif")}</option><option value="paused">{t("Yalnızca duraklatılmış")}</option></select></Field>
        {isSales ? <Field label={t("Sipariş durumu")}><select aria-label={t("Satış adedi sipariş durumu")} className="input" value={salesStatus} onChange={(event) => setSalesStatus(event.target.value as SalesStatus)}><option value="valid">{t("İptaller hariç")}</option><option value="all">{t("İptaller dahil tümü")}</option><option value="active">{t("Devam eden siparişler")}</option><option value="completed">{t("Teslim edilen siparişler")}</option><option value="cancelled">{t("İptal edilen siparişler")}</option></select></Field> : !isRoas && <Field label={t("Kategori")}><select aria-label={t("Rapor kategorisi")} className="input" value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">{t("Tüm kategoriler")}</option>{(["income", "expense"] as const).map((type) => <optgroup key={type} label={type === "income" ? t("Gelir kategorileri") : t("Gider kategorileri")}>{categoryOptions.filter((item) => item.type === type).map((item) => <option key={item.key} value={item.key}>{item.name} · {type === "income" ? t("Gelir") : t("Gider")}</option>)}</optgroup>)}{category !== "all" && !selectedCategory && <option value={category}>{t("Seçili kategori artık yok")}</option>}</select></Field>}
      </div>
    </div>
    {activeFilters.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={t("Etkin rapor filtreleri")}>{activeFilters.map((label) => <span key={label} className="rounded-lg bg-success-soft px-2.5 py-1.5 text-[12px] text-muted">{label}</span>)}<button type="button" onClick={resetFilters} className="min-h-9 px-2 text-xs text-muted underline underline-offset-4">{t("Sıfırla")}</button></div>}
    {statusOfData !== "ready" ? <DataNotice status={statusOfData}/> : range.error ? <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger">{t(range.error)}</p> : !selected.length ? <div className="py-14 text-center"><StoreIcon size={28} className="mx-auto text-muted"/><p className="mt-3 text-sm text-ink">{t("Rapor için en az bir mağaza seçin.")}</p><button type="button" onClick={() => { resetFilters(); setIncluded(null); }} className="mt-3 rounded-lg border border-success/25 px-4 py-2.5 text-xs text-success">{t("Mağazaları yeniden seç")}</button></div> : <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {arrows}
          <p className="text-xs text-muted">{isSales ? selected.length : isRoas ? profitReport?.rows.length : report?.storeCount ?? 0} {t(" mağaza")}
            {(period === "custom" || period === "all") && ` · ${range.start.split("-").reverse().join(".")} — ${range.end.split("-").reverse().join(".")}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currencyReports.length > 1 && <select aria-label={t("Rapor para birimi")} value={(isRoas ? profitReport : report)?.currency ?? ""} onChange={(event) => setCurrency(event.target.value as Store["currency"])} className="input !w-auto !py-2">{currencyReports.map((item) => <option key={item.currency} value={item.currency}>{item.currency}</option>)}</select>}
          {!isRoas && <select aria-label={t("Grafik kırılımı")} className="input !w-auto !py-2 text-xs" value={view} onChange={(event) => setView(event.target.value as ReportView)}>{VIEWS.filter((item) => !isSales || item.id !== "categories").map((item) => <option key={item.id} value={item.id}>{item.id === "time" ? t("Zamana göre") : item.id === "stores" ? t("Mağazalara göre") : item.id === "folders" ? t("Klasörlere göre") : t("Kategorilere göre")}</option>)}</select>}
        </div>
      </div>
      {isRoas && profitReport && <div className="mt-4"><StoresProfitSummary report={profitReport}/></div>}
      {salesReport && <StoreSalesReport report={salesReport} view={view === "categories" ? "time" : view}/>}
      {!isSales && report && <>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <ReportMetricCard label={t("Gelir")} value={reportMoney(report.income, report.currency)} color="var(--success)"/>
          <ReportMetricCard label={t("Gider")} value={reportMoney(report.expense, report.currency)} color="var(--danger)"/>
          <ReportMetricCard label={category === "all" ? t("Kâr / zarar") : t("Kategori net sonucu")} value={reportMoney(report.profit, report.currency)} color={report.profit < 0 ? "var(--danger)" : "var(--info)"}/>
        </div>
        {report.currency === OFFICE.currency && <p className="mt-3 text-xs text-muted" aria-live="polite">
          {officePoint ? t("Toplam gidere {0} ofis gideri dahildir.", [reportMoney(officePoint.expense, report.currency)])
            : !includeOffice ? t("Ofis giderleri hariç.")
            : t("Bu seçimde ofis gideri yok.")}
        </p>}
        <div className="mt-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{view === "time" ? metric === "flow" ? t("Gelir ve gider akışı") : metric === "all" ? t("Gelir, gider ve kâr") : t("{0} akışı", [t(METRICS.find((item) => item.id === metric)?.label ?? "")]) : view === "stores" ? t("Mağaza karşılaştırması") : view === "folders" ? t("Klasör karşılaştırması") : t("Kategori karşılaştırması")}</h4><span className="text-xs text-muted">{report.currency}{view === "time" ? ` · ${report.granularity === "year" ? t("Yıllık") : report.granularity === "month" ? t("Aylık") : t("Günlük")}` : ""}</span></div>
          {metric === "flow" && view === "time" && <p className="mb-3 text-xs text-muted">{t("Detaylar için yeşil gelir veya kırmızı gider noktasına tıklayın.")}</p>}
          {report.count ? <ReportChart report={report} metric={metric} view={view} stores={selected} categories={categories}/> : <div className="grid min-h-[240px] place-items-center text-center text-sm text-muted">{t("Bu seçim için finans kaydı bulunmuyor.")}</div>}
        </div>
        <ReportDetails>
          <p className="mb-4 text-xs leading-6 text-muted">{t("Teslim edilen siparişler ve kaydedilmiş gelir/giderler gösterilir. Para birimleri ayrı hesaplanır. Kategori seçildiğinde özet ve grafik yalnızca o kategoriye aittir.")}</p>
          <ReportTable report={report} view={view}/>
        </ReportDetails>
      </>}
    </>}
    {profitabilityOpen && <StoresProfitabilityModal status={statusOfData} navigation={arrows} stores={scoped} folders={folders} selectedIds={[...selectedIds]} onSelectionChange={(ids) => setIncluded(ids.length === stores.length ? null : ids)} reports={profitabilityReports} report={profitReport} onCurrencyChange={setCurrency} range={profitabilityRange} onClose={closeProfitability} onSelect={(id) => { closeProfitability(); onSelect(id); }}/>}
  </section>;
}

function ReportMetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return <div className="rounded-lg bg-ink/[0.012] p-4"><p className="text-xs text-muted">{label}</p><p className="mt-2 break-words text-xl font-semibold tracking-tight sm:text-2xl" style={{ color }}>{value}</p></div>;
}

function ReportChart({ report, metric, view, stores, categories }: { report: CurrencyReport; metric: ReportMetric; view: ReportView; stores: Store[]; categories: Category[] }) {
  const { t, reportMoney } = useI18n();
  const gradientId = useId();
  const [detail, setDetail] = useState<{ id: string; type: TransactionType } | null>(null);
  const closeDetail = useCallback(() => setDetail(null), []);
  const detailPoint = detail && metric === "flow" && view === "time" ? report.timeline.find((point) => point.id === detail.id) : undefined;
  const series = SERIES.filter((item) => metric === "all" || (metric === "flow" ? item.key !== "profit" : item.key === metric));
  const data = view === "time" ? report.timeline.map((point) => ({ ...point, label: formatReportDate(point.id, report.granularity, true) })) : view === "stores" ? report.byStore : view === "folders" ? report.byFolder.map((point) => ({ ...point, label: point.id ? point.label : t("Klasörsüz mağazalar") })) : report.byCategory.map((point) => ({ ...point, label: `${point.label} · ${point.type === "income" ? t("Gelir") : t("Gider")}` }));
  const chartHeight = view === "time" ? 290 : Math.max(290, data.length * 55);
  const shared = <><CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/><ReferenceLine y={view === "time" ? 0 : undefined} x={view !== "time" ? 0 : undefined} stroke="var(--line)"/><Tooltip contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 12, fontSize: 11 }} labelStyle={{ color: "var(--text)" }} formatter={(value, name) => [reportMoney(Number(value), report.currency), name]} cursor={view === "time" ? { stroke: "var(--line)" } : { fill: "var(--hover)" }}/><Legend wrapperStyle={{ fontSize: 12, paddingTop: 12 }}/></>;
  return <><div className="max-h-[540px] overflow-y-auto" data-testid="stores-report-chart" aria-label={t("{0} grafiği, {1}, {2}", [view === "time" ? t("Zaman") : view === "stores" ? t("Mağaza") : view === "folders" ? t("Klasör") : t("Kategori"), t(METRICS.find((item) => item.id === metric)?.label ?? ""), report.currency])}><div style={{ height: chartHeight, minWidth: 0 }}><ResponsiveContainer width="100%" height="100%">{view === "time" && metric === "flow" ? <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
    <defs>{series.map((item) => <linearGradient key={item.key} id={`${gradientId}-${item.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={item.color} stopOpacity={item.key === "income" ? .28 : .12}/><stop offset="95%" stopColor={item.color} stopOpacity={0}/></linearGradient>)}</defs>
    {shared}<XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={25} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis width={55} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => Intl.NumberFormat(getIntlLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))}/>
    {series.map((item) => <Area key={item.key} type="monotone" dataKey={item.key} name={t(item.label)} stroke={item.color} strokeWidth={item.key === "income" ? 2 : 1.5} fill={`url(#${gradientId}-${item.key})`} dot={<FlowPointDot color={item.color} type={item.key === "income" ? "income" : "expense"} onSelect={(id, type) => setDetail({ id, type })}/>} activeDot={false} isAnimationActive={false}/>)}
  </AreaChart> : view === "time" ? <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>{shared}<XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={25} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis width={55} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => Intl.NumberFormat(getIntlLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))}/>{series.map((item) => <Line key={item.key} type="linear" dataKey={item.key} name={t(item.label)} stroke={item.color} strokeWidth={2} dot={data.length === 1 ? { r: 4, fill: item.color } : false} activeDot={{ r: 4 }} isAnimationActive={false}/>)}</LineChart> : <BarChart data={data} layout="vertical" margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>{shared}<XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => Intl.NumberFormat(getIntlLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))}/><YAxis type="category" dataKey="label" width={105} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => String(value).length > 20 ? `${String(value).slice(0, 19)}…` : String(value)}/>{series.map((item) => <Bar key={item.key} dataKey={item.key} name={t(item.label)} fill={item.color} radius={[0, 3, 3, 0]} maxBarSize={18} isAnimationActive={false}>{item.key === "profit" && data.map((point) => <Cell key={point.id} fill={point.profit < 0 ? "var(--danger)" : "var(--info)"}/>)}</Bar>)}</BarChart>}</ResponsiveContainer></div></div>
    {detail && detailPoint && <StoreFlowDetailModal point={detailPoint} type={detail.type} granularity={report.granularity} currency={report.currency} storeCount={report.storeCount} stores={stores} categories={categories} onClose={closeDetail}/>}
  </>;
}

function FlowPointDot({ cx, cy, payload, color, type, onSelect }: { cx?: number; cy?: number; payload?: { id: string }; color: string; type: TransactionType; onSelect: (id: string, type: TransactionType) => void }) {
  const { t } = useI18n();
  if (cx === undefined || cy === undefined || !payload?.id) return <g/>;
  const open = () => onSelect(payload.id, type);
  return <g role="button" tabIndex={0} aria-label={t("{0} {1} detaylarını aç", [payload.id, type === "income" ? t("gelir") : t("gider")])} className="group cursor-pointer outline-none" onClick={open} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } }}>
    <circle cx={cx} cy={cy} r={10} fill="transparent"/>
    <circle cx={cx} cy={cy} r={3.5} fill={color} stroke="var(--panel)" strokeWidth={1.5} className="group-hover:stroke-ink group-focus:stroke-ink"/>
  </g>;
}

function ReportTable({ report, view }: { report: CurrencyReport; view: ReportView }) {
  const { t, reportMoney } = useI18n();
  const categoryView = view === "categories";
  const folderView = view === "folders";
  const rows = categoryView ? report.byCategory : folderView ? report.byFolder.map((point) => ({ ...point, label: point.id ? point.label : t("Klasörsüz mağazalar") })) : report.byStore;
  return <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[580px] text-left"><caption className="pb-3 text-left text-xs font-semibold">{categoryView ? t("Kategori toplamları") : folderView ? t("Klasör toplamları") : t("Mağaza toplamları")} · {report.currency}</caption><thead><tr className="border-b border-line text-[12px] text-muted"><th className="pb-2 font-medium">{categoryView ? t("Kategori") : folderView ? t("Klasör") : t("Mağaza")}</th><th className="pb-2 text-right font-medium">{t("Satış / gelir")}</th><th className="pb-2 text-right font-medium">{t("Gider")}</th><th className="pb-2 text-right font-medium">{t("Net sonuç")}</th><th className="pb-2 text-right font-medium">{t("İşlem")}</th></tr></thead><tbody>{rows.map((point) => <tr key={point.id} className="border-b border-line text-xs last:border-0"><td className="py-3 pr-3"><span className="block max-w-[220px] break-words">{point.label}</span>{"storeCount" in point && point.id !== OFFICE.id && <span className="mt-0.5 block text-[12px] text-muted">{String(point.storeCount)} {t(" mağaza")}</span>}{"type" in point && <span className="mt-0.5 block text-[12px] text-muted">{point.type === "income" ? t("Gelir kategorisi") : t("Gider kategorisi")}</span>}</td><td className="py-3 text-right text-success">{reportMoney(point.income, report.currency)}</td><td className="py-3 text-right text-danger">{reportMoney(point.expense, report.currency)}</td><td className={`py-3 text-right font-semibold ${point.profit < 0 ? "text-danger" : "text-info"}`}>{reportMoney(point.profit, report.currency)}</td><td className="py-3 text-right text-muted">{point.count}</td></tr>)}</tbody><tfoot><tr className="border-t border-line-strong text-xs font-semibold"><th className="pt-3">{t("Toplam")}</th><td className="pt-3 text-right text-success">{reportMoney(report.income, report.currency)}</td><td className="pt-3 text-right text-danger">{reportMoney(report.expense, report.currency)}</td><td className={`pt-3 text-right ${report.profit < 0 ? "text-danger" : "text-info"}`}>{reportMoney(report.profit, report.currency)}</td><td className="pt-3 text-right text-muted">{report.count}</td></tr></tfoot></table></div>;
}
