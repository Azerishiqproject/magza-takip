"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Sparkles,
  ShoppingBag,
  MessageCircle,
  Copy,
  ChevronDown,
  ArrowUpRight,
  ShieldCheck,
  KeyRound,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { brands, brandKeys, type Brand } from "./model";
import { dateLabel } from "./client";
type Kind = Brand | "wa" | "ai";
type Link = { at: string; number?: string; domain?: string; lastInbound?: string; hasToken: boolean };
type Links = Record<Kind, Link | null>;
const names = (k: Kind) => (k === "ai" ? "OpenAI" : k === "wa" ? "WhatsApp Business" : brands[k].name);
export function Connections() {
  const [links, set] = useState<Links | null>(null),
    [busy, lock] = useState<Kind | null>(null),
    [error, fail] = useState<{ kind?: Kind; msg: string }>(),
    [answer, reply] = useState(""),
    [origin, url] = useState("");
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/connections", { cache: "no-store", signal: c.signal })
      .then(async (r) => {
        const result = await r.json();
        if (!r.ok) throw Error(result.msg);
        url(window.location.origin);
        set(result.links);
      })
      .catch(() => {
        if (!c.signal.aborted) fail({ msg: "Bağlantılar yüklenemedi. Lütfen sayfayı yenileyin." });
      });
    return () => c.abort();
  }, []);
  async function submit(kind: Kind, event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const form = event?.currentTarget;
    if (!form && !confirm(names(kind) + " bağlantı bilgileri silinsin mi? Siparişler korunacak.")) return;
    if (form && kind !== "ai" && links?.[kind] && !confirm("Kayıtlı bağlantı bilgileri değiştirilsin mi?"))
      return;
    const data = form
      ? Object.fromEntries([...new FormData(form)].filter(([, v]) => !!v))
      : { at: links?.[kind]?.at };
    lock(kind);
    fail(undefined);
    if (kind === "ai") reply("");
    try {
      const r = await fetch("/api/connections", {
        method: form ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ...data }),
      });
      const body = await r.json();
      if (!r.ok) {
        fail({ kind, msg: body.msg || "Kaydedilemedi." });
        return;
      }
      set(body.links);
      window.dispatchEvent(new Event("mithra-refresh"));
      form?.reset();
      if (body.answer) reply(body.answer);
      toast.success(
        !form
          ? "Bağlantı kaldırıldı."
          : body.answer
            ? "OpenAI yanıt verdi. Anahtar kaydedildi."
            : "Bilgiler kaydedildi. Webhook kurulumu bekleniyor.",
      );
    } catch {
      fail({ kind, msg: "İşlem doğrulanamadı. Sayfayı yenileyin." });
    } finally {
      lock(null);
    }
  }
  function notice(kind: Kind) {
    return error?.kind === kind ? (
      <p className="danger" role="alert">
        {error.msg}
      </p>
    ) : null;
  }
  function badge(kind: Kind) {
    return links?.[kind] ? (
      kind === "wa" && links.wa?.lastInbound ? (
        <span className="tag s3"><Check size={13} /> Mesaj alındı</span>
      ) : kind === "ai" ? (
        <span className="tag s3">
          <Check size={13} /> Test edildi
        </span>
      ) : (
        <span className="tag">Kayıtlı</span>
      )
    ) : (
      <span className="tag s1">Bağlı değil</span>
    );
  }
  function remove(k: Kind) {
    return (
      links?.[k] && (
        <button type="button" className="danger text-xs" disabled={!!busy} onClick={() => void submit(k)}>
          Bağlantıyı kaldır
        </button>
      )
    );
  }
  function webhook(k: Brand | "wa") {
    const saved = links?.[k];
    const endpoint = origin + (k === "wa" ? "/api/whatsapp" : "/api/shopify/" + k);
    return (
      <details key={k}>
        <summary className="provider-row">
          <span className="brand" style={{ color: k === "wa" ? "#84e6ac" : brands[k].color }}>
            <i />
            {k === "wa" ? "Ortak hat" : names(k)}
          </span>
          <span className="flex items-center gap-2">
            {badge(k)}
            <ChevronDown size={15} />
          </span>
        </summary>
        <form
          className="grid gap-3 pb-4"
          key={saved?.at ?? "new"}
          onSubmit={(e) => submit(k, e)}
          autoComplete="off"
        >
          <small>
            {k === "wa"
              ? "Meta’da mesajlar için geri çağırma adresi"
              : "Shopify’da orders/create ve orders/cancelled için adres"}
          </small>
          <div className="connect-url">
            <code>{endpoint}</code>
            <button
              className="soft"
              type="button"
              aria-label="Webhook adresini kopyala"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(endpoint);
                  toast.success("Adres kopyalandı.");
                } catch {
                  toast.error("Adresi seçip kopyalayın.");
                }
              }}
            >
              <Copy size={14} />
            </button>
          </div>
          {k === "wa" ? (
            <>
              {saved && (
                <div className="grid gap-1" role="status">
                  <strong>
                    {saved.lastInbound
                      ? "Son gelen mesaj · " + dateLabel(saved.lastInbound) + " (Bakü)"
                      : "Kayıtlı hattan ilk mesaj bekleniyor"}
                  </strong>
                  <small>
                    Meta’nın örnek bildirimi burada sayılmaz. Başka bir telefondan satış hattına
                    WhatsApp mesajı gönderip bu sayfayı yenileyin. Eşleşmeyen mesajları inceleme
                    bölümünde bulabilirsiniz. Otomatik gönderim kapalı.
                  </small>
                </div>
              )}
              <label>
                Telefon numarası kimliği (Phone Number ID)
                <input
                  name="number"
                  className="input"
                  inputMode="numeric"
                  defaultValue={saved?.number}
                  required
                />
              </label>
              <label>
                Uygulama anahtarı (App Secret)
                <input
                  type="password"
                  name="secret"
                  className="input"
                  minLength={12}
                  required
                  autoComplete="new-password"
                />
              </label>
              <label>
                Doğrulama kodu (Verify Token)
                <input
                  type="password"
                  name="verify"
                  className="input"
                  placeholder="En az 12 karakter belirleyin"
                  minLength={12}
                  required
                  autoComplete="new-password"
                />
              </label>
              <small>Meta’ya aynı doğrulama kodunu girin. Yalnızca gelen mesajlar işlenir.</small>
            </>
          ) : (
            <>
              <label>
                Shopify mağaza adresi
                <input
                  name="domain"
                  className="input"
                  defaultValue={saved?.domain}
                  required
                  placeholder="magaza.myshopify.com"
                />
              </label>
              <label>
                Webhook imza anahtarı
                <input
                  type="password"
                  name="secret"
                  className="input"
                  minLength={12}
                  required
                  autoComplete="new-password"
                />
              </label>
            </>
          )}
          {notice(k)}
          <div className="line">
            <button className="primary" disabled={!!busy}>
              {busy === k ? "Kaydediliyor…" : "Kaydet"}
            </button>
            {remove(k)}
          </div>
        </form>
      </details>
    );
  }
  if (!links) return <p role="status">{error?.msg ?? "Bağlantılar yükleniyor…"}</p>;
  return (
    <section>
      <h1>Entegrasyonlar</h1>
      <p className="muted mt-2 mb-6">
        Önce OpenAI bağlantısını deneyin. Mağazaları ve destek hattını ayrı ayrı bağlayabilirsiniz.
      </p>
      <div className="connect-grid">
        <section className="box connect-ai grid gap-5">
          <div className="line">
            <div className="flex items-center gap-3">
              <span className="link-icon">
                <Sparkles size={21} />
              </span>
              <div>
                <h2>OpenAI</h2>
                <small>GPT-6 Luna</small>
              </div>
            </div>
            {badge("ai")}
          </div>
          <form className="grid gap-4" autoComplete="off" onSubmit={(e) => submit("ai", e)}>
            <div className="grid gap-2">
              <label>
                {links.ai ? "Yeni API anahtarı" : "OpenAI API anahtarı"}
                <input
                  type="password"
                  autoComplete="new-password"
                  className="input"
                  name="token"
                  minLength={19}
                  maxLength={4096}
                  required={!links.ai}
                  placeholder={links.ai ? "Kayıtlı anahtarı denemek için boş bırakın" : "sk-…"}
                />
              </label>
              <a
                className="flex items-center gap-1 text-xs text-teal-300 w-fit"
                target="_blank"
                rel="noreferrer"
                href="https://platform.openai.com/api-keys"
              >
                <KeyRound size={13} /> API anahtarı oluştur <ArrowUpRight size={13} />
              </a>
            </div>
            <div className="border border-slate-700/60 bg-black/15 p-4 rounded-xl">
              <small>Örnek müşteri mesajı</small>
              <p className="mt-1">Salam, sifariş verdim. Sizə nə göndərim?</p>
            </div>
            <small>
              Test, OpenAI’a bu örnekle tek bir ücretli istek gönderir. Yanıt gelirse anahtar şifrelenerek
              kaydedilir.
            </small>
            {notice("ai")}
            <button className="primary" disabled={!!busy}>
              {busy === "ai"
                ? "Yanıt bekleniyor…"
                : links.ai
                  ? "Yeniden test et ve kaydet"
                  : "Test et ve kaydet"}
            </button>
            {answer && (
              <div role="status" className="connect-result">
                <b>OpenAI yanıtı</b>
                <p className="mt-2">{answer}</p>
              </div>
            )}
            {links.ai && (
              <div className="line">
                <small>Son başarılı test · {dateLabel(links.ai.at)}</small>
                {remove("ai")}
              </div>
            )}
          </form>
          <p className="muted flex items-start gap-2">
            <ShieldCheck size={17} className="shrink-0" />
            Anahtar kaydedildikten sonra ekranda gösterilmez.
          </p>
        </section>
        <div className="grid gap-4 min-w-0">
          <section className="box">
            <div className="line mb-4">
              <h2 className="flex items-center gap-2">
                <ShoppingBag size={19} className="text-teal-300" />
                Shopify
              </h2>
              <small>{brandKeys.filter((k) => links[k]).length} / 4 kayıtlı</small>
            </div>
            {brandKeys.map(webhook)}
            <p className="muted mt-2">
              Aktarımı Otomasyonlar’dan açabilirsiniz. Eşleşmeyen siparişler incelemeye ayrılır.
            </p>
          </section>
          <section className="box">
            <h2 className="flex items-center gap-2 mb-4">
              <MessageCircle size={19} className="text-teal-300" />
              WhatsApp Business
            </h2>
            {webhook("wa")}
            <p className="muted">Dört mağaza için tek destek hattı. Müşteriye mesaj gönderilmez.</p>
          </section>
        </div>
      </div>
    </section>
  );
}
