"use client";

import { useId } from "react";
import { Percent } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getIntlLocale } from "@/lib/i18n";
import { formatPercentage, formatReportDate } from "@/lib/language-format";
import type { StoresProfitabilityReport } from "@/lib/stores-profitability";
import { useI18n } from "./language-provider";

export function StoresProfitSummary({ report }: { report: StoresProfitabilityReport }) {
  const { t, reportMoney } = useI18n();
  const color = report.profit === null ? "text-muted" : report.profit < 0 ? "text-danger" : "text-success";
  return (
    <div className="rounded-xl border border-success/25 bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-ink"><Percent size={16}/>{t("Toplam kârlılık oranı")}</p>
          <p className={`mt-3 text-4xl font-semibold tracking-tight sm:text-5xl ${report.profitMargin === null ? "text-muted" : color}`}>{formatPercentage(report.profitMargin)}</p>
          <p className="mt-3 text-xs font-medium text-ink">{t("Satış hacmine göre ağırlıklı kârlılık")}</p>
          <p className="mt-1 text-xs leading-5 text-muted">{t("Toplam ürün kârı / toplam satış geliri × 100")}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-muted">{t("Toplam ürün kârı")}</p>
          <p className={`mt-2 text-2xl font-semibold ${color}`}>{report.profit === null ? "—" : reportMoney(report.profit, report.currency)}</p>
          <p className="mt-2 text-xs text-muted">{report.rows.length} {t(" mağaza · ")}{report.currency}</p>
        </div>
      </div>
      {report.profitMargin === null && <p className="mt-4 border-t border-success/25 pt-3 text-xs leading-5 text-muted">
        {report.incompleteStores.length ? t("Eksik bilgiler tamamlandığında toplam kâr ve oran hesaplanır.") : t("Kârlılık oranı için bu dönemde satış geliri bulunmalı.")}
      </p>}
      {report.profit !== null && <ProfitChart report={report}/>}
    </div>
  );
}

function ProfitChart({ report }: { report: StoresProfitabilityReport }) {
  const { t, reportMoney } = useI18n();
  const gradientId = useId();
  const { currency, granularity, timeline, profitMargin: margin } = report;
  const profitLabel = granularity === "day" ? t("Günlük kâr") : granularity === "month" ? t("Aylık kâr") : t("Yıllık kâr");
  const averageLabel = t("Ortalama kârlılık");
  const hasProfit = timeline.some((point) => (point.profit ?? 0) > 0);
  const hasLoss = timeline.some((point) => (point.profit ?? 0) < 0);
  const compact = new Intl.NumberFormat(getIntlLocale(), { notation: "compact", maximumFractionDigits: 1 });
  const tick = { fill: "var(--muted)", fontSize: 11 };
  if (!timeline.some((point) => point.revenue || point.adSpend)) {
    return <p className="mt-4 text-xs text-muted">{t("Seçili tarih aralığında satış veya reklam kaydı bulunmuyor.")}</p>;
  }

  return <section aria-label={t("ROAS kazancı")} className="mt-5 border-t border-line pt-4">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium">
      <span className="flex items-center gap-2"><span className="w-6 border-t-[3px] border-success"/>{profitLabel} ({currency})</span>
      {margin !== null && <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-dashed border-info"/>{averageLabel} <strong className="text-info">{formatPercentage(margin)}</strong></span>}
    </div>
    <div className="mt-3 h-60 min-w-0 sm:h-72" data-testid="stores-profit-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={timeline} margin={{ top: 12, bottom: 4, left: 0, right: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--success)" stopOpacity={0.3}/>
              <stop offset="100%" stopColor="var(--success)" stopOpacity={0.02}/>
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/>
          <XAxis dataKey="id" tickFormatter={(id) => formatReportDate(id, granularity, true)} tick={tick} minTickGap={24} axisLine={false} tickLine={false}/>
          <YAxis domain={hasProfit ? [0, "auto"] : hasLoss ? ["auto", 0] : [-1, 1]} width={48} tickFormatter={compact.format} tick={tick} axisLine={false} tickLine={false}/>
          {margin !== null && <YAxis yAxisId="margin" allowDataOverflow orientation="right" width={50} axisLine={false} tickLine={false}
            domain={margin < 0 ? [Math.floor(margin / 100) * 100, 0] : margin === 0 ? [-50, 50] : [0, 100]}
            tick={{ ...tick, fill: "var(--info)" }} tickFormatter={(value) => formatPercentage(value, { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 })}/>}
          <Tooltip cursor={{ stroke: "var(--muted)", strokeDasharray: "4 4" }} content={({ active, payload }) => {
            const point = payload?.[0]?.payload as StoresProfitabilityReport["timeline"][number] | undefined;
            if (!active || !point || point.profit === null) return null;
            return <div className="rounded-lg border border-line bg-surface p-3 text-xs shadow-xl">
              <p className="mb-2 font-semibold">{formatReportDate(point.id, granularity)}</p>
              <div className="flex justify-between gap-3">{profitLabel}<strong className={point.profit < 0 ? "text-danger" : "text-success"}>{reportMoney(point.profit, currency)}</strong></div>
              {margin !== null && <div className="mt-2 flex justify-between gap-3">{averageLabel}<strong className="text-info">{formatPercentage(margin)}</strong></div>}
            </div>;
          }}/>
          <Area type="monotone" dataKey="profit" name={profitLabel} stroke="var(--success)" strokeWidth={2.5}
            fill={`url(#${gradientId})`} fillOpacity={1} baseValue={0} isAnimationActive={false}
            dot={{ r: 3, fill: "var(--success)", stroke: "var(--panel)", strokeWidth: 1.5 }} activeDot={{ r: 5 }}/>
          {margin !== null && <ReferenceLine yAxisId="margin" y={margin} stroke="var(--info)" strokeWidth={2} strokeDasharray="7 5"/>}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  </section>;
}
