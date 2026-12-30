import { ITEMS } from "../art/registry";
import { onMountain, isPeak, onTerraces, PEAK, SIZE, type Prop, type Tile, type World } from "./world";

/** One reversible change. A command is a list of them: one click, stroke or drag. */
export type Edit =
  | { kind: "prop"; id: number; before: Prop | null; after: Prop | null }
  | { kind: "tile"; k: number; before: Tile; after: Tile };

export const tileOf = (w: World, k: number): Tile => ({ mat: w.mat[k], level: w.level[k], fresh: w.fresh[k] });
export function setTile(w: World, k: number, t: Tile): void {
  w.mat[k] = t.mat; w.level[k] = t.level; w.fresh[k] = t.fresh;
}
const same = (p: Tile, q: Tile) => p.mat === q.mat && p.level === q.level && p.fresh === q.fresh;

/** What turns `from` into `to`. */
export function difference(from: World, to: World): Edit[] {
  const out: Edit[] = [];
  for (let k = 0; k < to.mat.length; k++) {
    const before = tileOf(from, k), after = tileOf(to, k);
    if (!same(before, after)) out.push({ kind: "tile", k, before, after });
  }
  for (const id of new Set([...from.props.keys(), ...to.props.keys()])) {
    const before = from.props.get(id) ?? null, after = to.props.get(id) ?? null;
    if (before !== after && JSON.stringify(before) !== JSON.stringify(after)) out.push({ kind: "prop", id, before, after });
  }
  return out;
}

const KEY = "pixel-island";
type Save = { version: 1; /** Made after the mountain rose. */ peak?: true; /** Made after the southern hills became terraces. */ steps?: true; /** Made after the clinic had a shape of its own and cedars grew at the beach. */ tidy?: true; size: number; tiles: [number, number, number, number][]; props: (Prop | number)[] };

/** Only differences from the seeded island are stored. A bare number is a removed object. */
export function save(seed: World, now: World): void {
  const diff = difference(seed, now), data: Save = { version: 1, peak: true, steps: true, tidy: true, size: seed.size, tiles: [], props: [] };
  for (const e of diff) if (e.kind === "tile") data.tiles.push([e.k, e.after.mat, e.after.level, e.after.fresh]); else data.props.push(e.after ?? e.id);
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode or full: the island still works, it just is not kept */ }
}

const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const goodProp = (p: unknown, size: number): p is Prop => {
  if (typeof p !== "object" || !p) return false;
  const q = p as Prop;
  return whole(q.id, 0, 1e9) && ITEMS.includes(q.item) && [q.a, q.b].every((v) => typeof v === "number" && v > 0 && v < size) && whole(q.variant, 0, 99) && whole(q.facing, 0, 3);
};
/** Where the ground has changed, things from older saves move to the nearest open and level grass. `steep`: not there. */
function freeGround(w: World, p: Prop, steep: (a: number, b: number) => boolean): { a: number; b: number } {
  const n = w.size, props = [...w.props.values()].filter((q) => q.id !== p.id && Math.hypot(q.a - p.a, q.b - p.b) < 45), room = ["farmhouse", "clinic", "kura", "watermill", "shrine", "torii"].includes(p.item) ? 2 : 1;
  for (let r = 0; r < 60; r++) for (let i = 0; i < Math.max(1, r * 6); i++) {
    const t = (i / Math.max(1, r * 6)) * Math.PI * 2, a = Math.floor(p.a + Math.cos(t) * r) + 0.5, b = Math.floor(p.b + Math.sin(t) * r) + 0.5;
    if (a < 8 || b < 8 || a > n - 8 || b > n - 8 || steep(a, b)) continue;
    let ok = true;
    for (let y = -room; y <= room + 1 && ok; y++) for (let x = -room; x <= room + 1 && ok; x++) { const k = Math.floor(b + y) * n + Math.floor(a + x); ok = (w.mat[k] === 2 || w.mat[k] === 8) && w.level[k] === w.level[Math.floor(b) * n + Math.floor(a)]; }
    if (ok && props.every((q) => Math.hypot(q.a - a, q.b - b) > (isPeak(q.item) ? 7 : room) + 1)) return { a, b };
  }
  return p;
}
/** On a flight of stairs, or right beside it. */
const onFlight = (w: World, a: number, b: number): boolean => w.stairs.some((s) => { const [v, u] = s.turn ? [a - s.a, b - s.b] : [b - s.b, a - s.a]; return Math.abs(u) < s.width / 2 + 2 && v > -2 && v < s.steps / 4 + 2; });
/** The ground under and around it is even. */
const level = (w: World, p: Prop): boolean => { const n = w.size, at = Math.floor(p.b) * n + Math.floor(p.a); return [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1].every((q) => w.level[at + q] === w.level[at]); };
/** Apply the saved differences to a fresh world. A damaged save is ignored as a whole. */
export function load(w: World): "none" | "loaded" | "older" | "damaged" {
  let text: string | null = null;
  try { text = localStorage.getItem(KEY); } catch { return "none"; }
  if (!text) return "none";
  try {
    const d = JSON.parse(text) as Save, n = d.size * d.size;
    const ok = d.version === 1 && (d.size === w.size || d.size === 192 || d.size === SIZE) && Array.isArray(d.tiles) && Array.isArray(d.props)
      && d.tiles.every((t) => Array.isArray(t) && whole(t[0], 0, n - 1) && whole(t[1], 0, 9) && whole(t[2], 0, PEAK) && whole(t[3], 0, 1))
      && d.props.every((p) => whole(p, 0, 1e9) || goodProp(p, d.size));
    if (!ok) return "damaged";
    const seeded = new Set([...w.props.keys()].filter((id) => id >= 7e6));
    // For one short version an oval island lay here; now it is open sea, and Baramaya lies in the south-east.
    const gone = (a: number, b: number) => d.size === 192 && a > 122 && b < 42;
    for (const [q, mat, level, fresh] of d.tiles) if (!gone(q % d.size, Math.floor(q / d.size))) if ((d.peak || !onMountain(q % d.size, Math.floor(q / d.size))) && (d.steps || !onTerraces(q % d.size, Math.floor(q / d.size)))) setTile(w, Math.floor(q / d.size) * w.size + (q % d.size), { mat, level, fresh });
    for (const p of d.props) if (typeof p === "number") w.props.delete(p); else if (!gone(p.a, p.b)) w.props.set(p.id, !d.peak && onMountain(p.a, p.b) ? { ...p, ...freeGround(w, p, onMountain) } : !d.steps && onTerraces(p.a, p.b) && (!level(w, p) || [...w.props.values()].some((q) => isPeak(q.item) && Math.hypot(q.a - p.a, q.b - p.b) < 7)) ? { ...p, ...freeGround(w, p, (a, b) => onFlight(w, a, b)) } : p);
    // What was added to the island later makes room for what the player had already built there. Only that: never one of their own things.
    const mine = d.props.filter((p): p is Prop => typeof p !== "number");
    for (const p of mine) seeded.delete(p.id); // moved by the player: theirs now
    if (mine.length) for (const [id, q] of w.props) if (seeded.has(id) && !isPeak(q.item) && mine.some((p) => p !== q && p.id !== id && Math.hypot(p.a - q.a, p.b - q.b) < 3)) w.props.delete(id);
    // The same where the ground was changed under them.
    for (const [id, q] of w.props) if (seeded.has(id) && !isPeak(q.item) && id >= 8e6 && d.tiles.some(([k, m]) => m !== 2 && m !== 8 && Math.hypot((k % d.size) + 0.5 - q.a, Math.floor(k / d.size) + 0.5 - q.b) < 2.5)) w.props.delete(id);
    return d.tidy ? "loaded" : "older";
  } catch { return "damaged"; }
}
