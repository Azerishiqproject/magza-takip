import { TRANSLATIONS } from "./translations";

export const LANGUAGE_STORAGE_KEY = "mithra-language";
export const DEFAULT_LANGUAGE = "tr";
export const LANGUAGES = [
  { id: "tr", name: "Türkçe", intl: "tr-TR" },
  { id: "az", name: "Azərbaycanca", intl: "az-AZ" },
  { id: "en", name: "English", intl: "en-US" },
  { id: "ru", name: "Русский", intl: "ru-RU" },
] as const;
export type Language = typeof LANGUAGES[number]["id"];
export const isLanguage = (value: unknown): value is Language => LANGUAGES.some((language) => language.id === value);
let activeLanguage: Language = DEFAULT_LANGUAGE;
export const getLanguage = (): Language => typeof window === "undefined" ? DEFAULT_LANGUAGE : activeLanguage;
export const getIntlLocale = (language = getLanguage()) => LANGUAGES.find((item) => item.id === language)!.intl;
export function applyLanguage(language: Language) {
  activeLanguage = language;
  if (typeof document !== "undefined") document.documentElement.lang = language;
}
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = Object.keys(TRANSLATIONS).filter((key) => /\{\d+\}/.test(key)).sort((a, b) => b.length - a.length).map((key) => {
  const slots: number[] = [];
  const source = key.split(/(\{\d+\})/).map((part) => /^\{\d+\}$/.test(part) ? (slots.push(Number(part.slice(1, -1))), "([\\s\\S]*?)") : escape(part)).join("");
  return { key, slots, regexp: new RegExp(`^${source}$`) };
});

export function translate(source: string, language: Language = DEFAULT_LANGUAGE, values?: readonly unknown[]): string {
  if (!source || language === "tr") return interpolate(source, values);
  const key = source.trim();
  const index = language === "az" ? 0 : language === "en" ? 1 : 2;
  const direct = Object.hasOwn(TRANSLATIONS, key) ? TRANSLATIONS[key] : undefined;
  if (direct) return source.slice(0, source.length - source.trimStart().length) + interpolate(direct[index], values) + source.slice(source.trimEnd().length);
  // Translate interpolated validation errors at the UI boundary; their stored/source text stays unchanged.
  if (!values) for (const pattern of patterns) {
    const match = key.match(pattern.regexp);
    if (match) {
      const params: unknown[] = [];
      pattern.slots.forEach((slot, i) => { params[slot] = match[i + 1]; });
      return interpolate(TRANSLATIONS[pattern.key][index], params);
    }
  }
  return interpolate(source, values);
}
function interpolate(message: string, values?: readonly unknown[]) {
  return values ? message.replace(/\{(\d+)\}/g, (match, index) => Number(index) < values.length ? String(values[Number(index)] ?? "") : match) : message;
}
