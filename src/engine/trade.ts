import { skillOf } from "./crew";
import { sworn } from "./bonds";
import { ashOn, gloom } from "./ash";
import { JOBS_AT } from "./level";
import { BUY, SHARED, type Shared } from "./stock";
import type { Story } from "./story";
import type { Sky } from "./weather";

/** Goods for the other islands. A sailor takes one boat to one island and has to be back before the next trip; the island pays, and the sailor brings the money home. */
export const ISLES = [1, 2, 3, 4] as const;
export type Isle = (typeof ISLES)[number];
/** Length of the way over the sea from the goods harbour, in ground units, as measured in the game (`Engine.lane`). */
const WAY: Record<Isle, number> = { 1: 610, 2: 940, 3: 1300, 4: 1690 };
export const CARGO = [10, 20, 30] as const, LOADING = 10;
/** An hour of the island's day, in seconds. */
export const HOUR = 20;
/** What an island can keep of each, and what it uses up in a minute. */
export const HOLDS = 60;
const USES: Record<Isle, Record<Shared, number>> = {
  1: { wood: 1.5, stone: 0.5, food: 2 }, 2: { wood: 0.5, stone: 0.25, food: 0.5 },
  3: { wood: 1, stone: 1, food: 1.5 }, 4: { wood: 2, stone: 2, food: 1 },
};
/** Below this an island is nearly out of something. */
export const LOW = 10;

type Stock = Record<Isle, Record<Shared, number>>;
/** `at` in ms, the ways out and back in seconds. Everything else follows from the clock, so boats also sail while the page is closed. */
type Trip = { to: Isle; good: Shared; n: number; pay: number; at: number; out: number; back: number; /** Its place at the pier. */ berth: number; /** The goods are ashore. */ there: boolean };
export type Trade = { trips: Trip[]; stock: Stock; /** When `stock` was right. */ at: number; sent: number };
const isles = <T,>(make: (i: Isle) => T) => Object.fromEntries(ISLES.map((i) => [i, make(i)])) as Record<Isle, T>;
export const freshTrade = (): Trade => ({ trips: [], stock: isles(() => ({ wood: 25, stone: 25, food: 25 })), at: 0, sent: 0 });

/** Heavy boats are slow, wind helps, rain and snow do not. Practised sailors and a lighthouse make it quicker. */
export function sailing(to: Isle, n: number, sky: Sky, days: number, light: boolean, /** Isamu's lamps show the way. */ guided = false): { out: number; back: number } {
  const pace = { clear: 1, rain: 0.85, snow: 0.8, windy: 1.2 }[sky] * [1, 1.1, 1.2][skillOf(days) - 1] * (light ? 1.25 : 1) * (guided ? 1.2 : 1);
  return { out: Math.round(WAY[to] / ((20 - n * 0.2) * pace)), back: Math.round(WAY[to] / (20 * pace)) };
}
/** Rope, rowers' meals and harbour dues: more for a far island and a full boat. Paid when the boat leaves. */
export const freight = (to: Isle, n: number, /** Goro sees to it. */ half = false): number => Math.round((4 + WAY[to] / 150 + n / 5) * (half ? 0.5 : 1));
/** The other islands pay what the market here asks. So carrying bought goods only costs the freight, and the hands' own work earns. */
export const payFor = (good: Shared, n: number): number => (BUY[good] * n) / 10;

const used = (t: Trade, now: number): Stock => { const m = t.at ? Math.max(0, now - t.at) / 60000 : 0; return isles((i) => Object.fromEntries(SHARED.map((g) => [g, Math.max(0, t.stock[i][g] - USES[i][g] * m)])) as Record<Shared, number>); };
export const stockNow = used;
const shore = (t: Trip) => t.at + (LOADING + t.out + LOADING) * 1000, home = (t: Trip) => shore(t) + t.back * 1000;
export type Leg = "load" | "out" | "unload" | "back";
/** Where a trip is: the part of it, how far along that is, and the seconds until the boat is home. */
export function whereIs(t: Trip, now: number): { leg: Leg; part: number; left: number; home: number } {
  let s = Math.max(0, (now - t.at) / 1000);
  const all = Math.max(0, (home(t) - now) / 1000);
  for (const [leg, long] of [["load", LOADING], ["out", t.out], ["unload", LOADING], ["back", t.back]] as const) { if (s < long) return { leg, part: s / long, left: long - s, home: all }; s -= long; }
  return { leg: "back", part: 1, left: 0, home: 0 };
}
type News = { trip: Trip; what: "there" | "home"; /** The island was nearly out of it. */ low?: boolean };
/** Everything that has happened by now, in the order in which it did. */
export function advance(from: Trade, now: number): { trade: Trade; coins: number; news: News[] } {
  let trade = from, coins = 0;
  const news: News[] = [];
  for (;;) {
    const next = trade.trips.map((t) => ({ t, when: t.there ? home(t) : shore(t) })).filter((e) => e.when <= now).sort((p, q) => p.when - q.when)[0];
    if (!next) return { trade, coins, news };
    const { t, when } = next;
    if (t.there) { coins += t.pay; trade = { ...trade, trips: trade.trips.filter((x) => x !== t), sent: trade.sent + 1 }; news.push({ trip: t, what: "home" }); continue; }
    const stock = used(trade, when), low = stock[t.to][t.good] < LOW;
    stock[t.to] = { ...stock[t.to], [t.good]: Math.min(HOLDS, stock[t.to][t.good] + t.n) };
    trade = { ...trade, stock, at: when, trips: trade.trips.map((x) => (x === t ? { ...t, there: true } : x)) };
    news.push({ trip: t, what: "there", low });
  }
}
/** Sailors with a boat who are in the harbour. */
export const ashore = (s: Pick<Story, "crew" | "trade">): number => Math.min(s.crew.hands.sailor, s.crew.tools.sailor) - s.trade.trips.length;
/** Why this cannot be sent now, or null. */
export function refusal(s: Story, to: Isle, good: Shared, n: number, now: number): string | null {
  if (!s.crew.hands.sailor && s.level < JOBS_AT.sailor) return "Sailors come once the island has grown: level 7";
  if (!s.crew.hands.sailor) return "There is no sailor yet. Hire one under Crew";
  if (!s.crew.tools.sailor) return "The sailor has no boat yet. Make one under Crew";
  if (to === 2 && !s.tale.keeps.includes("chart")) return "Mist lies around this island. Nobody finds the way without a chart";
  if (gloom(s.ash) === 1) return "It is dark at noon under the ash. No boat would find its way back";
  if (to === 4 && ashOn(s)) return "Ash falls on Baramaya. No boat goes there now";
  if (ashore(s) < 1) return "Every sailor is at sea. Wait until one is back";
  if (s.crew[good] < n) return "There is not enough of it in the store";
  if (used(s.trade, now)[to][good] + s.trade.trips.reduce((m, t) => m + (t.to === to && t.good === good && !t.there ? t.n : 0), 0) + n > HOLDS) return "They have no room for so much of it. Send something else, or less";
  if (s.coins < freight(to, n, sworn(s, 1))) return "There are not enough coins for the freight";
  return null;
}
/** The boat leaves: goods and freight are gone, the money comes back with the sailor. */
export function depart(s: Story, to: Isle, good: Shared, n: number, sky: Sky, light: boolean, now: number): Story {
  const { trade, crew } = s;
  let berth = 0;
  while (trade.trips.some((t) => t.berth === berth)) berth++;
  const trip: Trip = { to, good, n, berth, pay: payFor(good, n), at: now, ...sailing(to, n, sky, crew.skill.sailor, light, sworn(s, 2)), there: false };
  return { ...s, coins: s.coins - freight(to, n, sworn(s, 1)), crew: { ...crew, [good]: crew[good] - n }, trade: { ...trade, stock: used(trade, now), at: now, trips: [...trade.trips, trip] } };
}
const num = (v: unknown, max: number): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
export const goodTrade = (t: Trade | undefined): t is Trade => { try { return !!t && num(t.at, 1e14) && num(t.sent, 1e9) && ISLES.every((i) => SHARED.every((g) => num(t.stock[i][g], HOLDS))) && Array.isArray(t.trips) && t.trips.every((x) => ISLES.includes(x.to) && SHARED.includes(x.good) && (CARGO as readonly number[]).includes(x.n) && num(x.pay, 1e4) && num(x.at, 1e14) && num(x.out, 1e4) && num(x.back, 1e4) && num(x.berth, 1e3) && typeof x.there === "boolean"); } catch { return false; } };
