"use client";

import { LockKeyhole, LogOut, MessageCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { signIn, signOut } from "@/lib/whatsapp/client";
import { clearDrafts } from "@/lib/whatsapp/drafts";
import { phone, totals } from "@/lib/whatsapp/format";
import { chosenStore, readStore, saveStore, shownStores } from "@/lib/whatsapp/stores";
import { t } from "@/lib/whatsapp/text";
import type { Overview } from "@/lib/whatsapp/types";
import { Isolate } from "../brand-publisher/isolate";
import { Button, LoadError, Stale } from "../brand-publisher/ui";
import { useI18n } from "../language-provider";
import { Field } from "../modal";
import { ChatsTab, type ChatFilter, type ChatRef } from "./chats";
import { OrdersTab, type OrderFilter } from "./orders";
import { OverviewTab } from "./overview";
import { refreshAll, SlowNote, StoreFilter, useBot, useBotAction, Wait, Waiting } from "./ui";

const TABS = [
  { id: "overview", label: "Genel bakış" },
  { id: "orders", label: "Siparişler" },
  { id: "chats", label: "Sohbetler" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** The WhatsApp order bot inside Mithra: every store's switch, the orders and the customers' chats. */
export function WhatsAppView() {
  useI18n(); // Draws the section again when the language changes; its texts come from `t`.
  // "ended": the session ran out while the section was in use, which the sign-in card should say.
  const [locked, setLocked] = useState<false | "closed" | "ended">(false);
  const lock = useCallback((ended: boolean) => {
    clearDrafts();
    setLocked((now) => now || (ended ? "ended" : "closed"));
  }, []);
  return (
    <Isolate title={t("WhatsApp Siparişleri gösterilemedi")}>
      {locked ? <SignIn ended={locked === "ended"} onDone={() => setLocked(false)} /> : <Workspace onLocked={lock} />}
    </Isolate>
  );
}

function SignIn({ ended, onDone }: { ended: boolean; onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const notice = error || (ended ? t("Oturum sona erdi. Panel parolasıyla yeniden giriş yapın.") : "");
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <form
        className="panel w-full max-w-sm rounded-xl p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const password = String(new FormData(event.currentTarget).get("password") ?? "");
          setBusy(true);
          setError("");
          try {
            await signIn(password);
            onDone();
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : t("İşlem tamamlanamadı. Yeniden deneyin."));
            setBusy(false);
          }
        }}
      >
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent-soft text-accent"><LockKeyhole size={18} aria-hidden /></span>
        <h2 className="mt-4 text-[18px] font-semibold tracking-[-.02em]">{t("WhatsApp Siparişleri")}</h2>
        <p className="mt-1 mb-5 text-[12px] leading-5 text-muted">{t("Bu bölüm müşterilerin telefon numaralarını ve sohbetlerini gösterir, gerçek müşterilere yazar. Devam etmek için botun panel parolasını girin.")}</p>
        <Field label={t("Panel parolası")}>
          <input name="password" type="password" required autoFocus autoComplete="current-password" className="input" aria-invalid={Boolean(error)} aria-describedby={notice ? "wa-sign-in-notice" : undefined} />
        </Field>
        {notice && <p id="wa-sign-in-notice" role="alert" className={`mt-3 text-[12px] leading-5 ${error ? "text-danger" : "text-warning"}`}>{notice}</p>}
        <Button type="submit" look="primary" busy={busy} className="mt-5 w-full">{t("Giriş yap")}</Button>
        <p role="status" className="mt-3 min-h-5 text-center text-[12px] leading-5 text-muted">{busy && <SlowNote />}</p>
      </form>
    </div>
  );
}

function Workspace({ onLocked }: { onLocked: (ended: boolean) => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  // One store choice for the whole section, kept from the last visit.
  const [store, setStore] = useState(readStore);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>({ status: "", q: "" });
  const [chatFilter, setChatFilter] = useState<ChatFilter | null>(null);
  const [chat, setChat] = useState<ChatRef | null>(null);
  // Before anything was shown, a refusal only means that nobody has signed in here yet.
  const shown = useRef(false);
  const lock = useCallback(() => onLocked(shown.current), [onLocked]);
  const { data, error, reload } = useBot<Overview>("overview", lock, 30_000);
  const { running, run } = useBotAction(lock);
  useEffect(() => { if (data) shown.current = true; }, [data]);

  if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Wait label={t("WhatsApp Siparişleri yükleniyor")} />;

  const stores = data.stores ?? [];
  // A remembered store the bot no longer has shows all stores instead.
  const chosen = chosenStore(stores, store);
  const visible = shownStores(stores, chosen);
  const waiting = totals(visible).waiting;
  const testing = visible.filter((item) => item.mode === "test").map((item) => item.name);
  const number = phone(data.number);

  const choose = (next: string) => {
    setStore(next);
    saveStore(next);
    // An open chat of another store has no place among this store's chats.
    if (next && chat && chat.store !== next) setChat(null);
  };

  const show = (next: Tab) => {
    // The first look at the chats starts with the customers who wait, when there are any.
    if (next === "chats" && chatFilter === null) setChatFilter(waiting > 0 ? "waiting" : "all");
    setTab(next);
  };
  const openChat = (next: ChatRef) => {
    setChat(next);
    setChatFilter("all");
    setTab("chats");
    window.scrollTo({ top: 0 });
  };
  const openOrders = (status: OrderFilter["status"]) => {
    setOrderFilter({ status, q: "" });
    setTab("orders");
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 text-[20px] font-semibold tracking-[-.03em]"><MessageCircle size={19} className="shrink-0 text-accent" aria-hidden />{t("WhatsApp Siparişleri")}</h2>
          <p className="mt-1 text-[12px] leading-5 text-muted">{t("Sipariş gelince müşteriye WhatsApp'tan yazılır, konum gelince sipariş onaylanır.")}</p>
          {(data.company || number) && (
            <p className="mt-0.5 break-words text-[12px] leading-5 text-muted">
              {data.company && <span className="font-medium text-ink">{data.company}</span>}
              {data.company && number && " · "}
              {number && <>{t("WhatsApp numarası")} <span className="whitespace-nowrap font-medium text-ink">{number}</span></>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button busy={running === "refresh"} disabled={running !== null} onClick={() => void run("refresh", refreshAll)}>
            {running !== "refresh" && <RefreshCw size={14} aria-hidden />}{t("Yenile")}
          </Button>
          <Button look="quiet" busy={running === "out"} disabled={running !== null} onClick={() => void run("out", signOut).then((done) => { if (done.ok) onLocked(false); })}>
            {running !== "out" && <LogOut size={14} aria-hidden />}{t("Kilitle")}
          </Button>
        </div>
      </div>

      <Stale error={error} onRetry={reload} />
      {data.demo === true && (
        <p role="status" className="mb-4 rounded-lg border border-accent/30 bg-accent-soft px-4 py-3 text-[12px] leading-5 font-medium text-ink">
          {t("Örnek veri: buradaki mağazalar, siparişler, müşteriler ve sohbetler uydurmadır. Bot bağlı değil, kimseye mesaj gitmez.")}
        </p>
      )}
      {testing.length > 0 && (
        <p role="status" className="mb-4 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[12px] leading-5 text-ink">
          {t("Test modu açık: {0}. Test modunda bot yalnızca test listesindeki numaralara yazar, gerçek müşterilere mesaj gitmez.", [testing.join(", ")])}
        </p>
      )}

      <StoreFilter stores={stores} value={chosen} onChange={choose} />
      <div role="tablist" aria-label={t("WhatsApp Siparişleri bölümleri")} className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-surface-muted p-1">
        {TABS.map(({ id, label }, index) => (
          <button
            key={id}
            id={`wa-tab-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls="wa-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => show(id)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!step) return;
              const next = TABS[(index + step + TABS.length) % TABS.length].id;
              show(next);
              document.getElementById(`wa-tab-${next}`)?.focus();
            }}
            className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-4 text-[12px] font-semibold transition ${tab === id ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"}`}
          >
            {t(label)}
            {id === "chats" && <Waiting count={waiting} />}
          </button>
        ))}
      </div>
      <div id="wa-panel" role="tabpanel" aria-labelledby={`wa-tab-${tab}`}>
        {tab === "overview" && <OverviewTab stores={stores} store={chosen} budget={data.budget} onWaiting={() => { setChatFilter("waiting"); setTab("chats"); }} onOrders={openOrders} onLocked={lock} />}
        {tab === "orders" && <OrdersTab stores={stores} store={chosen} filter={orderFilter} onFilter={setOrderFilter} onChat={openChat} onLocked={lock} />}
        {tab === "chats" && <ChatsTab stores={stores} store={chosen} filter={chatFilter ?? "all"} onFilter={setChatFilter} open={chat} onOpen={setChat} onLocked={lock} />}
      </div>
    </>
  );
}
