"use client";

import { useI18n } from "./language-provider";

import { X } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribeToMount = () => () => {};
const clientMounted = () => true;
const serverMounted = () => false;

export function Modal({ open, title, description, onClose, children, size = "default" }: { size?: "default" | "wide"; open: boolean; title: string; description?: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const mounted = useSyncExternalStore(subscribeToMount, clientMounted, serverMounted);
  if (!open || !mounted) return null;
  // Backdrop filters create containing blocks. Keep dialogs outside glass cards.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`panel max-h-[90dvh] w-full overflow-y-auto rounded-xl p-5 ${size === "wide" ? "max-w-4xl" : "max-w-md"}`} onMouseDown={(event) => event.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div><h2 className="text-[15px] font-semibold">{title}</h2>{description && <p className="mt-1 text-[12px] leading-5 text-muted">{description}</p>}</div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-ink" aria-label={t("Kapat")}><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>, document.body
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{label}</span>{children}</label>;
}
