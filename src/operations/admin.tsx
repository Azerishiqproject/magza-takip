import { auth } from "@/lib/firebase";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { ShieldCheck, Plug, Clock3 } from "lucide-react";
import { Modal } from "@/components/modal";
import type { OpsView } from "@/components/sidebar";
import {
  brandKeys,
  brands,
  defaults,
  sampleReply,
  type Brand,
  type Member,
  type Review,
  type Operation,
  type Settings,
  type Log,
} from "./model";
import { Connections } from "./connections";
import { command, dateLabel, useRows, usePortal } from "./client";

export function ReviewQueue({
  reviews,
  orders,
  admin,
}: {
  reviews: Review[];
  orders: Operation[];
  admin: boolean;
}) {
  return (
    <details className="box mb-4">
      <summary>İnceleme bekliyor · {reviews.length}</summary>
      {reviews.map((row) => {
        const r = row as Review & { options?: string[]; preview?: string };
        return (
          <div className="history" key={r.id}>
            <b>
              {r.brand && r.brand + " #" + r.shopifyId + " · "}
              {r.reason}
            </b>
            <p>{r.preview ?? r.input?.customerName}</p>
            {admin &&
              r.options?.map((k) => {
                const o = orders.find((x) => x.id === k);
                return (
                  o && (
                    <button
                      key={k}
                      className="soft"
                      onClick={() => {
                        if (confirm(o.code + " ile eşleştirilsin mi?"))
                          void command({ type: "decision", id: r.id, order: k });
                      }}
                    >
                      {o.code} · {o.customerName}
                    </button>
                  )
                );
              })}
            {admin && r.input && (
              <form
                className="flex gap-3 items-end flex-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void command({ type: "approve", id: r.id, sku: f.getAll("sku") });
                }}
              >
                {r.input.lines.map((l, i) => (
                  <label key={i}>
                    Ürün kodu × {l.quantity}
                    <input className="input" name="sku" required defaultValue={l.sku} />
                  </label>
                ))}
                <button className="primary">Kontrol ettim, tekrar dene</button>
              </form>
            )}
          </div>
        );
      })}
    </details>
  );
}
export function Simulate({ close }: { close: () => void }) {
  const [b, set] = useState<Brand>("BEL");
  return (
    <Modal
      open
      title="Test siparişi"
      description="Yalnızca yerel test stoğunu etkiler. Aynı numarayı ikinci kez göndererek tekrar kontrolünü deneyin."
      onClose={close}
    >
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await command({
              type: "simulate",
              ...data,
              brand: b,
              qty: Number(data.qty),
              amount: Number(data.amount),
            })
          )
            close();
        }}
      >
        <label>
          Mağaza
          <select className="input" value={b} onChange={(e) => set(e.target.value as Brand)}>
            {brandKeys.map((k) => (
              <option key={k} value={k}>
                {brands[k].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Shopify sipariş kimliği
          <input className="input" name="number" required defaultValue="5001" pattern="[0-9]{1,12}" />
        </label>
        <label>
          Ad soyad
          <input className="input" name="name" required defaultValue="Test Müşteri" />
        </label>
        <label>
          Telefon
          <input className="input" name="phone" required defaultValue="+994000000099" />
        </label>
        <label>
          Ürün kodu
          <input key={b} className="input" name="sku" required defaultValue={b + "-01"} />
        </label>
        <div className="flex gap-2">
          <label>
            Adet
            <input className="input" name="qty" required min={1} defaultValue={1} type="number" />
          </label>
          <label>
            Toplam (₼)
            <input
              className="input"
              name="amount"
              required
              min={0.01}
              defaultValue={40}
              step="0.01"
              type="number"
            />
          </label>
        </div>
        <button className="primary">Sipariş oluştur</button>
      </form>
    </Modal>
  );
}
export function Admin({
  view,
  team,
  settings,
}: {
  view: OpsView;
  team: Member[];
  settings: (Settings & { id: Brand })[];
}) {
  const [brand, setBrand] = useState<Brand>("BEL");
  const [simulation, show] = useState(false);
  const pilot = usePortal();
  if (pilot && view === "connections") return <Connections />;
  if (view === "settings") return <Accounts team={team} />;
  if (view === "connections")
    return (
      <section className="ops">
        <h1>Entegrasyonlar</h1>
        <p className="muted my-3">
          Bağlantılar yerel test ortamında. Harici mesaj ve gerçek mağaza aktarımı kapalı.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {brandKeys.map((k) => (
            <div key={k} className="box grid gap-3">
              <div className="line">
                <h2>{brands[k].name}</h2>
                <span className="tag s1">Bağlı değil</span>
              </div>
              <p>Shopify · {k}-000001</p>
              <code>/api/shopify/{k}</code>
              <small>Mağaza alan adı ve imza anahtarı gerekli.</small>
            </div>
          ))}
          <div className="box grid gap-3">
            <h2>WhatsApp Business</h2>
            <p>Ortak hat · Bağlı değil</p>
            <code>/api/whatsapp</code>
            <small>Meta hesap doğrulaması ve onaylı mesaj şablonu bekleniyor.</small>
          </div>
          <div className="box grid gap-3">
            <h2>OpenAI</h2>
            <p>Bağlı değil · GPT-6 Luna</p>
            <small>Örnek yanıtlar ücretsiz yerel kurallarla hazırlanır. API anahtarı girilmedi.</small>
          </div>
        </div>
        <div className="mt-4">
          <button className="primary" onClick={() => show(true)}>
            <Plug size={15} /> Test siparişi oluştur
          </button>
        </div>
        {simulation && <Simulate close={() => show(false)} />}
      </section>
    );
  const current = settings.find((c) => c.id === brand) ?? defaults;
  return (
    <section className="ops">
      <h1>{view === "rules" ? "Mağaza otomasyonları" : "AI asistanı"}</h1>
      <div className="tabs my-5">
        {brandKeys.map((k) => (
          <button key={k} className={brand === k ? "selected" : ""} onClick={() => setBrand(k)}>
            {brands[k].name}
          </button>
        ))}
      </div>
      <SettingsForm
        brand={brand}
        key={brand + view + JSON.stringify(current)}
        initial={current}
        ai={view === "assistant"}
      />
    </section>
  );
}
function SettingsForm({ brand, initial, ai }: { brand: Brand; initial: Settings; ai: boolean }) {
  const pilot = usePortal();
  const [c, set] = useState(initial),
    [question, ask] = useState("Sabah çatdırmaq olar?"),
    [answer, reply] = useState("");
  const usage = useRows<{ id: string; input: number; output: number }>("usage", ai);
  const [day, setDay] = useState(() => new Date(Date.now() + 14400000).toISOString().slice(0, 10));
  useEffect(() => {
    const timer = setInterval(
      () => setDay(new Date(Date.now() + 14400000).toISOString().slice(0, 10)),
      60000,
    );
    return () => clearInterval(timer);
  }, []);
  const stats = usage.find((u) => u.id === brand + "-" + day);
  const sent = stats?.input ?? 0,
    received = stats?.output ?? 0;
  const [running, setRunning] = useState(false);
  async function test() {
    setRunning(true);
    try {
      const result = await fetch("/api/operations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (await auth.currentUser?.getIdToken()),
        },
        body: JSON.stringify({ type: "suggest", brand, text: question }),
      });
      const body = await result.json();
      if (result.ok) {
        reply(body.answer);
        window.dispatchEvent(new Event("mithra-refresh"));
      } else toast.error(body.msg);
    } catch {
      toast.error("İstek başarısız.");
    } finally {
      setRunning(false);
    }
  }
  function toggle(name: "enabled" | "ai" | "initial" | "location" | "thanks" | "handoff", title: string) {
    return (
      <label className="line switch">
        {title}
        <input type="checkbox" checked={c[name]} onChange={(e) => set({ ...c, [name]: e.target.checked })} />
      </label>
    );
  }
  function area(name: "tone" | "shipping" | "faq" | "examples", label: string) {
    return (
      <label>
        {label}
        <textarea
          rows={3}
          value={c[name]}
          className="input"
          onChange={(e) => set({ ...c, [name]: e.target.value })}
        />
      </label>
    );
  }
  function num(name: "limit" | "from" | "until" | "reminder", label: string, max: number) {
    return (
      <label>
        {label}
        <input
          className="input"
          min="0"
          type="number"
          required
          max={max}
          value={c[name]}
          onChange={(e) => set({ ...c, [name]: Number(e.target.value) })}
        />
      </label>
    );
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
      <form
        className="box grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void command({ type: "settings", brand, value: c });
        }}
      >
        <h2>{brands[brand].name}</h2>
        {ai ? (
          <>
            {toggle("ai", "Otomatik yanıt taslağı")}
            {area("tone", "Karakter ve konuşma tarzı")}
            {area("faq", "Ürünler ve sık sorulan sorular")}
            {area("shipping", "Teslimat kuralları")}
            {area("examples", "Kimlik bilgileri çıkarılmış eski yanıt örnekleri")}
            {num("limit", "Günlük token sınırı", 100000)}
          </>
        ) : (
          <>
            {toggle("enabled", "Siparişi otomatik aktar")}
            {toggle("initial", "İlk mesajı hazırla")}
            {toggle("location", "Konum iste")}
            {toggle("thanks", "Konum sonrası teşekkür hazırla")}
            {toggle("handoff", "Ekip yazdığında AI'ı durdur")}
            {num("reminder", "Hatırlatma (dakika) · 0 kapatır", 1440)}
            <div className="grid grid-cols-2 gap-2">
              {num("from", "İlk saat · Bakü", 23)}
              {num("until", "Bitiş · Bakü", 24)}
            </div>
          </>
        )}
        <button className="primary">Ayarları kaydet</button>
      </form>
      <div className="box grid gap-4">
        {ai ? (
          <>
            <h2>Yanıt denemesi</h2>
            <p className="muted">
              {pilot
                ? "Örnek yanıt yerel kuralları kullanır. Model testi için önce OpenAI’ı bağlayın ve otomatik yanıt taslağını açıp kaydedin. Test metni ve kayıtlı ayarlar OpenAI’a iletilir. Kişisel veri girmeyin."
                : "Örnek yanıt yerel kuralları kullanır. Model testi için sunucuda ayrı bir test anahtarı ve kaydedilmiş AI ayarları gerekir."}
            </p>
            <input
              aria-label="Deneme mesajı"
              className="input"
              value={question}
              onChange={(e) => ask(e.target.value)}
            />
            <button className="soft" onClick={() => reply(sampleReply(question, c))}>
              Örnek yanıt üret
            </button>
            {answer && <p className="bubble team">{answer}</p>}
            <button className="soft" disabled={running} onClick={test}>
              {running ? "Hazırlanıyor…" : "Kaydedilen ayarlarla model testi"}
            </button>
            <small>
              Bugün · {sent + received} token · {sent} giriş / {received} çıkış
            </small>
          </>
        ) : (
          <>
            <h2>Hatırlatmalar</h2>
            <p className="muted">
              Bekleme süresini dolduran siparişler için mesai içinde bir kez taslak oluşturur. Test ortamında
              elle çalıştırılır.
            </p>
            <button className="soft" onClick={() => command({ type: "reminders" })}>
              <Clock3 size={15} /> Bekleyenleri kontrol et
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function Accounts({ team }: { team: Member[] }) {
  const pilot = usePortal();
  const log = useRows<Log>("audit");
  return (
    <section className="ops">
      <h1>Ekip ve işlem geçmişi</h1>
      <div className="grid lg:grid-cols-2 gap-4 mt-5 items-start">
        <div className="box">
          <h2>Ekip</h2>
          {team.map((m) => (
            <div className="line history" key={m.id}>
              <b>{m.name}</b>
              <small>{m.role === "admin" ? "Yönetici" : "Çalışan"}</small>
            </div>
          ))}
          {pilot ? (
            <p className="muted mt-4">Pilot ortamı tek yönetici hesabıyla çalışır.</p>
          ) : (
            <form
              className="grid gap-3 mt-5"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (await command({ type: "team", ...Object.fromEntries(new FormData(form)) })) form.reset();
              }}
            >
              <h3>Test kullanıcısı ekle</h3>
              <input aria-label="Ad" className="input" name="name" placeholder="Ad" required />
              <input
                aria-label="E-posta"
                type="email"
                className="input"
                name="email"
                placeholder="E-posta"
                required
              />
              <input
                aria-label="Parola"
                className="input"
                type="password"
                name="password"
                placeholder="Test parolası · en az 10 karakter"
                autoComplete="new-password"
                minLength={10}
                required
              />
              <select aria-label="Yetki" name="role">
                <option value="agent">Çalışan</option>
                <option value="admin">Yönetici</option>
              </select>
              <button className="primary">
                <ShieldCheck size={15} /> Hesap ekle
              </button>
            </form>
          )}
        </div>
        <div className="box">
          <h2>Son işlemler</h2>
          {log.map((l) => (
            <div className="history" key={l.id}>
              <div className="line">
                <b>{l.action}</b>
                <small>{dateLabel(l.at)}</small>
              </div>
              <small>
                {l.actor} · {l.target}
              </small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
