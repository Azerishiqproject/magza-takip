"use client";

import { useI18n } from "./language-provider";

import { useRef, useState } from "react";
import { Boxes, PackagePlus, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { productStockValue } from "@/lib/inventory-value";
import type { Product, Store } from "@/lib/types";
import { Field, Modal } from "./modal";
import { InventoryValueSummary } from "./inventory-value-summary";

type Result = { persisted: boolean };
type Props = {
  store: Store;
  products: Product[];
  stores: Store[];
  allProducts: Product[];
  onAdd: (data: Pick<Product, "storeId" | "name" | "sku" | "price" | "stock"> & { purchasePrice: number }) => Promise<Result>;
  onUpdate: (id: string, data: Pick<Product, "name" | "sku" | "price" | "active" | "purchasePrice">) => Promise<Result>;
  onStock: (id: string, delta: number) => Promise<Result>;
};

export function ProductsView({ store, products, stores, allProducts, onAdd, onUpdate, onStock }: Props) {
  const { t, money, reportMoney } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [editor, setEditor] = useState<Product | "new" | null>(null);
  const [stockId, setStockId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const stockProduct = products.find((item) => item.id === stockId);
  const close = () => { if (!lock.current) { setEditor(null); setStockId(null); } };
  const run = async (job: () => Promise<Result>, message: string) => {
    if (lock.current) return;
    lock.current = true; setSubmitting(true);
    try {
      const result = await job();
      if (result.persisted) toast.success(message);
      else toast.info(t("{0} (demo modu; değişiklikler bu oturumda geçerli).", [message]));
      setEditor(null); setStockId(null);
    } catch (error) { toast.error(t(error instanceof Error ? error.message : t("İşlem kaydedilemedi. Tekrar deneyin."))); }
    finally { lock.current = false; setSubmitting(false); }
  };
  const term = query.trim().toLocaleLowerCase("tr-TR");
  const filtered = products.filter((item) => `${item.name} ${item.sku}`.toLocaleLowerCase("tr-TR").includes(term) && (filter === "all" || (filter === "low" && item.stock > 0 && item.stock <= 5) || (filter === "empty" && item.stock === 0) || (filter === "inactive" && !item.active))).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  const editing = editor && editor !== "new" ? editor : null;

  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-[20px] font-semibold tracking-[-.03em]">{t("Ürünler ve stok")}</h2><p className="mt-1 text-[12px] text-muted">{store.name} {t(" ürünlerini oluşturun, stok ekleyin ve kalan adetleri takip edin.")}</p></div><button disabled={submitting} onClick={() => setEditor("new")} className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-[12px] font-bold text-on-accent disabled:opacity-60"><Plus size={14}/>{t("Yeni ürün")}</button></div>
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{[{ label: t("Ürün çeşidi"), value: products.length }, { label: t("Toplam stok"), value: products.reduce((sum, item) => sum + item.stock, 0) }, { label: t("Stoku tükenen"), value: products.filter((item) => item.stock === 0).length }].map((item) => <div key={item.label} className="panel rounded-xl p-4"><p className="text-[12px] text-muted">{item.label}</p><p className="mt-1 text-[20px] font-semibold">{item.value}</p></div>)}</div>
    <InventoryValueSummary store={store} products={products} stores={stores} allProducts={allProducts}/>
    <div className="panel rounded-xl p-4"><div className="mb-4 flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><Search size={14} className="pointer-events-none absolute top-3.5 left-3 text-muted"/><input aria-label={t("Ürün ara")} value={query} onChange={(event) => setQuery(event.target.value)} className="input" style={{ paddingLeft: "2.3rem" }} placeholder={t("Ürün adı veya kodu ara...")}/></div><select aria-label={t("Stok filtresi")} value={filter} onChange={(event) => setFilter(event.target.value)} className="input sm:max-w-[180px]"><option value="all">{t("Tüm ürünler")}</option><option value="low">{t("Az stok (1–5 adet)")}</option><option value="empty">{t("Stoku tükenenler")}</option><option value="inactive">{t("Satışa kapalı")}</option></select></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map((product) => { const stockValue = productStockValue(product); return <article key={product.id} className="rounded-xl border border-line bg-surface p-4"><div className="flex items-start justify-between gap-2"><span className="grid h-9 w-9 place-items-center rounded-lg bg-success-soft text-success"><Boxes size={17}/></span><span className={`rounded-full px-2 py-1 text-[12px] ${product.active ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>{product.active ? t("Satışa açık") : t("Satışa kapalı")}</span></div><h3 className="mt-4 break-words text-[12px] font-semibold">{product.name}</h3><p className="mt-1 text-[12px] text-muted">{product.sku || t("Ürün kodu yok")}</p><div className="mt-4 flex items-end justify-between border-t border-line pt-3"><div><p className="text-[12px] text-muted">{t("Kalan stok")}</p><p className={`mt-1 text-[22px] font-semibold ${product.stock === 0 ? "text-danger" : product.stock <= 5 ? "text-warning" : "text-success"}`}>{product.stock}<span className="ml-1 text-[12px] font-normal text-muted">{t("adet")}</span></p></div><div className="text-right"><p className="text-[12px] text-muted">{t("Satış fiyatı")}</p><p className="mt-1 text-[12px] font-semibold">{money(product.price, store.currency)}</p><p className="mt-2 text-[12px] text-muted">{t("Alış fiyatı")}</p><p className={`mt-1 text-[12px] font-semibold ${product.purchasePrice === undefined ? "text-warning" : "text-ink"}`}>{product.purchasePrice === undefined ? t("Fiyat girin") : reportMoney(product.purchasePrice, store.currency)}</p></div></div><div className="mt-3 rounded-lg border border-success/25 bg-success-soft p-3"><p className="text-[12px] text-muted">{t("Stoktaki para")}</p><p className={`mt-1 break-words text-base font-semibold ${stockValue === null ? "text-warning" : "text-success"}`}>{stockValue === null ? t("Alış fiyatını kontrol edin") : reportMoney(stockValue, store.currency)}</p><p className="mt-1 text-[12px] text-muted">{product.stock} {t("adet")} × {product.purchasePrice === undefined ? t("alış fiyatı eksik") : reportMoney(product.purchasePrice, store.currency)}</p></div><div className="mt-4 flex gap-2"><button disabled={submitting} onClick={() => setStockId(product.id)} aria-label={t("{0} stok işlemi", [product.name])} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-success/25 bg-success-soft py-2 text-[12px] text-success disabled:opacity-60"><PackagePlus size={13}/>{t("Stok ekle / düzelt")}</button><button disabled={submitting} onClick={() => setEditor(product)} aria-label={t("{0} ürününü düzenle", [product.name])} className="rounded-lg border border-line px-3 py-2 text-muted disabled:opacity-60"><Pencil size={13}/></button></div></article>; })}</div>
      {!filtered.length && <div className="py-12 text-center"><Boxes size={28} className="mx-auto text-muted"/><p className="mt-3 text-[12px] text-muted">{products.length ? t("Bu filtrelerde ürün yok") : t("Henüz ürün eklenmedi")}</p><p className="mt-1 text-[12px] text-muted">{products.length ? t("Aramayı veya stok filtresini değiştirebilirsiniz.") : t("Sipariş oluşturmak için ilk ürününüzü ekleyin.")}</p></div>}
    </div>
    {editor && <Modal open onClose={close} title={editing ? t("Ürünü düzenle") : t("Yeni ürün")} description={t("{0} mağazası için ürün bilgilerini girin.", [store.name])}><form className="space-y-4" onSubmit={(event) => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      const fields = { name: String(data.get("name") ?? "").trim(), sku: String(data.get("sku") ?? "").trim(), price: Number(data.get("price")), purchasePrice: Number(data.get("purchasePrice")) };
      void run(() => editing ? onUpdate(editing.id, { ...fields, active: data.get("active") === "on" }) : onAdd({ ...fields, storeId: store.id, stock: Number(data.get("stock")) }), editing ? t("Ürün güncellendi") : t("Ürün oluşturuldu"));
    }}><Field label={t("Ürün adı")}><input autoFocus required disabled={submitting} name="name" defaultValue={editing?.name ?? ""} className="input" placeholder={t("Örn. Siyah deri çanta")}/></Field><Field label={t("Ürün kodu (isteğe bağlı)")}><input disabled={submitting} name="sku" defaultValue={editing?.sku ?? ""} className="input" placeholder={t("Örn. CANTA-01")}/></Field><Field label={t("Satış fiyatı ({0})", [store.currency])}><input required disabled={submitting} type="number" min="0" step="0.01" name="price" defaultValue={editing?.price ?? ""} className="input"/></Field><Field label={t("Alış fiyatı ({0})", [store.currency])}><input required disabled={submitting} type="number" min="0" step="0.01" name="purchasePrice" defaultValue={editing?.purchasePrice ?? ""} className="input"/></Field><p className="text-[12px] leading-5 text-muted">{t("Alış fiyatına kargo ve paket eklemeyin. ROAS hesabı AZN siparişlerine bir kez 4 ₼ kargo ve 1 ₼ paket ekler.")}</p>{!editing && <Field label={t("Başlangıç stoğu (adet)")}><input required disabled={submitting} type="number" min="0" step="1" name="stock" defaultValue="0" className="input"/></Field>}{editing && <><label className="flex items-center gap-2 text-[12px] text-muted"><input disabled={submitting} type="checkbox" name="active" defaultChecked={editing.active}/>{t("Yeni siparişler için satışa açık")}</label><p className="text-[12px] leading-5 text-muted">{t("Stok değişikliklerini “Stok ekle / düzelt” ile yapın. Alış fiyatı değiştiğinde geçmiş siparişlerin maliyeti ve başa baş ROAS hesabı da güncellenir. Alış fiyatı yalnızca üründe tutulur.")}</p></>}<button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Kaydediliyor…") : editing ? t("Değişiklikleri kaydet") : t("Ürünü oluştur")}</button></form></Modal>}
    {stockProduct && <Modal open onClose={close} title={t("Stok işlemi")} description={`${stockProduct.name} · Mevcut stok: ${stockProduct.stock} adet`}><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const amount = Number(data.get("quantity")); void run(() => onStock(stockProduct.id, data.get("operation") === "remove" ? -amount : amount), t("Stok güncellendi")); }}><Field label={t("İşlem")}><select aria-label={t("İşlem")} disabled={submitting} name="operation" className="input"><option value="add">{t("Stok ekle")}</option><option value="remove">{t("Stok azalt (sayım düzeltmesi)")}</option></select></Field><Field label={t("Adet")}><input autoFocus required disabled={submitting} type="number" name="quantity" min="1" step="1" className="input"/></Field><p className="text-[12px] text-muted">{t("Girilen adet mevcut stoğa eklenir veya stoktan çıkarılır.")}</p><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-[12px] font-bold text-on-accent disabled:opacity-60">{submitting ? t("Kaydediliyor…") : t("Stoğu güncelle")}</button></form></Modal>}
  </>;
}
