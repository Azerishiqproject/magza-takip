"use client";

import { useI18n } from "./language-provider";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import type { Profitability } from "@/lib/profitability";
import type { CostMappingItem, LegacyCostMapping, Product, ProfitSettings, Store } from "@/lib/types";
import { commonLegacyPurchasePrice } from "@/lib/legacy-sales";
import { validMoney } from "@/lib/order-profitability";
import { Field } from "./modal";

const itemKey = (item: CostMappingItem, storeId: string) => "productId" in item ? item.productId ? `product:${item.productId}` : "" : "productIds" in item ? `group:${item.sourceStoreId ?? storeId}:${[...item.productIds].sort().join(",")}` : `store:${item.sourceStoreId}`;

type Props = { stores: Store[]; store: Store; products: Product[]; issues: Profitability["costIssues"]; onSave: (settings: ProfitSettings) => Promise<{ persisted: boolean }> };

export function LegacyCostResolver({ store, stores, products, issues, onSave }: Props) {
  const { t } = useI18n();
  const [selected, setSelected] = useState(issues[0]?.sourceKey ?? "");
  const issue = issues.find((i) => i.sourceKey === selected) ?? issues[0];
  if (!issue) return null;
  return <details className="mb-4 mt-3 rounded-lg border border-warning/30 p-3 text-xs leading-6 text-warning">
    <summary className="cursor-pointer font-semibold">{t("Eski kayıt eşleştirmeleri (")}{issues.length})</summary>
    <p className="mt-2 text-[12px] leading-5">{t("Ürünü, adedi ve kaç ayrı paket gönderildiğini seçin. Alış fiyatı stoktan alınır. Bedeni belirtilmeyen eski satışlarda aynı alış fiyatındaki ürünler birlikte seçilebilir. Yalnızca seçilen ürünlerin güncel maliyeti kullanılır. Başka mağazadan seçimde para birimleri aynı olmalıdır. Bu eşleştirmeler yalnızca ROAS hesabında kullanılır.")}</p>
    <div className="mt-3"><Field label={t("Düzeltilecek kayıt")}><select value={issue.sourceKey} onChange={(e) => setSelected(e.target.value)} className="input">{issues.map((i) => <option key={i.sourceKey} value={i.sourceKey}>{i.kind === "order" ? t("Sipariş") : t("Manuel gelir")} · {i.date} · {i.label} · {i.revenue} {store.currency}</option>)}</select></Field></div>
    <LegacyMappingEditor key={issue.sourceKey} issue={issue} store={store} stores={stores} products={products} onSave={onSave}/>
  </details>;
}

function LegacyMappingEditor({ issue, store, stores, products, onSave }: Omit<Props, "issues"> & { issue: Profitability["costIssues"][number] }) {
  const { t } = useI18n();
  const ownProducts = products.filter((p) => p.storeId === store.id);
  const saved = store.profitSettings?.costMappings?.[issue.sourceKey];
  const [items, setItems] = useState<CostMappingItem[]>(saved && "items" in saved ? saved.items.map((i) => ({ ...i })) : [{ productId: ownProducts.length === 1 ? ownProducts[0].id : "", quantity: issue.suggestedQuantity ?? 1 }]);
  const choices: { value: string; label: string; item: CostMappingItem }[] = ownProducts.map((p) => ({ value: `product:${p.id}`, label: p.name, item: { productId: p.id, quantity: 1 } }));
  for (const source of stores.filter((s) => s.currency === store.currency)) {
    const own = source.id === store.id;
    const groups = new Map<number, Product[]>();
    for (const product of products.filter((p) => p.storeId === source.id && validMoney(p.purchasePrice))) {
      groups.set(product.purchasePrice!, [...(groups.get(product.purchasePrice!) ?? []), product]);
    }
    for (const [price, variants] of groups) if (variants.length > 1) {
      const item: CostMappingItem = { productIds: variants.map((p) => p.id), quantity: 1, ...(!own ? { sourceStoreId: source.id } : {}) };
      choices.push({ value: itemKey(item, store.id), label: t("{0}{1} · ortak alış fiyatı ({2} {3})", [own ? "" : `${source.name} · `, variants.map((p) => p.name).join(" / "), price, source.currency]), item });
    }
    if (!own && validMoney(commonLegacyPurchasePrice(source, products))) choices.push({ value: `store:${source.id}`, label: t("{0} · tüm ürünlerin ortak alış fiyatı ({1} {2})", [source.name, commonLegacyPurchasePrice(source, products), source.currency]), item: { sourceStoreId: source.id, quantity: 1 } });
  }
  // Retain the exact saved group even when a new equal-cost variant is added.
  for (const item of items) if (itemKey(item, store.id) && !choices.some((c) => c.value === itemKey(item, store.id))) {
    const source = "sourceStoreId" in item ? stores.find((s) => s.id === item.sourceStoreId) : store;
    const price = source && "productIds" in item ? commonLegacyPurchasePrice(source, products, item.productIds) : undefined;
    const name = "productIds" in item ? item.productIds.map((id) => products.find((p) => p.id === id)?.name ?? t("Silinmiş ürün")).join(" / ") : "productId" in item ? t("Silinmiş ürün") : source?.name ?? t("Silinmiş mağaza");
    choices.push({ value: itemKey(item, store.id), label: `${name} · ${source?.currency === store.currency && validMoney(price) ? t("ortak alış fiyatı ({0} {1})", [price, store.currency]) : t("alış fiyatlarını kontrol edin")}`, item });
  }
  const [packages, setPackages] = useState(String(saved && "items" in saved ? saved.packageCount : issue.suggestedPackages));
  const [excluded, setExcluded] = useState(Boolean(saved && "excluded" in saved));
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  return <form className="mt-4 space-y-3" onSubmit={(event) => {
    event.preventDefault(); if (lock.current) return;
    const mapping: LegacyCostMapping = excluded ? { excluded: true } : { items, packageCount: Number(packages) };
    const settings: ProfitSettings = { advertisingCategoryIds: store.profitSettings?.advertisingCategoryIds ?? [], salesCategoryIds: store.profitSettings?.salesCategoryIds ?? [], costMappings: { ...store.profitSettings?.costMappings, [issue.sourceKey]: mapping } };
    lock.current = true; setSaving(true);
    void onSave(settings).then(({ persisted }) => toast.success(persisted ? t("Eski kayıt eşleştirildi; ROAS güncellendi") : t("Demo eşleştirmesi kaydedildi"))).catch((error) => toast.error(t(error instanceof Error ? error.message : t("Eşleştirme kaydedilemedi")))).finally(() => { lock.current = false; setSaving(false); });
  }}>
    {issue.kind === "income" && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={excluded} disabled={saving} onChange={(e) => setExcluded(e.target.checked)}/>{t("Satış değil · ROAS hesabının dışında tut")}</label>}
    {!excluded && <>
      {items.map((item, index) => <div key={index} className="flex items-end gap-2"><div className="min-w-0 flex-1"><Field label={t("Ürün {0}", [index + 1])}><select required disabled={saving} value={itemKey(item, store.id)} onChange={(e) => setItems(items.map((i, n) => n === index ? { ...(choices.find((c) => c.value === e.target.value)?.item ?? { productId: "" }), quantity: i.quantity } : i))} className="input"><option value="">{t("Ürün seçin")}</option>{choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></Field></div><div className="w-24"><Field label={t("Adet {0}", [index + 1])}><input required disabled={saving} type="number" min="1" step="1" value={item.quantity || ""} onChange={(e) => setItems(items.map((i, n) => n === index ? { ...i, quantity: Number(e.target.value) } : i))} className="input"/></Field></div>{items.length > 1 && <button type="button" disabled={saving} onClick={() => setItems(items.filter((_, n) => n !== index))} aria-label={t("Ürün {0} satırını kaldır", [index + 1])} className="mb-1 rounded-lg p-2"><X size={14}/></button>}</div>)}
      <button type="button" disabled={saving} onClick={() => setItems([...items, { productId: "", quantity: 1 }])} className="flex items-center gap-1 text-xs font-semibold"><Plus size={13}/>{t("Ürün ekle")}</button>
      <Field label={t("Ayrı gönderilen paket sayısı")}><input required disabled={saving || issue.kind === "order"} type="number" min="1" step="1" value={packages} onChange={(e) => setPackages(e.target.value)} className="input"/></Field>
      <p className="text-[12px] leading-5">{t("Aynı siparişteki ürünler birlikte gönderildiyse 1 paket seçin. Eski bir manuel kayıt birden fazla ayrı siparişi topluyorsa gönderilen paket sayısını girin.")}</p>
    </>}
    <button disabled={saving} className="rounded-lg bg-warning px-4 py-2 text-xs font-semibold text-on-warning disabled:opacity-50">{saving ? t("Kaydediliyor…") : t("Eşleştir ve yeniden hesapla")}</button>
    {saved && <button type="button" disabled={saving} className="ml-3 text-xs underline disabled:opacity-50" onClick={() => {
      if (lock.current) return;
      const mappings = { ...store.profitSettings?.costMappings }; delete mappings[issue.sourceKey];
      lock.current = true; setSaving(true);
      void onSave({ ...store.profitSettings!, costMappings: mappings }).then(() => toast.success(t("Eşleştirme kaldırıldı"))).catch((error) => toast.error(t(error instanceof Error ? error.message : t("İşlem kaydedilemedi")))).finally(() => { lock.current = false; setSaving(false); });
    }}>{t("Eşleştirmeyi kaldır")}</button>}
  </form>;
}
