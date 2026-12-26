"use client";

import { Check, Download, MapPin, MessageCircle, PackageCheck, PackageSearch, PackageX, PhoneCall, RotateCw, SearchX, Truck, Undo2 } from "lucide-react";
import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import { bulkChoices, bulkOutcome, bulkPlan, keepShown, orderActions, orderKey, toggleKeys } from "@/lib/whatsapp/actions";
import { ask, callsForRefresh, read, readOrders, send, sendBulk, type OrderPages } from "@/lib/whatsapp/client";
import { csvName, ordersCsv } from "@/lib/whatsapp/csv";
import { countAll, countOf, customerName, dayAndClock, historyOf, ORDER_STATUSES, orderLabel, phone, safeUrl, stageLine, telLink, TO_CALL, tracking } from "@/lib/whatsapp/format";
import type { Message } from "@/lib/whatsapp/messages";
import { t } from "@/lib/whatsapp/text";
import type { BulkAction, BulkResult, Order, OrderAction, OrderExport, OrderFilterStatus, StoreStatus } from "@/lib/whatsapp/types";
import { Button, Confirm, Empty, LoadError, Pill, Stale } from "../brand-publisher/ui";
import type { ChatRef } from "./chats";
import { chip, ICON_LINK, IconButton, LINK_BUTTON, Outside, Phrase, refreshAll, saveFile, SearchBox, useBot, useBotAction, Wait } from "./ui";

const PAGE = 50;
export type OrderFilter = { status: OrderFilterStatus | ""; q: string };
/** What is asked about first: a confirmation skips the customer's location, a message costs money, a return marks the customer. */
type Asking = { order: Order; action: "confirm" | "resend" | "return" } | { order: null; action: "confirm"; count: number };
type RowProps = {
  order: Order;
  /** The change that is running, if any: every button waits for it, and its own button shows it. */
  running: string | null;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onChat: (chat: ChatRef) => void;
  onAsk: (asking: Asking) => void;
  onAct: (order: Order, action: OrderAction) => void;
};

/** The stages after the confirmation. The first three are steps forward; `undo` takes the last one back. */
const STEP: Record<"ship" | "deliver" | "return" | "undo", { label: Message; named: Message; icon: typeof Truck }> = {
  ship: { label: "Kargoya ver", named: "Kargoya ver: {0}", icon: Truck },
  deliver: { label: "Teslim edildi", named: "Teslim edildi olarak işaretle: {0}", icon: PackageCheck },
  return: { label: "İade edildi", named: "İade edildi olarak işaretle: {0}", icon: PackageX },
  undo: { label: "Geri al", named: "Geri al: {0}", icon: Undo2 },
};
const STEPS = ["ship", "deliver", "return", "undo"] as const;
const BULK: Record<BulkAction, { label: Message; icon: typeof Truck }> = { confirm: { label: "Onayla", icon: Check }, ship: STEP.ship, deliver: STEP.deliver, return: STEP.return };
const DONE: Record<OrderAction, Message> = {
  confirm: "Sipariş onaylandı: {0}",
  resend: "Sipariş mesajı yeniden gönderildi: {0}",
  ship: "Sipariş kargoya verildi: {0}",
  deliver: "Sipariş teslim edildi: {0}",
  return: "Sipariş iade edildi: {0}",
  undo: "Son adım geri alındı: {0}",
};
/** The name a change to one order runs under, so its own button can show that it is the one. */
const jobOf = (action: OrderAction, order: Order) => `${action}:${orderKey(order)}`;

export function OrdersTab({ stores, store, filter, onFilter, onChat, onLocked }: {
  stores: StoreStatus[];
  /** The store chosen for the whole section, or "" for all of them. */
  store: string;
  filter: OrderFilter;
  onFilter: Dispatch<SetStateAction<OrderFilter>>;
  onChat: (chat: ChatRef) => void;
  onLocked: () => void;
}) {
  // How many pages the person has opened. A refresh reads them all again, so the list never shrinks under them.
  const [pages, setPages] = useState(1);
  const [asking, setAsking] = useState<Asking | null>(null);
  // What is chosen belongs to one store, status and search. Under another choice nothing is chosen.
  const scope = `${store}\n${filter.status}\n${filter.q}`;
  const [picked, setPicked] = useState<{ scope: string; keys: string[] }>({ scope, keys: [] });
  // Orders the bot said are gone: they leave the list at once, before the next refresh confirms it.
  const [gone, setGone] = useState<string[]>([]);
  const path = ask("orders", { store, status: filter.status, q: filter.q, limit: PAGE });
  const get = useMemo(() => <T,>(from: string, signal?: AbortSignal) => readOrders(from, pages, read, signal) as Promise<T>, [pages]);
  const { data, error, reload, from } = useBot<OrderPages>(path, onLocked, 30_000, get);
  const { running: busy, run } = useBotAction(onLocked);
  const search = useCallback((q: string) => { setPages(1); onFilter((now) => ({ ...now, q })); }, [onFilter]);

  const filtered = Boolean(filter.status || filter.q);
  const clear = () => { setPages(1); onFilter({ status: "", q: "" }); };
  if (!data) {
    if (!error) return <Wait label={t("Siparişler yükleniyor")} />;
    return (
      <div>
        <LoadError error={error} onRetry={reload} />
        {/* A bot that does not know a newer filter refuses it: the way back is to drop the filter. */}
        {filtered && <p className="mt-3 text-center"><Button onClick={clear}>{t("Filtreyi temizle")}</Button></p>}
      </div>
    );
  }

  const orders = (data.orders ?? []).filter((order) => !gone.includes(orderKey(order)));
  // What is shown belongs to an earlier choice until the answer to the new one arrives.
  const settled = from === path;
  const showStore = stores.length > 1 && !store;
  const choose = (status: OrderFilter["status"]) => { setPages(1); onFilter((now) => ({ ...now, status })); };
  // An order that left the list after a refresh is no longer chosen.
  const selected = settled && picked.scope === scope ? keepShown(picked.keys, orders) : [];
  const select = (keys: string[], on: boolean) => setPicked({ scope, keys: toggleKeys(selected, keys, on) });
  const choices = bulkChoices(orders, selected);
  const toCall = countOf(data.counts, TO_CALL);

  /** One change to one order. Afterwards everything is read again, also after a refusal: the order may have changed meanwhile. */
  const act = async (order: Order, action: OrderAction) => {
    const done = await run(jobOf(action, order), () => send(`orders/${encodeURIComponent(order.store)}/${encodeURIComponent(order.id)}/${action}`), t(DONE[action], [order.name]));
    // The reason was already said when the change was refused.
    if (!done.ok && done.code === "gone") setGone((keys) => [...keys, orderKey(order)]);
    if (callsForRefresh(done)) await refreshAll();
  };
  /** One change to every chosen order that takes it. What was not changed stays chosen, with the bot's reason for the first of them. */
  const actOnMany = async (action: BulkAction) => {
    const plan = bulkPlan(orders, selected, action);
    if (!plan.targets.length) return;
    const answer: { results: BulkResult[] } = { results: [] };
    const done = await run(`bulk:${action}`, async () => { answer.results = await sendBulk(action, plan.targets); });
    if (done.ok) {
      const { done: changed, left, keep, error: reason } = bulkOutcome(plan, answer.results);
      setPicked({ scope, keys: keep });
      if (!left) toast.success(t("{0} sipariş güncellendi", [changed]));
      else (changed ? toast.warning : toast.error)(t("{0} sipariş güncellendi, {1} atlandı", [changed, left]), { description: reason ?? undefined });
    }
    if (callsForRefresh(done)) await refreshAll();
  };
  /** Every order of the current store, status and search as a file, not only the pages that are open. */
  const exportAll = async () => {
    const answer: { data?: OrderExport } = {};
    const done = await run("export", async () => { answer.data = await read<OrderExport>(ask("orders/export", { store, status: filter.status, q: filter.q })); });
    if (!done.ok) return;
    const found = Array.isArray(answer.data?.orders) ? answer.data.orders : [];
    if (!found.length) return void toast.info(t("Dışa aktarılacak sipariş yok."));
    saveFile(csvName(store), ordersCsv(found), "text/csv;charset=utf-8");
    if (answer.data?.truncated === true) toast.warning(t("Liste çok uzun: yalnızca en yeni {0} sipariş dışa aktarıldı. Tümü için filtreyi daraltın.", [found.length]));
    else toast.success(t("{0} sipariş dışa aktarıldı", [found.length]));
  };
  const row = { running: busy, onChat, onAsk: setAsking, onAct: (order: Order, action: OrderAction) => void act(order, action) };
  const rows = orders.map((order) => ({ key: orderKey(order), order, selected: selected.includes(orderKey(order)), onSelect: (on: boolean) => select([orderKey(order)], on) }));

  return (
    <div>
      <Stale error={error} onRetry={reload} />
      {/* The orders of the earlier choice stay while the new one cannot be read: the way out is to drop the filter. */}
      {error && !settled && filtered && <p className="mb-3"><Button onClick={clear}>{t("Filtreyi temizle")}</Button></p>}
      <div className="panel mb-3 rounded-xl p-3 md:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={filter.q} onSearch={search} label={t("Sipariş no, müşteri adı veya telefon ara")} />
          <Button busy={busy === "export"} disabled={busy !== null || orders.length === 0} onClick={() => void exportAll()} className="shrink-0">
            {busy !== "export" && <Download size={14} aria-hidden />}{t("Dışa aktar (CSV)")}
          </Button>
        </div>
        <div role="group" aria-label={t("Duruma göre filtrele")} className="-mx-1.5 -mb-1.5 mt-2 flex gap-1.5 overflow-x-auto px-1.5 py-1.5 sm:flex-wrap sm:overflow-visible">
          <button type="button" aria-pressed={filter.status === ""} onClick={() => choose("")} className={chip(filter.status === "")}>
            {t("Tümü")}<span className="tabular-nums opacity-75">{countAll(data.counts)}</span>
          </button>
          {/* The orders to call come first and stand out while there are any: they are the ones that wait for a person. */}
          <button type="button" aria-pressed={filter.status === TO_CALL} onClick={() => choose(TO_CALL)} className={chip(filter.status === TO_CALL, toCall ? "border-warning/40 bg-warning-soft text-warning hover:border-warning" : undefined)}>
            <PhoneCall size={13} aria-hidden />{t("Aranacaklar")}<span className="tabular-nums opacity-75">{toCall}</span>
          </button>
          {ORDER_STATUSES.map((status) => (
            <button key={status} type="button" aria-pressed={filter.status === status} onClick={() => choose(status)} className={chip(filter.status === status)}>
              {orderLabel(status).text}<span className="tabular-nums opacity-75">{countOf(data.counts, status)}</span>
            </button>
          ))}
        </div>
      </div>

      <section aria-label={t("Sipariş listesi")} aria-busy={!settled} className={`panel rounded-xl transition-opacity motion-reduce:transition-none ${settled ? "" : "opacity-60"}`}>
        {orders.length === 0 ? (
          filtered ? (
            <div className="pb-8 text-center">
              <Empty icon={SearchX} title={t("Bu filtreye uyan sipariş yok")} text={t("Aramayı, mağazayı veya durumu değiştirin.")} />
              <Button className="-mt-4" onClick={clear}>{t("Filtreyi temizle")}</Button>
            </div>
          ) : (
            <Empty icon={PackageSearch} title={t("Henüz sipariş yok")} text={t("Shopify'a sipariş gelince burada görünür.")} />
          )
        ) : (
          <>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-b border-line px-4 py-2 text-[12px] font-medium text-muted">
              <input
                type="checkbox"
                checked={selected.length === orders.length}
                ref={(box) => { if (box) box.indeterminate = selected.length > 0 && selected.length < orders.length; }}
                disabled={!settled}
                onChange={(event) => select(orders.map(orderKey), event.target.checked)}
                className="h-4 w-4 shrink-0 accent-accent"
              />
              {t("Gösterilenlerin tümünü seç")}
            </label>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full border-collapse text-left text-[12px]">
                <caption className="sr-only">{t("Sipariş listesi")}</caption>
                <thead>
                  <tr className="border-b border-line text-[12px] uppercase tracking-[.06em] text-muted">
                    <th scope="col" className="w-10 py-3 pl-4"><span className="sr-only">{t("Seç")}</span></th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Sipariş no")}</th>
                    {showStore && <th scope="col" className="px-3 py-3 font-semibold">{t("Mağaza")}</th>}
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Müşteri")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Ürünler")}</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">{t("Tutar")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Zaman")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Durum")}</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">{t("İşlemler")}</th>
                  </tr>
                </thead>
                <tbody>{rows.map(({ key, ...item }) => <TableRow key={key} showStore={showStore} {...item} {...row} />)}</tbody>
              </table>
            </div>
            <ul className="divide-y divide-line xl:hidden">{rows.map(({ key, ...item }) => <Card key={key} showStore={showStore} {...item} {...row} />)}</ul>
          </>
        )}
        {data.more && (
          <div className="border-t border-line p-3 text-center">
            <Button busy={data.pages < pages} onClick={() => setPages((now) => now + 1)}>{t("Daha fazla")}</Button>
          </div>
        )}
      </section>

      {/* Stays at the bottom of the window while the list is longer than it, and under the last order at the list's end, so it covers none for good. */}
      {selected.length > 0 && (
        <section aria-label={t("Toplu işlemler")} className="sticky bottom-3 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line-strong bg-surface p-3 shadow-[0_10px_34px_rgba(0,0,0,.22)]">
          <p role="status" className="mr-auto w-full text-[12px] font-semibold text-ink sm:w-auto">{t("{0} sipariş seçildi", [selected.length])}</p>
          {choices.map((action) => {
            const { label, icon: Icon } = BULK[action];
            const mine = busy === `bulk:${action}`;
            return (
              <Button key={action} look={action === choices[0] ? "primary" : "soft"} busy={mine} disabled={busy !== null} onClick={() => (action === "confirm" ? setAsking({ order: null, action, count: bulkPlan(orders, selected, action).targets.length }) : void actOnMany(action))}>
                {!mine && <Icon size={14} aria-hidden />}{t(label)}
              </Button>
            );
          })}
          {choices.length === 0 && <p className="text-[12px] leading-5 text-muted">{t("Seçilen siparişlere toplu işlem yapılamıyor.")}</p>}
          <Button look="quiet" disabled={busy !== null} onClick={() => setPicked({ scope, keys: [] })}>{t("Seçimi kaldır")}</Button>
        </section>
      )}

      {asking && (
        <Confirm
          danger={asking.action === "return"}
          title={asking.order ? t(QUESTION[asking.action].title) : t("{0} sipariş onaylansın mı?", [asking.count])}
          action={t(QUESTION[asking.action].action)}
          busy={busy !== null}
          text={
            !asking.order ? (
              t("Seçilen siparişler müşteriden konum beklenmeden onaylanır ve Shopify'da etiketlenir.")
            ) : (
              <>
                <p><Phrase text={QUESTION[asking.action].text}><strong className="break-words text-ink">{asking.order.name}</strong></Phrase></p>
                {asking.action === "resend" && <p className="mt-2 break-words">{t("Alıcı: {0}.", [[asking.order.customer?.trim(), phone(asking.order.phone)].filter(Boolean).join(", ") || t("Adsız müşteri")])} {t("Bu, ücretli bir WhatsApp mesajıdır.")}</p>}
              </>
            )
          }
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            if (asking.order) await act(asking.order, asking.action);
            else await actOnMany(asking.action);
            setAsking(null);
          }}
        />
      )}
    </div>
  );
}

const QUESTION: Record<"confirm" | "resend" | "return", { title: Message; action: Message; text: Message }> = {
  confirm: { title: "Sipariş onaylansın mı?", action: "Onayla", text: "{0} siparişi müşteriden konum beklenmeden onaylanır ve Shopify'da etiketlenir." },
  resend: { title: "Sipariş mesajı yeniden gönderilsin mi?", action: "Yeniden gönder", text: "{0} siparişinin mesajı müşteriye yeniden gönderilir." },
  return: { title: "Sipariş iade edildi olarak işaretlensin mi?", action: "İade edildi", text: "{0} siparişi, müşteri kapıda teslim almadığı için iade edildi olarak işaretlenir. Bu, müşterinin sonraki siparişlerinde uyarı olarak görünür." },
};

const items = (order: Order) => order.items?.trim() || t("Ürün bilgisi yok");

function Name({ order }: { order: Order }) {
  return <Outside href={safeUrl(order.adminUrl)}>{order.name || order.id}</Outside>;
}

function Phone({ order }: { order: Order }) {
  const number = phone(order.phone);
  // Without a name the number already stands in its place.
  if (!number || !order.customer?.trim()) return null;
  const href = telLink(order.phone);
  return href ? <a href={href} className="whitespace-nowrap text-muted tabular-nums underline-offset-4 hover:text-ink hover:underline pointer-coarse:py-[9px]">{number}</a> : <span className="break-all text-muted">{number}</span>;
}

function Select({ order, selected, onSelect }: Pick<RowProps, "order" | "selected" | "onSelect">) {
  return <input type="checkbox" checked={selected} aria-label={t("Seç: {0}", [order.name || order.id])} onChange={(event) => onSelect(event.target.checked)} className="h-4 w-4 shrink-0 accent-accent" />;
}

/** What the page knows beside the status: whether somebody should call, and what the customer's earlier orders say. */
function Badges({ order }: { order: Order }) {
  const { earlier, returned } = historyOf(order);
  if (order.stale !== true && !earlier && !returned) return null;
  return (
    <>
      {order.stale === true && <Pill text={t("Aranmalı")} tone="warn" />}
      {earlier > 0 && <Pill text={t("Tekrar müşteri: önceki {0} sipariş", [earlier])} tone="neutral" />}
      {returned > 0 && <Pill text={t("{0} sipariş teslim alınmadı", [returned])} tone="bad" />}
    </>
  );
}

/** What happened to the order after it was placed: when the location came, how it travels, what the customer asked for, and the bot's own word on what went wrong. */
function Notes({ order }: { order: Order }) {
  const parcel = tracking(order.tracking);
  const located = order.locatedAt ? dayAndClock(order.locatedAt) : "";
  const stage = stageLine(order);
  const note = typeof order.note === "string" ? order.note.trim() : "";
  const wish = typeof order.wish === "string" ? order.wish.trim() : "";
  if (!parcel && !located && !stage && !note && !wish) return null;
  return (
    <div className="mt-1 break-words text-[12px] leading-5 text-muted">
      {located && <p>{t("Konum: {0}", [located])}</p>}
      {stage && <p>{stage}</p>}
      {parcel && <p>{t("Takip:")} {parcel.href ? <Outside href={parcel.href}>{t("Kargoyu izle")}</Outside> : <span className="break-all text-ink">{parcel.text}</span>}</p>}
      {wish && <p className="mt-1 text-ink">{t("Müşterinin isteği:")} <span lang="az" className="font-medium">{wish}</span></p>}
      {note && <p lang="az" className="mt-1 border-l-2 border-line-strong pl-2 text-ink">{note}</p>}
    </div>
  );
}

function Actions({ order, running: busy, onChat, onAsk, onAct, compact }: RowProps & { compact: boolean }) {
  const place = safeUrl(order.location);
  const chat = typeof order.chatId === "number" ? { store: order.store, id: order.chatId } : null;
  const can = orderActions(order);
  // The next routine step is the one that stands out.
  const next = (["confirm", "ship", "deliver"] as const).find((action) => can.includes(action));
  const steps = STEPS.filter((action) => can.includes(action));
  // Marking a return is asked about first. Handing over and delivering are routine, and "undo" takes either back.
  const step = (action: (typeof STEPS)[number]) => (action === "return" ? onAsk({ order, action }) : onAct(order, action));
  const waits = busy !== null;
  if (compact) {
    return (
      <div className="flex justify-end gap-1.5">
        {place && <Outside href={place} label={t("Konumu aç: {0}", [order.name])} className={ICON_LINK}><MapPin size={14} aria-hidden /></Outside>}
        {chat && <IconButton label={t("Sohbet: {0}", [order.name])} onClick={() => onChat(chat)}><MessageCircle size={14} aria-hidden /></IconButton>}
        {can.includes("resend") && <IconButton label={t("Yeniden gönder: {0}", [order.name])} disabled={waits} onClick={() => onAsk({ order, action: "resend" })}><RotateCw size={14} aria-hidden /></IconButton>}
        {can.includes("confirm") && <IconButton look="primary" label={t("Onayla: {0}", [order.name])} disabled={waits} onClick={() => onAsk({ order, action: "confirm" })}><Check size={15} aria-hidden /></IconButton>}
        {steps.map((action) => {
          const { named, icon: Icon } = STEP[action];
          return <IconButton key={action} look={action === next ? "primary" : "soft"} label={t(named, [order.name])} busy={busy === jobOf(action, order)} disabled={waits} onClick={() => step(action)}><Icon size={14} aria-hidden /></IconButton>;
        })}
      </div>
    );
  }
  if (!place && !chat && !can.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {can.includes("confirm") && <Button look="primary" disabled={waits} onClick={() => onAsk({ order, action: "confirm" })}><Check size={14} aria-hidden />{t("Onayla")}</Button>}
      {steps.map((action) => {
        const { label, icon: Icon } = STEP[action];
        const mine = busy === jobOf(action, order);
        return <Button key={action} look={action === next ? "primary" : action === "undo" ? "quiet" : "soft"} busy={mine} disabled={waits} onClick={() => step(action)}>{!mine && <Icon size={14} aria-hidden />}{t(label)}</Button>;
      })}
      {place && <Outside href={place} className={LINK_BUTTON}><MapPin size={14} aria-hidden />{t("Konumu aç")}</Outside>}
      {chat && <Button onClick={() => onChat(chat)}><MessageCircle size={14} aria-hidden />{t("Sohbet")}</Button>}
      {can.includes("resend") && <Button disabled={waits} onClick={() => onAsk({ order, action: "resend" })}><RotateCw size={14} aria-hidden />{t("Yeniden gönder")}</Button>}
    </div>
  );
}

function TableRow({ order, showStore, ...row }: RowProps & { showStore: boolean }) {
  return (
    <tr className={`border-b border-line align-top last:border-0 ${row.selected ? "bg-accent-soft/40" : ""}`}>
      <td className="py-3.5 pl-4"><Select order={order} selected={row.selected} onSelect={row.onSelect} /></td>
      <th scope="row" className="whitespace-nowrap px-3 py-3 text-[13px] font-semibold"><Name order={order} /></th>
      {showStore && <td className="max-w-[140px] break-words px-3 py-3 text-muted">{order.storeName}</td>}
      <td className="max-w-[190px] px-3 py-3">
        <p className="break-words font-medium text-ink">{customerName(order)}</p>
        <Phone order={order} />
      </td>
      <td className="max-w-[240px] px-3 py-3"><p title={items(order)} className="line-clamp-2 break-words text-muted">{items(order)}</p></td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{order.total}</td>
      <td className="whitespace-nowrap px-3 py-3 text-muted"><time dateTime={order.at}>{dayAndClock(order.at)}</time></td>
      <td className="max-w-[260px] px-3 py-3"><div className="flex flex-wrap gap-1.5"><Pill {...orderLabel(order.status)} /><Badges order={order} /></div><Notes order={order} /></td>
      <td className="px-4 py-2.5"><Actions order={order} compact {...row} /></td>
    </tr>
  );
}

function Card({ order, showStore, ...row }: RowProps & { showStore: boolean }) {
  return (
    <li className={`p-4 ${row.selected ? "bg-accent-soft/40" : ""}`}>
      <div className="flex items-start gap-3">
        {/* Under a finger the box is as tall as the other controls. */}
        <label className="-m-2.5 grid shrink-0 cursor-pointer place-items-center p-2.5"><Select order={order} selected={row.selected} onSelect={row.onSelect} /></label>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[14px] font-semibold"><Name order={order} /></p>
          <p className="mt-0.5 break-words text-[12px] text-muted">{showStore && `${order.storeName} · `}<time dateTime={order.at}>{dayAndClock(order.at)}</time></p>
        </div>
        <Pill {...orderLabel(order.status)} />
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[13px]"><span className="break-words font-medium text-ink">{customerName(order)}</span><Phone order={order} /></p>
      <p className="mt-1 break-words text-[12px] leading-5 text-muted">{items(order)}</p>
      <p className="mt-1 text-[13px] font-semibold">{order.total}</p>
      <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden"><Badges order={order} /></div>
      <Notes order={order} />
      <Actions order={order} compact={false} {...row} />
    </li>
  );
}
