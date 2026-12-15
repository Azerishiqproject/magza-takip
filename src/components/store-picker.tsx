"use client";

import { useI18n } from "./language-provider";

import { ChevronDown, Folder, FolderCog, Plus } from "lucide-react";
import type { Store, StoreFolder } from "@/lib/types";

export function StorePicker({ stores, folders, activeStore, open, onToggle, onClose, onSelect, onAdd, onManage }: { stores: Store[]; folders: StoreFolder[]; activeStore?: Store; open: boolean; onToggle: () => void; onClose: () => void; onSelect: (id: string) => void; onAdd: () => void; onManage: () => void }) {
  const { t } = useI18n();
  const groups = [...folders.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")), { id: "", name: t("Klasörsüz") }];
  return <div className="relative">
    <button onClick={onToggle} aria-expanded={open} aria-label={t("Mağaza seç")} className="flex w-[160px] items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left hover:border-line sm:w-[200px]">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: activeStore?.color ?? "#2dd4bf" }}/><span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-semibold">{activeStore?.name ?? t("Mağaza seçin")}</span><span className="block truncate text-[12px] text-muted">{activeStore?.domain ?? t("Yeni mağaza oluşturun")}</span></span><ChevronDown size={13} className="shrink-0 text-muted"/>
    </button>
    {open && <><button tabIndex={-1} aria-label={t("Mağaza menüsünü kapat")} onClick={onClose} className="fixed inset-0 z-20 cursor-default"/><div className="panel absolute right-0 z-30 mt-2 w-[min(300px,calc(100vw-32px))] rounded-lg p-2 shadow-2xl" onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <div className="max-h-[55dvh] overflow-y-auto">{groups.map((group) => {
        const members = stores.filter((store) => group.id ? store.folderId === group.id : !store.folderId || !folders.some((folder) => folder.id === store.folderId));
        if (!group.id && !members.length) return null;
        return <details key={group.id} className="mb-1"><summary className="cursor-pointer rounded-lg px-2 py-2 text-[12px] font-semibold text-muted"><span className="ml-1 inline-flex items-center gap-2"><Folder size={12} className="text-warning"/>{group.name}<span className="text-[12px] text-muted">({members.length})</span></span></summary>{members.map((store) => <button key={store.id} onClick={() => onSelect(store.id)} className="flex w-full items-center gap-2.5 rounded-lg py-2 pr-2 pl-6 text-left hover:bg-ink/[.04]"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: store.color }}/><span className="min-w-0 flex-1 truncate text-[12px]">{store.name}</span>{store.status === "paused" && <span className="text-[12px] text-warning">{t("Duraklatıldı")}</span>}{store.id === activeStore?.id && <span className="text-[12px] text-success">{t("Seçili")}</span>}</button>)}{!members.length && <p className="py-2 pl-6 text-[12px] text-muted">{t("Klasör boş")}</p>}</details>;
      })}{!stores.length && <p className="p-3 text-[12px] text-muted">{t("Henüz mağaza yok.")}</p>}</div>
      <div className="mt-2 space-y-1 border-t border-line pt-2"><button onClick={onManage} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[12px] text-muted hover:bg-ink/[.04]"><FolderCog size={13}/>{t("Mağazaları ve klasörleri yönet")}</button><button onClick={onAdd} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[12px] text-success hover:bg-ink/[.04]"><Plus size={13}/>{t("Yeni mağaza")}</button></div>
    </div></>}
  </div>;
}
