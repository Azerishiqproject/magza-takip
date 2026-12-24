"use client";

import { AlertTriangle, Ban, Bot, ChevronRight, CircleCheck, Clock, MailX, MapPin, MessageCircle, MessagesSquare, PackageCheck, PhoneCall, PiggyBank, Power, PowerOff, ShoppingBag, Store, Truck, Wallet } from "lucide-react";
import { useState } from "react";
import { callsForRefresh, send } from "@/lib/whatsapp/client";
import { allProblems, dayAndClock, hoursEnds, hoursValue, powerChoices, powerLabel, TO_CALL, totals, type PowerAction, type Tone } from "@/lib/whatsapp/format";
import type { Message } from "@/lib/whatsapp/messages";
import { budgetOf, spendOf, usd } from "@/lib/whatsapp/spend";
import { pipelineOf, shownStores } from "@/lib/whatsapp/stores";
import { t } from "@/lib/whatsapp/text";
import type { Budget, OrderFilterStatus, PowerChange, StoreStatus } from "@/lib/whatsapp/types";
import { Button, Confirm, Empty, Pill, TEXT } from "../brand-publisher/ui";
import { Field } from "../modal";
import { FormDialog, Phrase, refreshAll, useBotAction } from "./ui";

const CONNECTIONS = [["whatsapp", "WhatsApp"], ["shopify", "Shopify"], ["ai", "AI"]] as const;
/** Switching off is asked about first: while the bot is off, customers get no answer. Without a store it is all of them. */
type Asking = { store: StoreStatus; action: "off" | "today" } | { store: null; action: "off" };

const QUESTION: Record<"off" | "today" | "all", { title: Message; text: Message; action: Message }> = {
  off: {
    title: "Bot kapatılsın mı?",
    text: "{0} mağazasında yeni siparişlere WhatsApp mesajı gitmez ve müşterilerin soruları yanıtsız kalır. Siz açana kadar kapalı kalır.",
    action: "Kapat",
  },
  today: {
    title: "Bot bugünlük kapatılsın mı?",
    text: "{0} mağazasında gün bitene kadar yeni siparişlere WhatsApp mesajı gitmez ve müşterilerin soruları yanıtsız kalır. Yarın kendiliğinden açılır.",
    action: "Bugünlük kapat",
  },
  all: {
    title: "Bot tüm mağazalarda kapatılsın mı?",
    text: "Hiçbir mağazada yeni siparişlere WhatsApp mesajı gitmez ve müşterilerin soruları yanıtsız kalır. Siz açana kadar kapalı kalır.",
    action: "Tümünü kapat",
  },
};
const DONE: Record<PowerAction, Message> = { on: "Bot açıldı: {0}", off: "Bot kapatıldı: {0}", today: "Bot bugünlük kapatıldı: {0}", hours: "Çalışma saatleri kaydedildi: {0}" };

/**
 * `store` is the store chosen for the whole section: the numbers and the cards are that store's, or every store's without one.
 * `budget` is one for all stores together, whichever store is chosen.
 */
export function OverviewTab({ stores: all, store, budget, onWaiting, onOrders, onLocked }: { stores: StoreStatus[]; store: string; budget?: Budget; onWaiting: () => void; onOrders: (status: OrderFilterStatus) => void; onLocked: () => void }) {
  const stores = shownStores(all, store);
  const { running, run } = useBotAction(onLocked);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [timing, setTiming] = useState<StoreStatus | null>(null);
  const today = totals(stores);
  const pipeline = pipelineOf(stores);
  const spend = spendOf(stores);
  const limit = budgetOf(budget);
  const problems = allProblems(stores);
  const question = asking && QUESTION[asking.store ? asking.action : "all"];

  /** One switch for one store, or for all of them when no store is named. */
  const change = async (store: StoreStatus | null, action: PowerAction, hours?: string) => {
    const body: PowerChange = { ...(store ? { store: store.key } : {}), action, ...(hours ? { hours } : {}) };
    const done = await run(`${store?.key ?? "*"}:${action}`, () => send("power", body), t(DONE[action], [store?.name ?? t("tüm mağazalar")]));
    if (callsForRefresh(done)) await refreshAll();
    return done.ok;
  };

  if (stores.length === 0) {
    return <div className="panel rounded-xl"><Empty icon={Store} title={t("Henüz mağaza yok")} text={t("Bota bir Shopify mağazası bağlanınca durumu ve siparişleri burada görünür.")} /></div>;
  }

  return (
    <div className="space-y-4">
      <section aria-label={store && stores[0] ? t("Bugün, {0}", [stores[0].name]) : t("Bugün, tüm mağazalar")}>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Tile icon={ShoppingBag} label={t("Sipariş")} value={today.orders} note={t("Bugün gelen siparişler")} />
          <Tile icon={CircleCheck} label={t("Onaylanan")} value={today.confirmed} note={t("Konumu gelen veya elle onaylanan")} tone={today.confirmed ? "ok" : "neutral"} />
          <Tile icon={Ban} label={t("İptal isteği")} value={today.cancelRequests} note={t("İptal etmek isteyen müşteriler")} tone={today.cancelRequests ? "warn" : "neutral"} />
          <Tile icon={MailX} label={t("Ulaşmayan mesaj")} value={today.undelivered} note={t("WhatsApp'ın iletemediği sipariş mesajları")} tone={today.undelivered ? "bad" : "neutral"} />
          <Tile icon={MessagesSquare} label={t("Yanıt bekleyen müşteri")} value={today.waiting} note={t(today.waiting ? "Sohbetleri aç" : "Bekleyen müşteri yok")} tone={today.waiting ? "warn" : "neutral"} onOpen={onWaiting} wide />
        </ul>
      </section>

      {pipeline && (
        <section aria-label={t("Sipariş durumu")}>
          <h3 className="text-[14px] font-semibold">{t("Sipariş durumu")}</h3>
          <p className="mt-1 mb-3 text-[12px] leading-5 text-muted">{t("Şu anda hangi aşamada kaç sipariş var. Bir sayıya basınca o siparişler açılır.")}</p>
          <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Tile icon={MapPin} label={t("Konum bekleyen")} value={pipeline.awaiting} note={t("Müşteri henüz konum göndermedi")} tone={pipeline.awaiting ? "warn" : "neutral"} onOpen={() => onOrders("awaiting")} />
            <Tile icon={PackageCheck} label={t("Kargoya hazır")} value={pipeline.confirmed} note={t("Onaylandı, kargoya verilecek")} onOpen={() => onOrders("confirmed")} />
            <Tile icon={Truck} label={t("Kargoda")} value={pipeline.shipped} note={t("Kuryede, teslim bekleniyor")} onOpen={() => onOrders("shipped")} />
            <Tile icon={PhoneCall} label={t("Aranacaklar")} value={pipeline.toCall} note={t("Konum gelmedi veya mesaj ulaşmadı")} tone={pipeline.toCall ? "bad" : "neutral"} onOpen={() => onOrders(TO_CALL)} />
          </ul>
        </section>
      )}

      {spend && (
        <section aria-label={t("Harcama")}>
          <h3 className="text-[14px] font-semibold">{t("Harcama")}</h3>
          <p className="mt-1 mb-3 text-[12px] leading-5 text-muted">{t("Bu ay ücretli WhatsApp mesajlarına ve yapay zekâ yanıtlarına giden tutar, ABD doları ile.")}</p>
          <ul className={`grid grid-cols-2 gap-3 ${limit ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
            <Tile icon={Wallet} label={t("Bu ay")} value={usd(spend.month.total)} note={spend.month.total === null ? t("Fiyat tanımlı değil") : t("Bugün: {0}", [usd(spend.today.total)])} wide={!limit} />
            <Tile
              icon={MessageCircle}
              label={t("Ücretli WhatsApp mesajları")}
              value={usd(spend.month.whatsapp.amount)}
              note={t(spend.month.whatsapp.amount !== null && !spend.month.whatsapp.exact ? "{0} şablon mesajı gönderildi, tutarın bir kısmı tahmini" : "{0} şablon mesajı gönderildi", [spend.month.whatsapp.messages])}
            />
            <Tile icon={Bot} label={t("Yapay zekâ yanıtları")} value={usd(spend.month.ai.amount)} note={t("{0} yanıt", [spend.month.ai.replies])} />
            {limit && (
              <li className="panel flex min-w-0 flex-col rounded-xl p-4">
                <span className="flex items-center justify-between gap-2 text-[12px] text-muted">{t("Aylık bütçe")}<PiggyBank size={15} className="shrink-0" aria-hidden /></span>
                <span className={`mt-2 block text-[21px] font-semibold tracking-[-.03em] tabular-nums ${TEXT[limit.tone === "ok" ? "neutral" : limit.tone]}`}>{usd(limit.spent)} <span className="text-[13px] font-medium text-muted">/ {usd(limit.monthly)}</span></span>
                {limit.percent !== null && (
                  <span role="progressbar" aria-label={t("Aylık bütçe")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, limit.percent)} className="mt-2 block h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <span className={`block h-full rounded-full ${limit.tone === "bad" ? "bg-danger" : limit.tone === "warn" ? "bg-warning" : "bg-success"}`} style={{ width: `${Math.min(100, limit.percent)}%` }} />
                  </span>
                )}
                <span className="mt-1.5 text-[12px] leading-5 text-muted">{limit.percent === null ? t("Fiyat tanımlı değil") : t("Tüm mağazalar birlikte, harcanan: %{0}", [limit.percent])}</span>
              </li>
            )}
          </ul>
        </section>
      )}

      {problems.length > 0 ? (
        <section aria-label={t("Teknik sorunlar")} className="panel rounded-xl p-4 md:p-5">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><AlertTriangle size={16} className="shrink-0 text-danger" aria-hidden />{t("Teknik sorunlar")}<Pill text={String(problems.length)} tone="bad" /></h3>
          <ul className="mt-3 divide-y divide-line">
            {problems.map((problem) => (
              <li key={problem.id} className="py-3 text-[12px] leading-5 first:pt-0 last:pb-0">
                <p className="break-words font-semibold text-danger">{problem.store}: <span lang="az">{problem.title}</span></p>
                <p lang="az" className="mt-0.5 break-words text-ink">{problem.text}</p>
                {dayAndClock(problem.since) && <p className="mt-0.5 text-muted">{t("{0} tarihinden beri", [dayAndClock(problem.since)])}</p>}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="flex items-center gap-2 px-1 text-[12px] text-muted"><CircleCheck size={15} className="shrink-0 text-success" aria-hidden />{t("Teknik sorun yok.")}</p>
      )}

      <section aria-label={t("Mağazalar")}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold">{t("Mağazalar")}</h3>
            <p className="mt-1 text-[12px] leading-5 text-muted">{t("Bot kapalıyken sipariş mesajı gitmez ve müşteri soruları yanıtlanmaz.")}</p>
          </div>
          {stores.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <Button busy={running === "*:on"} disabled={running !== null} onClick={() => void change(null, "on")}>{running !== "*:on" && <Power size={14} aria-hidden />}{t("Tümünü aç")}</Button>
              <Button look="quietDanger" disabled={running !== null} onClick={() => setAsking({ store: null, action: "off" })}><PowerOff size={14} aria-hidden />{t("Tümünü kapat")}</Button>
            </div>
          )}
        </div>
        <ul className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {stores.map((store) => (
            <li key={store.key} className="flex min-w-0">
              <StoreCard store={store} running={running} onChange={(action) => (action === "on" ? void change(store, "on") : action === "hours" ? setTiming(store) : setAsking({ store, action }))} />
            </li>
          ))}
        </ul>
      </section>

      {asking && question && (
        <Confirm
          danger
          title={t(question.title)}
          action={t(question.action)}
          busy={running !== null}
          text={<Phrase text={question.text}><strong className="break-words text-ink">{asking.store?.name}</strong></Phrase>}
          onClose={() => setAsking(null)}
          onConfirm={async () => {
            await change(asking.store, asking.action);
            setAsking(null);
          }}
        />
      )}
      {timing && <HoursDialog store={timing} busy={running !== null} onClose={() => setTiming(null)} onSave={async (hours) => { if (await change(timing, "hours", hours)) setTiming(null); }} />}
    </div>
  );
}

function Tile({ icon: Icon, label, value, note, tone = "neutral", onOpen, wide = false }: { icon: typeof Store; label: string; value: number | string; note: string; tone?: Tone; onOpen?: () => void; wide?: boolean }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-[12px] text-muted">{label}<Icon size={15} className="shrink-0" aria-hidden /></span>
      <span className={`mt-2 block text-[21px] font-semibold tracking-[-.03em] tabular-nums ${TEXT[tone]}`}>{value}</span>
      <span className={`mt-1 flex items-center gap-1 text-[12px] leading-5 ${onOpen ? "font-semibold text-accent" : "text-muted"}`}>{note}{onOpen && <ChevronRight size={13} className="shrink-0" aria-hidden />}</span>
    </>
  );
  return (
    <li className={`flex min-w-0 ${wide ? "col-span-2 xl:col-span-1" : ""}`}>
      {onOpen ? <button onClick={onOpen} className="panel flex w-full flex-col justify-start rounded-xl p-4 text-left transition hover:border-line-strong">{body}</button> : <div className="panel w-full rounded-xl p-4">{body}</div>}
    </li>
  );
}

const SWITCH: Record<PowerAction, { label: Message; icon: typeof Store }> = {
  on: { label: "Aç", icon: Power },
  off: { label: "Kapat", icon: PowerOff },
  today: { label: "Bugünlük kapat", icon: PowerOff },
  hours: { label: "Saatle çalıştır", icon: Clock },
};

function StoreCard({ store, running, onChange }: { store: StoreStatus; running: string | null; onChange: (action: PowerAction) => void }) {
  const { power, today } = store;
  const numbers: [Message, number, Tone][] = [
    ["Sipariş", today.orders, "neutral"],
    ["Onaylanan", today.confirmed, "neutral"],
    ["İptal isteği", today.cancelRequests, today.cancelRequests ? "warn" : "neutral"],
    ["Ulaşmayan mesaj", today.undelivered, today.undelivered ? "bad" : "neutral"],
    ["Bot yanıtı", today.botReplies, "neutral"],
    ["Yanıt bekleyen", store.waiting, store.waiting ? "warn" : "neutral"],
  ];
  return (
    <section aria-label={store.name} className="panel flex w-full min-w-0 flex-col rounded-xl p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="min-w-0 break-words text-[15px] font-semibold">{store.name}</h4>
        <div className="flex flex-wrap gap-1.5">
          <Pill {...powerLabel(power)} />
          <Pill text={t(store.mode === "test" ? "Test modu" : "Canlı")} tone={store.mode === "test" ? "warn" : "neutral"} />
        </div>
      </div>
      <p lang="az" className="mt-2 break-words text-[12px] leading-5 text-muted">{power.text}</p>
      <ul aria-label={t("Bağlantılar")} className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {CONNECTIONS.map(([key, name]) => {
          const connected = Boolean(store.connections?.[key]);
          return (
            <li key={key} className="inline-flex items-center gap-1.5 text-[12px] text-ink">
              <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${connected ? "bg-success" : "bg-danger"}`} />
              {name}
              <span className={connected ? "sr-only" : "font-medium text-danger"}>{t(connected ? "bağlı" : "bağlı değil")}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 border-t border-line pt-3 text-[12px] font-semibold text-muted">{t("Bugün")}</p>
      <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-3">
        {numbers.map(([label, value, tone]) => (
          <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
            <dt className="mt-0.5 break-words text-[12px] leading-4 text-muted">{t(label)}</dt>
            <dd className={`text-[18px] font-semibold tabular-nums ${TEXT[tone]}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {store.spend && <p className="mt-3 text-[12px] leading-5 text-muted">{t("Bu ay harcanan: {0}", [usd(spendOf([store])?.month.total)])}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {powerChoices(power).map((action) => {
          const { label, icon: Icon } = SWITCH[action];
          const busy = running === `${store.key}:${action}`;
          return (
            <Button key={action} look={action === "on" ? "primary" : action === "off" ? "quietDanger" : "soft"} busy={busy} disabled={running !== null} onClick={() => onChange(action)}>
              {!busy && <Icon size={14} aria-hidden />}{t(label)}
            </Button>
          );
        })}
      </div>
    </section>
  );
}

function HoursDialog({ store, busy, onClose, onSave }: { store: StoreStatus; busy: boolean; onClose: () => void; onSave: (hours: string) => void }) {
  const [from, to] = hoursEnds(store.power.hours);
  const [error, setError] = useState("");
  return (
    <FormDialog title={t("Saatle çalıştır")} description={t("{0} mağazasında bot her gün yalnızca bu saatler arasında çalışır.", [store.name])} busy={busy} onClose={onClose}>
      <form
        className="grid grid-cols-2 gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const hours = hoursValue(String(form.get("from") ?? ""), String(form.get("to") ?? ""));
          if (!hours) return setError(t("İki saati de seçin. Başlangıç ve bitiş aynı olamaz."));
          setError("");
          onSave(hours);
        }}
      >
        <Field label={t("Başlangıç")}><input name="from" type="time" required disabled={busy} defaultValue={from} className="input" /></Field>
        <Field label={t("Bitiş")}><input name="to" type="time" required disabled={busy} defaultValue={to} className="input" /></Field>
        <p className="col-span-2 text-[12px] leading-5 text-muted">{t("Bitiş başlangıçtan önceyse bot geceyi de çalışır, örneğin 20:00 ile 09:00 arası.")}</p>
        {error && <p role="alert" className="col-span-2 text-[12px] leading-5 text-danger">{error}</p>}
        <div className="col-span-2 mt-2 flex justify-end gap-2">
          <Button disabled={busy} onClick={onClose}>{t("Vazgeç")}</Button>
          <Button type="submit" look="primary" busy={busy}>{t("Kaydet")}</Button>
        </div>
      </form>
    </FormDialog>
  );
}
