import type { Site } from "./crew";
import { METERS } from "./rule";
import type { Story } from "./story";

/** What the island is called. It is the place that grows, not the player: works built together, people helped, and how everyone is doing. */
export const RANKS = [
  { name: "Hamlet" },
  { name: "Village", works: 2, favours: 8, welfare: 45 },
  { name: "Harbour town", works: 5, favours: 24, welfare: 55 },
] as const;
export type Rank = 0 | 1 | 2;
export type Goal = { what: "works" | "favours" | "welfare"; have: number; need: number };

/** What is still asked for the next rank. Null at the top. A rank once reached is never lost. */
export function goals(s: Pick<Story, "people" | "rule" | "crew">, site: Site): Goal[] | null {
  const next = RANKS[s.crew.rank + 1];
  if (!next || !("works" in next)) return null;
  const favours = Object.values(s.people).reduce((n, p) => n + p.stage, 0), welfare = Math.round(METERS.reduce((n, m) => n + s.rule[m], 0) / METERS.length);
  return [{ what: "works", have: site.up.length, need: next.works }, { what: "favours", have: favours, need: next.favours }, { what: "welfare", have: welfare, need: next.welfare }];
}
export const mayGrow = (g: Goal[] | null): boolean => !!g && g.every((q) => q.have >= q.need);
