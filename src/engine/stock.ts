import { FISH_IDS, type FishId } from "../art/fish";
import type { Story } from "./story";

/** Everything the island keeps, each thing in a box of its own. Wood, stone and food are shared; rice and fish are in the player's bag. */
export const SHARED = ["wood", "stone", "food"] as const;
export type Shared = (typeof SHARED)[number];
export type Good = Shared | "rice" | FishId;
export const GOODS: readonly Good[] = [...SHARED, "rice", ...FISH_IDS];
/** Where it came from: the hands, the player, or the market. */
export type Origin = 0 | 1 | 2;
export type Ledger = Record<Good, [hands: number, self: number, bought: number]>;
/** What ten of something cost. Always more than the best price they are sold for, so that nobody earns by carrying things back and forth. */
export const BUY: Record<Shared, number> = { wood: 40, stone: 55, food: 25 };

type Kept = Pick<Story, "crew" | "rice" | "fish">;
export const held = (s: Kept, g: Good): number => (g === "rice" ? s.rice : g === "wood" || g === "stone" || g === "food" ? s.crew[g] : s.fish[g]);
export const openLedger = (s: Kept): Ledger => { const worked = Object.values(s.crew.skill).some(Boolean); return Object.fromEntries(GOODS.map((g) => [g, worked && (SHARED as readonly Good[]).includes(g) ? [held(s, g), 0, 0] : [0, held(s, g), 0]])) as Ledger; };
/** Bring the boxes in line with what is there now. More is written down under `origin`; whatever is used is taken from all three alike. */
export function settle(s: Story, origin: Origin): Story {
  let from = s.from;
  for (const g of GOODS) {
    const parts = from[g], sum = parts[0] + parts[1] + parts[2], now = held(s, g), more = now - sum;
    if (Math.abs(more) < 1e-6) continue;
    from = { ...from, [g]: more > 0 ? parts.map((v, i) => (i === origin ? v + more : v)) : parts.map((v) => (sum ? (v * now) / sum : 0)) };
  }
  return from === s.from ? s : { ...s, from };
}
/** Whole numbers for the screen that add up to what the box shows. */
export function origins(s: Story, g: Good): [number, number, number] {
  const all = Math.floor(held(s, g) + 1e-6), [, b, c] = s.from[g], self = Math.min(all, Math.round(b)), bought = Math.min(all - self, Math.round(c));
  return [all - self - bought, self, bought];
}
export const goodLedger = (l: Ledger): boolean => !!l && GOODS.every((g) => Array.isArray(l[g]) && l[g].length === 3 && l[g].every((v) => Number.isFinite(v) && v >= 0));
