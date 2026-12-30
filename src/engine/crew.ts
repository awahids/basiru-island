import type { Season } from "../art/palette";
import type { ItemId } from "../art/registry";
import { t } from "../lang";
import { JOBS_AT, TOP } from "./level";

/** Hired hands. Each works in the open, eats from the shared store and is paid at the end of the day, or rests. */
export const JOBS = {
  fisher: { name: "Fisher", does: "{n} food a day" },
  farmer: { name: "Farmer", does: "{n} food a day this season, most in autumn" },
  woodcutter: { name: "Woodcutter", does: "{n} wood a day; tires the forest" },
  mason: { name: "Stone gatherer", does: "{n} stone a day" },
  planter: { name: "Tree planter", does: "Gives the forest {n} points back a day" },
  hunter: { name: "Hunter", does: "{n} food a day; rabbits and deer grow fewer" },
  builder: { name: "Builder", does: "{n} steps a day on a public work" },
  sailor: { name: "Sailor", does: "Takes goods from the harbour to one island at a time. The freight is the wage" },
} as const;
export type JobId = keyof typeof JOBS;
export const JOB_IDS = Object.keys(JOBS) as JobId[];

/** Public works. The player chooses the place; hands and neighbours raise them from wood and stone, step by step. */
export const WORKS = {
  granary: { wood: 20, stone: 10, steps: 12, gain: "The store holds 150 of each, not 40" },
  weir: { wood: 28, stone: 24, steps: 18, gain: "Holds water back for the summer. The council says where it goes" },
  lodge: { wood: 30, stone: 10, steps: 16, gain: "Room for eight hands" },
  publicWell: { wood: 6, stone: 20, steps: 10, gain: "Farmers bring in half as much again" },
  market: { wood: 32, stone: 16, steps: 16, gain: "The store sells for half as much again" },
  school: { wood: 40, stone: 32, steps: 24, gain: "Everyone gets a quarter more done" },
  lighthouse: { wood: 28, stone: 56, steps: 28, gain: "Fishers bring in half as much again, and your boat sails faster" },
} as const;
export type WorkId = keyof typeof WORKS;
export const WORK_IDS = Object.keys(WORKS) as WorkId[];
export const isWork = (item: string): item is WorkId => item in WORKS;

/** Every job has its tool, made from the shared store. A hand without one rests. */
export const TOOLS: Record<JobId, { name: string; wood: number; stone: number }> = {
  fisher: { name: "Rod", wood: 2, stone: 0 }, farmer: { name: "Hoe", wood: 2, stone: 1 }, woodcutter: { name: "Axe", wood: 2, stone: 2 }, mason: { name: "Pickaxe", wood: 2, stone: 2 },
  planter: { name: "Shovel", wood: 2, stone: 1 }, hunter: { name: "Spear", wood: 3, stone: 1 }, builder: { name: "Hammer", wood: 1, stone: 2 }, sailor: { name: "Cargo boat", wood: 10, stone: 0 },
};
/** Working days before a tool needs mending, and what that takes, once in wood and once in stone. */
export const LASTS = 25, MEND = 1;
/** The player's own axe and pickaxe: none, stone, iron. Better ones need fewer blows. */
export const KIT = { axe: { name: "Axe", wood: 2, stone: 2 }, pick: { name: "Pickaxe", wood: 2, stone: 2 } } as const;
export type KitId = keyof typeof KIT;
export const IRON = 60, BLOWS = [0, 6, 3], YIELD = 3;

/** What it takes to build a thing, in wood and stone from the shared store. What is not listed is free: seedlings, flowers and paths. */
const COSTS: Partial<Record<ItemId, readonly [wood: number, stone: number]>> = {
  farmhouse: [12, 4], kura: [10, 6], watermill: [14, 8], shrine: [20, 10], torii: [6, 0], musala: [18, 12], warung: [10, 2], lapak: [4, 0], playground: [6, 2], stall: [8, 1], beachHut: [8, 0], umaLengge: [12, 2], berugak: [8, 2], gapura: [6, 14],
  bridge: [8, 2], jukung: [8, 0], bench: [2, 0], rack: [6, 0], fence: [1, 0], banner: [1, 0], well: [2, 6], fox: [0, 2], koinobori: [2, 0], stoneLantern: [0, 2], paperLantern: [1, 0], rocks: [0, YIELD],
};
export const costOf = (item: ItemId): readonly [number, number] => COSTS[item] ?? [0, 0];

/** Trees that are felled for timber. They come back by themselves: a stump, a sapling, a tree. */
export const isTimber = (item: string): boolean => item === "cedar" || item === "pine";
export const SPROUT = 3, GROWN = 8;
export type Guise = "stump" | "sapling" | "rubble";
/** What stands where something was cut, or null once it is whole again. */
export function guiseOf(c: Pick<Crew, "cut" | "day">, id: number, item: string): Guise | null {
  const age = c.day - (c.cut[id] ?? -99);
  return age >= GROWN ? null : !isTimber(item) ? "rubble" : age < SPROUT ? "stump" : "sapling";
}

export const WAGE = 2, FEE = 15, FEAST = 10, FEAST_STEPS = 5, DAY = 60;
/** Days that count while nobody watches. */
export const AWAY = 5;

export type Crew = {
  hands: Record<JobId, number>;
  food: number; wood: number; stone: number;
  /** Days worked in each job, by all who ever did it. The island learns, so the skill stays when someone leaves. */
  skill: Record<JobId, number>;
  /** 0 hamlet, 1 village, 2 harbour town. */
  rank: 0 | 1 | 2;
  /** 0..100. Cutting takes, planting and time give back. */
  forest: number;
  /** 0..100. Rabbits and deer: hunting takes, time and a healthy forest give back. */
  game: number;
  /** Nobody hunts while there is less than this. The island may decide on more. */
  hold: number;
  /** Steps done on each work. */
  works: Partial<Record<WorkId, number>>;
  /** Neighbours came to help today already. */
  helped: boolean;
  /** When the last day ended, in ms. */
  at: number;
  /** Tools on the rack for each job, those in use included, and days worked since one was last mended. */
  tools: Record<JobId, number>; wear: Record<JobId, number>;
  /** The player's own. */
  kit: Record<KitId, 0 | 1 | 2>;
  /** Working days since the beginning, and the day on which a tree was felled or a rock broken, by the id of the object. Planters make a stump older, so that day can lie before the first. */
  day: number; cut: Record<number, number>;
};
/** Below this the animals are hard to find, and below SPARE nobody hunts at all. */
export const SHY = 40, SPARE = 15;
const none = (): Record<JobId, number> => ({ fisher: 0, farmer: 0, woodcutter: 0, mason: 0, planter: 0, hunter: 0, builder: 0, sailor: 0 });
export const freshCrew = (): Crew => ({ hands: none(), skill: none(), rank: 0, food: 12, wood: 6, stone: 4, forest: 80, game: 80, hold: SPARE, works: {}, helped: false, at: 0, tools: none(), wear: none(), kit: { axe: 0, pick: 0 }, day: 0, cut: {} });

/** What stands on the island: finished works, and the one being built. */
export type Site = { up: WorkId[]; open: WorkId | null; season: Season; /** Beds in the houses for hands. */ rooms: number; /** No limit on hands, and each brings a tool. */ free?: boolean; /** Which jobs are open. */ level?: number; /** Deep winter: the sea is rough, and the animals hide. */ hard?: boolean; /** What this year does to each job: see fate.ts. */ luck?: Partial<Record<JobId, number>>; /** What the fields bear, compared with a good day: see water.ts. */ flow?: number };

/** Days of work after which a job is done well, and very well. */
export const SKILL_DAYS = [25, 80];
export const skillOf = (days: number): 1 | 2 | 3 => (days >= SKILL_DAYS[1] ? 3 : days >= SKILL_DAYS[0] ? 2 : 1);
/** What one hand gets done in a day: skill, season, forest and buildings together. */
export function rateOf(job: JobId, c: Crew, s: Site): number {
  const skill = skillOf(c.skill[job]), more = (s.luck?.[job] ?? 1) * (s.up.includes("school") ? 1.25 : 1) * [1, 1.25, 1.5][skill - 1];
  if (job === "builder") return 1 + skill;
  if (job === "fisher") return (s.up.includes("lighthouse") ? 6 : 4) * (s.hard ? 0.4 : 1) * more;
  if (job === "farmer") return { spring: 5, summer: 5, autumn: 8, winter: 2 }[s.season] * (s.up.includes("publicWell") ? 1.5 : 1) * (s.flow ?? 1) * more;
  if (job === "hunter") return (c.game < SHY ? 3 : 6) * (s.hard ? 0.5 : 1) * more;
  if (job === "woodcutter") return (c.forest < 35 ? 1.5 : 3) * more;
  return (job === "mason" ? 2 : 4) * more;
}
export const isDone = (c: Crew, w: WorkId): boolean => (c.works[w] ?? 0) >= WORKS[w].steps;
/** 0 staked out, 1 half up, 2 finished. */
export const stageOf = (c: Crew, w: WorkId): number => (isDone(c, w) ? 2 : (c.works[w] ?? 0) * 2 >= WORKS[w].steps ? 1 : 0);
/** How many hands live in a house, by its size. The villagers' own houses do not count; one old house by the musala stands empty from the start. */
export const ROOMS: Partial<Record<ItemId, number>> = { beachHut: 2, farmhouse: 4, /** The nurses live upstairs. */ clinic: 4, lodge: 8 };
export const FIRST_HOUSE = 33;
/** More than this do not find work, however many houses there are: as a hamlet, a village, a harbour town. */
export const MOST = [8, 16, 24] as const;
/** Of one job, on an account without limits: how many there can be, and how many of them are drawn. */
export const CROWD = 999, SEEN = 24;
/** What the purse of such an account always holds. */
export const RICH = 999_999;
export const beds = (s: Site, c: Crew): number => (s.free ? Infinity : Math.min(s.rooms, MOST[c.rank]));
export const mayHire = (j: JobId, c: Crew, coins: number, s: Site): boolean => headcount(c) < beds(s, c) && coins >= FEE && c.hands[j] < CROWD && (!!s.free || (s.level ?? TOP) >= JOBS_AT[j]) && (!!s.free || c.tools[j] > c.hands[j]);
export const room = (s: Site): number => (s.up.includes("granary") ? 150 : 40);
export const headcount = (c: Crew): number => JOB_IDS.reduce((n, j) => n + c.hands[j], 0);

/** Up to `n` steps of building, as far as wood and stone reach. */
export function build(c: Crew, open: WorkId | null, n: number): { crew: Crew; steps: number } {
  if (!open) return { crew: c, steps: 0 };
  const w = WORKS[open], done = c.works[open] ?? 0, wood = w.wood / w.steps, stone = w.stone / w.steps;
  const steps = Math.max(0, Math.min(n, w.steps - done, Math.floor(c.wood / wood + 1e-6), Math.floor(c.stone / stone + 1e-6)));
  return { crew: { ...c, wood: Math.max(0, c.wood - steps * wood), stone: Math.max(0, c.stone - steps * stone), works: { ...c.works, [open]: done + steps } }, steps };
}

const KINDS = { food: "Food", wood: "Wood", stone: "Stone" } as const;
/** Is there anything for this job to do now? Otherwise its hands rest, and are not paid. */
export function idle(j: JobId, c: Crew, s: Site): Note | "none" | null {
  const cap = room(s), full = (what: "food" | "wood" | "stone") => c[what] >= cap - 0.5;
  if (j === "sailor") return null;
  if (j === "hunter" && c.game < c.hold) return "scarce";
  if (j === "woodcutter" && c.forest < 10) return "bare";
  if (full("food") && (j === "fisher" || j === "farmer" || j === "hunter") || (j === "woodcutter" && full("wood")) || (j === "mason" && full("stone"))) return "full";
  if ((j === "planter" && c.forest >= 100) || (j === "builder" && build(c, s.open, 1).steps < 1)) return "none";
  return c.food < 1 && !["fisher", "farmer", "hunter"].includes(j) ? "hungry" : null;
}
export type Note = "tools" | "hungry" | "unpaid" | "bare" | "scarce" | "full" | "done";
/** Says what there is no more room for. */
export const brimText = (c: Crew, s: Site, what: readonly (keyof typeof KINDS)[] = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter((g) => c[g] >= room(s) - 0.5)): string => t("No more room in the store for: {what}", { what: what.map((g) => t(KINDS[g]).toLowerCase()).join(", ") }) + (what.includes("food") ? `. ${t("What is left over goes to the families")}` : "");
/** One working day. Whoever has nothing to do, nothing to eat or no pay rests, and costs nothing. */
export function workday(c: Crew, coins: number, s: Site): { crew: Crew; coins: number; notes: Note[] } {
  let crew: Crew = { ...c, skill: { ...c.skill }, tools: { ...c.tools }, wear: { ...c.wear }, cut: Object.fromEntries(Object.entries(c.cut).filter(([, d]) => c.day + 1 - d < GROWN)), day: c.day + 1, helped: false }, purse = coins;
  const cap = room(s), notes = new Set<Note>();
  /** Pay and feed one hand. Those who bring food eat what they bring. */
  const start = (feeds: boolean): boolean => {
    if (purse < WAGE) { notes.add("unpaid"); return false; }
    if (!feeds && crew.food < 1) { notes.add("hungry"); return false; }
    purse -= WAGE; crew.food -= 1;
    return true;
  };
  const each = (job: JobId, work: () => void) => { for (let i = 0; i < c.hands[job]; i++) {
    if (i >= c.tools[job]) { notes.add("tools"); break; }
    const why = idle(job, crew, s);
    if (why) { if (why !== "none") notes.add(why); continue; }
    if (!start(job === "fisher" || job === "farmer" || job === "hunter")) continue;
    work(); crew.skill[job]++;
    if (++crew.wear[job] < LASTS) continue;
    // Mended from the store as soon as there is wood and stone; after as long again without, the tool is gone.
    if (crew.wood >= MEND && crew.stone >= MEND) { crew.wear[job] = 0; crew.wood -= MEND; crew.stone -= MEND; } else if (crew.wear[job] >= LASTS * 2) { crew.wear[job] = 0; crew.tools[job]--; }
  } };
  const bring = (what: "food" | "wood" | "stone", job: JobId) => { crew[what] = Math.min(cap, crew[what] + rateOf(job, crew, s)); };
  each("fisher", () => bring("food", "fisher"));
  each("farmer", () => bring("food", "farmer"));
  each("hunter", () => { bring("food", "hunter"); crew.game -= 2; });
  each("woodcutter", () => { bring("wood", "woodcutter"); crew.forest -= 2; });
  each("mason", () => bring("stone", "mason"));
  each("planter", () => { crew.forest = Math.min(100, crew.forest + rateOf("planter", crew, s)); });
  each("builder", () => { crew = build(crew, s.open, rateOf("builder", crew, s)).crew; });
  crew.food = Math.max(0, crew.food);
  crew.forest = Math.min(100, crew.forest + 1);
  crew.game = Math.max(0, Math.min(100, crew.game + 0.8 + crew.forest / 80));
  if (s.open && isDone(crew, s.open)) notes.add("done");
  return { crew, coins: purse, notes: [...notes] };
}
/** What ten of something fetch. */
export const priceOf = (what: "food" | "wood" | "stone", s: Site): number => Math.floor({ food: 12, wood: 22, stone: 30 }[what] * (s.up.includes("market") ? 1.5 : 1));

const amount = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e6;
export const goodCrew = (c: Crew): boolean => !!c && JOB_IDS.every((j) => Number.isInteger(c.hands[j]) && c.hands[j] >= 0 && c.hands[j] <= CROWD && amount(c.skill[j]) && amount(c.tools[j]) && amount(c.wear[j])) && [0, 1, 2].includes(c.kit.axe) && [0, 1, 2].includes(c.kit.pick) && amount(c.day) && Object.values(c.cut).every(Number.isFinite) && [0, 1, 2].includes(c.rank) && [c.food, c.wood, c.stone, c.forest, c.game, c.hold].every(amount) && c.forest <= 100 && c.game <= 100 && Object.entries(c.works).every(([w, n]) => isWork(w) && amount(n)) && typeof c.helped === "boolean" && Number.isFinite(c.at);
