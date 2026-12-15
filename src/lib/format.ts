import type { Store } from "./types";

export function money(value: number, currency: Store["currency"] = "TRY", compact = false, locale = "tr-TR") {
  if (compact) {
    return new Intl.NumberFormat(locale, {
      style: "currency", currency, notation: "compact", maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function shortDate(value: string, locale = "tr-TR") {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${value}T12:00:00`));
}
