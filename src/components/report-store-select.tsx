"use client";

import { useI18n } from "./language-provider";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Folder, Search } from "lucide-react";
import type { Store, StoreFolder } from "@/lib/types";

type Props = {
  stores: Store[];
  folders: StoreFolder[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  office?: { checked: boolean; disabled: boolean; onChange: (checked: boolean) => void };
  triggerLabel?: string;
  fitToField?: boolean;
};

export function ReportStoreSelect({ stores, folders, selectedIds, onChange, office, triggerLabel, fitToField = false }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const selected = new Set(selectedIds);
  const chosen = stores.filter((store) => selected.has(store.id));
  const allSelected = stores.length > 0 && chosen.length === stores.length;
  const label = !chosen.length ? t("Mağaza seçin") : allSelected ? t("Tüm mağazalar") : chosen.length === 1 ? chosen[0].name : t("{0} mağaza seçili", [chosen.length]);
  const query = search.trim().toLocaleLowerCase("tr-TR");
  const folderIds = new Set(folders.map((folder) => folder.id));
  const groups = [...folders.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")), { id: "", name: t("Klasörsüz mağazalar") }].map((group) => ({
    ...group,
    stores: stores.filter((store) => (group.id ? store.folderId === group.id : !store.folderId || !folderIds.has(store.folderId)) && `${store.name} ${store.domain} ${group.name}`.toLocaleLowerCase("tr-TR").includes(query)),
  })).filter((group) => group.stores.length > 0);

  useEffect(() => {
    if (!open) return;
    searchInput.current?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  const close = () => { setOpen(false); trigger.current?.focus(); };
  const toggle = (ids: string[]) => {
    const next = new Set(selectedIds);
    const remove = ids.every((id) => next.has(id));
    ids.forEach((id) => remove ? next.delete(id) : next.add(id));
    onChange([...next]);
  };

  return <div ref={root} className="relative min-w-0" onKeyDown={(event) => {
    if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); close(); }
  }} onBlur={(event) => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{t("Mağazalar / klasörler")}</span>
    <button ref={trigger} type="button" aria-label={triggerLabel ?? t("Rapor mağazaları")} aria-describedby={`${panelId}-selection`} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined} title={chosen.map((store) => store.name).join(", ")} disabled={!stores.length} onClick={() => { setSearch(""); setOpen(!open); }} className="input flex min-h-11 items-center gap-2 text-left disabled:opacity-50">
      <span id={`${panelId}-selection`} className="min-w-0 flex-1 truncate">{stores.length ? label : t("Mağaza yok")}</span><ChevronDown size={15} className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}/>
    </button>
    {open && <div id={panelId} role="dialog" aria-label={t("Rapora dahil edilecek mağazalar")} style={{ background: "var(--panel)" }} className={`panel absolute left-0 z-10 mt-2 ${fitToField ? "w-full" : "w-[min(380px,calc(100vw-64px))]"} overflow-hidden rounded-lg shadow-2xl`}>
      <div className="border-b border-line p-3">
        <p className="mb-3 text-xs font-medium text-ink">{t("Bir veya birkaç mağaza seçin")}</p>
        <div className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-3 text-muted"/><input ref={searchInput} aria-label={t("Rapor mağazalarında ara")} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Mağaza veya klasör ara...")} className="input !pl-9 text-xs"/></div>
        <div className="mt-2 flex flex-wrap justify-between gap-2"><button type="button" onClick={() => onChange(stores.map((store) => store.id))} className="min-h-9 rounded-lg px-2 text-xs text-success hover:bg-ink/5">{t("Tüm mağazaları seç")}</button><button type="button" onClick={() => onChange([])} className="min-h-9 rounded-lg px-2 text-xs text-muted hover:bg-ink/5">{t("Seçimi temizle")}</button></div>
      </div>
      {office && <label className={`flex min-h-11 items-center gap-2.5 border-b border-line bg-surface-muted px-[18px] py-2 text-xs font-semibold ${office.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}>
        <input type="checkbox" className="size-4 shrink-0 accent-accent" disabled={office.disabled} checked={office.checked} onChange={event => office.onChange(event.target.checked)}/>
        {t("Ofis giderlerini dahil et")}
      </label>}
      <div className="max-h-[40dvh] overflow-y-auto p-2">{groups.map((group) => {
        const count = group.stores.filter((store) => selected.has(store.id)).length;
        const partial = count > 0 && count < group.stores.length;
        return <div key={group.id} className="mb-2 last:mb-0">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-ink/[.03] px-2.5 py-2 text-xs font-medium text-ink">
            <input type="checkbox" aria-label={t("{0} grubundaki mağazaları seç", [group.name])} checked={count === group.stores.length} aria-checked={partial ? "mixed" : count === group.stores.length} ref={(element) => { if (element) element.indeterminate = partial; }} onChange={() => toggle(group.stores.map((store) => store.id))} className="h-4 w-4 shrink-0 accent-accent "/>
            <Folder size={14} className="shrink-0 text-warning"/><span className="min-w-0 flex-1 break-words">{group.name}</span><span className="shrink-0 text-[12px] text-muted">{count}/{group.stores.length}</span>
          </label>
          {group.stores.map((store) => <label key={store.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg py-2 pl-5 pr-2.5 text-xs hover:bg-ink/[.04]">
            <input type="checkbox" aria-label={t("{0} rapora dahil", [store.name])} checked={selected.has(store.id)} onChange={() => toggle([store.id])} className="h-4 w-4 shrink-0 accent-accent "/>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: store.color }}/><span className="min-w-0 flex-1 break-words text-ink">{store.name}</span><span className="shrink-0 text-[12px] text-muted">{store.status === "paused" ? t("Duraklatıldı") : store.currency}</span>
          </label>)}
        </div>;
      })}{!groups.length && <p className="px-3 py-6 text-center text-xs text-muted">{t("Aramanıza uygun mağaza bulunamadı.")}</p>}</div>
      <div className="flex items-center justify-between gap-2 border-t border-line p-3"><span className="text-xs text-muted" aria-live="polite">{chosen.length} {t(" mağaza seçili")}</span><button type="button" onClick={close} className="min-h-10 rounded-lg bg-accent px-5 text-xs font-semibold text-on-accent">{t("Tamam")}</button></div>
    </div>}
  </div>;
}
