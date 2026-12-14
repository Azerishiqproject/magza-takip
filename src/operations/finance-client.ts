import type { financeActions } from "@/lib/finance-actions";
type Finance = ReturnType<typeof financeActions>;

export function pilotFinance(rows: Record<string, unknown[]>): Finance {
  const invoke =
    (action: string) =>
    async (...args: unknown[]) => {
      const response = await fetch("/api/pilot-finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, args, version: rows.version[0] }),
      });
      const data = await response.json();
      window.dispatchEvent(new Event("mithra-refresh"));
      if (!response.ok) throw Error(data.msg || "Kaydedilemedi.");
      return data.result;
    };
  return {
    stores: rows.stores as Finance["stores"],
    folders: rows.storeFolders as Finance["folders"],
    categories: rows.categories as Finance["categories"],
    orders: rows.orders as Finance["orders"],
    transactions: rows.transactions as Finance["transactions"],
    products: rows.products as Finance["products"],
    isDemo: false,
    addStore: invoke("addStore"),
    updateStore: invoke("updateStore"),
    deleteStore: invoke("deleteStore"),
    saveFolder: invoke("saveFolder"),
    deleteFolder: invoke("deleteFolder"),
    addTransaction: invoke("addTransaction"),
    updateTransaction: invoke("updateTransaction"),
    addCategory: invoke("addCategory"),
    updateCategory: invoke("updateCategory"),
    addProduct: invoke("addProduct"),
    updateProduct: invoke("updateProduct"),
    adjustStock: invoke("adjustStock"),
    addOrder: invoke("addOrder"),
    updateOrder: invoke("updateOrder"),
    editOrderDetails: invoke("editOrderDetails"),
    deleteOrder: invoke("deleteOrder"),
    updateOrderStage: invoke("updateOrderStage"),
    completeOrder: invoke("completeOrder"),
    cancelOrder: invoke("cancelOrder"),
  };
}
