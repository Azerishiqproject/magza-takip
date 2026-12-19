"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowRight, ArrowRightLeft, ChevronDown, Copy, Info, Minus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { getIntlLocale } from "@/lib/i18n";
import {
  calculateImportCost, convertUnitPrice, defaultFreight, defaultImportRate,
  parseAmount, parseQuantity, type PriceCurrency,
} from "@/lib/import-cost";
import { useI18n } from "./language-provider";
import { Modal } from "./modal";

const control = "flex h-11 min-w-0 items-center rounded-lg border border-line-strong bg-surface px-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15";
const input = "h-full w-full min-w-0 flex-1 px-1.5 text-base font-medium outline-none";
const button = "flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted hover:bg-hover hover:text-ink disabled:opacity-50";
const label = "mb-1.5 block text-[13px] font-medium";
const error = "mt-1 text-xs text-danger";

export function ImportCostView() {
  const { t, language } = useI18n();
  const locale = getIntlLocale(language);
  const format = (n: number, precision = 2) => n.toLocaleString(locale, {
    minimumFractionDigits: 2, maximumFractionDigits: precision, useGrouping: precision === 2,
  });
  const percent = (n: number) => n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
  const azn = (n: number) => format(n) + " AZN";
  const [price, setPrice] = useState("10");
  const [currency, setCurrency] = useState<PriceCurrency>("USD");
  const [original, setOriginal] = useState<{ price: number; currency: PriceCurrency } | null>(null);
  const [quantity, setQuantity] = useState("100");
  const [shipping, setShipping] = useState(String(defaultFreight));
  const [rate, setRate] = useState(defaultImportRate);
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const [manualCopy, setManualCopy] = useState("");
  const draft = parseAmount(rateDraft ?? "");
  const unitPrice = parseAmount(price);
  const count = parseQuantity(quantity);
  const freight = parseAmount(shipping);
  const validFields = [unitPrice, count, freight].every(Number.isFinite);
  const cost = validFields ? calculateImportCost(original?.price ?? unitPrice, original?.currency ?? currency, count, freight, rate) : null;

  function changeCurrency(next: PriceCurrency) {
    if (currency === next) return;
    // Preserve the exact entered price on round trips, even for repeating decimals.
    if (original) {
      setPrice(format(original.price, 6));
      setOriginal(null);
    } else if (Number.isFinite(unitPrice)) {
      setOriginal({ price: unitPrice, currency });
      setPrice(format(convertUnitPrice(unitPrice, currency, rate), 6));
    }
    setCurrency(next);
  }

  const rows = [
    { label: t("Ürün bedeli"), value: cost?.products, color: "bg-accent" },
    { label: t("Taşıma"), value: cost?.freight, color: "bg-amber-500" },
    { label: t("Gümrük") + " (" + percent(.4) + ")", value: cost?.customs, color: "bg-emerald-500" },
    { label: t("Sabit masraflar"), value: cost?.fixed, color: "bg-violet-400" },
  ];
  const fees = [
    { label: t("Deklarasyon"), value: cost?.declaration },
    { label: t("Çin’den çıkarma"), value: cost?.exportFee },
    { label: t("Belgeler"), value: cost?.documents },
    { label: t("Gümrükten çıkarma"), value: cost?.clearance },
  ];

  async function copySummary() {
    if (!cost) return;
    const text = [
      t("Çin") + " → " + t("Azerbaycan"),
      t("Ürün birim fiyatı") + " " + price + " " + currency + " × " + count,
      "1 USD = " + format(rate, 6) + " AZN",
      ...[...rows, ...fees].map(row => row.label + " " + azn(row.value!)),
      t("Toplam maliyet") + " " + azn(cost.total),
      t("Adet başına maliyet") + " " + azn(cost.unit),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("Kopyalandı"));
    } catch {
      setManualCopy(text);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">{t("Çin")} <ArrowRight size={17} className="text-muted" /> {t("Azerbaycan")}</h2>
        <button onClick={() => setRateDraft(format(rate, 6))} aria-haspopup="dialog" title={t("Döviz kuru")} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] font-medium hover:border-accent">
          <ArrowRightLeft size={15} className="text-accent" />1 USD = {format(rate, 6)} AZN
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel space-y-4 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{t("Sipariş bilgileri")}</h3>
            <button className={button} onClick={() => {
              setPrice("0"); setOriginal(null); setQuantity("1"); setShipping(String(defaultFreight));
            }}><RotateCcw size={14} />{t("Sıfırla")}</button>
          </div>
          <div>
            <label className={label} htmlFor="import-price">{t("Ürün birim fiyatı")}</label>
            <div className={control}>
              <input id="import-price" className={input} inputMode="decimal" maxLength={18} value={price} onFocus={e => e.target.select()} onChange={e => { setPrice(e.target.value); setOriginal(null); }} aria-invalid={!Number.isFinite(unitPrice)} />
              <div className="flex rounded-md bg-surface-muted p-0.5" role="group" aria-label={t("Para birimi")}>
                {(["USD", "AZN"] as const).map(code => <button key={code} aria-pressed={code === currency} onClick={() => changeCurrency(code)}
                  className={"rounded px-2.5 py-1.5 text-xs font-semibold " + (currency === code ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>{code}</button>)}
              </div>
            </div>
            {!Number.isFinite(unitPrice) && <p className={error}>{t("Geçerli bir tutar girin.")}</p>}
          </div>
          <div>
            <label className={label} htmlFor="import-quantity">{t("Ürün adedi")}</label>
            <div className={control}>
              <button className={button} aria-label={t("Adedi azalt")} disabled={!(count > 1)} onClick={() => setQuantity(String(count - 1))}><Minus size={17} /></button>
              <input className={input + " text-center"} id="import-quantity" value={quantity} inputMode="numeric" maxLength={10} onFocus={e => e.target.select()} onChange={e => setQuantity(e.target.value)} aria-invalid={!Number.isFinite(count)} />
              <button className={button} aria-label={t("Adedi artır")} disabled={count >= 99999999} onClick={() => setQuantity(String(Number.isFinite(count) ? count + 1 : 1))}><Plus size={17} /></button>
            </div>
            {!Number.isFinite(count) && <p className={error}>{t("1 ile 99.999.999 arasında tam sayı girin.")}</p>}
          </div>
          <div>
            <label className={label} htmlFor="import-shipping">{t("Toplam taşıma ücreti")}</label>
            <div className={control}>
              <input className={input} id="import-shipping" value={shipping} inputMode="decimal" maxLength={18} onFocus={e => e.target.select()} onChange={e => setShipping(e.target.value)} aria-invalid={!Number.isFinite(freight)} />
              <span className="px-2 text-xs font-semibold text-muted">USD</span>
            </div>
            {!Number.isFinite(freight) && <p className={error}>{t("Geçerli bir tutar girin.")}</p>}
          </div>
          {validFields && !cost && <p className={error}>{t("Toplam tutar hesaplama sınırını aşıyor.")}</p>}
        </section>
        <section aria-live="polite" className="relative isolate flex flex-col justify-center gap-6 overflow-hidden rounded-xl border border-accent/15 bg-accent-soft p-5 sm:p-7">
          <div>
            <h3 className="text-sm font-medium text-muted">{t("Toplam maliyet")}</h3>
            <p className="mt-2 text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">{cost ? format(cost.total) : "—"} <span className="text-lg">AZN</span></p>
          </div>
          <div className="w-fit border-t border-dashed border-accent/30 pt-6">
            <h3 className="text-sm font-medium text-muted">{t("Adet başına maliyet")}</h3>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-accent wrap-anywhere">{cost ? format(cost.unit) : "—"} <span className="text-base">AZN</span></p>
          </div>
          <Image src="/import-packages.svg" alt="" width={200} height={159} className={"absolute right-1 bottom-1 -z-10 w-[36%] max-w-44 " + (language === "ru" || (cost && (cost.unit >= 1000 || cost.total >= 100000)) ? "opacity-15" : "")} />
        </section>
      </div>
      <section className="panel rounded-xl px-4 pt-4 pb-1 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">{t("Maliyet dağılımı")}</h3>
          <button className={button} disabled={!cost} onClick={copySummary}><Copy size={14} />{t("Kopyala")}</button>
        </div>
        <div aria-hidden className="my-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-muted">
          {cost && rows.map(row => row.value ? <span key={row.label} className={row.color} style={{ flex: row.value }} /> : null)}
        </div>
        {rows.map((row, index) => {
          const fixed = index === rows.length - 1;
          const content = <>
            <span className={"h-2.5 w-2.5 shrink-0 rounded-sm " + row.color} />
            <span className="flex flex-1 items-center gap-1">{row.label}{fixed && <ChevronDown size={15} className="shrink-0 transition group-open:rotate-180" />}</span>
            <span className="hidden text-xs text-muted sm:block">{cost && percent(row.value! / cost.total)}</span>
            <span className="max-w-[48%] text-right font-semibold wrap-anywhere sm:min-w-36">{row.value === undefined ? "—" : azn(row.value)}</span>
          </>;
          const line = "flex min-h-12 items-center gap-2 py-2 text-[13px] sm:gap-3 sm:text-sm";
          return fixed ? (
            <details className="group" key={row.label}>
              <summary className={line + " cursor-pointer list-none hover:text-accent [&::-webkit-details-marker]:hidden"}>{content}</summary>
              <dl className="mb-3 space-y-3 rounded-lg bg-surface-muted p-4 text-[13px]">
                {fees.map(fee => <div key={fee.label} className="flex justify-between gap-2"><dt className="text-muted">{fee.label}</dt><dd className="text-right font-medium">{fee.value === undefined ? "—" : azn(fee.value)}</dd></div>)}
              </dl>
            </details>
          ) : <div className={line + " border-b border-line"} key={row.label}>{content}</div>;
        })}
      </section>
      <p className="flex items-start gap-2 text-[13px] text-muted"><Info size={15} className="mt-0.5 shrink-0" />{t("Gümrük, ürün bedeli ile taşıma ücretinin toplamının %40’ıdır.")}</p>
      <Modal title={t("Döviz kuru")} open={rateDraft !== null} onClose={() => setRateDraft(null)}>
        <form onSubmit={e => {
          e.preventDefault();
          if (!(draft > 0)) return;
          if (draft !== rate) setOriginal(null);
          setRate(draft); setRateDraft(null);
        }}>
          <label className={control}>1 USD =
            <input autoFocus className={input + " text-center"} inputMode="decimal" aria-label={t("Döviz kuru")} maxLength={16} value={rateDraft ?? ""} onChange={e => setRateDraft(e.target.value)} onFocus={e => e.target.select()} />AZN
          </label>
          {!(draft > 0) && <p className={error}>{t("Sıfırdan büyük bir kur girin.")}</p>}
          <div className="mt-4 flex justify-end gap-3">
            <button type="button" className={button} onClick={() => setRateDraft(null)}>{t("Vazgeç")}</button>
            <button disabled={!(draft > 0)} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent disabled:opacity-50">{t("Uygula")}</button>
          </div>
        </form>
      </Modal>
      <Modal title={t("Kopyala")} open={!!manualCopy} onClose={() => setManualCopy("")}>
        <textarea className="input" rows={13} readOnly value={manualCopy} onFocus={e => e.target.select()} autoFocus />
      </Modal>
    </div>
  );
}
