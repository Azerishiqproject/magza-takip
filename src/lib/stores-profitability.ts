import { differenceInCalendarDays, eachDayOfInterval, eachMonthOfInterval, eachYearOfInterval, format } from "date-fns";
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
  const start = new Date(`${range.start}T12:00:00`);
  const end = new Date(`${range.end}T12:00:00`);
  const days = differenceInCalendarDays(end, start);
  const granularity: "day" | "month" | "year" = days > 366 * 5 ? "year" : days > 92 ? "month" : "day";
  const dates = granularity === "year" ? eachYearOfInterval({ start, end }) : granularity === "month" ? eachMonthOfInterval({ start, end }) : eachDayOfInterval({ start, end });
  const idLength = granularity === "year" ? 4 : granularity === "month" ? 7 : 10;
  return currencies.map((currency) => {
    const members = rows.filter(({ store }) => store.currency === currency);
    const salesReady = members.every(({ result }) => !result.noSalesCategory);
    const advertisingReady = members.every(({ result }) => !result.noAdvertisingCategory);
    const costsReady = salesReady && members.every(({ result }) => result.costComplete);
    const sum = (value: (row: typeof members[number]) => number) => members.reduce((total, row) => total + moneyCents(value(row)), 0) / 100;
    const revenue = salesReady ? sum(({ result }) => result.revenue) : null;
    const adSpend = advertisingReady ? sum(({ result }) => result.adSpend) : null;
    const profit = costsReady && advertisingReady ? sum(({ result }) => result.profit!) : null;
    const buckets = new Map(dates.map((date) => [format(date, "yyyy-MM-dd").slice(0, idLength), { revenue: 0, adSpend: 0, cost: 0 }]));
    for (const { result } of members) {
      for (const record of result.roasRecords) {
        const bucket = buckets.get(record.date.slice(0, idLength))!;
        bucket.revenue += moneyCents(record.revenue);
        bucket.adSpend += moneyCents(record.adSpend);
      }
      // Split receipts keep their payment dates. Charge each package once, on its first receipt.
      for (const order of result.orderResults) {
        if (order.totalCost !== null) buckets.get(order.date.slice(0, idLength))!.cost += moneyCents(order.totalCost);
      }
    }
    const timeline = [...buckets].map(([id, bucket]) => ({
      id,
      label: id.split("-").reverse().join("."),
      revenue: salesReady ? bucket.revenue / 100 : null,
      adSpend: advertisingReady ? bucket.adSpend / 100 : null,
      profit: profit === null ? null : (bucket.revenue - bucket.cost - bucket.adSpend) / 100,
      roas: salesReady && advertisingReady && bucket.adSpend > 0 ? bucket.revenue / bucket.adSpend : null,
    }));
    return {
      currency, timeline, granularity, rows: members.map((row) => ({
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
