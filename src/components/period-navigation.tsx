"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { type ReportPeriod, type ReportRange } from "@/lib/store-analytics";
import { useI18n } from "./language-provider";

export function usePeriod<P extends ReportPeriod>(initial: P) {
  const [period, select] = useState<P>(initial);
  const [offset, setOffset] = useState(0);
  const setPeriod = (next: P) => { select(next); setOffset(0); };
  return { period, setPeriod, offset, setOffset };
}

const labels = {
  day: ["Önceki gün", "Sonraki gün", "Bugün"],
  week: ["Önceki hafta", "Sonraki hafta", "Bu hafta"],
  month: ["Önceki ay", "Sonraki ay", "Bu ay"],
  year: ["Önceki yıl", "Sonraki yıl", "Bu yıl"],
};

export function rangeLabel({ start, end }: ReportRange) {
  const display = (date: string) => date.split("-").reverse().join(".");
  return start === end ? display(start) : `${display(start)} – ${display(end)}`;
}

export function PeriodNavigation({ period, range, offset, setOffset }: {
  period: ReportPeriod;
  range: ReportRange;
  offset: number;
  setOffset: React.Dispatch<React.SetStateAction<number>>;
}) {
  const { t } = useI18n();
  if (period === "custom" || period === "all" || range.error) return null;
  const [previous, next, reset] = labels[period];
  const arrow = "grid size-9 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-muted hover:text-ink";
  return <div role="group" aria-label={t("Dönem")} className="inline-flex max-w-full items-center rounded-lg border border-line bg-surface text-xs">
    <button type="button" className={arrow} aria-label={t(previous)} title={t(previous)} onClick={() => setOffset(value => value - 1)}><ChevronLeft size={16}/></button>
    <span aria-live="polite" className="flex-1 whitespace-nowrap px-1 text-center font-medium tabular-nums">{rangeLabel(range)}</span>
    <button type="button" className={arrow} aria-label={t(next)} title={t(next)} onClick={() => setOffset(value => value + 1)}><ChevronRight size={16}/></button>
    {offset !== 0 && <button type="button" className="min-h-9 border-l border-line px-2 font-semibold text-success hover:underline" onClick={() => setOffset(0)}>{t(reset)}</button>}
  </div>;
}
