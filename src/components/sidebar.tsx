"use client";

import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  Users,
  MessageCircle,
  Bot,
  Zap,
  Plug,
  Inbox,
  LogOut,
  BarChart3,
  Boxes,
  LayoutDashboard,
  Menu,
  PackageCheck,
  ReceiptText,
  Settings,
  Shapes,
  Store,
  X,
} from "lucide-react";

export const opsNav = [
  { id: "queue", label: "Sipariş akışı", icon: Inbox },
  { id: "clients", label: "Müşteriler", icon: Users },
  { id: "chat", label: "Mesajlar", icon: MessageCircle },
  { id: "assistant", label: "AI asistanı", icon: Bot },
  { id: "rules", label: "Otomasyonlar", icon: Zap },
  { id: "connections", label: "Entegrasyonlar", icon: Plug },
  { id: "settings", label: "Ayarlar", icon: Settings },
] as const;
export type OpsView = (typeof opsNav)[number]["id"];
export type View = OpsView | "overview" | "products" | "orders" | "transactions" | "categories" | "stores";

const items = [
  { id: "overview" as const, label: "Genel bakış", icon: LayoutDashboard },
  { id: "products" as const, label: "Ürünler ve stok", icon: Boxes },
  { id: "orders" as const, label: "Siparişler", icon: PackageCheck },
  { id: "transactions" as const, label: "İşlemler", icon: ReceiptText },
  { id: "categories" as const, label: "Kategoriler", icon: Shapes },
  { id: "stores" as const, label: "Mağazalar", icon: Store },
];

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      aria-label="Menüyü aç"
      className="rounded-lg border border-[#27303a] p-2 text-[#a4adb7] lg:hidden"
      onClick={onClick}
    >
      <Menu size={17} />
    </button>
  );
}

export function Sidebar({
  view,
  setView,
  open,
  onClose,
  admin,
  onLogout,
}: {
  onLogout?: () => void;
  admin: boolean;
  view: View;
  setView: (view: View) => void;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open && (
        <button
          aria-label="Menüyü kapat"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[220px] shrink-0 flex-col lg:sticky lg:top-0 h-dvh border-r border-[#202831] bg-[#0d1217] transition-transform  lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-[68px] items-center justify-between border-b border-[#202831] px-5">
          <button onClick={() => setView(admin ? "overview" : "queue")} className="flex items-center gap-2.5">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#2dd4bf] text-[12px] font-extrabold text-[#07100f]">
              M
            </span>
            <span className="text-[14px] font-bold tracking-[.16em]">MITHRA</span>
          </button>
          <button aria-label="Menüyü kapat" onClick={onClose} className="text-[#89939f] lg:hidden">
            <X size={17} />
          </button>
        </div>
        <nav className="mithra-sections flex-1 overflow-y-auto p-3">
          {admin && (
            <>
              <p className="mb-2 px-3 pt-3 text-[9px] font-bold uppercase tracking-[.18em] text-[#56616c]">
                Yönetim
              </p>
              {items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setView(id);
                    onClose();
                  }}
                  className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[11px] font-medium transition ${view === id ? "bg-[#172822] text-[#68e1d1]" : "text-[#8d97a2] hover:bg-white/[.035] hover:text-white"}`}
                >
                  <Icon size={15} strokeWidth={1.8} />
                  {label}
                  {id === "overview" && view === id && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#2dd4bf]" />
                  )}
                </button>
              ))}
              <p className="mb-2 mt-7 px-3 text-[9px] font-bold uppercase tracking-[.18em] text-[#56616c]">
                Raporlama
              </p>
              <button
                onClick={() => setView(admin ? "overview" : "queue")}
                className="mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[11px] font-medium text-[#8d97a2] hover:bg-white/[.035] hover:text-white"
              >
                <BarChart3 size={15} />
                Finans raporu
              </button>
            </>
          )}
          <p className="mb-2 mt-5 px-3 text-[9px] font-bold uppercase tracking-[.18em] text-[#788698]">
            Operasyon
          </p>
          {opsNav
            .filter(({ id }, i) => id !== "settings" && (admin || i < 3))
            .sort((a, b) => Number(b.id === "connections") - Number(a.id === "connections"))
            .map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  setView(id);
                  onClose();
                }}
                className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[11px] font-medium ${view === id ? "bg-[#172822] text-[#68e1d1]" : "text-[#a2afbc] hover:bg-white/5"}`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
        </nav>
        <div className="border-t border-[#202831] p-3">
          <div className="flex items-center justify-between">
            {admin && (
              <button
                onClick={() => {
                  setView("settings");
                  onClose();
                }}
                className={
                  "flex grow items-center gap-3 rounded-lg px-3 py-2.5 text-[11px] " +
                  (view === "settings" ? "bg-[#172822] text-[#68e1d1]" : "text-[#77818c] hover:text-white")
                }
              >
                <Settings size={15} />
                Ayarlar
              </button>
            )}
            <button
              aria-label="Çıkış yap"
              onClick={() => (onLogout ? onLogout() : signOut(auth))}
              className="flex items-center gap-1 rounded-lg px-2 py-2.5 text-[11px] text-[#a0afbb] hover:text-white"
            >
              <LogOut size={15} />
              Çıkış
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3 rounded-xl bg-[#121920] p-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-[#26323b] text-[10px] font-bold text-[#bfc8cf]">
              {onLogout ? "MA" : "M"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold">
                {onLogout ? "Mithra Admin" : auth.currentUser?.displayName}
              </p>
              <p className="truncate text-[9px] text-[#65717c]">
                {admin ? "Yönetici" : "Çalışan"} · {onLogout ? "Pilot" : "Yerel test"}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
