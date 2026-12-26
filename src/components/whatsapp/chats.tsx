"use client";

import { ArrowLeft, BellOff, BellRing, Bot, Image as ImageIcon, Inbox, MapPin, MessagesSquare, Paperclip, Phone, Play, Send } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { asError, ask, callsForRefresh, read, send } from "@/lib/whatsapp/client";
import { chatKey, checkReply, forgetDraft, getDraft, REPLY_LIMIT, sendKey, setDraft, stillRefused, unconfirmed, type Refusal, type Sent } from "@/lib/whatsapp/drafts";
import { fileBlob, opensHere, type Opened } from "@/lib/whatsapp/files";
import { byDay, chatName, clock, lastLine, orderLabel, phone, safeUrl, since, telLink, whatsAppLink } from "@/lib/whatsapp/format";
import { t } from "@/lib/whatsapp/text";
import type { Chat, ChatDetails, ChatFile, ChatList, ChatMessage, Order, StoreStatus } from "@/lib/whatsapp/types";
import { Button, Confirm, Empty, LoadError, Pill, Stale } from "../brand-publisher/ui";
import { ICON_LINK, IconButton, LINK, Outside, Phrase, refreshAll, SearchBox, SlowNote, useBot, useBotAction } from "./ui";

export type ChatRef = { store: string; id: number };
export type ChatFilter = "waiting" | "all";
const FILTERS: { id: ChatFilter; label: "Yanıt bekleyenler" | "Tümü" }[] = [{ id: "waiting", label: "Yanıt bekleyenler" }, { id: "all", label: "Tümü" }];
const INSTAGRAM = "Instagram";
/** A chat that is gone is said once, however many calls find out about it. */
const GONE = "wa-gone";

export function ChatsTab({ stores, store, filter, onFilter, open, onOpen, onLocked }: {
  stores: StoreStatus[];
  /** The store chosen for the whole section, or "" for all of them. */
  store: string;
  filter: ChatFilter;
  onFilter: (filter: ChatFilter) => void;
  open: ChatRef | null;
  onOpen: (chat: ChatRef | null) => void;
  onLocked: () => void;
}) {
  const [q, setQ] = useState("");
  const [gone, setGone] = useState<string[]>([]);
  const path = ask("chats", { store, filter, q });
  const { data, error, reload, from } = useBot<ChatList>(path, onLocked, 20_000);
  const settled = from === path;
  const chats = (data?.chats ?? []).filter((chat) => !gone.includes(chatKey(chat)));
  const showStore = stores.length > 1 && !store;
  const openKey = open ? chatKey(open) : null;

  /** The open chat does not exist any more: it leaves the pane and the list, and the person is told why. */
  const leave = useCallback((key: string, message?: string) => {
    if (message) toast.error(message, { id: GONE });
    setGone((keys) => (keys.includes(key) ? keys : [...keys, key]));
    forgetDraft(key);
    onOpen(null);
    void refreshAll();
  }, [onOpen]);

  return (
    <div>
      <Stale error={error} onRetry={reload} />
      <div className="grid gap-3 lg:h-[calc(100dvh-256px)] lg:min-h-[480px] lg:grid-cols-[340px_minmax(0,1fr)]">
        <section aria-label={t("Sohbet listesi")} className={`panel min-h-0 flex-col overflow-hidden rounded-xl ${open ? "hidden lg:flex" : "flex"}`}>
          <div className="space-y-2 border-b border-line p-3">
            <div role="group" aria-label={t("Sohbetleri filtrele")} className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface-muted p-1">
              {FILTERS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => onFilter(id)} className={`min-h-9 rounded-lg px-2 text-[12px] font-semibold transition ${filter === id ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"}`}>{t(label)}</button>
              ))}
            </div>
            <SearchBox value={q} onSearch={setQ} label={t("Müşteri adı veya telefon ara")} />
          </div>
          <div aria-busy={!settled} className={`min-h-0 flex-1 overflow-y-auto transition-opacity motion-reduce:transition-none ${data && !settled ? "opacity-60" : ""}`}>
            {!data ? (
              error ? <div className="p-3"><LoadError error={error} onRetry={reload} /></div> : <ListSkeleton />
            ) : chats.length === 0 ? (
              filter === "waiting" && !q ? (
                <Empty icon={Inbox} title={t("Yanıt bekleyen müşteri yok")} text={t("Bir müşteri sizden yanıt beklediğinde burada görünür.")} />
              ) : (
                <Empty icon={MessagesSquare} title={t("Sohbet bulunamadı")} text={t("Aramayı veya mağazayı değiştirin.")} />
              )
            ) : (
              <ul className="divide-y divide-line">
                {chats.map((chat) => <li key={chatKey(chat)}><ChatRow chat={chat} current={chatKey(chat) === openKey} showStore={showStore} onOpen={() => onOpen({ store: chat.store, id: chat.id })} /></li>)}
              </ul>
            )}
          </div>
        </section>

        <div className={`min-h-0 min-w-0 flex-col ${open ? "flex" : "hidden lg:flex"}`}>
          {open ? (
            <Conversation key={chatKey(open)} at={open} onBack={() => onOpen(null)} onGone={leave} onLocked={onLocked} />
          ) : (
            <div className="panel grid flex-1 place-items-center rounded-xl"><Empty icon={MessagesSquare} title={t("Bir sohbet seçin")} text={t("Listeden bir müşteri seçince mesajları burada açılır.")} /></div>
          )}
        </div>
      </div>
    </div>
  );
}

function Badges({ chat }: { chat: Chat }) {
  return (
    <>
      {chat.waiting && <Pill text={t("Yanıt bekliyor")} tone="warn" />}
      {chat.botPaused && <Pill text={t("Bot susuyor")} tone="neutral" />}
      {chat.optedOut && <Pill text={t("Mesaj istemiyor")} tone="bad" />}
      {chat.channel === "instagram" && <Pill text={INSTAGRAM} tone="neutral" />}
    </>
  );
}

function ChatRow({ chat, current, showStore, onOpen }: { chat: Chat; current: boolean; showStore: boolean; onOpen: () => void }) {
  const badges = chat.waiting || chat.botPaused || chat.optedOut || chat.channel === "instagram";
  return (
    <button type="button" aria-current={current ? "true" : undefined} onClick={onOpen} className={`flex w-full flex-col gap-1 px-3.5 py-3 text-left transition focus-visible:-outline-offset-2! ${current ? "bg-accent-soft" : "hover:bg-ink/[.035]"}`}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[13px] font-semibold text-ink">{chatName(chat)}</span>
        {chat.lastAt && <time dateTime={chat.lastAt} className="shrink-0 text-[12px] text-muted tabular-nums">{since(chat.lastAt)}</time>}
      </span>
      <span className="truncate text-[12px] text-muted">{lastLine(chat)}</span>
      {(badges || showStore) && (
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
          {showStore && <span className="mr-1 text-[12px] font-medium text-muted">{chat.storeName}</span>}
          <Badges chat={chat} />
        </span>
      )}
    </button>
  );
}

function ListSkeleton() {
  return (
    <div role="status" className="divide-y divide-line">
      <span className="sr-only">{t("Sohbetler yükleniyor")}</span>
      {[62, 48, 70, 54, 66].map((width) => (
        <div key={width} className="animate-pulse space-y-2 px-3.5 py-3.5 motion-reduce:animate-none">
          <div className="h-3 rounded bg-ink/10" style={{ width: `${width}%` }} />
          <div className="h-3 w-5/6 rounded bg-ink/[.06]" />
        </div>
      ))}
    </div>
  );
}

function Conversation({ at, onBack, onGone, onLocked }: { at: ChatRef; onBack: () => void; onGone: (key: string, message?: string) => void; onLocked: () => void }) {
  const key = chatKey(at);
  const path = `chats/${encodeURIComponent(at.store)}/${encodeURIComponent(at.id)}`;
  const { data, error, reload } = useBot<ChatDetails>(path, onLocked, 10_000);
  const { running, run } = useBotAction(onLocked);
  const [draft, setText] = useState(() => getDraft(key));
  const [sent, setSent] = useState<Sent[]>([]);
  // The bot refused a reply before its own list said that this chat cannot be written to.
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [asking, setAsking] = useState(false);
  const frame = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const field = useId();

  const lastTheirs = (data?.messages ?? []).reduce((id, message) => (message.author === "customer" ? message.id : id), 0);
  const messages: ChatMessage[] = data
    ? [...data.messages, ...unconfirmed(sent, data.messages).map((mine) => ({ id: mine.id, author: "human" as const, ai: false, text: mine.text, at: mine.at, file: false }))]
    : [];
  const last = messages.at(-1)?.id;

  // On a phone the conversation takes the place of the list, so it starts at its top.
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) frame.current?.scrollIntoView({ block: "start" });
  }, []);
  // New messages come into view only when the person was already reading the newest ones.
  useLayoutEffect(() => {
    if (log.current && atEnd.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last, messages.length]);
  useEffect(() => {
    if (error?.code === "gone") onGone(key, error.message);
  }, [error, key, onGone]);

  const write = (text: string) => {
    setText(text);
    setDraft(key, text);
  };
  /** Any change to the chat: afterwards everything is read again, and a chat that is gone closes. */
  const act = async (name: string, job: () => Promise<unknown>, success?: string) => {
    const done = await run(name, job, success);
    // The reason was already said when the change was refused.
    if (!done.ok && done.code === "gone") onGone(key);
    else if (callsForRefresh(done)) await refreshAll();
    return done;
  };
  const reply = async () => {
    const { text, ready } = checkReply(draft);
    if (!ready || !data || running) return;
    const after = data.messages.at(-1)?.id ?? 0;
    const done = await act("reply", () => send(`${path}/reply`, { text, key: sendKey(key, text) }));
    if (done.ok) {
      atEnd.current = true;
      setSent((list) => [...list, { id: -Date.now(), after, text, at: new Date().toISOString() }]);
      setText("");
      forgetDraft(key);
    } else setRefusal({ code: done.code, text: done.message, theirs: lastTheirs });
  };

  const back = (
    <IconButton look="quiet" label={t("Sohbet listesine dön")} onClick={onBack} className="lg:hidden"><ArrowLeft size={16} aria-hidden /></IconButton>
  );
  if (!data) {
    return (
      <section ref={frame} aria-label={t("Sohbet")} className="panel flex h-[calc(100dvh-92px)] min-h-[420px] scroll-mt-20 flex-col rounded-xl lg:h-auto lg:min-h-0 lg:flex-1">
        <div className="border-b border-line p-2 lg:hidden">{back}</div>
        {error && error.code !== "gone" ? (
          <div className="p-3"><LoadError error={error} onRetry={reload} /></div>
        ) : (
          <div role="status" className="flex-1 space-y-3 p-4">
            <span className="sr-only">{t("Sohbet yükleniyor")}</span>
            <p className="min-h-5 text-[12px] leading-5 text-muted"><SlowNote /></p>
            {["w-2/3", "ml-auto w-1/2", "w-3/5", "ml-auto w-2/3"].map((shape) => <div key={shape} className={`h-12 animate-pulse rounded-2xl bg-ink/[.06] motion-reduce:animate-none ${shape}`} />)}
          </div>
        )}
      </section>
    );
  }

  const { chat } = data;
  const orders = data.orders ?? [];
  const call = telLink(chat.phone);
  const whatsApp = whatsAppLink(chat.phone);
  const refused = stillRefused(refusal, lastTheirs);
  const canReply = chat.canReply && !refused;
  const state = checkReply(draft);
  const sending = running === "reply";
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // On a phone Enter is the only way to a new line, so there the button sends.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || window.matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    void reply();
  };

  return (
    <section ref={frame} aria-label={t("Sohbet: {0}", [chatName(chat)])} className="panel flex h-[calc(100dvh-92px)] min-h-[420px] scroll-mt-20 flex-col overflow-hidden rounded-xl lg:h-auto lg:min-h-0 lg:flex-1">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-line p-3">
        {back}
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="break-words text-[15px] font-semibold">{chatName(chat)}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
            <span className="break-words">{chat.storeName}</span>
            {call && <a href={call} className={`inline-flex items-center gap-1 whitespace-nowrap ${LINK}`}><Phone size={12} aria-hidden />{phone(chat.phone)}</a>}
            {whatsApp && <Outside href={whatsApp}>{t("WhatsApp'ta aç")}</Outside>}
          </p>
          {(chat.waiting || chat.botPaused || chat.optedOut || chat.channel === "instagram") && <p className="mt-2 flex flex-wrap gap-1.5"><Badges chat={chat} /></p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {(chat.botPaused || chat.waiting) && (
            <Button busy={running === "release"} disabled={running !== null} onClick={() => void act("release", () => send(`${path}/release`), t("Bot bu sohbette yeniden yanıt veriyor"))}>
              {running !== "release" && <Bot size={14} aria-hidden />}{t("Botu geri ver")}
            </Button>
          )}
          <Button look="quiet" disabled={running !== null} onClick={() => setAsking(true)}>
            {chat.optedOut ? <BellRing size={14} aria-hidden /> : <BellOff size={14} aria-hidden />}{t(chat.optedOut ? "Sipariş mesajlarını yeniden aç" : "Sipariş mesajlarını durdur")}
          </Button>
        </div>
      </header>

      {orders.length > 0 && (
        <ul aria-label={t("Müşterinin siparişleri")} className="flex shrink-0 gap-2 overflow-x-auto border-b border-line px-3 py-2.5">
          {orders.map((order) => <li key={`${order.store}/${order.id}`} className="shrink-0"><OrderChip order={order} /></li>)}
        </ul>
      )}

      <div ref={log} role="log" aria-label={t("Mesajlar")} tabIndex={0} onScroll={(event) => { const box = event.currentTarget; atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80; }} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:px-4">
        <Stale error={error?.code === "gone" ? undefined : error} onRetry={reload} />
        {messages.length === 0 ? (
          <p className="py-10 text-center text-[12px] text-muted">{t("Bu sohbette henüz mesaj yok.")}</p>
        ) : (
          byDay(messages).map(({ day, messages: ofDay }) => (
            <section key={`${day}/${ofDay[0].id}`} aria-label={day} className="mt-5 first:mt-0">
              <h4 className="mb-3 text-center text-[12px] font-medium text-muted"><span className="rounded-full bg-ink/[.05] px-2.5 py-1">{day}</span></h4>
              <ol className="space-y-2">{ofDay.map((message) => <Bubble key={message.id} message={message} path={path} />)}</ol>
            </section>
          ))
        )}
      </div>

      {canReply ? (
        <form className="shrink-0 border-t border-line p-3" onSubmit={(event) => { event.preventDefault(); void reply(); }}>
          <label htmlFor={field} className="sr-only">{t("Müşteriye yanıt")}</label>
          <div className="flex items-end gap-2">
            <textarea
              id={field}
              rows={Math.min(6, Math.max(1, draft.split("\n").length))}
              value={draft}
              readOnly={sending}
              onChange={(event) => write(event.target.value)}
              onKeyDown={onKey}
              aria-describedby={`${field}-hint`}
              aria-invalid={state.over || undefined}
              placeholder={t("Müşteriye yanıt yazın")}
              className={`max-h-40 min-h-10 flex-1 resize-none rounded-lg border bg-surface px-3 py-2.5 text-[13px] leading-5 text-ink outline-none transition placeholder:text-muted focus:ring-[3px] ${state.over ? "border-danger focus:ring-danger/15" : "border-line-strong focus:border-accent focus:ring-accent/15"} ${sending ? "opacity-60" : ""}`}
            />
            <Button type="submit" look="primary" busy={sending} disabled={!state.ready || running !== null} className="min-h-10">
              {!sending && <Send size={14} aria-hidden />}{t("Gönder")}
            </Button>
          </div>
          <p id={`${field}-hint`} className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[12px] leading-5 text-muted">
            <span><span className="pointer-coarse:hidden">{t("Enter gönderir, Shift+Enter yeni satır açar.")} </span>{t("Siz yazınca bot bu sohbette susar.")}</span>
            {state.near && <span role="status" className={`tabular-nums ${state.over ? "font-semibold text-danger" : ""}`}>{t("{0} / {1} karakter", [state.size, REPLY_LIMIT])}</span>}
          </p>
        </form>
      ) : (
        <div role="note" className="shrink-0 border-t border-line bg-surface-muted p-3.5 text-[12px] leading-5 text-muted">
          <p className="font-semibold text-ink">{t("Bu sohbete şu an yazılamıyor")}</p>
          {refused && refusal?.code === "not-whatsapp" ? (
            <p lang="az" className="mt-0.5 break-words">{refusal.text}</p>
          ) : chat.channel === "instagram" ? (
            <p className="mt-0.5">{t("Bu sohbet Instagram'da. Buradan yalnızca WhatsApp sohbetlerine yazılabilir.")}</p>
          ) : (
            <p className="mt-0.5">{t("Müşterinin son mesajının üzerinden 24 saat geçti. WhatsApp bu durumda serbest metne izin vermiyor. Müşteri yeniden yazınca buradan yanıtlayabilirsiniz.")}</p>
          )}
          {call && <p className="mt-1.5"><a href={call} className={`inline-flex items-center gap-1 ${LINK}`}><Phone size={12} aria-hidden />{t("Müşteriyi ara: {0}", [phone(chat.phone)])}</a></p>}
        </div>
      )}

      {asking && (
        <Confirm
          danger={!chat.optedOut}
          title={t(chat.optedOut ? "Sipariş mesajları yeniden açılsın mı?" : "Sipariş mesajları durdurulsun mu?")}
          action={t(chat.optedOut ? "Yeniden aç" : "Durdur")}
          busy={running !== null}
          text={
            <Phrase text={chat.optedOut ? "{0} yeni sipariş verdiğinde bot ona yeniden WhatsApp mesajı gönderir." : "{0} yeni sipariş verdiğinde bot ona WhatsApp mesajı göndermez. Siparişlerini elle onaylamanız gerekir."}>
              <strong className="break-words text-ink">{chatName(chat)}</strong>
            </Phrase>
          }
          onClose={() => setAsking(false)}
          onConfirm={async () => {
            await act("opt-out", () => send(`${path}/opt-out`, { on: !chat.optedOut }), t(chat.optedOut ? "Sipariş mesajları yeniden açıldı" : "Sipariş mesajları durduruldu"));
            setAsking(false);
          }}
        />
      )}
    </section>
  );
}

function OrderChip({ order }: { order: Order }) {
  const place = safeUrl(order.location);
  return (
    <span className="flex items-center gap-2 rounded-lg border border-line bg-surface-muted py-1 pl-2.5 pr-1 text-[12px]">
      <span className="font-semibold"><Outside href={safeUrl(order.adminUrl)}>{order.name || order.id}</Outside></span>
      {order.total && <span className="whitespace-nowrap text-muted">{order.total}</span>}
      <Pill {...orderLabel(order.status)} />
      {place ? <Outside href={place} label={t("Konumu aç: {0}", [order.name])} className={ICON_LINK}><MapPin size={14} aria-hidden /></Outside> : <span className="w-1" />}
    </span>
  );
}

const BUBBLE = {
  customer: "rounded-bl-md border border-line bg-surface-muted",
  bot: "rounded-br-md bg-accent-soft",
  human: "rounded-br-md bg-success-soft",
};

/**
 * A customer's voice message or photo. It is asked from the bot only when the person wants it,
 * then played or shown here; the browser holds it until the chat is left.
 */
function CustomerFile({ path, message, kind }: { path: string; message: ChatMessage; kind: Opened }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const open = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const file = fileBlob(await read<ChatFile>(`${path}/files/${message.id}`), kind);
      if (file) setUrl(URL.createObjectURL(file));
      else setProblem(t("Dosya açılamadı. Dosyanın kendisi Telegram'da."));
    } catch (reason) {
      setProblem(asError(reason).message);
    } finally {
      setBusy(false);
    }
  };

  if (url && kind === "audio") {
    return (
      <audio controls autoPlay src={url} aria-label={t("Müşterinin sesli mesajı")} className="mb-1 block h-10 w-64 max-w-full"
        onError={() => { setUrl(null); setProblem(t("Tarayıcı bu sesi çalamadı. Ses Telegram'da da var.")); }} />
    );
  }
  // A file held in the browser's memory, not a picture of the site: there is nothing for an image optimiser to do.
  // eslint-disable-next-line @next/next/no-img-element
  if (url) return <img src={url} alt={t("Müşterinin gönderdiği fotoğraf")} className="mb-1 block max-h-80 max-w-full rounded-lg" />;
  const Icon = kind === "audio" ? Play : ImageIcon;
  return (
    <div className="mb-1">
      <Button busy={busy} onClick={open}>{!busy && <Icon size={14} aria-hidden />}{t(kind === "audio" ? "Sesli mesajı dinle" : "Fotoğrafı göster")}</Button>
      {problem && <p role="alert" className="mt-1 text-[12px] leading-5 text-danger">{problem}</p>}
    </div>
  );
}

function Bubble({ message, path }: { message: ChatMessage; path: string }) {
  const theirs = message.author === "customer";
  const text = message.text?.trim();
  const opened = opensHere(message);
  return (
    <li className={`flex ${theirs ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-ink sm:max-w-[72%] ${BUBBLE[message.author] ?? BUBBLE.customer}`}>
        {theirs ? (
          <span className="sr-only">{t("Müşteri")}: </span>
        ) : (
          <p className={`mb-0.5 text-[12px] font-semibold ${message.author === "human" ? "text-success" : "text-accent"}`}>{message.author === "human" ? t("Siz") : message.ai ? t("Bot (AI)") : t("Bot")}</p>
        )}
        {opened && <CustomerFile path={path} message={message} kind={opened} />}
        {message.file && !opened && (
          <p className="flex items-start gap-1.5 text-[12px] leading-5 text-muted"><Paperclip size={13} className="mt-1 shrink-0" aria-hidden />{t("Dosya gönderdi. Dosyanın kendisi Telegram'da.")}</p>
        )}
        {text ? <p dir="auto" className="whitespace-pre-wrap text-[13px] leading-5 [overflow-wrap:anywhere]">{text}</p> : !message.file && <p className="text-[12px] italic text-muted">{t("(boş mesaj)")}</p>}
        <p className="mt-1 text-right text-[12px] leading-4 text-muted tabular-nums"><time dateTime={message.at}>{clock(message.at)}</time></p>
      </div>
    </li>
  );
}
