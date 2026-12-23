import { getLanguage, type Language } from "../i18n";
import { MESSAGES, type Message } from "./messages";

const COLUMN = { az: 0, en: 1, ru: 2 } as const;

/** One text of this section in the language chosen in Mithra. `{0}` stays in place when no values are given. */
export function t(message: Message, values?: readonly unknown[], language: Language = getLanguage()): string {
  const text = language === "tr" ? message : MESSAGES[message][COLUMN[language]];
  return values ? text.replace(/\{(\d+)\}/g, (slot, index) => (Number(index) < values.length ? String(values[Number(index)]) : slot)) : text;
}
