import type { ItemId } from "../art/registry";

/** One whole day of the clock, in seconds, and the hours that pass twice as fast because everybody is asleep. */
export const DAY_SECONDS = 480;
const NIGHT = { from: 20.5, to: 4.5 };
export const asleep = (hour: number): boolean => hour >= NIGHT.from || hour < NIGHT.to;
export const pace = (hour: number): number => (asleep(hour) ? 2 : 1);

/** What somebody does at this hour. "post": wherever they always stand. */
export type Duty = "home" | "work" | "eat" | "shop" | "pray" | "play" | "learn" | "recess" | "post";
export type Kind = "hand" | "resident" | "kid";
const LUNCH = { from: 11.75, half: 12.75, to: 13.75 }, DUSK = 16.5, MAGHRIB = { from: 18, to: 18.8 };
/** `k` tells people apart, so that they do not all stand in one queue. */
/** In the month of fasting grown-ups rest at noon instead of eating, everybody eats together at dusk, and the prayers after that are long. */
export function duty(kind: Kind, hour: number, k: number, fast = false): Duty {
  const inside = (from: number, to: number) => hour >= from && hour < to;
  if (fast && inside(MAGHRIB.from, MAGHRIB.to)) return "eat";
  if (inside(MAGHRIB.from, MAGHRIB.to) || (fast && inside(MAGHRIB.to, 20))) return "pray";
  if (kind === "kid") {
    if (inside(LUNCH.from, LUNCH.half)) return "eat";
    return inside(6.25, 9.25) || inside(9.85, LUNCH.from) ? "learn" : inside(9.25, 9.85) ? "recess" : inside(LUNCH.half, MAGHRIB.from) ? "play" : "home";
  }
  const rest = kind === "hand" ? "home" : "post";
  if (inside(LUNCH.from, LUNCH.half)) return k % 2 ? (fast ? rest : "eat") : "pray";
  if (inside(LUNCH.half, LUNCH.to)) return k % 2 ? "shop" : fast ? rest : "eat";
  if (inside(DUSK, MAGHRIB.from)) return k % 3 ? "play" : "shop";
  if (kind === "resident") return "post";
  return inside(6, DUSK) ? "work" : "home";
}
/** Where that is, best place first. A public work counts only once it is finished. */
export const PLACE: Partial<Record<Duty, readonly ItemId[]>> = {
  eat: ["warung", "stall"], shop: ["market", "lapak"], pray: ["musala"], play: ["playground", "bench"], recess: ["school", "musala"], learn: ["school", "musala"], home: ["lodge", "farmhouse"],
};

/** Keepers stand by their building. Where that is once the player has moved or turned it: `at` is the post beside the building as it stood at first. */
export type Stand = { a: number; b: number; facing: number };
export function postBy(at: { a: number; b: number }, first: Stand, now: Stand): { a: number; b: number } {
  const da = at.a - first.a, db = at.b - first.b, turned = (first.facing + now.facing) % 2;
  return { a: now.a + (turned ? db : da), b: now.b + (turned ? da : db) };
}

/** A working day of the shared store is a minute long. It only runs in working hours, and faster there, so that a whole day of the clock brings in as much as before.
 *  With the clock standing still it runs at its own pace by day, and not at all by night. */
export function shiftRate(hour: number, passing: boolean): number {
  if (duty("hand", hour, 0) !== "work") return passing || hour < 6 || hour >= DUSK ? 0 : 1;
  return passing ? BUSY : 1;
}
const BUSY = (() => {
  let all = 0, busy = 0;
  for (let h = 0; h < 24; h += 0.05) { all += 1 / pace(h); if (duty("hand", h, 0) === "work") busy += 1 / pace(h); }
  return all / busy;
})();
