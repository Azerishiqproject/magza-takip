"use client";

import { useI18n } from "./language-provider";
import { getIntlLocale } from "@/lib/i18n";

import { DataNotice, Pagination, useHistoryPage } from "./pagination";
import { useOrderCounts } from "@/hooks/use-finance-counts";
import { useRef, useState } from "react";
import { CalendarDays, Check, CheckCircle2, Clock3, MapPin, MessageCircle, PackageCheck, Pencil, PhoneOutgoing, Plus, Search, Trash2, UserRound, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PeriodNavigation, usePeriod } from "./period-navigation";
import { getReportRange, orderCreatedDate } from "@/lib/store-analytics";
import { orderProductLabel } from "@/lib/order-items";
import { calculateOrderProfitability } from "@/lib/order-profitability";
import { OrderProductFields, submittedOrderItems } from "./order-product-fields";
import type { NewOrder, Order, OrderChanges, OrderStage, Product, Store } from "@/lib/types";
import { Field, Modal } from "./modal";

type Filter = "active" | "completed" | "cancelled" | "all";
type DateFilter = "all" | "day" | "week" | "month" | "custom";

const inputDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const steps: { stage: Exclude<OrderStage, "new">; title: string; description: string; icon: typeof Check }[] = [
  { stage: "contacted", title: "Kişiye yazıldı", description: "Müşteriyle iletişime geçildi", icon: PhoneOutgoing },
  { stage: "responded", title: "Geri dönüş alındı", description: "Müşteri cevabı ve notu", icon: MessageCircle },
  { stage: "addressed", title: "Konum ve kargo", description: "Adres alındı, kargo gideri girildi", icon: MapPin },
  { stage: "delivered", title: "Teslim edildi", description: "Gelir ve kargo finansa aktarılır", icon: PackageCheck },
];

const stageOrder: OrderStage[] = ["new", "contacted", "responded", "addressed", "delivered"];

type Props = {
  store: Store;
  orders: Order[];
  products: Product[];
  costProducts?: Product[];
  stores?: Store[];
  onProducts: () => void;
  onAdd: (order: NewOrder) => Promise<Order>;
  onStage: (id: string, stage: OrderStage, details?: Partial<Pick<Order, "responseNote" | "addressNote" | "shippingCost">>) => Promise<void>;
  onEdit: (id: string, details: Partial<Pick<Order, "responseNote" | "addressNote" | "shippingCost">>) => Promise<void>;
  onUpdate: (id: string, details: OrderChanges) => Promise<{ persisted: boolean }>;
  onDelete: (id: string) => Promise<{ persisted: boolean }>;
  onComplete: (id: string) => Promise<void>;
  onCancel: (id: string, chargeShipping: boolean, note: string) => Promise<void>;
};

export function OrdersView({ store, orders, products, costProducts = products, stores = [store], onProducts, onAdd, onStage, onEdit, onUpdate, onDelete, onComplete, onCancel }: Props) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>("active");
  const navigation = usePeriod<DateFilter>("all");
  const { period: dateFilter, setPeriod: setDateFilter, offset } = navigation;
  const [customStart, setCustomStart] = useState(() => { const date = new Date(); date.setDate(date.getDate() - 30); return inputDate(date); });
  const [customEnd, setCustomEnd] = useState(() => inputDate(new Date()));
  const [query, setQuery] = useState("");
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [action, setAction] = useState<"response" | "address" | "delivery" | "cancel" | "edit" | "delete" | null>(null);
  const [editingAction, setEditingAction] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionLock = useRef(false);
  const range = getReportRange(dateFilter, customStart, customEnd, [], new Date(), offset);
  const term = query.trim().toLocaleLowerCase("tr-TR");
  const page = useHistoryPage({
    source: "orders", storeIds: [store.id], status: filter === "all" ? undefined : filter,
  }, orders, JSON.stringify([term, dateFilter, range.start, range.end]), !!term || dateFilter !== "all", item => {
    const day = orderCreatedDate(item);
    return item.storeId === store.id && (filter === "all" || item.status === filter)
      && (dateFilter === "all" || (!!day && day >= range.start && day <= range.end))
      && (!term || `${item.customerName} ${item.product}`.toLocaleLowerCase("tr-TR").includes(term));
  });
  const filtered = page.rows;
  const selected = filtered.find(item => item.id === selectedId) ?? null;
  const [revision, setRevision] = useState(0);
  const counts = useOrderCounts(store.id, orders, revision);

  const run = async (job: () => Promise<void>) => {
    if (submissionLock.current) return;
    submissionLock.current = true;
    setSubmitting(true);
    try { await job(); setRevision(value => value + 1); } catch (error) { toast.error(t(error instanceof Error ? error.message : t("İşlem kaydedilemedi. Tekrar deneyin."))); } finally { submissionLock.current = false; setSubmitting(false); }
  };

  const advance = async (order: Order, stage: Exclude<OrderStage, "new">) => {
    if (order.status === "cancelled") return;
    const currentIndex = stageOrder.indexOf(order.stage);
    const targetIndex = stageOrder.indexOf(stage);
    const isNext = order.status === "active" && currentIndex + 1 === targetIndex;
    const isEditable = currentIndex >= targetIndex && (stage === "responded" || stage === "addressed");
    if (!isNext && !isEditable) return;
    setSelectedId(order.id);
    setEditingAction(isEditable);
    if (isEditable) {
      setAction(stage === "responded" ? "response" : "address");
      return;
    }
    if (stage === "contacted") {
      await run(async () => { await onStage(order.id, stage); toast.success(t("Kişiye yazıldı olarak işaretlendi")); });
    } else setAction(stage === "responded" ? "response" : stage === "addressed" ? "address" : "delivery");
  };

  const closeAction = () => { if (!submitting) setAction(null); };

  return <>
    <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><h2 className="text-[20px] font-semibold tracking-[-.03em]">{t("Siparişler")}</h2><p className="mt-1 text-[12px] text-muted">{t("Siparişi ilk kayıttan teslimata kadar takip edin; teslim edilenler otomatik olarak finansa işlensin.")}</p></div>
      <button onClick={() => setNewOrderOpen(true)} className="flex w-fit items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-[12px] font-bold text-on-accent"><Plus size={14}/>{t("Yeni sipariş")}</button>
    </div>

    <div className="mb-4 grid gap-3 sm:grid-cols-3">
      <SummaryCard label={t("Devam eden")} value={counts?.active ?? "—"} icon={Clock3} color="var(--info)" />
      <SummaryCard label={t("Tamamlanan")} value={counts?.completed ?? "—"} icon={CheckCircle2} color="var(--success)" />
      <SummaryCard label={t("İptal edilen")} value={counts?.cancelled ?? "—"} icon={XCircle} color="var(--danger)" />
    </div>

    <div className="panel rounded-xl p-3 md:p-4">
      <div className="mb-4 border-b border-line pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1">
            {([{ id: "active", label: t("Devam eden") }, { id: "completed", label: t("Tamamlanan") }, { id: "cancelled", label: t("İptal") }, { id: "all", label: t("Tümü") }] as const).map((item) => <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-lg px-3 py-2 text-[12px] font-semibold transition ${filter === item.id ? "bg-surface-muted text-success" : "text-muted hover:text-ink"}`}>{item.label}</button>)}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-[180px]"><CalendarDays size={15} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-muted"/><select aria-label={t("Oluşturulma tarihi filtresi")} value={dateFilter} onChange={(event) => setDateFilter(event.target.value as DateFilter)} className="input py-2 text-[12px]" style={{ paddingLeft: "2.6rem", paddingRight: "2.25rem" }}><option value="all">{t("Tüm tarihler")}</option><option value="day">{t(dateFilter === "day" && offset ? "Gün" : "Bugün oluşturulan")}</option><option value="week">{t(dateFilter === "week" && offset ? "Hafta" : "Bu hafta oluşturulan")}</option><option value="month">{t(dateFilter === "month" && offset ? "Ay" : "Bu ay oluşturulan")}</option><option value="custom">{t("Özel tarih aralığı")}</option></select></div>
            <div className="relative w-full sm:w-64"><Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-muted"/><input value={query} onChange={(event) => setQuery(event.target.value)} className="input py-2 text-[12px]" style={{ paddingLeft: "2.6rem" }} placeholder={t("Kişi veya sipariş ara...")}/></div>
          </div>
        </div>
        <div className="mt-3 flex justify-end empty:hidden"><PeriodNavigation {...navigation} range={range}/></div>
        {dateFilter === "custom" && <div className="mt-3 flex flex-wrap items-end justify-end gap-2"><label className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{t("Başlangıç")}<input type="date" value={customStart} max={customEnd} onChange={(event) => setCustomStart(event.target.value)} className="input mt-1 block py-2 text-[12px]"/></label><label className="text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{t("Bitiş")}<input type="date" value={customEnd} min={customStart} onChange={(event) => setCustomEnd(event.target.value)} className="input mt-1 block py-2 text-[12px]"/></label></div>}
      </div>

      <DataNotice status={page.status}/>
      <div className="grid gap-3">
        {filtered.map((order) => <OrderCard key={order.id} order={order} store={store} products={costProducts} stores={stores} submitting={submitting} onAdvance={(stage) => void advance(order, stage)} onEdit={() => { setSelectedId(order.id); setAction("edit"); }} onDelete={() => { setSelectedId(order.id); setAction("delete"); }} onCancel={() => { setSelectedId(order.id); setAction("cancel"); }}/>) }
      </div>
      {page.status === "ready" && <Pagination {...page.pager}/>}
      {page.status === "ready" && !filtered.length && <div className="py-16 text-center"><PackageCheck className="mx-auto text-muted" size={28}/><p className="mt-3 text-[12px] font-semibold text-muted">{t("Bu filtrelerde sipariş yok")}</p><p className="mt-1 text-[12px] text-muted">{t("Durum, tarih veya arama filtresini değiştirebilirsiniz.")}</p></div>}
    </div>

    {newOrderOpen && <NewOrderModal open products={products} onProducts={onProducts} store={store} submitting={submitting} onClose={() => { if (!submitting) setNewOrderOpen(false); }} onSubmit={(data) => run(async () => { await onAdd(data); page.reset(); setNewOrderOpen(false); setFilter("active"); toast.success(t("Sipariş oluşturuldu; stok düşüldü")); })}/>}
    {action === "edit" && selected && <EditOrderModal products={products} key={selected.id} order={selected} store={store} submitting={submitting} onClose={closeAction} onSubmit={(changes) => void run(async () => { const result = await onUpdate(selected.id, changes); setAction(null); if (result.persisted) toast.success(t("Sipariş ve bağlı finans kayıtları güncellendi")); else toast.info(t("Sipariş demo modunda güncellendi; değişiklikler bu oturumda geçerli.")); })}/>}
    <Modal open={action === "delete" && Boolean(selected)} onClose={closeAction} title={t("Siparişi sil")} description={t("Sipariş ve ona bağlı gelir/kargo gideri kayıtları silinir. Düşülen stok geri eklenir. Bu işlem geri alınamaz.")}>
      <p className="mb-4 text-[12px] text-ink">{selected?.customerName} · {selected && orderProductLabel(selected)}</p>
      <div className="flex gap-2"><button disabled={submitting} onClick={closeAction} className="flex-1 rounded-lg border border-line py-3 text-[12px] disabled:opacity-60">{t("Vazgeç")}</button><button disabled={submitting || !selected} onClick={() => selected && void run(async () => { const result = await onDelete(selected.id); setAction(null); setSelectedId(null); if (result.persisted) toast.success(t("Sipariş ve bağlı finans kayıtları silindi")); else toast.info(t("Sipariş demo modunda silindi; değişiklikler bu oturumda geçerli.")); })} className="flex-1 rounded-lg bg-danger py-3 text-[12px] font-bold text-on-danger disabled:opacity-60">{submitting ? t("Siliniyor…") : t("Siparişi sil")}</button></div>
    </Modal>
    <ResponseModal key={`response-${selectedId}`} open={action === "response"} editing={editingAction} initialNote={selected?.responseNote ?? ""} submitting={submitting} onClose={closeAction} onSubmit={(note) => selected && run(async () => { if (editingAction) await onEdit(selected.id, { responseNote: note }); else await onStage(selected.id, "responded", { responseNote: note }); setAction(null); toast.success(editingAction ? t("Geri dönüş notu güncellendi") : t("Geri dönüş kaydedildi")); })}/>
    <AddressModal key={`address-${selectedId}`} open={action === "address"} editing={editingAction} initialAddress={selected?.addressNote ?? ""} initialShipping={selected?.shippingCost ?? 0} store={store} submitting={submitting} onClose={closeAction} onSubmit={(addressNote, shippingCost) => selected && run(async () => { if (editingAction) await onEdit(selected.id, { addressNote, shippingCost }); else await onStage(selected.id, "addressed", { addressNote, shippingCost }); setAction(null); toast.success(editingAction ? t("Konum ve kargo bilgisi güncellendi") : t("Konum ve kargo bilgisi kaydedildi")); })}/>
    <DeliveryModal open={action === "delivery"} order={selected} store={store} submitting={submitting} onClose={closeAction} onConfirm={() => selected && run(async () => { await onComplete(selected.id); setAction(null); setFilter("completed"); toast.success(t("Sipariş tamamlandı; gelir ve kargo finansa aktarıldı")); })}/>
    <CancelModal key={`cancel-${selectedId}`} open={action === "cancel"} order={selected} store={store} submitting={submitting} onClose={closeAction} onConfirm={(charge, note) => selected && run(async () => { await onCancel(selected.id, charge, note); setAction(null); setFilter("cancelled"); toast.success(t("Sipariş iptal edildi")); })}/>
  </>;
}

function SummaryCard({ label, value, icon: Icon, color }: { label: string; value: number | string; icon: typeof Clock3; color: string }) {
  return <div className="panel flex items-center gap-3 rounded-xl p-4"><span className="grid h-9 w-9 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${color} 10%, transparent)`, color }}><Icon size={16}/></span><div><p className="text-[12px] text-muted">{label}</p><p className="mt-0.5 text-[18px] font-semibold">{value}</p></div></div>;
}

function OrderCard({ order, store, products, stores, submitting, onAdvance, onCancel, onEdit, onDelete }: { order: Order; store: Store; products: Product[]; stores: Store[]; submitting: boolean; onAdvance: (stage: Exclude<OrderStage, "new">) => void; onCancel: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t, money, reportMoney } = useI18n();
  const currentIndex = stageOrder.indexOf(order.stage);
  const costs = calculateOrderProfitability(store, order, products, order.amount, `order:${order.id}`, stores);
  const progress = order.status === "cancelled" ? 0 : (currentIndex / (stageOrder.length - 1)) * 100;
  return <article className="rounded-xl border border-line bg-surface p-4">
    <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-success-soft text-success"><UserRound size={16}/></span><div className="min-w-0"><p className="truncate text-[12px] font-semibold">{order.customerName}</p><p className="mt-1 break-words text-[12px] leading-4 text-muted">{orderProductLabel(order)}</p><p className="mt-1.5 flex items-center gap-1 text-[12px] text-muted"><CalendarDays size={9}/>{new Intl.DateTimeFormat(getIntlLocale(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(order.createdAt))}</p></div></div><div className="text-right"><p className="text-[12px] font-bold text-ink">{money(order.amount, store.currency)}</p><StatusBadge status={order.status}/></div></div>
    {order.status !== "cancelled" && <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 rounded-lg bg-success-soft p-3 text-[12px] text-muted"><span>{t("Kargo ve paket dahil maliyet:")} <strong className="text-ink">{costs.totalCost === null ? t("Alış fiyatı / ürün bilgisi eksik") : reportMoney(costs.totalCost, store.currency)}</strong></span><span>{t("Başa baş ROAS: ")}<strong className="text-warning">{costs.breakEven === null ? "—" : `${costs.breakEven.toLocaleString(getIntlLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`}</strong></span>{store.currency === "AZN" && <span>{t("Sipariş başına 4 ₼ kargo + 1 ₼ paket dahil")}</span>}</div>}
    <div className="my-4 h-1 overflow-hidden rounded-full bg-surface-muted"><div className={`h-full rounded-full ${order.status === "cancelled" ? "bg-danger" : "bg-accent"}`} style={{ width: `${progress}%` }}/></div>
    <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map(({ stage, title, description, icon: Icon }, index) => {
        const stepIndex = index + 1;
        const done = order.status === "completed" || (order.status !== "cancelled" && currentIndex >= stepIndex);
        const next = order.status === "active" && currentIndex + 1 === stepIndex;
        const editable = order.status !== "cancelled" && done && (stage === "responded" || stage === "addressed");
        return <button key={stage} disabled={(!next && !editable) || submitting} onClick={() => onAdvance(stage)} title={editable ? t("{0} bilgilerini düzenle", [t(title)]) : undefined} className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${done ? `border-success/25 bg-success-soft ${editable ? "hover:border-success/25 hover:bg-success-soft" : "cursor-default"}` : next ? "border-success/25 bg-success-soft hover:border-success/25" : "cursor-not-allowed border-line bg-surface-muted opacity-55"}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${done ? "bg-success-soft text-success" : next ? "bg-success-soft text-success" : "bg-surface-muted text-muted"}`}>{done ? <Check size={13}/> : <Icon size={13}/>}</span><span className="min-w-0 flex-1"><span className="block text-[12px] font-semibold">{t(title)}</span><span className="mt-0.5 block truncate text-[12px] text-muted">{t(description)}</span></span>{editable && <Pencil size={11} className="shrink-0 text-muted"/>}</button>;
      })}
    </div>
    {Boolean(order.responseNote || order.addressNote || order.shippingCost) && <div className="mt-3 rounded-lg bg-surface-muted p-3 text-[12px] leading-4 text-muted">{order.responseNote && <p><span className="text-muted">{t("Geri dönüş:")}</span> {order.responseNote}</p>}{order.addressNote && <p><span className="text-muted">{t("Konum:")}</span> {order.addressNote}</p>}{Boolean(order.shippingCost) && <p><span className="text-muted">{t("Kargo:")}</span> {money(order.shippingCost ?? 0, store.currency)}</p>}</div>}
    <div className="mt-3 flex flex-wrap justify-end gap-3 border-t border-line pt-3">
      <button disabled={submitting} onClick={onEdit} aria-label={t("{0} siparişini düzenle", [order.customerName])} className="flex items-center gap-1.5 text-[12px] font-semibold text-success disabled:opacity-50"><Pencil size={12}/>{t("Düzenle")}</button>
      {order.status === "active" && <button disabled={submitting} onClick={onCancel} className="text-[12px] font-semibold text-danger hover:text-danger disabled:opacity-50">{t("Siparişi iptal et")}</button>}
      <button disabled={submitting} onClick={onDelete} aria-label={t("{0} siparişini sil", [order.customerName])} className="flex items-center gap-1.5 text-[12px] font-semibold text-danger disabled:opacity-50"><Trash2 size={12}/>{t("Sil")}</button>
    </div>
    {order.status === "cancelled" && <div className="mt-3 rounded-lg border border-danger/30 bg-danger-soft p-3 text-[12px] text-danger"><p>{t("İptal edildi")}{order.cancelledShippingCharged ? t(" · Kargo giderlere işlendi") : t(" · Kargo gideri işlenmedi")}</p>{order.cancellationNote && <p className="mt-1 text-muted">{order.cancellationNote}</p>}</div>}
  </article>;
}

function StatusBadge({ status }: { status: Order["status"] }) {
  const { t } = useI18n(); const config = status === "active" ? [t("Devam ediyor"), "bg-surface-muted text-info"] : status === "completed" ? [t("Tamamlandı"), "bg-success-soft text-success"] : [t("İptal edildi"), "bg-danger-soft text-danger"]; return <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[12px] font-bold ${config[1]}`}>{config[0]}</span>; }

function NewOrderModal({ open, store, products, submitting, onClose, onSubmit, onProducts }: { open: boolean; store: Store; products: Product[]; submitting: boolean; onClose: () => void; onSubmit: (data: NewOrder) => void; onProducts: () => void }) {
  const { t } = useI18n();
  const available = products.some((item) => item.active && item.stock > 0);
  return <Modal open={open} onClose={onClose} title={t("Yeni sipariş")} description={t("Ürün ekle ile aynı siparişe birden fazla ürün ekleyin; her ürünün stoğu otomatik düşsün.")}>
    {!available ? <div className="space-y-4"><p className="text-[12px] leading-5 text-muted">{t("Bu mağazada satışa açık ve stokta olan ürün yok. Önce ürün oluşturun veya stok ekleyin.")}</p><button onClick={onProducts} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent">{t("Ürün ve stok ekle")}</button></div> : <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      onSubmit({ storeId: store.id, customerName: String(data.get("customerName") ?? "").trim(), items: submittedOrderItems(data), amount: Number(data.get("amount")) });
    }}><Field label={t("Kişi adı")}><input autoFocus required disabled={submitting} name="customerName" className="input" placeholder={t("Örn. Aylin Məmmədova")}/></Field><OrderProductFields products={products} submitting={submitting} currency={store.currency}/><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Oluşturuluyor…") : t("Siparişi oluştur")}</button></form>}
  </Modal>;
}

function EditOrderModal({ order, store, products, submitting, onClose, onSubmit }: { order: Order; store: Store; products: Product[]; submitting: boolean; onClose: () => void; onSubmit: (changes: OrderChanges) => void }) {
  const { t } = useI18n();
  return <Modal open onClose={onClose} title={t("Siparişi düzenle")} description={t("Ürün veya adet değişirse stok farkı uygulanır. Tamamlanan siparişin finans kayıtları da güncellenir.")}>
    <form className="space-y-4" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      onSubmit({ customerName: String(data.get("customerName")).trim(), ...(data.getAll("itemProductId").some((value) => String(value)) ? { items: submittedOrderItems(data) } : { product: String(data.get("product") ?? "").trim() }), amount: Number(data.get("amount")), shippingCost: Number(data.get("shippingCost")), responseNote: String(data.get("responseNote") ?? "").trim(), addressNote: String(data.get("addressNote") ?? "").trim(), ...(order.status === "cancelled" ? { cancellationNote: String(data.get("cancellationNote") ?? "").trim(), cancelledShippingCharged: data.get("chargeShipping") === "on" } : {}) });
    }}>
      <Field label={t("Kişi adı")}><input autoFocus required disabled={submitting} name="customerName" defaultValue={order.customerName} className="input"/></Field>
      <OrderProductFields products={products} order={order} submitting={submitting} currency={store.currency}/>
      <Field label={`Kargo (${store.currency})`}><input required disabled={submitting} min="0" step="0.01" type="number" name="shippingCost" defaultValue={order.shippingCost ?? 0} className="input"/></Field>
      <Field label={t("Geri dönüş notu")}><textarea disabled={submitting} name="responseNote" defaultValue={order.responseNote ?? ""} className="input min-h-16 resize-none"/></Field>
      <Field label={t("Konum / adres")}><textarea disabled={submitting} name="addressNote" defaultValue={order.addressNote ?? ""} className="input min-h-16 resize-none"/></Field>
      {order.status === "cancelled" && <><Field label={t("İptal notu")}><textarea disabled={submitting} name="cancellationNote" defaultValue={order.cancellationNote ?? ""} className="input min-h-16 resize-none"/></Field><label className="flex items-center gap-2 text-[12px] text-muted"><input disabled={submitting} type="checkbox" name="chargeShipping" defaultChecked={order.cancelledShippingCharged}/>{t("Kargo masrafını giderlere işle")}</label></>}
      <div className="flex gap-2"><button type="button" disabled={submitting} onClick={onClose} className="rounded-lg border border-line px-4 py-3 text-[12px] disabled:opacity-60">{t("Vazgeç")}</button><button disabled={submitting} className="flex-1 rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Kaydediliyor…") : t("Değişiklikleri kaydet")}</button></div>
    </form>
  </Modal>;
}

function ResponseModal({ open, editing, initialNote, submitting, onClose, onSubmit }: { open: boolean; editing: boolean; initialNote: string; submitting: boolean; onClose: () => void; onSubmit: (note: string) => void }) {
  const { t } = useI18n(); return <Modal open={open} onClose={onClose} title={editing ? t("Geri dönüşü düzenle") : t("Müşteri geri dönüşü")} description={t("Gelen cevabı veya önemli detayları siparişe not edin.")}><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(String(new FormData(event.currentTarget).get("note") || "").trim()); }}><Field label={t("Geri dönüş notu (isteğe bağlı)")}><textarea autoFocus disabled={submitting} name="note" defaultValue={initialNote} className="input min-h-28 resize-none" placeholder={t("Müşterinin cevabı, talebi veya konuşma özeti...")}/></Field><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{editing ? t("Değişiklikleri kaydet") : t("Aşamayı tamamla")}</button></form></Modal>; }

function AddressModal({ open, editing, initialAddress, initialShipping, store, submitting, onClose, onSubmit }: { open: boolean; editing: boolean; initialAddress: string; initialShipping: number; store: Store; submitting: boolean; onClose: () => void; onSubmit: (note: string, shipping: number) => void }) {
  const { t } = useI18n(); return <Modal open={open} onClose={onClose} title={editing ? t("Konum ve kargoyu düzenle") : t("Konum ve kargo")} description={t("Teslimat bilgisini ve bu siparişe ait kargo giderini kaydedin.")}><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); onSubmit(String(data.get("addressNote")).trim(), Number(data.get("shippingCost"))); }}><Field label={t("Konum / adres notu")}><textarea required disabled={submitting} name="addressNote" defaultValue={initialAddress} className="input min-h-20 resize-none" placeholder={t("Şehir, bölge veya teslimat notu...")}/></Field><Field label={`Kargo gideri (${store.currency})`}><input required disabled={submitting} min="0" step="0.01" type="number" name="shippingCost" defaultValue={initialShipping} className="input" placeholder="0,00"/></Field><p className="rounded-lg bg-success-soft p-3 text-[12px] leading-4 text-muted">{editing && initialShipping > 0 ? t("Sipariş teslim edildiyse değişen kargo tutarı finans kayıtlarında da otomatik güncellenir.") : t("Bu gider henüz finansa eklenmez. Sipariş teslim edilince veya iptal sırasında siz onaylarsanız giderlere yansır.")}</p><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{editing ? t("Değişiklikleri kaydet") : t("Konum aşamasını tamamla")}</button></form></Modal>; }

function DeliveryModal({ open, order, store, submitting, onClose, onConfirm }: { open: boolean; order: Order | null; store: Store; submitting: boolean; onClose: () => void; onConfirm: () => void }) {
  const { t, money } = useI18n(); return <Modal open={open} onClose={onClose} title={t("Teslimatı onayla")} description={t("Bu işlem siparişi kapatır ve finans kayıtlarını oluşturur.")}>{order && <div className="space-y-4"><div className="rounded-lg border border-line bg-surface-muted p-4"><p className="text-[12px] font-semibold">{order.customerName} — {orderProductLabel(order)}</p><div className="mt-3 flex justify-between text-[12px]"><span className="text-muted">{t("Gelire eklenecek")}</span><span className="font-bold text-success">+{money(order.amount, store.currency)}</span></div><div className="mt-2 flex justify-between text-[12px]"><span className="text-muted">{t("Gidere eklenecek kargo")}</span><span className="font-bold text-danger">-{money(order.shippingCost ?? 0, store.currency)}</span></div></div><button disabled={submitting} onClick={onConfirm} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Finansa aktarılıyor…") : t("Teslim edildi, finansa aktar")}</button></div>}</Modal>; }

function CancelModal({ open, order, store, submitting, onClose, onConfirm }: { open: boolean; order: Order | null; store: Store; submitting: boolean; onClose: () => void; onConfirm: (charge: boolean, note: string) => void }) {
  const { t, money } = useI18n(); const [charge, setCharge] = useState(false); return <Modal open={open} onClose={onClose} title={t("Siparişi iptal et")} description={t("Sipariş gelire yansımaz ve düşülen stok geri eklenir. Kargo masrafını giderlere ekleyebilirsiniz.")}>{order && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onConfirm(charge, String(new FormData(event.currentTarget).get("note") || "").trim()); }}><div className={`rounded-lg border p-3 ${order.shippingCost ? "border-danger/30 bg-danger-soft" : "border-line bg-surface"}`}><div className="flex items-center justify-between"><div><p className="text-[12px] font-semibold">{t("Kargo masrafı giderlere girsin mi?")}</p><p className="mt-1 text-[12px] text-muted">{t("Kayıtlı kargo: ")}{money(order.shippingCost ?? 0, store.currency)}</p></div><button type="button" disabled={!order.shippingCost} onClick={() => setCharge(!charge)} className={`relative h-6 w-11 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${charge ? "bg-danger" : "bg-surface-muted"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${charge ? "left-6" : "left-1"}`}/></button></div></div><Field label={t("İptal notu (isteğe bağlı)")}><textarea disabled={submitting} name="note" className="input min-h-20 resize-none" placeholder={t("Müşteri reddetti, ulaşılamadı...")}/></Field><button disabled={submitting} className="w-full rounded-lg bg-danger py-3 text-[12px] font-bold text-on-danger disabled:opacity-60">{submitting ? t("İptal ediliyor…") : t("Siparişi iptal et")}</button></form>}</Modal>; }
