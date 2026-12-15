"use client";

import { ChevronDown, WalletCards } from "lucide-react";
import { buildInventoryValueReports, calculateInventoryValue } from "@/lib/inventory-value";
import { reportMoney } from "@/lib/store-analytics";
import type { Product, Store } from "@/lib/types";

export function InventoryValueSummary({ store, products, stores, allProducts }: { store: Store; products: Product[]; stores: Store[]; allProducts: Product[] }) {
  const valuation = calculateInventoryValue(products);
  const reports = buildInventoryValueReports(stores, allProducts);
  return <section aria-label="Stoktaki para" className="mb-4 rounded-xl border border-success/25 bg-surface p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="flex items-center gap-2 text-xs font-medium text-ink"><WalletCards size={16}/>Stokta bağlı para</p><p className={`mt-3 break-words text-3xl font-semibold tracking-tight ${valuation.totalValue === null ? "text-warning" : "text-success"}`}>{valuation.totalValue === null ? "Eksik maliyet bilgisi" : reportMoney(valuation.totalValue, store.currency)}</p><p className="mt-2 text-xs text-muted">{store.name} · Mevcut stok adedi × güncel alış fiyatı</p></div>
      <p className="max-w-xs text-[12px] leading-5 text-muted">Eldeki ürünlere bağlı alış maliyeti. Satışa kapalı ürünlerin stokları da dahildir. Arama ve liste filtresi bu toplamı değiştirmez.</p>
    </div>
    {valuation.totalValue === null && <div role="status" className="mt-4 rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs leading-5 text-warning"><p>{valuation.missingProducts.length ? `${valuation.missingProducts.map((product) => product.name).join(", ")}: alış fiyatını ve stok bilgisini tamamlayın.` : "Stok tutarlarını kontrol edin."}</p><p className="mt-1">{valuation.knownValue === null ? "" : `Hesaplanabilen stok: ${reportMoney(valuation.knownValue, store.currency)}. `}Eksik maliyetler sıfır sayılmaz.</p></div>}
    {stores.length > 1 && <details className="group mt-4 border-t border-success/25 pt-3">
      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-ink">Tüm mağazalarda stokta bağlı para<ChevronDown size={15} className="shrink-0 transition group-open:rotate-180"/></summary>
      <p className="mt-2 text-[12px] leading-5 text-muted">Tüm mağazaların mevcut stokları. Para birimleri ayrı hesaplanır.</p>
      <div className="mt-3 space-y-4">{reports.map((report) => <section key={report.currency} aria-label={`${report.currency} stok değeri`} className="rounded-lg border border-success/25 bg-success-soft p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs text-muted">{report.currency} · {report.rows.length} mağaza</p><p className={`mt-2 text-xl font-semibold ${report.totalValue === null ? "text-warning" : "text-success"}`}>{report.totalValue === null ? "Toplam için eksik maliyetleri tamamlayın" : reportMoney(report.totalValue, report.currency)}</p></div></div>
        {report.totalValue === null && <p className="mt-2 text-xs leading-5 text-warning">{report.knownValue === null ? "" : `Hesaplanabilen stok: ${reportMoney(report.knownValue, report.currency)} · `}{report.missingProducts.length} ürünün alış fiyatı veya stok bilgisi eksik.</p>}
        <dl className="mt-3 divide-y divide-line">{report.rows.map((row) => <div key={row.store.id} className="flex items-start justify-between gap-3 py-2.5 text-xs"><dt className="min-w-0 break-words text-ink">{row.store.name}</dt><dd className={`shrink-0 text-right font-medium ${row.totalValue === null ? "text-warning" : "text-ink"}`}>{row.totalValue === null ? "Eksik maliyet" : reportMoney(row.totalValue, report.currency)}</dd></div>)}</dl>
      </section>)}</div>
    </details>}
  </section>;
}
