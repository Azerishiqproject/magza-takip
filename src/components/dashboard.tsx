"use client";

import { useI18n } from "./language-provider";
import { formatPercentage } from "@/lib/language-format";
import { getIntlLocale } from "@/lib/i18n";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { eachDayOfInterval, format, subDays } from "date-fns";
import { Bar, BarChart, Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, CalendarDays, Download, Layers3, Pencil, Plus, Search, TrendingUp, WalletCards, X } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_OFFICE_CATEGORY, OFFICE, getReportRange, validReportDate } from "@/lib/store-analytics";
import { PeriodNavigation, rangeLabel, usePeriod } from "./period-navigation";
import { DataNotice, PagedRows, Pagination, useHistoryPage } from "./pagination";
import { linkedOrders, useFinanceRows, type ReadStatus } from "@/hooks/use-finance-rows";
import { useFinanceData } from "@/hooks/use-finance-data";
import type { Category, Order, Period, Store, StoreFolder, Transaction, TransactionType } from "@/lib/types";
import { Field, Modal } from "./modal";
import { MobileMenuButton, Sidebar, type View } from "./sidebar";
import { usePathname } from "next/navigation";
import { ImportCostView } from "./import-cost-view";
import { ProductsView } from "./products-view";
import { OrdersView } from "./orders-view";
import { StoresView, type FinancePage } from "./stores-view";
import { StorePicker } from "./store-picker";
import { ProfitabilityPanel } from "./profitability-panel";
import { AppearanceSettings } from "./appearance-settings";
import { BrandPublisherView, UploadNotices } from "./brand-publisher";
import { WhatsAppView } from "./whatsapp";
import { t as whatsApp } from "@/lib/whatsapp/text";
import { BrandLogo } from "./brand-logo";
import { OverviewInsightCard } from "./overview-insight-card";

const PERIODS: { id: Period; label: string }[] = [
  { id: "day", label: "Bugün" }, { id: "week", label: "Hafta" }, { id: "month", label: "Ay" }, { id: "year", label: "Yıl" }, { id: "custom", label: "Özel" },
];

const monthLabels = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

type ChartGranularity = "day" | "month";
type ChartPoint = { date: string; label: string; gelir: number; gider: number; granularity: ChartGranularity };

export function Dashboard() {
  const { t, shortDate } = useI18n();
  const { metadata, stores, folders, products, addProduct, updateProduct, adjustStock, categories, transactions: localTransactions, orders: localOrders, isDemo, addStore, updateStore, deleteStore, saveFolder, deleteFolder, updateOrder, deleteOrder, addCategory, updateCategory, addTransaction, updateTransaction, addOrder, updateOrderStage, editOrderDetails, completeOrder, cancelOrder } = useFinanceData();
  const [dashboardView, showView] = useState<Exclude<View, "import-cost">>("overview");
  const [financePage, setFinancePage] = useState<FinancePage>("reports");
  const isImportCost = usePathname() === "/import-cost";
  const view: View = isImportCost ? "import-cost" : dashboardView;
  // The menu stays on screen while the page scrolls, so a page opened from further down has to start at its top.
  const setView = (next: View, page: FinancePage = "reports") => {
    if (next === "finance") setFinancePage(stores.length ? page : "manage");
    // Keep the selected store and unsaved demo data when switching pages.
    if ((next === "import-cost") !== isImportCost) {
      window.history.pushState(null, "", next === "import-cost" ? "/import-cost" : "/");
    }
    if (next !== "import-cost") showView(next);
    window.scrollTo({ top: 0 });
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [insight, setInsight] = useState<"expenses" | "roas">("expenses");
  const [roasOpen, setRoasOpen] = useState(false);
  const [activeStoreId, setActiveStoreId] = useState("");
  const navigation = usePeriod<Period>("month");
  const { period, setPeriod, offset } = navigation;
  const [customStart, setCustomStart] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [customEnd, setCustomEnd] = useState(format(new Date(), "yyyy-MM-dd"));
  const [storePicker, setStorePicker] = useState(false);
  const [modal, setModal] = useState<"transaction" | "store" | "category" | null>(null);
  const [transactionType, setTransactionType] = useState<TransactionType>("income");
  const [chartDetail, setChartDetail] = useState<{ date: string; type: TransactionType; granularity: ChartGranularity } | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const activeStore = stores.find((store) => store.id === activeStoreId) ?? stores[0];

  const office = view === "office";
  const ledger = office ? OFFICE : activeStore;
  const range = getReportRange(period, customStart, customEnd, [], new Date(), offset);
  const { start, end, error } = range;
  const inOverview = view === "overview";
  const needPeriod = (inOverview || office) && !error;
  const history = useFinanceRows<Transaction>(metadata === "ready" && ledger && (needPeriod || view === "categories") ? {
    source: "transactions", storeIds: inOverview && roasOpen ? undefined : [ledger.id],
    ...(needPeriod ? { start, end } : {}),
  } : null, localTransactions);
  const transactions = history.rows;
  const periodTransactions = useMemo(() => {
    if (error) return [];
    return [...new Map(transactions.filter(item => item.date >= start && item.date <= end && validReportDate(item.date))
      .map(item => [item.id, item])).values()];
  }, [transactions, start, end, error]);
  const storeTransactions = useMemo(() => periodTransactions.filter(item => item.storeId === ledger?.id), [periodTransactions, ledger?.id]);
  const receipts = useFinanceRows<Order>(inOverview && (roasOpen || insight === "roas")
    ? linkedOrders(roasOpen ? periodTransactions : storeTransactions) : null, localOrders);
  const dataStatus = roasOpen && history.status === "ready" ? receipts.status : history.status;
  const storeCategories = categories.filter(category => category.storeId === ledger?.id && (!office || category.type === "expense"));
  if (office && !storeCategories.length) storeCategories.push(DEFAULT_OFFICE_CATEGORY);

  const totalIncome = storeTransactions.filter((item) => item.type === "income").reduce((sum, item) => sum + item.amount, 0);
  const totalExpense = storeTransactions.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.amount, 0);
  const profit = totalIncome - totalExpense;
  const margin = totalIncome ? (profit / totalIncome) * 100 : 0;

  const chartData = useMemo(() => {
    const granularity: ChartGranularity = "day";
    const groups = new Map<string, ChartPoint>();
    if (error) return [];

    eachDayOfInterval({ start: new Date(`${start}T12:00:00`), end: new Date(`${end}T12:00:00`) }).forEach((date) => {
      const key = format(date, "yyyy-MM-dd");
      groups.set(key, { date: key, label: shortDate(key), gelir: 0, gider: 0, granularity });
    });

    storeTransactions.forEach((item) => {
      const key = item.date;
      const current = groups.get(key) ?? { date: key, label: shortDate(key), gelir: 0, gider: 0, granularity };
      current[item.type === "income" ? "gelir" : "gider"] += item.amount;
      groups.set(key, current);
    });
    return Array.from(groups.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [storeTransactions, start, end, error, shortDate]);

  const arrows = <PeriodNavigation {...navigation} range={range}/>;
  const periodControls = <>
    <div className="grid w-full grid-cols-5 rounded-lg border border-line bg-surface p-1 sm:flex sm:w-auto">{PERIODS.map((item) => <button key={item.id} aria-pressed={period === item.id} onClick={() => setPeriod(item.id)} className={`rounded-lg px-2 py-1.5 text-[12px] font-semibold transition sm:px-3 ${period === item.id ? "bg-surface-muted text-success" : "text-muted hover:text-ink"}`}>{t(item.id === "day" && period === "day" && offset ? "Gün" : item.label)}</button>)}</div>
    {period === "custom" && <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-lg border border-line bg-surface p-1.5"><CalendarDays size={13} className="ml-1 shrink-0 text-muted" /><input type="date" aria-label={t("Başlangıç")} max={customEnd || undefined} value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="min-w-[108px] bg-transparent text-[12px] text-muted outline-none" /><span className="text-muted">—</span><input type="date" aria-label={t("Bitiş")} min={customStart || undefined} value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="min-w-[108px] bg-transparent text-[12px] text-muted outline-none" /></div>}
    {arrows}
    {error && <p role="alert" className="text-xs text-danger">{t(error)}</p>}
  </>;

  const openTransaction = (type: TransactionType) => { setEditingTransaction(null); setTransactionType(type); setModal("transaction"); };
  const editTransaction = (transaction: Transaction) => { setEditingTransaction(transaction); setTransactionType(transaction.type); setModal("transaction"); };

  return (
    <main className="flex min-h-screen max-w-full overflow-x-clip">
      <Sidebar view={view} setView={setView} open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-w-0 max-w-full flex-1 overflow-x-clip">
        <header className="glass-surface sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-line bg-surface px-4 md:px-6">
          <div className="flex items-center gap-3"><MobileMenuButton onClick={() => setMobileOpen(true)} /><div><div className="mb-0.5 lg:hidden"><BrandLogo className="w-[72px]"/></div><p className="hidden text-[12px] uppercase tracking-[.06em] text-muted lg:block">{view === "publisher" || view === "whatsapp" ? t("Sosyal medya") : t("Mithra Finans")}</p><h1 className="text-[13px] font-semibold">{view === "overview" ? t("Genel bakış") : office ? t(OFFICE.name) : view === "products" ? t("Ürünler ve stok") : view === "import-cost" ? t("İthalat maliyeti") : view === "orders" ? t("Siparişler") : view === "transactions" ? t("İşlemler") : view === "categories" ? t("Kategoriler") : view === "settings" ? t("Ayarlar") : view === "publisher" ? "Brand Publisher" : view === "whatsapp" ? whatsApp("WhatsApp Siparişleri") : t("Finans raporu")}</h1></div></div>
          <div className="flex items-center gap-2">
            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && isDemo && <span className="hidden rounded-full border border-line-strong bg-success-soft px-2.5 py-1 text-[12px] font-semibold text-success sm:block">{t("DEMO VERİSİ")}</span>}
            {metadata === "ready" && !office && view !== "finance" && view !== "publisher" && view !== "whatsapp" && !isImportCost && <StorePicker stores={stores} folders={folders} activeStore={activeStore} open={storePicker} onToggle={() => setStorePicker(!storePicker)} onClose={() => setStorePicker(false)} onSelect={(id) => { setActiveStoreId(id); setSelectedCategoryId(null); setChartDetail(null); setModal(null); setStorePicker(false); }} onAdd={() => { setStorePicker(false); setModal("store"); }} onManage={() => { setStorePicker(false); setView("finance", "manage"); }}/>}

          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-4 md:p-6">
          {metadata !== "ready" && !isImportCost && view !== "settings" && view !== "publisher" && view !== "whatsapp" && <DataNotice status={metadata}/>}
          {metadata === "ready" && <>
          {activeStore && view === "overview" && <Overview status={dataStatus} insightCard={<OverviewInsightCard view={insight} setView={setInsight} stores={stores} products={products} orders={receipts.rows} status={receipts.status} store={activeStore} categories={categories} transactions={storeTransactions} onOpenRoas={() => setRoasOpen(true)}/>} profitabilityPanel={<ProfitabilityPanel products={products} onProducts={() => { setRoasOpen(false); setView("products"); }} periodLabel={error ? t(error) : rangeLabel(range)} navigation={arrows} orders={receipts.rows} open={roasOpen} onOpenChange={setRoasOpen} store={activeStore} stores={stores} categories={categories} transactions={storeTransactions} periodTransactions={periodTransactions} onSelect={setActiveStoreId} onSave={(profitSettings) => updateStore(activeStore.id, { profitSettings })}/>} activeStore={activeStore} periodControls={periodControls} totalIncome={totalIncome} totalExpense={totalExpense} profit={profit} margin={margin} chartData={chartData} transactions={storeTransactions} categories={storeCategories} openTransaction={openTransaction} onEditTransaction={editTransaction} onChartSelect={(date, type, granularity) => setChartDetail({ date, type, granularity })} />}
          {office && <OfficeExpenses status={history.status} controls={periodControls} transactions={storeTransactions} categories={storeCategories}
            chartData={chartData} onAdd={() => openTransaction("expense")} onEdit={editTransaction} />}
          {activeStore && view === "products" && <ProductsView key={activeStore.id} store={activeStore} stores={stores} allProducts={products} products={products.filter((item) => item.storeId === activeStore.id)} onAdd={addProduct} onUpdate={updateProduct} onStock={adjustStock}/>}
          {activeStore && view === "orders" && <OrdersView stores={stores} costProducts={products} products={products.filter((item) => item.storeId === activeStore.id)} onProducts={() => setView("products")} key={activeStore.id} store={activeStore} orders={localOrders.filter((item) => item.storeId === activeStore.id)} onAdd={addOrder} onStage={updateOrderStage} onEdit={editOrderDetails} onUpdate={updateOrder} onDelete={deleteOrder} onComplete={completeOrder} onCancel={cancelOrder} />}
          {activeStore && view === "transactions" && <TransactionsView key={activeStore.id} transactions={localTransactions.filter((item) => item.storeId === activeStore.id)} categories={storeCategories} store={activeStore} onAdd={() => openTransaction("income")} onEdit={editTransaction} />}
          {view === "categories" && <DataNotice status={history.status}/>}
          {activeStore && view === "categories" && history.status === "ready" && <CategoriesView categories={storeCategories} transactions={transactions} store={activeStore} onAdd={() => { setEditingCategory(null); setModal("category"); }} onEdit={(category) => { setEditingCategory(category); setModal("category"); }} onSelect={(category) => setSelectedCategoryId(category.id)} />}
          {view === "finance" && <StoresView page={financePage} setPage={setFinancePage} products={products} stores={stores} folders={folders} orders={localOrders} categories={categories} transactions={localTransactions} onUpdate={updateStore} onDelete={deleteStore} onSaveFolder={saveFolder} onDeleteFolder={deleteFolder} onSelect={(id) => { setActiveStoreId(id); setSelectedCategoryId(null); setView("overview"); }} onAdd={() => setModal("store")} />}
          </>}
          {isImportCost && <ImportCostView />}
          <UploadNotices />
          {view === "settings" && <AppearanceSettings/>}
          {view === "publisher" && <BrandPublisherView />}
          {view === "whatsapp" && <WhatsAppView />}
          {metadata === "ready" && !activeStore && !office && !isImportCost && view !== "finance" && view !== "settings" && view !== "publisher" && view !== "whatsapp" && <div className="panel rounded-xl p-10 text-center"><h2 className="text-[18px] font-semibold">{t("Henüz mağaza yok")}</h2><p className="mt-2 text-[12px] text-muted">{t("Sipariş ve finans takibine başlamak için ilk mağazanızı oluşturun.")}</p><button onClick={() => setModal("store")} className="mt-5 rounded-lg bg-accent px-4 py-3 text-[12px] font-bold text-on-accent">{t("Mağaza oluştur")}</button></div>}
        </div>
      </div>

      {ledger && modal === "transaction" && <TransactionModal key={editingTransaction?.id ?? "new"} open onClose={() => { setModal(null); setEditingTransaction(null); }} transaction={editingTransaction} type={transactionType} setType={setTransactionType} store={ledger} categories={storeCategories} onSubmit={async (data) => {
        if (editingTransaction) {
          const result = await updateTransaction(editingTransaction.id, data, editingTransaction);
          if (result.persisted) toast.success(t("İşlem güncellendi"));
          else toast.info(t("İşlem demo modunda güncellendi; değişiklikler bu oturumda geçerli."));
        } else {
          await addTransaction(data);
          toast.success(data.type === "income" ? t("Gelir kaydedildi") : t("Gider kaydedildi"));
        }
        setModal(null);
        setEditingTransaction(null);
      }} />}
      <StoreModal key={modal === "store" ? "open" : "closed"} folders={folders} open={modal === "store"} onClose={() => setModal(null)} onSubmit={async (data) => { const store = await addStore(data); const alreadyExists = stores.some((item) => item.id === store.id); setActiveStoreId(store.id); setModal(null); if (alreadyExists) toast.info(t("Bu mağaza zaten mevcut")); else toast.success(t("Mağaza oluşturuldu")); }} />
      {activeStore && <><CategoryModal open={modal === "category"} onClose={() => { setModal(null); setEditingCategory(null); }} storeId={activeStore.id} category={editingCategory} onSubmit={async (data) => { if (editingCategory) { await updateCategory(editingCategory.id, data); toast.success(t("Kategori güncellendi")); } else { await addCategory(data); toast.success(t("Kategori oluşturuldu")); } setModal(null); setEditingCategory(null); }} />
      <ChartDetailDrawer detail={chartDetail} onClose={() => setChartDetail(null)} transactions={storeTransactions} categories={storeCategories} store={activeStore} />
      <CategoryDetailDrawer key={selectedCategoryId ?? "closed"} category={storeCategories.find((category) => category.id === selectedCategoryId) ?? null} onClose={() => setSelectedCategoryId(null)} transactions={transactions.filter((item) => item.storeId === activeStore.id)} store={activeStore} /></>}
    </main>
  );
}

function OfficeExpenses({ status, controls, transactions, categories, chartData, onAdd, onEdit }: {
  status: ReadStatus; controls: ReactNode; transactions: Transaction[]; categories: Category[]; chartData: ChartPoint[];
  onAdd: () => void; onEdit: (item: Transaction) => void;
}) {
  const { t, reportMoney } = useI18n();
  const amount = (value: number) => reportMoney(value, OFFICE.currency);
  const total = transactions.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold">{t(OFFICE.name)}</h2>
        <p className="mt-1 max-w-xl text-xs leading-5 text-muted">{t("Ofis giderleri tüm mağazaların genel toplamından düşülür. Tek tek mağazaların kârını etkilemez.")}</p>
      </div>
      <button type="button" onClick={onAdd} className="flex items-center gap-2 rounded-lg bg-accent px-4 py-3 text-xs font-bold text-on-accent">
        <Plus size={15}/>{t("Ofis gideri ekle")}
      </button>
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-2">{controls}</div>
    {status !== "ready" ? <DataNotice status={status}/> : <>
    <section className="panel rounded-xl p-4 md:p-5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{t("Seçili dönemin giderleri")}</span><span>{t("{0} gider kaydı", [transactions.length])}</span>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{amount(total)}</p>
      {transactions.length > 0 && <div className="mt-5 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ left: -12, right: 8 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={25} tick={{ fill: "var(--muted)", fontSize: 11 }}/>
            <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }}/>
            <Tooltip formatter={value => amount(Number(value))} contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12 }} cursor={{ fill: "var(--line)" }}/>
            <Bar name={t(OFFICE.name)} dataKey="gider" maxBarSize={48} radius={[4,4,0,0]} fill="var(--danger)" isAnimationActive={false}/>
          </BarChart>
        </ResponsiveContainer>
      </div>}
    </section>
    <section className="panel mt-3 rounded-xl p-4 md:p-5">
      <h3 className="text-sm font-semibold">{t("İşlemler")}</h3>
      <PagedRows items={transactions.slice().sort((a,b) => b.date.localeCompare(a.date))}>
        {rows => <TransactionTable transactions={rows} categories={categories} store={OFFICE} onEdit={onEdit}/>}
      </PagedRows>
    </section>
    </>}
  </>;
}

function Overview(props: { status: ReadStatus; insightCard: ReactNode; profitabilityPanel: ReactNode; activeStore: Store; periodControls: ReactNode; totalIncome: number; totalExpense: number; profit: number; margin: number; chartData: ChartPoint[]; transactions: import("@/lib/types").Transaction[]; categories: Category[]; openTransaction: (type: TransactionType) => void; onEditTransaction: (transaction: Transaction) => void; onChartSelect: (date: string, type: TransactionType, granularity: ChartGranularity) => void }) {
  const { t, reportMoney: money } = useI18n();
  const { activeStore: store } = props;
  return <>
    <div className="mb-5 flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
      <div><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-accent" /><p className="text-[12px] font-medium text-muted">{t("Finansal durum güncel")}</p></div><h2 className="mt-2 text-[20px] font-semibold tracking-[-.03em]">{t("Merhaba, Mithra ekibi")}</h2><p className="mt-1 text-[12px] text-muted">{store.name} {t(" mağazasının performans özeti.")}</p></div>
      <div className="flex w-full flex-wrap items-center gap-2 xl:w-auto">{props.periodControls}<button onClick={() => props.openTransaction("expense")} className="rounded-lg border border-line bg-surface-muted px-3.5 py-2 text-[12px] font-semibold text-ink hover:border-line-strong">{t("Gider ekle")}</button><button onClick={() => props.openTransaction("income")} className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[12px] font-bold text-on-accent hover:bg-accent"><Plus size={14} />{t("Gelir ekle")}</button></div>
    </div>
    {props.status !== "ready" ? <DataNotice status={props.status}/> : <>
    {props.profitabilityPanel}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title={t("Gelir-gider farkı")} value={money(props.profit, store.currency)} note={t("Kaydedilmiş tüm gelirler − giderler")} icon={TrendingUp} tone="teal" />
      <Metric title={t("Toplam gelir")} value={money(props.totalIncome, store.currency)} note={t("{0} gelir kaydı", [props.transactions.filter(t => t.type === "income").length])} icon={ArrowUpRight} tone="blue" />
      <Metric title={t("Toplam gider")} value={money(props.totalExpense, store.currency)} note={t("{0} gider kaydı", [props.transactions.filter(t => t.type === "expense").length])} icon={ArrowDownRight} tone="red" />
      <Metric title={t("Kayıt marjı")} value={formatPercentage(props.margin, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} note={t("Gelire göre net marj")} icon={WalletCards} tone="amber" />
    </div>
    <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,.7fr)]">
      <section className="panel min-h-[360px] rounded-xl p-4 md:p-5"><SectionTitle title={t("Gelir ve gider akışı")} subtitle={t("Günün üzerine gelin, gelir veya gider noktasına tıklayın")} action={<button className="flex items-center gap-1.5 text-[12px] text-muted"><Download size={12} />{t("Dışa aktar")}</button>} /><div className="mt-5 h-[278px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={props.chartData} margin={{ left: -24, right: 4, top: 10 }}><defs><linearGradient id="income" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--success)" stopOpacity={.28}/><stop offset="95%" stopColor="var(--success)" stopOpacity={0}/></linearGradient><linearGradient id="expense" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--danger)" stopOpacity={.12}/><stop offset="95%" stopColor="var(--danger)" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} minTickGap={25}/><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={v => Intl.NumberFormat(getIntlLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(v)}/><Tooltip content={({ active, payload }) => { const point = payload?.[0]?.payload as ChartPoint | undefined; if (!active || !point) return null; const pointItems = props.transactions.filter(item => point.granularity === "month" ? item.date.startsWith(point.date) : item.date === point.date); return <div className="min-w-[190px] rounded-lg border border-line bg-surface p-3 shadow-2xl"><p className="text-[12px] font-semibold text-ink">{point.label} {t(" özeti")}</p><div className="mt-2.5 space-y-2"><div className="flex items-center justify-between gap-5"><span className="text-[12px] text-success">{t("Gelir")} · {pointItems.filter(item => item.type === "income").length} {t(" kayıt")}</span><strong className="text-[12px] text-success">{money(point.gelir, store.currency)}</strong></div><div className="flex items-center justify-between gap-5"><span className="text-[12px] text-danger">{t("Gider")} · {pointItems.filter(item => item.type === "expense").length} {t(" kayıt")}</span><strong className="text-[12px] text-danger">{money(point.gider, store.currency)}</strong></div></div><p className="mt-2.5 border-t border-line pt-2 text-[12px] text-muted">{t("Detay için renkli noktaya tıklayın")}</p></div>; }}/><Area type="monotone" dataKey="gelir" isAnimationActive={false} dot={props.chartData.length === 1 ? { r: 4, fill: "var(--success)" } : false} stroke="var(--success)" strokeWidth={2} fill="url(#income)" activeDot={(dotProps) => <ClickableDot {...dotProps} color="var(--success)" onSelect={(date, granularity) => props.onChartSelect(date, "income", granularity)} />} /><Area type="monotone" dataKey="gider" isAnimationActive={false} dot={props.chartData.length === 1 ? { r: 4, fill: "var(--danger)" } : false} stroke="var(--danger)" strokeWidth={1.5} fill="url(#expense)" activeDot={(dotProps) => <ClickableDot {...dotProps} color="var(--danger)" onSelect={(date, granularity) => props.onChartSelect(date, "expense", granularity)} />} /></AreaChart></ResponsiveContainer></div></section>
      {props.insightCard}
    </div>
    <section className="panel mt-3 rounded-xl p-4 md:p-5"><SectionTitle title={t("Son hareketler")} subtitle={t("Seçili dönemin en güncel kayıtları")} action={<button className="text-[12px] font-semibold text-success">{t("Tümünü gör")}</button>} /><TransactionTable transactions={props.transactions.slice().sort((a,b) => b.date.localeCompare(a.date)).slice(0, 7)} categories={props.categories} store={store} onEdit={props.onEditTransaction} /></section>
    </>}
  </>;
}

function ClickableDot({ cx = 0, cy = 0, payload, color, onSelect }: { cx?: number; cy?: number; payload?: Partial<ChartPoint>; color: string; onSelect: (date: string, granularity: ChartGranularity) => void }) {
  const { t } = useI18n();
  if (!payload?.date) return <circle cx={cx} cy={cy} r={4} fill={color} />;
  const granularity = payload.granularity ?? "day";
  return <circle cx={cx} cy={cy} r={6} fill={color} stroke="var(--panel)" strokeWidth={3} className="cursor-pointer outline-none" role="button" tabIndex={0} aria-label={t("{0} detaylarını aç", [payload.date])} onClick={() => onSelect(payload.date!, granularity)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect(payload.date!, granularity); }} />;
}

function Metric({ title, value, note, icon: Icon, tone }: { title: string; value: string; note: string; icon: typeof TrendingUp; tone: "teal" | "blue" | "red" | "amber" }) {
  const colors = { teal: "bg-success-soft text-success", blue: "bg-surface-muted text-info", red: "bg-danger-soft text-danger", amber: "bg-warning-soft text-warning" };
  return <div className="panel rounded-xl p-4"><div className="flex items-start justify-between"><div><p className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{title}</p><p className="mt-3 text-[21px] font-semibold tracking-[-.04em]">{value}</p><p className="mt-1.5 text-[12px] text-muted">{note}</p></div><span className={`rounded-lg p-2.5 ${colors[tone]}`}><Icon size={16} /></span></div></div>;
}

function SectionTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) { return <div className="flex items-start justify-between"><div><h3 className="text-[12px] font-semibold">{title}</h3><p className="mt-1 text-[12px] text-muted">{subtitle}</p></div>{action}</div>; }

function TransactionTable({ transactions, categories, store, onEdit }: { transactions: Transaction[]; categories: Category[]; store: Pick<Store, "currency">; onEdit: (transaction: Transaction) => void }) {
  const { t, reportMoney: money, shortDate } = useI18n();
  return <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] border-collapse"><thead><tr className="border-b border-line text-left text-[12px] uppercase tracking-[.06em] text-muted"><th className="pb-2.5 font-semibold">{t("İşlem")}</th><th className="pb-2.5 font-semibold">{t("Kategori")}</th><th className="pb-2.5 font-semibold">{t("Tarih")}</th><th className="pb-2.5 text-right font-semibold">{t("Tutar")}</th><th className="w-24 pb-2.5 text-right font-semibold">{t("Düzenle")}</th></tr></thead><tbody>{transactions.map((item) => { const category = categories.find(c => c.id === item.categoryId); return <tr key={item.id} className="border-b border-line last:border-0"><td className="py-3"><div className="flex items-center gap-2.5"><span className={`grid h-7 w-7 place-items-center rounded-lg ${item.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{item.type === "income" ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>}</span><div><p className="max-w-[280px] truncate text-[12px] font-medium">{item.title}</p><p className="mt-0.5 text-[12px] text-muted">{item.note || t("Manuel kayıt")}</p></div></div></td><td className="py-3"><span className="rounded-md bg-ink/[.035] px-2 py-1 text-[12px] text-muted">{category?.name || t("Kategorisiz")}</span></td><td className="py-3 text-[12px] text-muted">{shortDate(item.date)}</td><td className={`py-3 text-right text-[12px] font-semibold ${item.type === "income" ? "text-success" : "text-danger"}`}>{item.type === "income" ? "+" : "−"}{money(item.amount, store.currency)}</td><td className="py-3 text-right"><button type="button" onClick={() => onEdit(item)} aria-label={t("{0} işlemini düzenle", [item.title])} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-[12px] text-muted transition hover:border-line-strong hover:bg-ink/[.04] hover:text-ink"><Pencil size={12}/><span>{t("Düzenle")}</span></button></td></tr>; })}{!transactions.length && <tr><td colSpan={5} className="py-14 text-center text-[12px] text-muted">{t("Bu dönem için kayıt bulunmuyor.")}</td></tr>}</tbody></table></div>;
}

function ChartDetailDrawer({ detail, onClose, transactions, categories, store }: { detail: { date: string; type: TransactionType; granularity: ChartGranularity } | null; onClose: () => void; transactions: import("@/lib/types").Transaction[]; categories: Category[]; store: Store }) {
  const { t, reportMoney: money } = useI18n();
  if (!detail) return null;
  const items = transactions.filter((item) => (detail.granularity === "month" ? item.date.startsWith(detail.date) : item.date === detail.date) && item.type === detail.type);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const dateLabel = detail.granularity === "month" ? `${t(monthLabels[Number(detail.date.slice(5, 7)) - 1])} ${detail.date.slice(0, 4)}` : new Intl.DateTimeFormat(getIntlLocale(), { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${detail.date}T12:00:00`));
  return <div className="fixed inset-0 z-50 bg-black/55" onMouseDown={onClose}><aside className="absolute inset-y-0 right-0 flex w-full max-w-[430px] flex-col border-l border-line bg-surface shadow-[-24px_0_70px_rgba(0,0,0,.38)]" onMouseDown={(event) => event.stopPropagation()}><div className="flex items-start justify-between border-b border-line p-5"><div><span className={`mb-3 inline-flex rounded-full px-2.5 py-1 text-[12px] font-bold uppercase tracking-[.06em] ${detail.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{detail.type === "income" ? t("Gelir detayları") : t("Gider detayları")}</span><h2 className="text-[16px] font-semibold">{dateLabel}</h2><p className="mt-1 text-[12px] text-muted">{t("Grafikte seçilen günün tüm ")}{detail.type === "income" ? t("gelir") : t("gider")} {t(" kayıtları")}</p></div><button onClick={onClose} className="rounded-lg border border-line p-2 text-muted hover:bg-ink/[.04] hover:text-ink" aria-label={t("Detay panelini kapat")}><X size={15}/></button></div><div className="border-b border-line p-5"><p className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{t("Günlük toplam")}</p><div className="mt-2 flex items-end justify-between"><p className={`text-[25px] font-semibold tracking-[-.04em] ${detail.type === "income" ? "text-success" : "text-danger"}`}>{money(total, store.currency)}</p><p className="mb-1 text-[12px] text-muted">{items.length} {t(" kayıt")}</p></div></div><div className="flex-1 overflow-y-auto p-4"><div className="space-y-2"><PagedRows items={items}>{rows => <>{rows.map((item) => { const category = categories.find((entry) => entry.id === item.categoryId); return <div key={item.id} className="rounded-lg border border-line bg-surface-muted p-4"><div className="flex items-start gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${detail.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{detail.type === "income" ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>}</span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><p className="truncate text-[12px] font-semibold">{item.title}</p><p className={`shrink-0 text-[12px] font-bold ${detail.type === "income" ? "text-success" : "text-danger"}`}>{money(item.amount, store.currency)}</p></div><div className="mt-2 flex items-center gap-2"><span className="rounded-md bg-ink/[.04] px-2 py-1 text-[12px] text-muted">{category?.name || t("Kategorisiz")}</span>{item.note && <span className="truncate text-[12px] text-muted">{item.note}</span>}</div></div></div></div>; })}</>}</PagedRows>{!items.length && <div className="py-16 text-center"><p className="text-[12px] font-medium text-muted">{t("Bu gün için kayıt yok")}</p><p className="mt-1 text-[12px] text-muted">{t("Seçilen grafik türünde işlem bulunamadı.")}</p></div>}</div></div></aside></div>;
}

type CategoryFilter = "all" | "day" | "week" | "month" | "year";

function CategoryDetailDrawer({ category, onClose, transactions, store }: { category: Category | null; onClose: () => void; transactions: import("@/lib/types").Transaction[]; store: Store }) {
  const { t, money, shortDate } = useI18n();
  const navigation = usePeriod<CategoryFilter>("all");
  const { period: filter, setPeriod: setFilter, offset } = navigation;
  const [query, setQuery] = useState("");
  if (!category) return null;

  const range = getReportRange(filter, "", "", [], new Date(), offset);
  const filtered = transactions.filter((item) => {
    if (item.categoryId !== category.id) return false;
    const matchesQuery = `${item.title} ${item.note ?? ""}`.toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR"));
    if (!matchesQuery || filter === "all") return matchesQuery;
    return item.date >= range.start && item.date <= range.end;
  }).sort((a, b) => b.date.localeCompare(a.date));
  const total = filtered.reduce((sum, item) => sum + item.amount, 0);
  const filters: { id: CategoryFilter; label: string }[] = [{ id: "all", label: t("Tümü") }, { id: "day", label: t(filter === "day" && offset ? "Gün" : "Bugün") }, { id: "week", label: t("Hafta") }, { id: "month", label: t("Ay") }, { id: "year", label: t("Yıl") }];

  return <div className="fixed inset-0 z-50 bg-black/55" onMouseDown={onClose}><aside className="absolute inset-y-0 right-0 flex w-full max-w-[470px] flex-col border-l border-line bg-surface shadow-[-24px_0_70px_rgba(0,0,0,.38)]" onMouseDown={(event) => event.stopPropagation()}><div className="flex items-start justify-between border-b border-line p-5"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg" style={{ background: `${category.color}18`, color: category.color }}><Layers3 size={17}/></span><div><span className={`inline-flex rounded-full px-2 py-0.5 text-[12px] font-bold ${category.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{category.type === "income" ? t("Gelir kategorisi") : t("Gider kategorisi")}</span><h2 className="mt-2 text-[16px] font-semibold">{category.name}</h2><p className="mt-1 text-[12px] text-muted">{t("Bu kategoriye bağlı işlemler")}</p></div></div><button onClick={onClose} className="rounded-lg border border-line p-2 text-muted hover:bg-ink/[.04] hover:text-ink" aria-label={t("Kategori detayını kapat")}><X size={15}/></button></div><div className="border-b border-line p-4"><div className="relative"><Search size={14} className="absolute left-3 top-2.5 text-muted"/><input value={query} onChange={(event) => setQuery(event.target.value)} className="input py-2 pl-9 text-[12px]" placeholder={t("İşlem veya not ara...")}/></div><div className="mt-3 grid grid-cols-5 rounded-lg border border-line bg-surface-muted p-1">{filters.map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-lg px-1 py-1.5 text-[12px] font-semibold transition ${filter === item.id ? "bg-surface-muted text-success" : "text-muted hover:text-ink"}`}>{item.label}</button>)}</div>{filter !== "all" && <div className="mt-3"><PeriodNavigation {...navigation} range={range}/></div>}<div className="mt-4 flex items-end justify-between"><div><p className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{t("Filtrelenmiş toplam")}</p><p className={`mt-1 text-[23px] font-semibold tracking-[-.04em] ${category.type === "income" ? "text-success" : "text-danger"}`}>{money(total, store.currency)}</p></div><p className="mb-1 text-[12px] text-muted">{filtered.length} {t(" kayıt")}</p></div></div><div className="flex-1 overflow-y-auto p-4"><div className="space-y-2"><PagedRows key={JSON.stringify([filter,offset,query])} items={filtered}>{rows => <>{rows.map((item) => <div key={item.id} className="rounded-lg border border-line bg-surface-muted p-4"><div className="flex items-start gap-3"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${category.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{category.type === "income" ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>}</span><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><p className="truncate text-[12px] font-semibold">{item.title}</p><p className={`shrink-0 text-[12px] font-bold ${category.type === "income" ? "text-success" : "text-danger"}`}>{money(item.amount, store.currency)}</p></div><p className="mt-1 text-[12px] text-muted">{shortDate(item.date)}{item.note ? ` · ${item.note}` : ""}</p></div></div></div>)}</>}</PagedRows>{!filtered.length && <div className="py-16 text-center"><p className="text-[12px] font-medium text-muted">{t("İşlem bulunamadı")}</p><p className="mt-1 text-[12px] text-muted">{t("Arama veya dönem filtresini değiştirebilirsiniz.")}</p></div>}</div></div></aside></div>;
}

function TransactionsView({ transactions, categories, store, onAdd, onEdit }: { transactions: Transaction[]; categories: Category[]; store: Store; onAdd: () => void; onEdit: (transaction: Transaction) => void }) {
  const { t } = useI18n(); const [query, setQuery] = useState(""); const term = query.trim().toLocaleLowerCase("tr-TR");
  const page = useHistoryPage({ source: "transactions", storeIds: [store.id] }, transactions, term, Boolean(term),
    row => row.storeId === store.id && row.title.toLocaleLowerCase("tr-TR").includes(term));
  return <PageShell title={t("Tüm işlemler")} description={t("{0} mağazasındaki gelir ve gider kayıtları", [store.name])} action={<button onClick={onAdd} className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[12px] font-bold text-on-accent"><Plus size={14}/>{t("Yeni işlem")}</button>}><div className="panel rounded-xl p-4 md:p-5"><div className="relative max-w-xs"><Search size={14} className="absolute left-3 top-2.5 text-muted"/><input value={query} onChange={e => setQuery(e.target.value)} className="input py-2 pl-9 text-[12px]" placeholder={t("İşlem ara...")} /></div>{page.status !== "ready" ? <DataNotice status={page.status}/> : <>
    <TransactionTable transactions={page.rows} categories={categories} store={store} onEdit={onEdit}/>
    <Pagination {...page.pager}/>
  </>}</div></PageShell>; }

function CategoriesView({ categories, transactions, store, onAdd, onEdit, onSelect }: { categories: Category[]; transactions: import("@/lib/types").Transaction[]; store: Store; onAdd: () => void; onEdit: (category: Category) => void; onSelect: (category: Category) => void }) {
  const { t, money } = useI18n(); return <PageShell title={t("Kategoriler")} description={t("Gelir ve giderlerinizi size uygun başlıklarla düzenleyin")} action={<button onClick={onAdd} className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-[12px] font-bold text-on-accent"><Plus size={14}/>{t("Kategori oluştur")}</button>}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{categories.map(category => { const categoryTransactions = transactions.filter(t => t.categoryId === category.id); const total = categoryTransactions.reduce((s,t) => s+t.amount, 0); return <div key={category.id} role="button" tabIndex={0} onClick={() => onSelect(category)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onSelect(category); }} className="panel cursor-pointer rounded-xl p-4 transition  hover:border-line-strong focus:outline-none focus:ring-2 focus:ring-accent/20"><div className="flex items-start justify-between"><span className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: `${category.color}18`, color: category.color }}><Layers3 size={16}/></span><div className="flex items-center gap-2"><span className={`rounded-full px-2 py-1 text-[12px] font-semibold ${category.type === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>{category.type === "income" ? t("Gelir") : t("Gider")}</span><button onClick={(event) => { event.stopPropagation(); onEdit(category); }} onKeyDown={(event) => event.stopPropagation()} className="rounded-lg border border-line p-1.5 text-muted transition hover:border-line-strong hover:bg-ink/[.04] hover:text-ink" aria-label={t("{0} kategorisini düzenle", [category.name])}><Pencil size={12}/></button></div></div><p className="mt-5 text-[12px] font-semibold">{category.name}</p><p className="mt-1 text-[12px] text-muted">{categoryTransactions.length} {t(" işlem · Detayları görmek için açın")}</p><p className="mt-4 text-[15px] font-semibold">{money(total, store.currency)}</p></div>})}</div></PageShell>; }

function PageShell({ title, description, action, children }: { title: string; description: string; action: React.ReactNode; children: React.ReactNode }) { return <><div className="mb-5 flex items-center justify-between gap-4"><div><h2 className="text-[20px] font-semibold tracking-[-.03em]">{title}</h2><p className="mt-1 text-[12px] text-muted">{description}</p></div>{action}</div>{children}</>; }

function useSubmissionLock() {
  const { t } = useI18n();
  const lockRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const runOnce = async (action: () => Promise<void>) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    try {
      await action();
    } catch (error) {
      toast.error(t(error instanceof Error ? error.message : "İşlem kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin."));
    } finally {
      lockRef.current = false;
      setSubmitting(false);
    }
  };

  return { submitting, runOnce };
}

function TransactionModal({ open, onClose, transaction, type, setType, store, categories, onSubmit }: { open: boolean; onClose: () => void; transaction: Transaction | null; type: TransactionType; setType: (v: TransactionType) => void; store: Pick<Store, "id" | "name" | "currency">; categories: Category[]; onSubmit: (data: Omit<Transaction, "id">) => Promise<void> }) {
  const { t } = useI18n();
  const office = store.id === OFFICE.id;
  const matching = categories.filter(c => c.type === type);
  const [selectedId, setCategoryId] = useState(transaction?.categoryId ?? "");
  const categoryId = office && matching.length === 1 ? matching[0].id : selectedId;
  const { submitting, runOnce } = useSubmissionLock();
  const close = () => { if (!submitting) onClose(); };

  return <Modal open={open} onClose={close} title={transaction ? t("İşlemi düzenle") : office ? t("Ofis gideri ekle") : t("Yeni finansal kayıt")} description={office ? t(OFFICE.name) : transaction ? t("Yanlış girilen bilgileri düzeltip değişiklikleri kaydedin.") : t("{0} mağazası için gelir veya gider ekleyin.", [store.name])}>
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      void runOnce(async () => {
        const fields = new FormData(form);
        const title = String(fields.get("title") ?? "").trim();
        const amount = Number(fields.get("amount"));
        if (!title || !Number.isFinite(amount) || amount <= 0 || !matching.some(category => category.id === categoryId)) {
          toast.error(t("İşlem adı, tutar ve kategoriyi kontrol edin."));
          return;
        }
        try {
          await onSubmit({ storeId: store.id, type, title, amount, categoryId, date: String(fields.get("date")), note: String(fields.get("note") || "") });
        } catch {
          toast.error(t("İşlem kaydedilemedi. Bilgilerinizi ve bağlantınızı kontrol edip tekrar deneyin."));
        }
      });
    }}>
      {!office && <div className="grid grid-cols-2 rounded-lg bg-surface-muted p-1">
        {(["income", "expense"] as const).map(value => <button disabled={submitting || Boolean(transaction?.orderId)} type="button" key={value} onClick={() => { if (value !== type) { setType(value); setCategoryId(""); } }} className={`rounded-lg py-2 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${type === value ? (value === "income" ? "bg-success-soft text-success" : "bg-danger-soft text-danger") : "text-muted"}`}>{value === "income" ? t("Gelir") : t("Gider")}</button>)}
      </div>}
      {transaction?.orderId && <p className="text-[12px] leading-5 text-muted">{t("Bu kayıt bir siparişe bağlıdır; işlem türü sabittir. Tutar değişikliği ilgili siparişe de yansır.")}</p>}
      <Field label={t("İşlem adı")}><input required disabled={submitting} name="title" defaultValue={transaction?.title ?? ""} className="input" placeholder={office ? t("Örn. İnternet faturası") : type === "income" ? t("Örn. Shopify satışları") : t("Örn. Meta reklam harcaması")}/></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tutar ({0})", [store.currency])}><input required disabled={submitting} min="0.01" step="0.01" type="number" name="amount" defaultValue={transaction?.amount ?? ""} className="input" placeholder="0,00"/></Field>
        <Field label={t("Tarih")}><input required disabled={submitting} type="date" name="date" defaultValue={transaction?.date ?? format(new Date(), "yyyy-MM-dd")} className="input"/></Field>
      </div>
      {(!office || matching.length > 1) && <Field label={t("Kategori")}><select required disabled={submitting} name="categoryId" value={matching.some(category => category.id === categoryId) ? categoryId : ""} onChange={event => setCategoryId(event.target.value)} className="input"><option value="">{t("Kategori seçin")}</option>{matching.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></Field>}
      {!matching.length && <p className="text-[12px] text-warning">{t("Bu işlem türü için önce Kategoriler bölümünden bir kategori oluşturun.")}</p>}
      <Field label={t("Not (isteğe bağlı)")}><textarea disabled={submitting} name="note" defaultValue={transaction?.note ?? ""} className="input min-h-20 resize-none" placeholder={t("Kısa bir açıklama ekleyin...")}/></Field>
      <div className="flex gap-2">
        <button type="button" onClick={close} disabled={submitting} className="rounded-lg border border-line px-4 py-3 text-[12px] font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-60">{t("Vazgeç")}</button>
        <button disabled={submitting || !matching.length} className="flex-1 rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-60">{submitting ? t("Kaydediliyor…") : transaction ? t("Değişiklikleri kaydet") : t("Kaydı oluştur")}</button>
      </div>
    </form>
  </Modal>;
}

function StoreModal({ open, onClose, onSubmit, folders }: { open: boolean; onClose: () => void; folders: StoreFolder[]; onSubmit: (data: Omit<Store, "id">) => Promise<void> }) {
  const { t } = useI18n();
  const { submitting, runOnce } = useSubmissionLock();
  const close = () => { if (!submitting) onClose(); };
  return <Modal open={open} onClose={close} title={t("Yeni mağaza")} description={t("Shopify mağazanız için ayrı bir finans çalışma alanı oluşturun.")}><form className="space-y-4" onSubmit={(event) => {
    event.preventDefault(); const form = event.currentTarget;
    void runOnce(async () => {
      const data = new FormData(form);
      try { await onSubmit({ name: String(data.get("name")).trim(), domain: String(data.get("domain")).trim(), currency: String(data.get("currency")) as Store["currency"], status: "active", color: String(data.get("color")), folderId: String(data.get("folderId") ?? "") || null }); }
      catch (error) { toast.error(t(error instanceof Error ? error.message : t("Mağaza oluşturulamadı."))); }
    });
  }}><Field label={t("Mağaza adı")}><input required disabled={submitting} name="name" className="input" placeholder={t("Örn. North Atelier")}/></Field><Field label={t("Mağaza domaini")}><input required disabled={submitting} name="domain" className="input" placeholder="magazam.myshopify.com"/></Field><Field label={t("Klasör (isteğe bağlı)")}><select disabled={submitting} name="folderId" className="input"><option value="">{t("Klasörsüz")}</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></Field><div className="grid grid-cols-[1fr_70px] gap-3"><Field label={t("Para birimi")}><select disabled={submitting} name="currency" defaultValue="AZN" className="input"><option>AZN</option><option>USD</option><option>EUR</option><option>TRY</option></select></Field><Field label={t("Renk")}><input disabled={submitting} type="color" name="color" defaultValue="#2dd4bf" className="input h-[39px] p-1.5"/></Field></div><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Oluşturuluyor…") : t("Mağazayı oluştur")}</button></form></Modal>;
}

function CategoryModal({ open, onClose, storeId, category, onSubmit }: { open: boolean; onClose: () => void; storeId: string; category: Category | null; onSubmit: (data: Omit<Category, "id">) => Promise<void> }) {
  const { t } = useI18n();
  const { submitting, runOnce } = useSubmissionLock();
  return <Modal open={open} onClose={onClose} title={category ? t("Kategoriyi düzenle") : t("Yeni kategori")} description={category ? t("Kategori adı, türü ve rapor rengini güncelleyin.") : t("Raporlarda kullanacağınız özel bir gelir veya gider başlığı ekleyin.")}><form className="space-y-4" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; void runOnce(async () => { const f = new FormData(form); await onSubmit({ storeId, name: String(f.get("name")), type: String(f.get("type")) as TransactionType, color: String(f.get("color")) }); }); }}><Field label={t("Kategori adı")}><input required disabled={submitting} name="name" defaultValue={category?.name ?? ""} className="input" placeholder={t("Örn. Influencer reklamları")}/></Field><div className="grid grid-cols-[1fr_70px] gap-3"><Field label={t("Kategori tipi")}><select disabled={submitting} name="type" defaultValue={category?.type ?? "expense"} className="input"><option value="expense">{t("Gider")}</option><option value="income">{t("Gelir")}</option></select></Field><Field label={t("Renk")}><input disabled={submitting} type="color" name="color" defaultValue={category?.color ?? "#f4b860"} className="input h-[39px] p-1.5"/></Field></div><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-60">{submitting ? t("Kaydediliyor…") : category ? t("Değişiklikleri kaydet") : t("Kategoriyi oluştur")}</button></form></Modal>;
}
