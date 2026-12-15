import { az, enUS, ru, tr } from "date-fns/locale";
import { getIntlLocale, getLanguage } from "./i18n";

export const getDateLocale = () => ({ tr, az, en: enUS, ru })[getLanguage()];
export function formatPercentage(value: number | null, options: Intl.NumberFormatOptions = {}) {
  return value === null ? "—" : new Intl.NumberFormat(getIntlLocale(), { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, ...options }).format(value / 100);
}

export function formatReportDate(id: string, granularity: "day" | "month" | "year", short = false) {
  const date = new Date(`${id}${granularity === "year" ? "-01-01" : granularity === "month" ? "-01" : ""}T12:00:00`);
  return new Intl.DateTimeFormat(getIntlLocale(), granularity === "year" ? { year: "numeric" } : granularity === "month" ? { month: "short", year: "numeric" } : { day: "numeric", month: "short", ...(short ? {} : { year: "numeric" }) }).format(date);
}
