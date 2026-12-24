import { orderLabel, phoneDigits, safeUrl, stamp } from "./format";
import type { Message } from "./messages";
import { t } from "./text";
import type { Order } from "./types";

/**
 * The orders of a filter as a file for Excel and other spreadsheets. Everything in it was written
 * by a customer, a shop or the bot, so no cell is ever allowed to become a formula.
 */
const BOM = "\uFEFF";
const HEADERS: readonly Message[] = ["Mağaza", "Sipariş no", "Tarih", "Müşteri", "Telefon", "Ürünler", "Tutar", "Durum", "Konum", "Not"];

/** What the bot sent for a cell, as text. Anything that is neither text nor a number is left empty. */
const text = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : "");

/**
 * A spreadsheet runs a cell that starts with = + - or @ as a formula, and a tab, a line return or
 * a space in front does not stop every one of them. An apostrophe in front makes such a cell plain text.
 */
export const plain = (value: string): string => (/^[\t\r]|^\s*[=+\-@]/.test(value) ? `'${value}` : value);

/** One cell as the file holds it: quoted when it holds a quote, the separator or a line break. */
export function cell(value: unknown, separator = ","): string {
  const safe = plain(text(value));
  return safe.includes('"') || safe.includes(separator) || /[\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * The phone number with its plus. The plus is put only in front of a number that is digits and
 * nothing else, so it can never start a formula. Whatever else stands there is treated like any
 * other cell.
 */
export function phoneCell(value: unknown, separator = ","): string {
  const digits = phoneDigits(value);
  return digits ? `+${digits}` : cell(value, separator);
}

/**
 * The file's text: a heading line and one line per order, in the language chosen in Mithra and
 * with times on the reader's clock. It starts with a byte order mark, which is how Excel knows
 * that the letters are UTF-8. Lines end the way the CSV standard says, with CR LF.
 */
export function ordersCsv(orders: readonly Order[], timeZone?: string, separator = ","): string {
  const lines = [HEADERS.map((header) => cell(t(header), separator))];
  for (const order of orders) {
    lines.push([
      cell(text(order.storeName).trim() || order.store, separator),
      cell(text(order.name).trim() || order.id, separator),
      cell(stamp(typeof order.at === "string" ? order.at : "", timeZone), separator),
      cell(text(order.customer).trim(), separator),
      phoneCell(order.phone, separator),
      cell(text(order.items).trim(), separator),
      cell(text(order.total).trim(), separator),
      cell(orderLabel(text(order.status)).text, separator),
      cell(safeUrl(order.location) ?? "", separator),
      cell(text(order.note).trim(), separator),
    ]);
  }
  return `${BOM}${lines.map((line) => line.join(separator)).join("\r\n")}\r\n`;
}

/** The name of the file: which store it is of and the day it was made, in letters every system takes. */
export function csvName(store: string, now = Date.now(), timeZone?: string): string {
  const day = stamp(new Date(now).toISOString(), timeZone).slice(0, 10);
  return `whatsapp-orders-${store.replace(/[^a-z0-9_]/g, "") || "all"}-${day}.csv`;
}
