"use client";

import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { demoCategories, demoProducts, demoStores, demoTransactions } from "@/lib/demo-data";
import type { Category, Order, Product, Store, StoreFolder, Transaction } from "@/lib/types";
import { financeActions } from "@/lib/finance-actions";

export function useFinanceData(enabled=true) {
  const [stores, setStores] = useState<Store[]>(demoStores);
  const [folders, setFolders] = useState<StoreFolder[]>([]);
  const [categories, setCategories] = useState<Category[]>(demoCategories);
  const [transactions, setTransactions] = useState<Transaction[]>(demoTransactions);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const inventoryRef = useRef<{ orders: Order[]; products: Product[] }>({ orders: [], products: demoProducts });
  const syncOrders = (update: (current: Order[]) => Order[]) => { inventoryRef.current.orders = update(inventoryRef.current.orders); setOrders(inventoryRef.current.orders); };
  const syncProducts = (update: (current: Product[]) => Product[]) => { inventoryRef.current.products = update(inventoryRef.current.products); setProducts(inventoryRef.current.products); };
  const [isDemo, setIsDemo] = useState(true);

  useEffect(() => {
    if (!enabled || process.env.NEXT_PUBLIC_DEMO_MODE === "true") return;
    const unsubscribers = [
      onSnapshot(collection(db, "stores"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        setStores(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Store))); setIsDemo(false);
      }, () => setIsDemo(true)),
      onSnapshot(collection(db, "storeFolders"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        setFolders(snapshot.docs.map((document) => ({ id: document.id, ...document.data() } as StoreFolder)));
      }, () => undefined),
      onSnapshot(collection(db, "categories"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        setCategories(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Category)));
      }, () => undefined),
      onSnapshot(collection(db, "transactions"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        setTransactions(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Transaction)));
      }, () => undefined),
      onSnapshot(collection(db, "products"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        syncProducts(() => snapshot.docs.map((document) => ({ id: document.id, ...document.data() } as Product)));
      }, () => undefined),
      onSnapshot(collection(db, "orders"), { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.fromCache && snapshot.empty) return;
        syncOrders(() => snapshot.docs.map((document) => ({ id: document.id, ...document.data() } as Order)));
      }, () => undefined),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [enabled]);

  // Only event handlers call inventory(), never the factory during rendering.
  // eslint-disable-next-line react-hooks/refs
  return financeActions({ stores,folders,products,categories,transactions,orders,isDemo,inventory:()=>inventoryRef.current,
    setStores,setFolders,setCategories,setTransactions,syncOrders,syncProducts });
}
