import type { Season } from "../art/palette";

/** Hired hands. Each works in the open, eats from the shared store and is paid at the end of the day, or rests. */
export const JOBS = {
  fisher: { name: "Fisher", does: "{n} food a day" },
  farmer: { name: "Farmer", does: "{n} food a day this season, most in autumn" },
  woodcutter: { name: "Woodcutter", does: "{n} wood a day; tires the forest" },
  mason: { name: "Stone gatherer", does: "{n} stone a day" },
  planter: { name: "Tree planter", does: "Gives the forest {n} points back a day" },
  hunter: { name: "Hunter", does: "{n} food a day; rabbits and deer grow fewer" },
  builder: { name: "Builder", does: "{n} steps a day on a public work" },
} as const;
export type JobId = keyof typeof JOBS;
export const JOB_IDS = Object.keys(JOBS) as JobId[];

/** Public works. The player chooses the place; hands and neighbours raise them from wood and stone, step by step. */
export const WORKS = {
  granary: { wood: 20, stone: 10, steps: 12, gain: "The store holds 150 of each, not 40" },
  lodge: { wood: 30, stone: 10, steps: 16, gain: "Beds for four more hands" },
  publicWell: { wood: 6, stone: 20, steps: 10, gain: "Farmers bring in half as much again" },
  market: { wood: 32, stone: 16, steps: 16, gain: "The store sells for half as much again" },
  school: { wood: 40, stone: 32, steps: 24, gain: "Everyone gets a quarter more done" },
  lighthouse: { wood: 28, stone: 56, steps: 28, gain: "Fishers bring in half as much again, and your boat sails faster" },
} as const;
export type WorkId = keyof typeof WORKS;
export const WORK_IDS = Object.keys(WORKS) as WorkId[];
export const isWork = (item: string): item is WorkId => item in WORKS;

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
};
/** Below this the animals are hard to find, and below SPARE nobody hunts at all. */
export const SHY = 40, SPARE = 15;
const none = (): Record<JobId, number> => ({ fisher: 0, farmer: 0, woodcutter: 0, mason: 0, planter: 0, hunter: 0, builder: 0 });
export const freshCrew = (): Crew => ({ hands: none(), skill: none(), rank: 0, food: 12, wood: 0, stone: 0, forest: 80, game: 80, hold: SPARE, works: {}, helped: false, at: 0 });

/** What stands on the island: finished works, and the one being built. */
export type Site = { up: WorkId[]; open: WorkId | null; season: Season };

/** Days of work after which a job is done well, and very well. */
export const SKILL_DAYS = [25, 80];
export const skillOf = (days: number): 1 | 2 | 3 => (days >= SKILL_DAYS[1] ? 3 : days >= SKILL_DAYS[0] ? 2 : 1);
/** What one hand gets done in a day: skill, season, forest and buildings together. */
export function rateOf(job: JobId, c: Crew, s: Site): number {
  const skill = skillOf(c.skill[job]), more = (s.up.includes("school") ? 1.25 : 1) * [1, 1.25, 1.5][skill - 1];
  if (job === "builder") return 1 + skill;
  if (job === "fisher") return (s.up.includes("lighthouse") ? 6 : 4) * more;
  if (job === "farmer") return { spring: 5, summer: 5, autumn: 8, winter: 2 }[s.season] * (s.up.includes("publicWell") ? 1.5 : 1) * more;
  if (job === "hunter") return (c.game < SHY ? 3 : 6) * more;
  if (job === "woodcutter") return (c.forest < 35 ? 1.5 : 3) * more;
  return (job === "mason" ? 2 : 4) * more;
}
export const isDone = (c: Crew, w: WorkId): boolean => (c.works[w] ?? 0) >= WORKS[w].steps;
/** 0 staked out, 1 half up, 2 finished. */
export const stageOf = (c: Crew, w: WorkId): number => (isDone(c, w) ? 2 : (c.works[w] ?? 0) * 2 >= WORKS[w].steps ? 1 : 0);
export const beds = (s: Site, c: Crew): number => 4 + (s.up.includes("lodge") ? 4 : 0) + c.rank * 4;
export const room = (s: Site): number => (s.up.includes("granary") ? 150 : 40);
export const headcount = (c: Crew): number => JOB_IDS.reduce((n, j) => n + c.hands[j], 0);

/** Up to `n` steps of building, as far as wood and stone reach. */
export function build(c: Crew, open: WorkId | null, n: number): { crew: Crew; steps: number } {
  if (!open) return { crew: c, steps: 0 };
  const w = WORKS[open], done = c.works[open] ?? 0, wood = w.wood / w.steps, stone = w.stone / w.steps;
  const steps = Math.max(0, Math.min(n, w.steps - done, Math.floor(c.wood / wood + 1e-6), Math.floor(c.stone / stone + 1e-6)));
  return { crew: { ...c, wood: Math.max(0, c.wood - steps * wood), stone: Math.max(0, c.stone - steps * stone), works: { ...c.works, [open]: done + steps } }, steps };
}

export type Note = "hungry" | "unpaid" | "bare" | "scarce" | "full" | "done";
/** One working day. Whoever has nothing to do, nothing to eat or no pay rests, and costs nothing. */
export function workday(c: Crew, coins: number, s: Site): { crew: Crew; coins: number; notes: Note[] } {
  let crew = { ...c, skill: { ...c.skill }, helped: false }, purse = coins;
  const cap = room(s), notes = new Set<Note>();
  /** Pay and feed one hand. Those who bring food eat what they bring. */
  const start = (feeds: boolean): boolean => {
    if (purse < WAGE) { notes.add("unpaid"); return false; }
    if (!feeds && crew.food < 1) { notes.add("hungry"); return false; }
    purse -= WAGE; crew.food -= 1;
    return true;
  };
  const each = (job: JobId, can: () => boolean, work: () => void) => { for (let i = 0; i < c.hands[job]; i++) if (can() && start(job === "fisher" || job === "farmer" || job === "hunter")) { work(); crew.skill[job]++; } };
  const fits = (what: "food" | "wood" | "stone") => () => crew[what] < cap - 0.5 || (notes.add("full"), false);
  const bring = (what: "food" | "wood" | "stone", job: JobId) => { crew[what] = Math.min(cap, crew[what] + rateOf(job, crew, s)); };
  each("fisher", fits("food"), () => bring("food", "fisher"));
  each("farmer", fits("food"), () => bring("food", "farmer"));
  each("hunter", () => (crew.game < crew.hold ? (notes.add("scarce"), false) : fits("food")()), () => { bring("food", "hunter"); crew.game -= 2; });
  each("woodcutter", () => (crew.forest < 10 ? (notes.add("bare"), false) : fits("wood")()), () => { bring("wood", "woodcutter"); crew.forest -= 2; });
  each("mason", fits("stone"), () => bring("stone", "mason"));
  each("planter", () => crew.forest < 100, () => { crew.forest = Math.min(100, crew.forest + rateOf("planter", crew, s)); });
  each("builder", () => build(crew, s.open, 1).steps > 0, () => { crew = build(crew, s.open, rateOf("builder", crew, s)).crew; });
  crew.food = Math.max(0, crew.food);
  crew.forest = Math.min(100, crew.forest + 1);
  crew.game = Math.max(0, Math.min(100, crew.game + 0.8 + crew.forest / 80));
  if (s.open && isDone(crew, s.open)) notes.add("done");
  return { crew, coins: purse, notes: [...notes] };
}
/** What ten of something fetch. */
export const priceOf = (what: "food" | "wood" | "stone", s: Site): number => Math.floor({ food: 12, wood: 22, stone: 30 }[what] * (s.up.includes("market") ? 1.5 : 1));

const amount = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e6;
export const goodCrew = (c: Crew): boolean => !!c && JOB_IDS.every((j) => Number.isInteger(c.hands[j]) && c.hands[j] >= 0 && c.hands[j] < 20 && amount(c.skill[j])) && [0, 1, 2].includes(c.rank) && [c.food, c.wood, c.stone, c.forest, c.game, c.hold].every(amount) && c.forest <= 100 && c.game <= 100 && Object.entries(c.works).every(([w, n]) => isWork(w) && amount(n)) && typeof c.helped === "boolean" && Number.isFinite(c.at);
