"use client";

import { useI18n } from "./language-provider";

import { useRef, useState } from "react";
import { ArrowUpRight, BarChart3, Folder, FolderPlus, Pencil, Plus, Search, Settings2, Store as StoreIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Category, Order, Product, Store, StoreFolder, Transaction } from "@/lib/types";
import { useStoreTotals } from "@/hooks/use-finance-counts";
import { DataNotice } from "./pagination";
import { StoresAnalytics } from "./stores-analytics";
import { Field, Modal } from "./modal";

type Result = { persisted: boolean };
export type FinancePage = "reports" | "manage";
type Props = {
  page: FinancePage;
  setPage: (page: FinancePage) => void;
  stores: Store[];
  products: Product[];
  folders: StoreFolder[];
  transactions: Transaction[];
  orders: Order[];
  categories: Category[];
  onSelect: (id: string) => void;
  onAdd: () => void;
  onUpdate: (id: string, changes: Partial<Omit<Store, "id">>) => Promise<Result>;
  onDelete: (id: string) => Promise<Result>;
  onSaveFolder: (name: string, id?: string) => Promise<Result>;
  onDeleteFolder: (id: string) => Promise<Result>;
};

export function StoresView({ page, setPage, stores, products, folders, transactions, orders, categories, onSelect, onAdd, onUpdate, onDelete, onSaveFolder, onDeleteFolder }: Props) {
  const { t, reportMoney: money } = useI18n();
  const totals = useStoreTotals(stores, page === "manage");
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [search, setSearch] = useState("");
  const [folderEditor, setFolderEditor] = useState<StoreFolder | "new" | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<StoreFolder | null>(null);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [deletingStore, setDeletingStore] = useState<Store | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const close = () => { if (!lock.current) { setFolderEditor(null); setDeletingFolder(null); setEditingStore(null); setDeletingStore(null); setConfirmation(""); } };
  const run = async (action: () => Promise<Result>, message: string, after?: () => void) => {
    if (lock.current) return;
    lock.current = true; setSubmitting(true);
    try {
      const result = await action();
      if (result.persisted) toast.success(message);
      else toast.info(t("{0} (demo modu; değişiklikler bu oturumda geçerli).", [message]));
      after?.();
    } catch (error) { toast.error(t(error instanceof Error ? error.message : t("İşlem tamamlanamadı. Bağlantınızı kontrol edip tekrar deneyin."))); }
    finally { lock.current = false; setSubmitting(false); }
  };
  const visibleStores = stores.filter((store) => `${store.name} ${store.domain}`.toLocaleLowerCase("tr-TR").includes(search.trim().toLocaleLowerCase("tr-TR")));
  const groups = [...folders.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")), { id: "", name: t("Klasörsüz mağazalar") }];
  const counts = (id: string) => ({ products: products.filter((item) => item.storeId === id).length, orders: totals?.get(id)?.orders ?? orders.filter((item) => item.storeId === id).length, transactions: totals?.get(id)?.transactions ?? transactions.filter((item) => item.storeId === id).length, categories: categories.filter((item) => item.storeId === id).length });
  const deletingCounts = deletingStore ? counts(deletingStore.id) : null;
  const hasRecords = Boolean(deletingCounts && (deletingCounts.orders || deletingCounts.transactions || deletingCounts.categories || deletingCounts.products));

  return <>
    <div className="mb-6">
      <h2 className="text-2xl font-semibold tracking-tight">{t("Finans raporu")}</h2>
      <p className="mt-1.5 text-sm text-muted">{t("Satışları takip edin, mağazalarınızı yönetin.")}</p>
    </div>
    <div role="group" aria-label={t("Finans raporu")} className="mb-6 flex w-fit max-w-full gap-1 rounded-lg border border-line bg-surface-muted p-1">
      <button type="button" aria-pressed={page === "reports"} onClick={() => setPage("reports")} className={`flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium transition ${page === "reports" ? "bg-success-soft text-success" : "text-muted hover:text-ink"}`}><BarChart3 size={16}/>{t("Raporlar")}</button>
      <button type="button" aria-pressed={page === "manage"} onClick={() => setPage("manage")} className={`flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium transition ${page === "manage" ? "bg-success-soft text-success" : "text-muted hover:text-ink"}`}><StoreIcon size={16}/>{t("Mağazalarım")}<span className="rounded-md bg-ink/5 px-1.5 py-0.5 text-[12px]">{stores.length}</span></button>
    </div>
    <div hidden={page !== "reports"}>
      <StoresAnalytics visible={page === "reports"} orders={orders} products={products} stores={stores} folders={folders} categories={categories} transactions={transactions} onSelect={onSelect}/>
    </div>
    <section hidden={page !== "manage"} aria-label={t("Mağaza yönetimi")}>
      {!demo && !totals ? <DataNotice status={totals === null ? "error" : "loading"}/> : <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs"><Search size={16} className="pointer-events-none absolute left-3 top-3 text-muted"/><input aria-label={t("Mağaza ara")} placeholder={t("Mağaza ara...")} value={search} onChange={(event) => setSearch(event.target.value)} className="input !pl-10"/></div>
        <div className="flex flex-wrap gap-2"><button disabled={submitting} onClick={() => setFolderEditor("new")} className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 text-xs font-medium disabled:opacity-50"><FolderPlus size={16}/>{t("Yeni klasör")}</button><button onClick={onAdd} disabled={submitting} className="flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-50"><Plus size={16}/>{t("Mağaza oluştur")}</button></div>
      </div>
      <div className="space-y-6">
      {groups.map((group) => {
        const members = visibleStores.filter((store) => group.id ? store.folderId === group.id : !store.folderId || !folders.some((folder) => folder.id === store.folderId));
        if (search.trim() && !members.length) return null;
        if (!group.id && !members.length && folders.length) return null;
        return <section key={group.id}>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-muted"><Folder size={16} className="text-warning"/><h3 className="min-w-0 break-words text-sm font-semibold">{group.name}</h3><span className="text-xs text-muted">{members.length} {t(" mağaza")}</span>{group.id && <div className="ml-auto flex shrink-0 gap-2"><button disabled={submitting} onClick={() => setFolderEditor(group)} aria-label={t("{0} klasörünü yeniden adlandır", [group.name])} className="rounded-lg border border-line p-2 disabled:opacity-50"><Pencil size={12}/></button><button disabled={submitting} onClick={() => setDeletingFolder(group)} aria-label={t("{0} klasörünü sil", [group.name])} className="rounded-lg border border-line p-2 text-danger disabled:opacity-50"><Trash2 size={12}/></button></div>}</div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{members.map((store) => {
            const data = transactions.filter((item) => item.storeId === store.id);
            const net = totals?.get(store.id)?.net ?? data.reduce((sum, item) => sum + (item.type === "income" ? item.amount : -item.amount), 0);
            const storeCounts = counts(store.id);
            return <article key={store.id} className="panel rounded-xl p-4">
              <div>
                <div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-lg" style={{ background: `${store.color}1c`, color: store.color }}><StoreIcon size={18}/></span><span className={`text-[12px] font-semibold ${store.status === "active" ? "text-success" : "text-warning"}`}>{store.status === "active" ? t("AKTİF") : "DURAKLATILDI"}</span></div>
                <p className="mt-4 break-words text-sm font-semibold">{store.name}</p><p className="mt-1 break-all text-xs text-muted">{store.domain}</p><p className="mt-3 text-xs text-muted">{storeCounts.orders} {t(" sipariş · ")}{storeCounts.transactions} {t(" işlem")}</p>
                <div className="mt-4 border-t border-line pt-3"><p className="text-[12px] uppercase tracking-[.06em] text-muted">{t("Toplam net sonuç")}</p><p className={`mt-1.5 break-words text-xl font-semibold ${net >= 0 ? "text-success" : "text-danger"}`}>{money(net, store.currency)}</p></div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3"><button disabled={submitting} onClick={() => onSelect(store.id)} aria-label={t("{0} mağazasını aç", [store.name])} className="flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs text-success hover:bg-ink/5 disabled:opacity-50">{t("Mağazayı aç")}<ArrowUpRight size={14}/></button><button disabled={submitting} aria-label={t("{0} mağazasını yönet", [store.name])} onClick={() => setEditingStore(store)} className="flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:bg-ink/5 disabled:opacity-50"><Settings2 size={14}/>{t("Yönet")}</button></div>
            </article>;
          })}</div>
          {!members.length && <div className="rounded-lg border border-dashed border-line p-6 text-center text-xs text-muted">{group.id ? t("Bu klasör boş. Mağazanın Yönet ekranından buraya taşıyabilirsiniz.") : t("Henüz mağaza yok. Başlamak için Mağaza oluştur düğmesini kullanın.")}</div>}
        </section>;
      })}
      </div>
      {search.trim() && !visibleStores.length && <p className="py-12 text-center text-sm text-muted">{t("Aramanıza uygun mağaza bulunamadı.")}</p>}
      </>}
    </section>
    {folderEditor && <Modal open onClose={close} title={folderEditor === "new" ? t("Yeni klasör") : t("Klasörü yeniden adlandır")} description={t("Örneğin: Türkiye mağazaları, Azerbaycan mağazaları.")}><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); const name = String(new FormData(event.currentTarget).get("name") ?? ""); void run(() => onSaveFolder(name, folderEditor === "new" ? undefined : folderEditor.id), t("Klasör kaydedildi"), () => setFolderEditor(null)); }}><Field label={t("Klasör adı")}><input autoFocus required name="name" disabled={submitting} defaultValue={folderEditor === "new" ? "" : folderEditor.name} className="input" maxLength={80}/></Field><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-xs font-bold text-on-accent disabled:opacity-60">{submitting ? t("Kaydediliyor…") : t("Kaydet")}</button></form></Modal>}
    <Modal open={Boolean(deletingFolder)} onClose={close} title={t("Klasörü sil")} description={t("“{0}” klasörü silinecek. İçindeki mağazalar ve kayıtları korunarak Klasörsüz grubuna taşınacak.", [deletingFolder?.name ?? ""])}><div className="flex gap-2"><button disabled={submitting} onClick={close} className="flex-1 rounded-lg border border-line py-3 text-xs">{t("Vazgeç")}</button><button disabled={submitting} onClick={() => deletingFolder && void run(() => onDeleteFolder(deletingFolder.id), t("Klasör silindi; mağazalar klasörsüz gruba taşındı"), () => setDeletingFolder(null))} className="flex-1 rounded-lg bg-danger py-3 text-xs font-bold text-on-danger disabled:opacity-60">{submitting ? t("Siliniyor…") : t("Klasörü sil")}</button></div></Modal>
    {editingStore && <Modal open onClose={close} title={t("Mağazayı düzenle")} description={t("Mağaza bilgilerini ve çalışma durumunu güncelleyin.")}><form className="space-y-4" onSubmit={(event) => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      void run(() => onUpdate(editingStore.id, { name: String(data.get("name")), domain: String(data.get("domain")), color: String(data.get("color")), status: String(data.get("status")) as Store["status"], folderId: String(data.get("folderId") ?? "") || null }), t("Mağaza güncellendi"), () => setEditingStore(null));
    }}><Field label={t("Mağaza adı")}><input autoFocus required name="name" defaultValue={editingStore.name} disabled={submitting} className="input"/></Field><Field label={t("Mağaza domaini")}><input required name="domain" defaultValue={editingStore.domain} disabled={submitting} className="input"/></Field><Field label={t("Klasör")}><select aria-label={t("Klasör")} name="folderId" defaultValue={editingStore.folderId ?? ""} disabled={submitting} className="input"><option value="">{t("Klasörsüz")}</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></Field><div className="grid grid-cols-[1fr_70px] gap-3"><Field label={t("Durum")}><select aria-label={t("Durum")} name="status" defaultValue={editingStore.status} disabled={submitting} className="input"><option value="active">{t("Aktif")}</option><option value="paused">{t("Duraklatıldı")}</option></select></Field><Field label={t("Renk")}><input type="color" name="color" defaultValue={editingStore.color} disabled={submitting} className="input h-[39px] p-1.5"/></Field></div><button disabled={submitting} className="w-full rounded-lg bg-accent py-3 text-xs font-semibold text-on-accent disabled:opacity-60">{submitting ? t("Kaydediliyor…") : t("Değişiklikleri kaydet")}</button></form><div className="mt-5 border-t border-line pt-3"><button type="button" disabled={submitting} onClick={() => { setDeletingStore(editingStore); setEditingStore(null); setConfirmation(""); }} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-xs text-danger hover:bg-danger/5 disabled:opacity-50"><Trash2 size={14}/>{t("Mağazayı sil")}</button></div></Modal>}
    <Modal open={Boolean(deletingStore)} onClose={close} title={t("Mağazayı sil")} description={t("Mağaza ve ona ait tüm ürünler, siparişler, finans işlemleri ve kategoriler kalıcı olarak silinir. Bu işlem geri alınamaz.")}>
      <p className="mb-4 text-[12px] text-ink">{deletingStore?.name}: {deletingCounts?.orders ?? 0} {t(" sipariş, ")}{deletingCounts?.transactions ?? 0} {t(" işlem, ")}{deletingCounts?.categories ?? 0} {t("kategori")}, {deletingCounts?.products ?? 0} {t(" ürün.")}</p>
      {hasRecords && <div className="mb-4"><Field label={t("Onaylamak için “{0}” yazın", [deletingStore?.name])}><input autoFocus disabled={submitting} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="input"/></Field></div>}
      <div className="flex gap-2"><button disabled={submitting} onClick={close} className="flex-1 rounded-lg border border-line py-3 text-xs">{t("Vazgeç")}</button><button disabled={submitting || (hasRecords && confirmation !== deletingStore?.name)} onClick={() => deletingStore && void run(() => onDelete(deletingStore.id), t("Mağaza ve bağlı kayıtları silindi"), () => { setDeletingStore(null); setConfirmation(""); })} className="flex-1 rounded-lg bg-danger py-3 text-xs font-bold text-on-danger disabled:opacity-60">{submitting ? t("Siliniyor…") : t("Mağazayı sil")}</button></div>
    </Modal>
  </>;
}
