"use client";
import { useState } from "react";
import {
  Search,
  MapPin,
  Clock3,
  Truck,
  Inbox,
  ChevronsRight,
  MessageCircle,
  Send,
  UserRound,
  CheckCheck,
  ChevronLeft,
} from "lucide-react";
import type { OpsView } from "@/components/sidebar";
import {
  brands,
  brandKeys,
  stage,
  defaults,
  type Settings,
  type Brand,
  type Operation,
  type Member,
  type Customer,
  type Chat,
  type Review,
} from "./model";
import { command, dateLabel, fold, useRows, usePortal } from "./client";
import { Admin, ReviewQueue, Simulate } from "./admin";

type Nav = (v: OpsView, code?: string) => void;
const steps = ["Yeni", "Wait", "Cevap geldi", "Konum", "Karqo", "Teslim edildi", "İptal", "Admin gerekli"];
function BrandTag({ brand }: { brand: Brand }) {
  return (
    <span className="brand" style={{ color: brands[brand].color }}>
      <i />
      {brands[brand].name}
    </span>
  );
}
function Status({ o }: { o: Operation }) {
  return <span className={"tag s" + steps.indexOf(stage(o))}>{stage(o)}</span>;
}

export function Operations({
  admin,
  view,
  navigate,
  focusCode,
}: {
  admin: boolean;
  view: OpsView;
  navigate: Nav;
  focusCode: string;
}) {
  const orders = useRows<Operation>("orders")
    .filter((o) => o.shopifyId && brands[o.brand])
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const customers = useRows<Customer>("customers");
  const settings = useRows<Settings & { id: Brand }>("operations");
  const team = useRows<Member>("team");
  const reviews = useRows<Review>("reviews");
  const chats = useRows<Chat>("messages", view === "chat" || view === "queue");
  if (["settings", "assistant", "connections", "rules"].includes(view))
    return admin ? <Admin view={view} settings={settings} team={team} /> : null;
  return (
    <Desk
      key={view + focusCode}
      {...{ admin, view, navigate, focusCode, orders, customers, team, reviews, chats, settings }}
    />
  );
}
type Data = {
  admin: boolean;
  view: OpsView;
  navigate: Nav;
  focusCode: string;
  orders: Operation[];
  customers: Customer[];
  team: Member[];
  reviews: Review[];
  chats: Chat[];
  settings: (Settings & { id: Brand })[];
};
function Desk(d: Data) {
  const pilot = usePortal();
  const { view, admin, navigate, orders, customers, reviews, team, chats } = d;
  const crm = view === "clients",
    chat = view === "chat";
  const [brand, setBrand] = useState(""),
    [term, setTerm] = useState(d.focusCode),
    [filter, setFilter] = useState(""),
    [selected, setSelected] = useState(""),
    [mobile, setMobile] = useState(!!d.focusCode),
    [adding, setAdding] = useState(false);
  const byStore = orders.filter((o) => !brand || o.brand === brand);
  const matching = byStore.filter((o) => {
    const user = customers.find((c) => c.id === o.customerId);
    return (
      (!filter || stage(o) === filter) &&
      fold([o.customerName, user?.phone, o.code, o.customerId, o.shopifyId, o.product].join(" ")).includes(
        fold(term),
      )
    );
  });
  const visible = crm
    ? matching.filter((o, i) => matching.findIndex((j) => j.customerId === o.customerId) === i)
    : matching;
  const o = visible.find((row) => row.id === selected) ?? visible[0];
  const customer = customers.find((c) => c.id === o?.customerId);
  const cards = [
    { label: "Tüm siparişler", icon: Inbox, count: byStore.length, filter: "" },
    { label: "Wait", icon: Clock3, count: byStore.filter((x) => stage(x) === "Wait").length, filter: "Wait" },
    {
      label: "Konum",
      icon: MapPin,
      count: byStore.filter((x) => stage(x) === "Konum").length,
      filter: "Konum",
    },
    {
      label: "Karqo",
      icon: Truck,
      count: byStore.filter((x) => stage(x) === "Karqo").length,
      filter: "Karqo",
    },
  ];
  return (
    <section className="ops">
      <div className="line mb-5">
        <div>
          <h1>{crm ? "Müşteri rehberi" : chat ? "Ortak mesaj kutusu" : "Sipariş akışı"}</h1>
          <p className="muted mt-1">
            {crm
              ? "Tüm mağazalarda tek müşteri kodu"
              : chat
                ? pilot
                  ? "Ortak hat · Dışarıya mesaj gönderilmez"
                  : "Örnek görüşmeler · Dışarıya mesaj gönderilmez"
                : pilot
                  ? "Shopify · Dört mağaza · Pilot kayıtları"
                  : "Dört mağazanın Shopify siparişleri · Örnek veriler"}
          </p>
        </div>
        {view === "queue" && admin && !pilot && (
          <button className="primary" onClick={() => setAdding(true)}>
            + Test siparişi
          </button>
        )}
      </div>
      <div className="tabs mb-4">
        {["", ...brandKeys].map((b) => (
          <button
            key={b}
            className={brand === b ? "selected" : ""}
            onClick={() => {
              setBrand(b);
              setTerm("");
              setMobile(false);
            }}
          >
            {b ? <BrandTag brand={b as Brand} /> : "Tüm mağazalar"}
          </button>
        ))}
      </div>
      {view === "queue" && (
        <>
          <div className="counts">
            {cards.map(({ icon: Icon, label, count, filter: f }) => (
              <button
                key={label}
                onClick={() => {
                  setFilter(filter === f ? "" : f);
                  setMobile(false);
                }}
                className={"box " + (filter === f && f ? "chosen" : "")}
              >
                <span>
                  <Icon size={16} />
                  {label}
                </span>
                <strong>{count}</strong>
              </button>
            ))}
          </div>
          {reviews.length > 0 && <ReviewQueue reviews={reviews} orders={orders} admin={admin} />}
        </>
      )}
      <div className={"split " + (mobile && o ? "mobile-open" : "")}>
        <div className="box list">
          <div className="p-3 grid gap-2">
            <div className="search">
              <Search size={15} />
              <input
                aria-label="Müşteri veya sipariş ara"
                placeholder="Ad, kod veya telefon ara"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
              {term && <button onClick={() => setTerm("")}>Sil</button>}
            </div>
            <div className="line">
              <select aria-label="Durum" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">Tüm durumlar</option>
                {steps.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <small>
                {visible.length} {crm ? "müşteri" : "kayıt"}
              </small>
            </div>
          </div>
          <div className="scroll">
            {visible.map((row) => (
              <button
                className={"entry " + (row === o ? "current" : "")}
                key={row.id}
                onClick={() => {
                  setSelected(row.id);
                  setMobile(true);
                }}
              >
                <span className="line">
                  <b>{row.customerName}</b>
                  {crm ? <small>{row.customerId}</small> : <Status o={row} />}
                </span>
                <span className="line mt-2">
                  <BrandTag brand={row.brand} />
                  <small>{row.code}</small>
                </span>
                {chat && (
                  <p className="muted truncate mt-2">
                    {chats.filter((m) => m.orderId === row.id).sort((a, b) => b.at.localeCompare(a.at))[0]
                      ?.text ?? "Henüz mesaj yok"}
                  </p>
                )}
              </button>
            ))}
            {!visible.length && <p className="empty">Bu seçimde kayıt yok.</p>}
          </div>
        </div>
        <article className="box info">
          <button className="mobileback soft mb-3" onClick={() => setMobile(false)}>
            <ChevronLeft size={15} /> Listeye dön
          </button>
          {o && customer ? (
            <>
              <div className="line">
                <div>
                  <div className="muted mb-1">
                    {customer.id}
                    {customer.blocked ? " · Kara listede" : ""}
                  </div>
                  <h2>{customer.name}</h2>
                  <small>{customer.phone}</small>
                </div>
                {crm ? (
                  <button className="soft" onClick={() => navigate("chat", customer.id)}>
                    <MessageCircle size={14} /> Mesajlar
                  </button>
                ) : (
                  <button className="soft" onClick={() => navigate("clients", customer.id)}>
                    <UserRound size={14} /> Profil
                  </button>
                )}
              </div>
              {crm ? (
                <Profile
                  key={customer.id}
                  {...{ customer, admin, navigate }}
                  orders={orders.filter((x) => x.customerId === customer.id)}
                />
              ) : (
                <Detail
                  key={o.id}
                  {...{ o, customer, admin, team, chat, navigate }}
                  config={d.settings.find((s) => s.id === o.brand) ?? defaults}
                  chats={chats.filter((m) => m.orderId === o.id).sort((a, b) => a.at.localeCompare(b.at))}
                />
              )}
            </>
          ) : (
            <div className="empty">Görüntülenecek kayıt yok.</div>
          )}
        </article>
      </div>
      {adding && <Simulate close={() => setAdding(false)} />}
    </section>
  );
}

function Profile({
  customer: c,
  orders,
  admin,
  navigate,
}: {
  customer: Customer;
  orders: Operation[];
  admin: boolean;
  navigate: Nav;
}) {
  const completed = orders.filter((o) => o.status === "completed");
  return (
    <>
      <div className="summary">
        <div>
          <small>Sipariş</small>
          <b>
            {orders.length}
            {orders.length > 1 ? " · Tekrar gelen" : ""}
          </b>
        </div>
        <div>
          <small>Teslim / İptal</small>
          <b>
            {completed.length} / {orders.filter((o) => o.status === "cancelled").length}
          </b>
        </div>
        <div>
          <small>Teslim edilen</small>
          <b>{completed.reduce((n, o) => n + o.amount, 0).toFixed(2)} ₼</b>
        </div>
      </div>
      <h3>Sipariş geçmişi</h3>
      {orders.map((o) => (
        <button key={o.id} className="line history" onClick={() => navigate("queue", o.code)}>
          <BrandTag brand={o.brand} />
          {o.code}
          <Status o={o} />
          <ChevronsRight size={15} />
        </button>
      ))}
      <form
        className="grid gap-3 mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void command({ type: "customer", id: c.id, note: f.get("note"), blocked: f.has("blocked") });
        }}
      >
        <label>
          İç not
          <textarea className="input" name="note" disabled={!admin} defaultValue={c.note} />
        </label>
        <label>
          <input type="checkbox" disabled={!admin} name="blocked" defaultChecked={c.blocked} /> Kara liste ·
          otomatik iletişimi durdur
        </label>
        {admin && <button className="primary">Profili kaydet</button>}
      </form>
    </>
  );
}

function Detail({
  o,
  customer,
  admin,
  team,
  chat,
  navigate,
  chats,
  config,
}: {
  o: Operation;
  customer: Customer;
  admin: boolean;
  team: Member[];
  chat: boolean;
  navigate: Nav;
  chats: Chat[];
  config: Settings;
}) {
  const pilot = usePortal();
  const [text, setText] = useState(""),
    [busy, setBusy] = useState(false);
  const active = o.status === "active",
    blocked = customer.blocked;
  async function act(op: string, value = "") {
    if (busy) return;
    if (
      (op === "deliver" || op === "cancel") &&
      !confirm(
        o.code +
          " · " +
          (op === "deliver"
            ? "Teslimatı onaylayıp gelir ve kargo giderini kaydet?"
            : "Siparişi iptal edip stoğu geri ekle?"),
      )
    )
      return;
    setBusy(true);
    if ((await command({ type: "flow", id: o.id, op, value })) && op === "text") setText("");
    setBusy(false);
  }
  return (
    <>
      <div className="summary">
        <div>
          <small>
            {o.code} · #{o.shopifyId}
          </small>
          <b>
            {o.product} × {o.quantity}
          </b>
        </div>
        <div>
          <small>{dateLabel(o.createdAt)}</small>
          <b>{o.amount.toFixed(2)} ₼</b>
        </div>
        <Status o={o} />
      </div>
      {o.location && (
        <a
          className="location"
          href={"https://www.google.com/maps?q=" + o.location.lat + "," + o.location.lng}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin size={17} /> Konumu haritada aç ↗
        </a>
      )}
      {o.attention && <p className="alert">Admin kontrolü gerekiyor. Mesajları kontrol edip devralın.</p>}
      <fieldset disabled={busy} className="grid gap-3">
        {chat ? (
          <>
            <div className="dialogue">
              {chats.length === 0 && <p className="empty">Henüz mesaj yok.</p>}
              {chats.map((m) => (
                <div className={"bubble " + m.from} key={m.id}>
                  <small>
                    {m.from === "client"
                      ? "Müşteri"
                      : m.from === "draft"
                        ? "Taslak · Gönderilmedi"
                        : "Ekip · Test"}{" "}
                    · {dateLabel(m.at)}
                  </small>
                  <p>{m.text}</p>
                  {m.from === "draft" && active && (
                    <button onClick={() => setText(m.text)}>Metni kullan</button>
                  )}
                </div>
              ))}
            </div>
            {active && !blocked && !pilot && (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="soft"
                    onClick={() => setText("Zəhmət olmasa, lokasiyanızı göndərərdiniz 🙏")}
                  >
                    Konum iste
                  </button>
                  <button className="soft" onClick={() => setText("Çox sağ olun, qeyd etdik 🙏")}>
                    Teşekkür
                  </button>
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act("text", text);
                  }}
                >
                  <input
                    className="input min-w-0"
                    placeholder="Test mesajı yaz"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={1500}
                  />
                  <button disabled={!text.trim()} className="primary">
                    <Send size={15} /> Simüle et
                  </button>
                </form>
              </>
            )}
            <button className="soft" onClick={() => navigate("queue", o.code)}>
              Siparişi aç
            </button>
          </>
        ) : (
          <>
            <h3>Sipariş takibi</h3>
            <div className="progress">
              {steps.slice(0, 6).map((s, i) => (
                <span
                  key={s}
                  className={
                    i <= steps.indexOf(stage({ ...o, attention: false })) && o.status !== "cancelled"
                      ? "reached"
                      : ""
                  }
                >
                  {s}
                </span>
              ))}
            </div>
            {o.responseNote && <p className="muted">Müşteri · {o.responseNote}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="soft" onClick={() => navigate("chat", o.code)}>
                <MessageCircle size={14} /> Mesajları aç
              </button>
              {active && o.stage === "new" && !blocked && (
                <button className="primary" onClick={() => act("wait")}>
                  Yazıldı · Wait
                </button>
              )}
              {active && o.location && !o.courierAt && !o.attention && (
                <button className="primary" onClick={() => act("courier")}>
                  <Truck size={15} /> Kuryeye girdim
                </button>
              )}
              {admin && active && o.courierAt && (
                <button className="primary" onClick={() => act("deliver")}>
                  <CheckCheck size={15} /> Teslim edildi
                </button>
              )}
              {admin && active && (
                <button className="soft danger" onClick={() => act("cancel")}>
                  İptal et
                </button>
              )}
            </div>
          </>
        )}
        {active && (
          <>
            <div className="line border-t border-slate-800 pt-3">
              <span className="muted">
                {o.paused ? "Manuel takip" : config.ai ? "AI taslakları açık" : "AI kapalı"} ·{" "}
                {team.find((m) => m.id === o.assigned)?.name ?? "Atanmadı"}
              </span>
              {admin && (
                <select
                  aria-label="Sorumlu seç"
                  value={o.assigned}
                  onChange={(e) => act("assign", e.target.value)}
                >
                  <option value="" disabled>
                    Ekibe ata
                  </option>
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
              <button className="soft" onClick={() => act(o.paused && !o.attention ? "resume" : "take")}>
                {o.paused && !o.attention ? "Otomasyona dön" : "Devral"}
              </button>
            </div>
            {admin && !pilot && (
              <div className="simulation">
                <small>Gelen mesajı dene</small>
                <button onClick={() => act("reply")}>Yanıt geldi</button>
                <button onClick={() => act("location")}>Konum geldi</button>
              </div>
            )}
          </>
        )}
      </fieldset>
    </>
  );
}
