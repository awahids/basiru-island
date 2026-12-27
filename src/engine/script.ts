import type { Season } from "../art/palette";
import { L } from "../lang";
import type { Page } from "./tale";

/** What every part of the story is written with. */
export const p = (from: Page["from"], en: string, id: string): Page => ({ from, text: L(en, id) });
/** A question with its answers: id, English, Indonesian. */
export const ask = (from: Page["from"], en: string, /** Null: `en` is finished text. */ id: string | null, ...choices: [string, string, string][]): Page => ({ from, text: id === null ? en : L(en, id), choices: choices.map(([key, e, i]) => ({ id: key, text: L(e, i) })) });
const LATER: Record<Season, string> = {
  spring: L("Next part: spring. Wait on the home island", "Babak berikutnya: musim semi. Tunggu di pulau asal"), summer: L("Next part: summer. Wait on the home island", "Babak berikutnya: musim panas. Tunggu di pulau asal"),
  autumn: L("Next part: autumn. Wait on the home island", "Babak berikutnya: musim gugur. Tunggu di pulau asal"), winter: L("Next part: winter. Wait on the home island", "Babak berikutnya: musim dingin. Tunggu di pulau asal"),
};
/** What to tell the player while the story only waits: for a season, or for an hour of the day. */
export const later = (season: Season | undefined, from: number): string => (season ? LATER[season] : from >= 18 ? L("Wait on the home island until evening", "Tunggu di pulau asal sampai malam") : from >= 14 ? L("Wait on the home island until late afternoon", "Tunggu di pulau asal sampai sore") : from >= 6 ? L("Wait on the home island until morning", "Tunggu di pulau asal sampai pagi") : L("Wait on the home island. Something is about to happen", "Tunggu di pulau asal. Sebentar lagi ada kejadian"));
/** Answers that a scene has no line for. `npm run check` fails on them. */
export const gaps = new Set<string>();
/** One of several lines, by what was chosen. The first if nothing was. */
export const one = <T,>(pick: string | undefined, lines: Record<string, T>): T => {
  if (pick && !(pick in lines)) gaps.add(`${pick}: only ${Object.keys(lines).join(", ")}`);
  return lines[pick ?? ""] ?? Object.values(lines)[0];
};
