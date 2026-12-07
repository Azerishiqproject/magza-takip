import { moneyCents, validMoney } from "./order-profitability";
import type { Product, Store } from "./types";

export function productStockValue(product: Pick<Product, "stock" | "purchasePrice">): number | null {
  if (!Number.isSafeInteger(product.stock) || product.stock < 0) return null;
  if (product.stock === 0) return 0;
  if (!validMoney(product.purchasePrice)) return null;
  const value = moneyCents(product.purchasePrice) * product.stock;
  return Number.isSafeInteger(value) ? value / 100 : null;
}

export function calculateInventoryValue(products: Product[]) {
  const unique = [...new Map(products.map((product) => [product.id, product])).values()];
  const missingProducts: Product[] = [];
  let knownCents = 0;
  for (const product of unique) {
    const value = productStockValue(product);
    if (value === null) missingProducts.push(product);
    else knownCents += moneyCents(value);
  }
  const knownValue = Number.isSafeInteger(knownCents) ? knownCents / 100 : null;
  return { totalValue: missingProducts.length ? null : knownValue, knownValue, missingProducts };
}

export function buildInventoryValueReports(stores: Store[], products: Product[]) {
  const unique = [...new Map(stores.map((store) => [store.id, store])).values()];
  return [...new Set(unique.map((store) => store.currency))].map((currency) => {
    const members = unique.filter((store) => store.currency === currency);
    const ids = new Set(members.map((store) => store.id));
    return {
      currency,
      ...calculateInventoryValue(products.filter((product) => ids.has(product.storeId))),
      rows: members.map((store) => ({ store, ...calculateInventoryValue(products.filter((product) => product.storeId === store.id)) })),
    };
  });
}
