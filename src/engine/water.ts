import type { Season } from "../art/palette";
import { L } from "../lang";
import { isDone, type Site } from "./crew";
import type { Story } from "./story";

/** The weir in the river: what it holds back, and where it goes. Summers are dry; whoever lets it fill to the brim gets it all at once. */
export const GATES = ["keep", "rice", "wells", "open"] as const;
export type Gate = (typeof GATES)[number];
export type Water = {
  /** 0..100 behind the weir. */ level: number; to: Gate;
  /** Who has the crank: Mika wastes less on the fields, Jiro opens in time, by turns everybody is content. */
  key?: "mika" | "jiro" | "turns";
  /** Scenes that were told, and the summers' warning. */ told: string[];
};
export const freshWater = (): Water => ({ level: 30, to: "keep", told: [] });
/** Enough behind the weir for a day of this. */
export const DRAW: Record<Gate, number> = { keep: 0, rice: 12, wells: 6, open: 28 };
const COMES: Record<Season, number> = { spring: 13, summer: 2, autumn: 8, winter: 3 };
export const BRIM = 100;
export const GATE_NAMES: Record<Gate, string> = { keep: L("Hold it back", "Tahan"), rice: L("To the rice", "Ke sawah"), wells: L("To the wells", "Ke sumur"), open: L("Let it run", "Lepas ke laut") };
export const GATE_DOES: Record<Gate, string> = {
  keep: L("Nothing runs. The lake behind the weir grows, for summer.", "Tidak ada yang mengalir. Air di belakang bendungan bertambah, untuk musim panas."),
  rice: L("Farmers bring in half as much again, and the fields do not dry out in summer.", "Hasil petani naik setengahnya, dan sawah tidak kering di musim panas."),
  wells: L("Clean water for everybody: the ill get well sooner, and people are glad.", "Air bersih untuk semua: yang sakit lebih cepat sembuh, dan warga senang."),
  open: L("It runs into the sea. Good before heavy rain, when the lake is nearly full.", "Mengalir ke laut. Berguna sebelum hujan besar, saat bendungan hampir penuh."),
};
type Now = Pick<Story, "water" | "crew">;
export const dammed = (s: Now): boolean => isDone(s.crew, "weir");
const draw = (w: Water): number => (w.to === "rice" && w.key === "mika" ? 9 : DRAW[w.to]);
/** Is there enough for what the gate is set to? */
export const runs = (s: Now): boolean => dammed(s) && s.water.level >= draw(s.water);
/** What the fields bear, compared with a good day. `parched`: a year without rain. */
export function flow(s: Now, season: Season, parched: boolean): number {
  const wet = runs(s) && s.water.to === "rice";
  return season === "winter" ? 1 : parched ? (wet ? 1 : 0.35) : wet ? 1.5 : season === "summer" ? 0.65 : 1;
}
/** What a day of this weather brings. */
export const inflow = (season: Season, rain: boolean, parched: boolean): number => (parched ? 0 : COMES[season] + (rain ? 10 : 0));
/** One day at the weir. A flood takes a tenth of what lies in the store. */
export function tide(s: Story, site: Site, rain: boolean, parched: boolean): { s: Story; flood: boolean; wells: boolean } {
  if (!dammed(s)) return { s, flood: false, wells: false };
  const w = s.water, on = runs(s), wells = on && w.to === "wells", level = w.level - (on ? draw(w) : 0) + inflow(site.season, rain, parched);
  // Jiro smells the rain, and lets out what is too much.
  const flood = level >= BRIM && w.key !== "jiro";
  const water = { ...w, level: Math.max(0, flood ? 45 : Math.min(BRIM - 5, level)), told: flood && !w.told.includes("wet") ? [...w.told, "wet"] : w.told }, { crew } = s;
  return { s: { ...s, water, crew: flood ? { ...crew, food: crew.food * 0.9, wood: crew.wood * 0.9 } : crew }, flood, wells };
}
export const goodWater = (w: Water): boolean => !!w && Number.isFinite(w.level) && w.level >= 0 && w.level <= BRIM && GATES.includes(w.to) && (w.key === undefined || ["mika", "jiro", "turns"].includes(w.key)) && Array.isArray(w.told) && w.told.every((x) => typeof x === "string");
