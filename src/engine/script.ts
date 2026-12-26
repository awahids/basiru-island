import { L } from "../lang";
import type { Page } from "./tale";

/** What every part of the story is written with. */
export const p = (from: Page["from"], en: string, id: string): Page => ({ from, text: L(en, id) });
/** A question with its answers: id, English, Indonesian. */
export const ask = (from: Page["from"], en: string, /** Null: `en` is finished text. */ id: string | null, ...choices: [string, string, string][]): Page => ({ from, text: id === null ? en : L(en, id), choices: choices.map(([key, e, i]) => ({ id: key, text: L(e, i) })) });
/** Answers that a scene has no line for. `npm run check` fails on them. */
export const gaps = new Set<string>();
/** One of several lines, by what was chosen. The first if nothing was. */
export const one = <T,>(pick: string | undefined, lines: Record<string, T>): T => {
  if (pick && !(pick in lines)) gaps.add(`${pick}: only ${Object.keys(lines).join(", ")}`);
  return lines[pick ?? ""] ?? Object.values(lines)[0];
};
