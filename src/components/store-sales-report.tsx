"use client";

import { formatReportDate } from "@/lib/language-format";
import { useI18n } from "./language-provider";
import { getIntlLocale } from "@/lib/i18n";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ReportDetails } from "./report-details";
import type { ReportView, SalesReport } from "@/lib/store-analytics";

export function StoreSalesReport({ report, view }: { report: SalesReport; view: Exclude<ReportView, "categories"> }) {
  const { t } = useI18n();
  const data = view === "time" ? report.timeline.map((point) => ({ ...point, label: formatReportDate(point.id, report.granularity, true) })) : view === "stores" ? report.byStore : report.byFolder.map((point) => ({ ...point, label: point.id ? point.label : t("Klasörsüz mağazalar") }));
  const periodLabel = report.granularity === "day" ? t("Günlük") : report.granularity === "month" ? t("Aylık") : t("Yıllık");
  const heading = view === "time" ? t("{0} satış adedi", [periodLabel]) : view === "stores" ? t("Mağazalara göre satış adedi") : t("Klasörlere göre satış adedi");
  const chartHeight = view === "time" ? 290 : Math.max(290, data.length * 45);
  const shared = <><CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false}/><Tooltip contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 12, fontSize: 11 }} labelStyle={{ color: "var(--text)" }} formatter={(value) => [t("{0} satış", [Number(value).toLocaleString(getIntlLocale())]), t("Satış adedi")]} cursor={view === "time" ? { stroke: "var(--line)" } : { fill: "var(--hover)" }}/></>;
  return <>
    <div className="mt-4 grid grid-cols-2 gap-3">{[{ label: t("Toplam satış adedi"), value: t("{0} satış", [report.total.toLocaleString(getIntlLocale())]) }, { label: t("Satış gelen gün"), value: t("{0} gün", [report.activeDays]) }].map((item) => <div key={item.label} className="rounded-lg bg-ink/[0.012] p-4"><p className="text-xs text-muted">{item.label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-violet">{item.value}</p></div>)}</div>
    <div className="mt-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{heading}</h4><span className="text-xs text-muted">{t("Sipariş sayısı")}</span></div>
      {report.total ? <div className="max-h-[540px] overflow-y-auto" data-testid="stores-report-chart" aria-label={t("{0} grafiği, Satış adedi", [view === "time" ? t("Zaman") : view === "stores" ? t("Mağaza") : t("Klasör")])}><div style={{ height: chartHeight, minWidth: 0 }}><ResponsiveContainer width="100%" height="100%">{view === "time" ? <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>{shared}<XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={35} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis width={40} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }}/><Line type="linear" dataKey="sales" name={t("Satış adedi")} stroke="var(--violet)" strokeWidth={2} dot={data.length <= 60 ? { r: 2 } : false} activeDot={{ r: 5 }} isAnimationActive={false}/></LineChart> : <BarChart data={data} layout="vertical" margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>{shared}<XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }}/><YAxis type="category" dataKey="label" width={105} axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => String(value).length > 20 ? `${String(value).slice(0, 19)}…` : String(value)}/><Bar dataKey="sales" name={t("Satış adedi")} fill="var(--violet)" radius={[0, 3, 3, 0]} maxBarSize={24} isAnimationActive={false}/></BarChart>}</ResponsiveContainer></div></div> : <div className="grid min-h-[240px] place-items-center text-center text-sm text-muted">{t("Bu dönemde henüz sipariş yok.")}</div>}
    </div>
    <p className="mt-2 text-xs text-muted">{t("Siparişin geldiği güne göre sayılır. Teslimat bekleyenler de dahildir.")}</p>
    <ReportDetails>
    <p className="mb-4 text-xs leading-6 text-muted">{t("Her sipariş bir satıştır; paket siparişler de tek sayılır. Farklı para birimlerindeki mağazaların adetleri birlikte toplanır. İptalleri dahil etmek için Filtreler bölümünü kullanın.")}</p>
    <div className="max-h-[320px] overflow-auto"><table className="w-full min-w-[280px] text-left"><caption className="pb-3 text-left text-sm font-semibold">{view === "time" ? t("{0} satış adetleri", [periodLabel]) : view === "stores" ? t("Mağaza satış adetleri") : t("Klasör satış adetleri")}</caption><thead className="sticky top-0 bg-surface"><tr className="border-b border-line text-xs text-muted"><th className="py-2 font-medium">{view === "time" ? t("Tarih") : view === "stores" ? t("Mağaza") : t("Klasör")}</th><th className="py-2 text-right font-medium">{t("Satış adedi")}</th></tr></thead><tbody>{data.map((point) => <tr key={point.id} className="border-b border-line text-xs last:border-0"><td className="py-2.5 pr-3"><span className="break-words">{point.label}</span>{"storeCount" in point && <span className="ml-2 text-[12px] text-muted">{String(point.storeCount)} {t(" mağaza")}</span>}</td><td className="py-2.5 text-right font-semibold text-violet">{point.sales.toLocaleString(getIntlLocale())}</td></tr>)}</tbody><tfoot><tr className="border-t border-line-strong text-xs font-semibold"><th className="pt-3">{t("Toplam")}</th><td className="pt-3 text-right text-violet">{report.total.toLocaleString(getIntlLocale())}</td></tr></tfoot></table></div>
    </ReportDetails>
  </>;
}
