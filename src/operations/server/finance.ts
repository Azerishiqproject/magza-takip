import { z } from "zod";
import { financeActions, type FinanceState } from "@/lib/finance-actions";
import { panel, type Rows } from "./vault";
import { brandSchema } from "../model";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
const name = z.string().trim().min(1).max(250);
const text = z.string().max(4000);
const money = z.number().min(0).max(1e10);
const type = z.enum(["income", "expense"]);
const store = z.object({
  name,
  domain: name,
  currency: z.enum(["AZN", "TRY", "USD", "EUR"]),
  color: name,
  status: z.enum(["paused", "active"]),
  folderId: id.nullish(),
  profitSettings: z
    .object({ advertisingCategoryIds: z.array(id), salesCategoryIds: z.array(id) })
    .passthrough()
    .optional(),
});
const category = z.object({ name, storeId: id, type, color: name });
const transaction = z.object({
  title: name,
  type,
  categoryId: id,
  date: z.iso.date(),
  amount: money.positive(),
  note: text.optional(),
});
const product = z.object({ name, sku: z.string().trim().max(180), price: money, purchasePrice: money });
const item = z.object({ productId: id, quantity: z.number().int().positive() });
const items = z.array(item).min(1).max(100);
const order = z.object({ storeId: id, customerName: name, amount: money.positive() });
const details = z.object({ shippingCost: money, responseNote: text, addressNote: text }).partial();
const changes = details
  .extend({
    amount: money.positive(),
    customerName: name,
    product: name,
    productId: id.nullable(),
    quantity: item.shape.quantity,
    items,
    cancellationNote: text,
    cancelledShippingCharged: z.boolean(),
  })
  .partial();

export async function applyFinance(rows: Rows, action: string, args: unknown[]) {
  const data = panel(rows);
  const state = { ...data, folders: data.storeFolders } as unknown as FinanceState;
  const api = financeActions({
    ...state,
    isDemo: true,
    inventory: () => state,
    setStores: (f) => {
      state.stores = f(state.stores);
    },
    setFolders: (f) => {
      state.folders = f(state.folders);
    },
    setCategories: (f) => {
      state.categories = f(state.categories);
    },
    setTransactions: (f) => {
      state.transactions = f(state.transactions);
    },
    syncOrders: (f) => {
      state.orders = f(state.orders);
    },
    syncProducts: (f) => {
      state.products = f(state.products);
    },
  });
  const [a, b, c] = args;
  const key = () => id.parse(a);
  if (
    action !== "addOrder" &&
    (action.includes("Order") || action === "editOrderDetails") &&
    rows["orders/" + key()]?.shopifyId
  )
    throw Error("Shopify siparişlerini Sipariş akışı bölümünden yönetin.");
  async function execute() {
    switch (action) {
      case "addStore":
        return api.addStore(store.parse(a));
      case "updateStore":
        return api.updateStore(key(), store.partial().parse(b));
      case "deleteStore": {
        if (brandSchema.safeParse(a).success || Object.values(rows).some((v) => v.storeId === a))
          throw Error("Bağlı veya kayıt içeren mağaza silinemez.");
        return api.deleteStore(key());
      }
      case "saveFolder":
        return api.saveFolder(name.parse(a), id.nullish().parse(b) ?? undefined);
      case "deleteFolder":
        return api.deleteFolder(key());
      case "addCategory":
        return api.addCategory(category.parse(a));
      case "updateCategory":
        return api.updateCategory(key(), category.parse(b));
      case "addTransaction":
        return api.addTransaction(transaction.extend({ storeId: id }).parse(a));
      case "updateTransaction":
        return api.updateTransaction(key(), transaction.parse(b));
      case "addProduct":
        return api.addProduct(
          product.extend({ storeId: id, stock: z.number().int().nonnegative() }).parse(a),
        );
      case "updateProduct":
        return api.updateProduct(
          key(),
          product.extend({ active: z.boolean(), purchasePrice: money.optional() }).parse(b),
        );
      case "adjustStock":
        return api.adjustStock(key(), z.number().int().parse(b));
      case "addOrder":
        return api.addOrder(z.union([order.extend({ items }), order.extend(item.shape)]).parse(a));
      case "editOrderDetails":
      case "updateOrder":
        return api.updateOrder(key(), changes.parse(b));
      case "updateOrderStage":
        return api.updateOrderStage(
          key(),
          z.enum(["contacted", "responded", "addressed"]).parse(b),
          details.optional().parse(c),
        );
      case "completeOrder":
        return api.completeOrder(key());
      case "cancelOrder":
        return api.cancelOrder(key(), z.boolean().parse(b), text.optional().parse(c));
      case "deleteOrder":
        return api.deleteOrder(key());
      default:
        throw Error("Geçersiz işlem.");
    }
  }
  const result = await execute();
  const collections = {
    stores: state.stores,
    storeFolders: state.folders,
    products: state.products,
    orders: state.orders,
    transactions: state.transactions,
    categories: state.categories,
  };
  for (const [collection, next] of Object.entries(collections)) {
    if (next === data[collection]) continue;
    const ids = new Set(next.map((item) => item.id));
    for (const entry of data[collection]) if (!ids.has(entry.id)) delete rows[collection + "/" + entry.id];
    for (const entry of next) {
      if (data[collection].some((v) => v === entry)) continue;
      rows[collection + "/" + id.parse(entry.id)] = { ...entry };
    }
  }
  rows["audit/" + crypto.randomUUID()] = {
    actor: "Yönetici",
    action: "Pilot · " + action,
    at: new Date().toISOString(),
    target: typeof a === "string" ? a : "",
  };
  return result && "persisted" in result ? { ...result, persisted: true } : result;
}
