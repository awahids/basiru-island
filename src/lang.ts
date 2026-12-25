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
/** The text in the chosen language, with `{name}` filled in. */
export function t(en: string, vars: Record<string, string | number> = {}): string {
  if (lang === "id" && en && !done.has(en)) { if (!(en in ID)) missing.add(en); }
  const s = ((lang === "id" && ID[en]) || en).replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
  if (lang === "id") done.add(s);
  return s;
}
