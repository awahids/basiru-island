import type { ItemId } from "../art/registry";
import { isDone, WORK_IDS, type JobId, type WorkId } from "./crew";
import { STEPS as ASH } from "./ash";
import { FOUR } from "./four";
import { NODE_IDS } from "./rule";
import type { Story } from "./story";
import { YEARS } from "./years";

/** The island's level. Points are counted from what has been done, so nothing has to be handed out, and islands from before have theirs at once. */
export const STEPS = [0, 30, 70, 120, 190, 280, 400, 550] as const;
export const TOP = STEPS.length;
type Part = { what: string; n: number; each: number };
const sum = (o: object): number => (Object.values(o) as number[]).reduce((n, v) => n + v, 0);
/** Each of the later stories counts for six steps, a little at a time. Past the last scene is all of them. */
const part = (at: string, all: readonly string[]): number => { const k = all.indexOf(at); return k < 0 ? 6 : Math.floor((6 * k) / (all.length - 1)); };
/** What counts, and how often it was done. */
export function points(s: Pick<Story, "people" | "tale" | "rule" | "ash" | "four" | "years" | "crew" | "seen" | "did" | "trade">): Part[] {
  return [
    { what: "Favours done", n: Object.values(s.people).reduce((n, p) => n + p.stage, 0), each: 10 },
    { what: "Steps of the story", n: s.tale.step + s.tale.lights.length + s.tale.chapter + part(s.rule.node ?? "", NODE_IDS) + part(s.ash.at, ASH) + part(s.four.at, FOUR) + part(s.years.at, YEARS), each: 10 },
    { what: "Public works finished", n: WORK_IDS.filter((w) => isDone(s.crew, w)).length, each: 25 },
    { what: "Fish caught and rice cut", n: s.tale.caught + s.tale.reaped, each: 1 },
    { what: "Kinds of fish known", n: s.seen.length, each: 5 },
    // Twenty times is enough: nobody becomes a master by beating the drum all day.
    { what: "Drum, koi, races, barns and congklak", n: Object.values(s.did).reduce((n, v) => n + Math.min(20, v), 0), each: 2 },
    { what: "Boats that brought goods", n: s.trade.sent, each: 8 },
    { what: "Hands' working days", n: sum(s.crew.skill), each: 0.5 },
  ];
}
export const total = (s: Parameters<typeof points>[0]): number => Math.floor(points(s).reduce((n, p) => n + p.n * p.each, 0));
export const levelFor = (n: number): number => STEPS.filter((x) => n >= x).length;

/** The level at which each thing opens. What is not listed is open from the start. */
export const JOBS_AT: Record<JobId, number> = { fisher: 1, farmer: 2, woodcutter: 3, mason: 4, builder: 5, planter: 5, hunter: 6, sailor: 7 };
const WORKS_AT: Record<WorkId, number> = { granary: 3, publicWell: 4, weir: 5, lodge: 5, market: 6, school: 7, lighthouse: 8 };
export const ITEMS_AT: Partial<Record<ItemId, number>> = { ...WORKS_AT, farmhouse: 2, rack: 2, beachHut: 2, torii: 2, lapak: 3, kura: 3, bridge: 3, koinobori: 3, warung: 4, well: 4, stall: 5, playground: 5, jukung: 5, musala: 6, watermill: 6, buffalo: 6, umaLengge: 7, shrine: 8 };
/** The level that is still needed for an item, or 0. What the story or a purchase has given is always open, and so is a work that was begun. */
export function needs(s: Pick<Story, "level" | "owned" | "crew">, item: ItemId): number {
  const at = ITEMS_AT[item] ?? 1;
  return at <= s.level || s.owned.includes(item) || (s.crew.works[item as WorkId] ?? 0) > 0 ? 0 : at;
}
