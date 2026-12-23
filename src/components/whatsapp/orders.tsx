"use client";

import { Check, MapPin, MessageCircle, PackageSearch, RotateCw, SearchX } from "lucide-react";
import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { ask, callsForRefresh, read, readOrders, send, type OrderPages } from "@/lib/whatsapp/client";
import { countAll, customerName, dayAndClock, ORDER_STATUSES, orderLabel, phone, safeUrl, telLink, tracking } from "@/lib/whatsapp/format";
import { t } from "@/lib/whatsapp/text";
import type { Order, OrderStatus, StoreStatus } from "@/lib/whatsapp/types";
import { Button, Confirm, Empty, LoadError, Pill, Stale } from "../brand-publisher/ui";
import type { ChatRef } from "./chats";
import { ICON_LINK, IconButton, LINK_BUTTON, Outside, Phrase, refreshAll, SearchBox, StoreSelect, useBot, useBotAction, Wait } from "./ui";

const PAGE = 50;
export type OrderFilter = { status: OrderStatus | ""; q: string };
type Asking = { order: Order; action: "confirm" | "resend" };
type RowProps = { order: Order; busy: boolean; onChat: (chat: ChatRef) => void; onAsk: (asking: Asking) => void };

export function OrdersTab({ stores, store, onStore, filter, onFilter, onChat, onLocked }: {
  stores: StoreStatus[];
  store: string;
  onStore: (store: string) => void;
  filter: OrderFilter;
  onFilter: Dispatch<SetStateAction<OrderFilter>>;
  onChat: (chat: ChatRef) => void;
  onLocked: () => void;
}) {
  // How many pages the person has opened. A refresh reads them all again, so the list never shrinks under them.
  const [pages, setPages] = useState(1);
  const [asking, setAsking] = useState<Asking | null>(null);
  const path = ask("orders", { store, status: filter.status, q: filter.q, limit: PAGE });
  const get = useMemo(() => <T,>(from: string, signal?: AbortSignal) => readOrders(from, pages, read, signal) as Promise<T>, [pages]);
  const { data, error, reload, from } = useBot<OrderPages>(path, onLocked, 30_000, get);
  const { running, run } = useBotAction(onLocked);
  const search = useCallback((q: string) => { setPages(1); onFilter((now) => ({ ...now, q })); }, [onFilter]);

  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Wait label={t("Siparişler yükleniyor")} />;

  const orders = data.orders ?? [];
  // What is shown belongs to an earlier choice until the answer to the new one arrives.
  const settled = from === path;
  const filtered = Boolean(store || filter.status || filter.q);
  const showStore = stores.length > 1 && !store;
  const choose = (status: OrderStatus | "") => { setPages(1); onFilter((now) => ({ ...now, status })); };
  const row = { busy: running !== null, onChat, onAsk: setAsking };

  return (
    <div>
      <Stale error={error} onRetry={reload} />
      <div className="panel mb-3 rounded-xl p-3 md:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <StoreSelect stores={stores} value={store} onChange={(next) => { setPages(1); onStore(next); }} className="sm:w-56 sm:shrink-0" />
          <SearchBox value={filter.q} onSearch={search} label={t("Sipariş no, müşteri adı veya telefon ara")} />
        </div>
        <div role="group" aria-label={t("Duruma göre filtrele")} className="-mx-1 -mb-1 mt-2 flex gap-1.5 overflow-x-auto px-1 py-1.5 sm:flex-wrap sm:overflow-visible">
          {(["", ...ORDER_STATUSES] as const).map((status) => {
            const chosen = filter.status === status;
            return (
              <button key={status} type="button" aria-pressed={chosen} onClick={() => choose(status)} className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition ${chosen ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"}`}>
                {status ? orderLabel(status).text : t("Tümü")}
                <span className="tabular-nums opacity-75">{status ? (data.counts?.[status] ?? 0) : countAll(data.counts)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section aria-label={t("Sipariş listesi")} aria-busy={!settled} className={`panel rounded-xl transition-opacity motion-reduce:transition-none ${settled ? "" : "opacity-60"}`}>
        {orders.length === 0 ? (
          filtered ? (
            <div className="pb-8 text-center">
              <Empty icon={SearchX} title={t("Bu filtreye uyan sipariş yok")} text={t("Aramayı, mağazayı veya durumu değiştirin.")} />
              <Button className="-mt-4" onClick={() => { setPages(1); onStore(""); onFilter({ status: "", q: "" }); }}>{t("Filtreyi temizle")}</Button>
            </div>
          ) : (
            <Empty icon={PackageSearch} title={t("Henüz sipariş yok")} text={t("Shopify'a sipariş gelince burada görünür.")} />
          )
        ) : (
          <>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full border-collapse text-left text-[12px]">
                <caption className="sr-only">{t("Sipariş listesi")}</caption>
                <thead>
                  <tr className="border-b border-line text-[12px] uppercase tracking-[.06em] text-muted">
                    <th scope="col" className="px-4 py-3 font-semibold">{t("Sipariş no")}</th>
                    {showStore && <th scope="col" className="px-3 py-3 font-semibold">{t("Mağaza")}</th>}
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Müşteri")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Ürünler")}</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">{t("Tutar")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Zaman")}</th>
                    <th scope="col" className="px-3 py-3 font-semibold">{t("Durum")}</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">{t("İşlemler")}</th>
                  </tr>
                </thead>
                <tbody>{orders.map((order) => <TableRow key={`${order.store}/${order.id}`} order={order} showStore={showStore} {...row} />)}</tbody>
              </table>
            </div>
            <ul className="divide-y divide-line xl:hidden">{orders.map((order) => <Card key={`${order.store}/${order.id}`} order={order} showStore={showStore} {...row} />)}</ul>
          </>
        )}
        {data.more && (
          <div className="border-t border-line p-3 text-center">
            <Button busy={data.pages < pages} onClick={() => setPages((now) => now + 1)}>{t("Daha fazla")}</Button>
          </div>
        )}
      </section>

      {asking && (
        <Confirm
          title={t(asking.action === "confirm" ? "Sipariş onaylansın mı?" : "Sipariş mesajı yeniden gönderilsin mi?")}
          action={t(asking.action === "confirm" ? "Onayla" : "Yeniden gönder")}
          busy={running !== null}
          text={
            asking.action === "confirm" ? (
              <Phrase text="{0} siparişi müşteriden konum beklenmeden onaylanır ve Shopify'da etiketlenir."><strong className="break-words text-ink">{asking.order.name}</strong></Phrase>
            ) : (
              <>
                <p><Phrase text="{0} siparişinin mesajı müşteriye yeniden gönderilir."><strong className="break-words text-ink">{asking.order.name}</strong></Phrase></p>
                <p className="mt-2 break-words">{t("Alıcı: {0}.", [[asking.order.customer?.trim(), phone(asking.order.phone)].filter(Boolean).join(", ") || t("Adsız müşteri")])} {t("Bu, ücretli bir WhatsApp mesajıdır.")}</p>
              </>
            )
          }
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            const { order, action } = asking;
            const done = await run(action, () => send(`orders/${encodeURIComponent(order.store)}/${encodeURIComponent(order.id)}/${action}`), t(action === "confirm" ? "Sipariş onaylandı: {0}" : "Sipariş mesajı yeniden gönderildi: {0}", [order.name]));
            setAsking(null);
            // Also after a refusal: the order may be gone, or confirmed without its Shopify tag.
            if (callsForRefresh(done)) await refreshAll();
          }}
        />
      )}
    </div>
  );
}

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

/** What happened to the order after it was placed: when the location came, and how it travels. */
function Notes({ order }: { order: Order }) {
  const parcel = tracking(order.tracking);
  const located = order.locatedAt ? dayAndClock(order.locatedAt) : "";
  if (!parcel && !located) return null;
  return (
    <p className="mt-1 break-words text-[12px] leading-5 text-muted">
      {located && <span className="block">{t("Konum: {0}", [located])}</span>}
      {parcel && <span className="block">{t("Takip:")} {parcel.href ? <Outside href={parcel.href}>{t("Kargoyu izle")}</Outside> : <span className="break-all text-ink">{parcel.text}</span>}</span>}
    </p>
  );
}

function Actions({ order, busy, onChat, onAsk, compact }: RowProps & { compact: boolean }) {
  const place = safeUrl(order.location);
  const chat = typeof order.chatId === "number" ? { store: order.store, id: order.chatId } : null;
  if (compact) {
    return (
      <div className="flex justify-end gap-1.5">
        {place && <Outside href={place} label={t("Konumu aç: {0}", [order.name])} className={ICON_LINK}><MapPin size={14} aria-hidden /></Outside>}
        {chat && <IconButton label={t("Sohbet: {0}", [order.name])} onClick={() => onChat(chat)}><MessageCircle size={14} aria-hidden /></IconButton>}
        {order.canResend && <IconButton label={t("Yeniden gönder: {0}", [order.name])} disabled={busy} onClick={() => onAsk({ order, action: "resend" })}><RotateCw size={14} aria-hidden /></IconButton>}
        {order.canConfirm && <IconButton look="primary" label={t("Onayla: {0}", [order.name])} disabled={busy} onClick={() => onAsk({ order, action: "confirm" })}><Check size={15} aria-hidden /></IconButton>}
      </div>
    );
  }
  if (!place && !chat && !order.canResend && !order.canConfirm) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {order.canConfirm && <Button look="primary" disabled={busy} onClick={() => onAsk({ order, action: "confirm" })}><Check size={14} aria-hidden />{t("Onayla")}</Button>}
      {place && <Outside href={place} className={LINK_BUTTON}><MapPin size={14} aria-hidden />{t("Konumu aç")}</Outside>}
      {chat && <Button onClick={() => onChat(chat)}><MessageCircle size={14} aria-hidden />{t("Sohbet")}</Button>}
      {order.canResend && <Button disabled={busy} onClick={() => onAsk({ order, action: "resend" })}><RotateCw size={14} aria-hidden />{t("Yeniden gönder")}</Button>}
    </div>
  );
}

function TableRow({ order, showStore, ...row }: RowProps & { showStore: boolean }) {
  return (
    <tr className="border-b border-line align-top last:border-0">
      <th scope="row" className="whitespace-nowrap px-4 py-3 text-[13px] font-semibold"><Name order={order} /></th>
      {showStore && <td className="max-w-[140px] break-words px-3 py-3 text-muted">{order.storeName}</td>}
      <td className="max-w-[190px] px-3 py-3">
        <p className="break-words font-medium text-ink">{customerName(order)}</p>
        <Phone order={order} />
      </td>
      <td className="max-w-[260px] px-3 py-3"><p title={items(order)} className="line-clamp-2 break-words text-muted">{items(order)}</p></td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">{order.total}</td>
      <td className="whitespace-nowrap px-3 py-3 text-muted"><time dateTime={order.at}>{dayAndClock(order.at)}</time></td>
      <td className="max-w-[200px] px-3 py-3"><Pill {...orderLabel(order.status)} /><Notes order={order} /></td>
      <td className="px-4 py-2.5"><Actions order={order} compact {...row} /></td>
    </tr>
  );
}

function Card({ order, showStore, ...row }: RowProps & { showStore: boolean }) {
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-[14px] font-semibold"><Name order={order} /></p>
          <p className="mt-0.5 break-words text-[12px] text-muted">{showStore && `${order.storeName} · `}<time dateTime={order.at}>{dayAndClock(order.at)}</time></p>
        </div>
        <Pill {...orderLabel(order.status)} />
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[13px]"><span className="break-words font-medium text-ink">{customerName(order)}</span><Phone order={order} /></p>
      <p className="mt-1 break-words text-[12px] leading-5 text-muted">{items(order)}</p>
      <p className="mt-1 text-[13px] font-semibold">{order.total}</p>
      <Notes order={order} />
      <Actions order={order} compact={false} {...row} />
    </li>
  );
}
