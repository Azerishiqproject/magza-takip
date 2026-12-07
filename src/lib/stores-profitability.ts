import { calculateProfitability } from "./profitability";
import { moneyCents } from "./order-profitability";
import { validReportDate, type ReportRange } from "./store-analytics";
import type { Category, Order, Product, Store, Transaction } from "./types";

export function buildStoresProfitability(selected: Store[], stores: Store[], categories: Category[], transactions: Transaction[], orders: Order[], products: Product[], range: ReportRange) {
  if (range.error || !validReportDate(range.start) || !validReportDate(range.end) || range.start > range.end) return [];
  const selectedIds = new Set(selected.map((store) => store.id));
  const periodTransactions = transactions.filter((item) => selectedIds.has(item.storeId) && validReportDate(item.date) && item.date >= range.start && item.date <= range.end);
  const selectedOrders = orders.filter((item) => selectedIds.has(item.storeId));
  const rows = [...new Map(selected.map((store) => [store.id, store])).values()].map((store) => ({
    store,
    result: calculateProfitability(store, categories, periodTransactions, selectedOrders, products, stores),
  }));
  const currencies = [...new Set(rows.map(({ store }) => store.currency))];
  return currencies.map((currency) => {
    const members = rows.filter(({ store }) => store.currency === currency);
    const salesReady = members.every(({ result }) => !result.noSalesCategory);
    const advertisingReady = members.every(({ result }) => !result.noAdvertisingCategory);
    const costsReady = salesReady && members.every(({ result }) => result.costComplete);
    const sum = (value: (row: typeof members[number]) => number) => members.reduce((total, row) => total + moneyCents(value(row)), 0) / 100;
    const revenue = salesReady ? sum(({ result }) => result.revenue) : null;
    const adSpend = advertisingReady ? sum(({ result }) => result.adSpend) : null;
    const profit = costsReady && advertisingReady ? sum(({ result }) => result.profit!) : null;
    return {
      currency, rows: members.map((row) => ({
        ...row,
        salesShare: revenue !== null && revenue > 0 ? moneyCents(row.result.revenue) / moneyCents(revenue) * 100 : null,
        marginContribution: profit !== null && revenue !== null && revenue > 0 ? moneyCents(row.result.profit!) / moneyCents(revenue) * 100 : null,
      })), revenue, adSpend, profit,
      purchaseCost: costsReady ? sum(({ result }) => result.purchaseCost!) : null,
      shippingCost: costsReady ? sum(({ result }) => result.shippingCost!) : null,
      packagingCost: costsReady ? sum(({ result }) => result.packagingCost!) : null,
      roas: revenue !== null && adSpend !== null && adSpend > 0 ? revenue / adSpend : null,
      profitMargin: profit !== null && revenue !== null && revenue > 0 ? profit / revenue * 100 : null,
      incompleteStores: members.filter(({ result }) => result.noSalesCategory || result.noAdvertisingCategory || !result.costComplete),
    };
  });
}

export type StoresProfitabilityReport = ReturnType<typeof buildStoresProfitability>[number];
