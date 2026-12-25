import { ID } from "./id";

/** English is written in the code and doubles as the key; Indonesian comes from `ID`, or beside the English where a text is made with `L`. */
export type Lang = "en" | "id";
let lang: Lang = "en";
/** The language to begin with. Indonesian, Malay, Javanese and Sundanese browsers get Indonesian. */
export const homeLang = (): Lang => (typeof navigator !== "undefined" && /^(id|ms|jv|su)/.test(navigator.language) ? "id" : "en");
export const setLang = (l: Lang): void => { lang = l; };
/** Texts that had no translation when they were asked for. Read by the check. */
export const missing = new Set<string>();
/** What came out of here already: such a text may pass through again. */
const done = new Set<string>();
/** Declare a text in both languages. Returns the English, which is also the key. */
export const L = (en: string, id: string): string => { ID[en] = id; return en; };
const EN = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SATU = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
/** A number below 200 in words, in the chosen language. */
export function words(n: number): string {
  if (lang === "en") return n >= 100 ? `a hundred${n % 100 ? ` and ${words(n % 100)}` : ""}` : n < 20 ? EN[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${EN[n % 10]}` : "");
  return n >= 100 ? `seratus${n % 100 ? ` ${words(n % 100)}` : ""}` : n < 12 ? SATU[n] : n < 20 ? `${SATU[n - 10]} belas` : `${SATU[Math.floor(n / 10)]} puluh${n % 10 ? ` ${SATU[n % 10]}` : ""}`;
}
/** The text in the chosen language, with `{name}` filled in. */
export function t(en: string, vars: Record<string, string | number> = {}): string {
  if (lang === "id" && en && !done.has(en)) { if (!(en in ID)) missing.add(en); }
  const s = ((lang === "id" && ID[en]) || en).replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
  if (lang === "id") done.add(s);
  return s;
}
