"use client";

import { Check, Palette } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { THEMES } from "@/lib/themes";

export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  return <section aria-label="Görünüm ayarları" className="mx-auto max-w-5xl">
    <h2 className="text-2xl font-semibold tracking-tight">Görünüm</h2>
    <p className="mt-2 text-sm text-muted">Çalışma alanınızı size uygun hale getirin.</p>
    <div className="panel mt-6 rounded-xl p-5 sm:p-6">
      <div className="mb-6 flex items-start gap-3"><Palette size={19} className="mt-0.5 text-muted"/><div><h3 className="text-base font-semibold">Tema</h3><p className="mt-1 text-sm leading-6 text-muted">Seçiminiz hemen uygulanır ve bu tarayıcıda hatırlanır.</p></div></div>
      <fieldset><legend className="sr-only">Tema seçin</legend><div className="grid gap-4 md:grid-cols-3">{THEMES.map((option) => {
        const selected = option.id === theme;
        const p = option.palette;
        return <label key={option.id} className={`group relative cursor-pointer rounded-xl border p-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${selected ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong"}`}>
          <input type="radio" name="theme" aria-label={option.name} value={option.id} checked={selected} onChange={() => setTheme(option.id)} className="sr-only"/>
          <div aria-hidden="true" className="flex h-36 overflow-hidden rounded-lg border" style={{ background: p.canvas, borderColor: p.line }}>
            <div className="w-12 shrink-0 border-r p-2.5" style={{ background: p.surface, borderColor: p.line }}><div className="mb-4 h-4 w-4 rounded" style={{ background: p.accent }}/>{[0, 1, 2, 3].map((i) => <div key={i} className="mt-2 h-1 rounded" style={{ background: i === 0 ? p.accent : p.line }}/>)}</div>
            <div className="min-w-0 flex-1 p-3"><div className="mb-3 h-1.5 w-16 rounded" style={{ background: p.ink, opacity: .75 }}/><div className="grid grid-cols-2 gap-2">{[0, 1].map((i) => <div key={i} className="rounded border p-2" style={{ borderColor: p.line, background: p.surface }}><div className="h-1 w-8 rounded" style={{ background: p.line }}/><div className="mt-2 h-2 w-10 rounded" style={{ background: p.ink, opacity: .6 }}/></div>)}</div><div className="mt-2 flex h-10 items-end gap-1 rounded border px-2 pb-1" style={{ borderColor: p.line, background: p.surface }}>{[35, 60, 48, 82, 65, 95, 75].map((h, i) => <span key={i} className="flex-1 rounded-sm" style={{ height: `${h}%`, background: p.accent, opacity: .65 }}/>)}</div></div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2"><span className="text-sm font-semibold">{option.name}</span>{selected && <span className="flex items-center gap-1 text-xs font-medium text-accent"><Check size={13}/>Seçili</span>}</div>
          <p className="mt-2 text-xs leading-5 text-muted">{option.description}</p>
        </label>;
      })}</div></fieldset>
    </div>
  </section>;
}
