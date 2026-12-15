"use client";

import { useI18n } from "./language-provider";

import { Check, Languages, Palette } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { THEMES } from "@/lib/themes";

export function AppearanceSettings() {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useTheme();
  return <section aria-label={t("Görünüm ayarları")} className="mx-auto max-w-5xl">
    <h2 className="text-2xl font-semibold tracking-tight">{t("Görünüm ve dil")}</h2>
    <p className="mt-2 text-sm text-muted">{t("Çalışma alanınızı size uygun hale getirin.")}</p>
    <div className="panel mt-6 rounded-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-start gap-3"><Languages size={19} className="mt-0.5 text-muted"/><div><h3 className="text-base font-semibold">{t("Uygulama dili")}</h3><p className="mt-1 text-sm leading-6 text-muted">{t("Menüler, formlar ve raporlar seçtiğiniz dilde gösterilir.")}</p></div></div>
      <label className="w-full sm:w-56"><span className="sr-only">{t("Dil seçin")}</span><select aria-label={t("Dil seçin")} value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="input">{LANGUAGES.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label></div>
    </div>
    <div className="panel mt-6 rounded-xl p-5 sm:p-6">
      <div className="mb-6 flex items-start gap-3"><Palette size={19} className="mt-0.5 text-muted"/><div><h3 className="text-base font-semibold">{t("Tema")}</h3><p className="mt-1 text-sm leading-6 text-muted">{t("Seçiminiz hemen uygulanır ve bu tarayıcıda hatırlanır.")}</p></div></div>
      <fieldset><legend className="sr-only">{t("Tema seçin")}</legend><div className="grid gap-4 md:grid-cols-3">{THEMES.map((option) => {
        const selected = option.id === theme;
        const p = option.palette;
        return <label key={option.id} className={`group relative cursor-pointer rounded-xl border p-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${selected ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong"}`}>
          <input type="radio" name="theme" aria-label={t(option.name)} value={option.id} checked={selected} onChange={() => setTheme(option.id)} className="sr-only"/>
          <div aria-hidden="true" className="flex h-36 overflow-hidden rounded-lg border" style={{ background: p.canvas, borderColor: p.line }}>
            <div className="w-12 shrink-0 border-r p-2.5" style={{ background: p.surface, borderColor: p.line }}><div className="mb-4 h-4 w-4 rounded" style={{ background: p.accent }}/>{[0, 1, 2, 3].map((i) => <div key={i} className="mt-2 h-1 rounded" style={{ background: i === 0 ? p.accent : p.line }}/>)}</div>
            <div className="min-w-0 flex-1 p-3"><div className="mb-3 h-1.5 w-16 rounded" style={{ background: p.ink, opacity: .75 }}/><div className="grid grid-cols-2 gap-2">{[0, 1].map((i) => <div key={i} className="rounded border p-2" style={{ borderColor: p.line, background: p.surface }}><div className="h-1 w-8 rounded" style={{ background: p.line }}/><div className="mt-2 h-2 w-10 rounded" style={{ background: p.ink, opacity: .6 }}/></div>)}</div><div className="mt-2 flex h-10 items-end gap-1 rounded border px-2 pb-1" style={{ borderColor: p.line, background: p.surface }}>{[35, 60, 48, 82, 65, 95, 75].map((h, i) => <span key={i} className="flex-1 rounded-sm" style={{ height: `${h}%`, background: p.accent, opacity: .65 }}/>)}</div></div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2"><span className="text-sm font-semibold">{t(option.name)}</span>{selected && <span className="flex items-center gap-1 text-xs font-medium text-accent"><Check size={13}/>{t("Seçili")}</span>}</div>
          <p className="mt-2 text-xs leading-5 text-muted">{t(option.description)}</p>
        </label>;
      })}</div></fieldset>
    </div>
  </section>;
}
