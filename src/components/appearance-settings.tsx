"use client";

import { Check, Languages, Layers3, Palette } from "lucide-react";
import { useId } from "react";
import { useI18n } from "./language-provider";
import { useTheme } from "@/hooks/use-theme";
import { useGlass } from "@/hooks/use-glass";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { THEMES } from "@/lib/themes";

export function AppearanceSettings() {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useTheme();
  const { glass, setGlass } = useGlass();
  const settingsId = useId();

  return <section aria-label={t("Görünüm ayarları")} className="mx-auto max-w-4xl">
    <h2 className="text-xl font-semibold tracking-tight">{t("Görünüm ve dil")}</h2>
    <p className="mt-1.5 text-xs leading-5 text-muted">{t("Çalışma alanınızı size uygun hale getirin.")}</p>

    <div className="panel mt-5 divide-y divide-line overflow-hidden rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex items-start gap-2.5"><Languages size={16} className="mt-0.5 shrink-0 text-muted"/><div>
          <h3 className="text-[13px] font-medium">{t("Uygulama dili")}</h3>
          <p className="mt-1 text-xs leading-5 text-muted">{t("Menüler, formlar ve raporlar seçtiğiniz dilde gösterilir.")}</p>
        </div></div>
        <label className="w-full sm:w-44"><span className="sr-only">{t("Dil seçin")}</span>
          <select aria-label={t("Dil seçin")} value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="input min-h-10 !py-2 !text-xs">
            {LANGUAGES.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </label>
      </div>

      <div className="grid items-start gap-4 p-4 sm:grid-cols-[190px_1fr] sm:gap-6 sm:p-5">
        <div className="flex items-start gap-2.5"><Palette size={16} className="mt-0.5 shrink-0 text-muted"/><div>
          <h3 className="text-[13px] font-medium">{t("Tema")}</h3>
          <p className="mt-1 text-xs leading-5 text-muted">{t("Seçiminiz hemen uygulanır ve bu tarayıcıda hatırlanır.")}</p>
        </div></div>
        <fieldset className="min-w-0"><legend className="sr-only">{t("Tema seçin")}</legend>
          <div className="grid grid-cols-3 gap-2">{THEMES.map((option) => {
            const selected = option.id === theme;
            const p = option.palette;
            const descriptionId = `${settingsId}-theme-${option.id}`;
            return <label key={option.id} className={`relative flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-lg border px-2 py-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${selected ? "border-accent/60 bg-accent-soft" : "border-line hover:border-line-strong hover:bg-ink/[.02]"}`}>
              <input type="radio" name="theme" aria-label={t(option.name)} aria-describedby={descriptionId} value={option.id} checked={selected} onChange={() => setTheme(option.id)} className="sr-only"/>
              <span aria-hidden="true" className="flex gap-1.5">{[p.canvas, p.surface, p.accent].map((color, index) => <span key={index} className="h-4 w-4 rounded-full border" style={{ background: color, borderColor: p.line }}/>)}</span>
              <span className="flex max-w-full items-center gap-1 text-xs font-medium"><span className="truncate">{t(option.name)}</span>{selected && <Check size={12} aria-hidden="true" className="shrink-0 text-accent"/>}</span>
              <span id={descriptionId} className="sr-only">{t(option.description)}</span>
            </label>;
          })}</div>
        </fieldset>
      </div>

      <div className="flex items-center justify-between gap-4 p-4 sm:p-5">
        <div className="flex max-w-xl items-start gap-2.5"><Layers3 size={16} className="mt-0.5 shrink-0 text-muted"/><div>
          <h3 id={`${settingsId}-glass`} className="text-[13px] font-medium">Liquid Glass</h3>
          <p id={`${settingsId}-glass-description`} className="mt-1 text-xs leading-5 text-muted">{t("Kartlarda ve menülerde saydam cam, yumuşak bulanıklık ve ışık yansımaları. Tüm temalarla kullanılabilir.")}</p>
        </div></div>
        <button type="button" role="switch" aria-checked={glass} aria-labelledby={`${settingsId}-glass`} aria-describedby={`${settingsId}-glass-description`} onClick={() => setGlass(!glass)} className="flex h-11 w-12 shrink-0 items-center justify-center rounded-lg">
          <span aria-hidden="true" className={`relative h-5 w-9 rounded-full border transition-colors ${glass ? "border-accent bg-accent" : "border-line-strong bg-surface-muted"}`}><span className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${glass ? "translate-x-4" : "translate-x-0"}`}/></span>
        </button>
      </div>
    </div>
  </section>;
}
