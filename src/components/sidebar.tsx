"use client";

import { useI18n } from "./language-provider";
import { BrandLogo } from "./brand-logo";

import { BarChart3, Boxes, Building2, Calculator, ChevronLeft, Clapperboard, LayoutDashboard, Menu, MessageCircle, PackageCheck, ReceiptText, Settings, Shapes, X } from "lucide-react";
import { t as whatsApp } from "@/lib/whatsapp/text";

export type View = "overview" | "products" | "import-cost" | "orders" | "office" | "transactions" | "categories" | "finance" | "publisher" | "whatsapp" | "settings";

const items = [
  { id: "overview" as const, label: "Genel bakış", icon: LayoutDashboard },
  { id: "products" as const, label: "Ürünler ve stok", icon: Boxes },
  { id: "import-cost" as const, label: "İthalat maliyeti", icon: Calculator },
  { id: "orders" as const, label: "Siparişler", icon: PackageCheck },
  { id: "transactions" as const, label: "İşlemler", icon: ReceiptText },
  { id: "office" as const, label: "Ofis giderleri", icon: Building2 },
  { id: "categories" as const, label: "Kategoriler", icon: Shapes },
];

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return <button aria-label={t("Menüyü aç")} className="rounded-lg border border-line p-2 text-muted lg:hidden" onClick={onClick}><Menu size={17} /></button>;
}

export function Sidebar({ view, setView, open, onClose }: { view: View; setView: (view: View) => void; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <>
      {open && <button aria-label={t("Menüyü kapat")} onClick={onClose} className="fixed inset-0 z-30 bg-black/60 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 glass-surface z-40 flex w-[220px] flex-col border-r border-line bg-surface transition-transform lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[68px] items-center justify-between border-b border-line px-5">
          <button onClick={() => { setView("overview"); onClose(); }} className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <BrandLogo className="w-[128px] lg:w-[140px]"/>
          </button>
          <button aria-label={t("Menüyü kapat")} onClick={onClose} className="text-muted lg:hidden"><X size={17} /></button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto p-3">
          <p className="mb-2 px-3 pt-3 text-[12px] font-bold uppercase tracking-[.06em] text-muted">{t("Yönetim")}</p>
          {items.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-current={view === id ? "page" : undefined} onClick={() => { setView(id); onClose(); }} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${view === id ? "bg-accent-soft text-accent" : "text-muted hover:bg-ink/[.035] hover:text-ink"}`}>
              <Icon size={15} strokeWidth={1.8} />{t(label)}
              {id === "overview" && view === id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
          ))}
          <p className="mb-2 mt-7 px-3 text-[12px] font-bold uppercase tracking-[.06em] text-muted">{t("Raporlama")}</p>
          <button onClick={() => { setView("finance"); onClose(); }} aria-current={view === "finance" ? "page" : undefined} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${view === "finance" ? "bg-accent-soft text-accent" : "text-muted hover:bg-ink/[.035] hover:text-ink"}`}><BarChart3 size={15} strokeWidth={1.8}/>{t("Finans raporu")}</button>
          <p className="mb-2 mt-7 px-3 text-[12px] font-bold uppercase tracking-[.06em] text-muted">{t("Sosyal medya")}</p>
          <button onClick={() => { setView("publisher"); onClose(); }} aria-current={view === "publisher" ? "page" : undefined} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${view === "publisher" ? "bg-accent-soft text-accent" : "text-muted hover:bg-ink/[.035] hover:text-ink"}`}><Clapperboard size={15} strokeWidth={1.8} />Brand Publisher</button>
          <button onClick={() => { setView("whatsapp"); onClose(); }} aria-current={view === "whatsapp" ? "page" : undefined} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[12px] font-medium transition ${view === "whatsapp" ? "bg-accent-soft text-accent" : "text-muted hover:bg-ink/[.035] hover:text-ink"}`}><MessageCircle size={15} strokeWidth={1.8} />{whatsApp("WhatsApp Siparişleri")}</button>
        </nav>
        <div className="border-t border-line p-3">
          <button onClick={() => { setView("settings"); onClose(); }} aria-current={view === "settings" ? "page" : undefined} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[12px] ${view === "settings" ? "bg-accent-soft text-accent" : "text-muted hover:text-ink"}`}><Settings size={15} />{t("Ayarlar ")}<ChevronLeft size={12} className="ml-auto rotate-180" /></button>
          <div className="mt-2 flex items-center gap-3 rounded-lg bg-surface-muted p-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-surface-muted text-[12px] font-bold text-ink">MA</div>
            <div className="min-w-0"><p className="truncate text-[12px] font-semibold">Mithra Admin</p><p className="truncate text-[12px] text-muted">{t("Yönetici hesap")}</p></div>
          </div>
        </div>
      </aside>
    </>
  );
}
