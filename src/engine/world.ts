import { TILE } from "../art/iso";
import { def, footprintOf, type ItemId } from "../art/registry";
import { fbm, hash, noise } from "../art/noise";

export const enum Mat { Water, Sand, Grass, Path, Plaza, Paddy, Rock, Snow, Savanna, Mud }
/** Top edge of a flight. It leads down toward +b, or toward +a when `turn` is 1. */
/** Each step is 4 px high and 4 units deep. */
export type Stairs = { a: number; b: number; width: number; steps: number; turn: 0 | 1 };
/** a, b are tile coordinates. */
export type Prop = { id: number; item: ItemId; a: number; b: number; variant: number; facing: number };
/** Where boats land: the walkable end, and the boat's place beyond it. `turn` as for stairs. */
export type Pier = { a: number; b: number; turn: 0 | 1; tip: { a: number; b: number }; boat: { a: number; b: number } };
/** Where a hill of the southern islands lies: center in tiles, radius in tiles, height in pixels as it was drawn at first. */
/** `crater`: share of the radius that is a hollow at the top. */
type Hill = { a: number; b: number; r: number; h: number; crater?: number };
export type Tile = { mat: number; level: number; fresh: number };

/** Plain data. Tiles are samples; the terrain draws smooth outlines between them. */
export type World = {
  size: number;
  mat: Uint8Array; level: Uint8Array;
  /** 1 = river or pond water: no surf, darker, flowing. On a paddy: harvested. */
  fresh: Uint8Array;
  stairs: Stairs[];
  /** Tile a of the walk through the shrine plaza. */
  walk: number;
  props: Map<number, Prop>;
  piers: Pier[];
};
/** Those hills were smooth cones once. What grows between them is still sown by that shape, so that every object keeps its number in old saves; `terrace` gives them their real one. */
function coneAt(hills: Hill[], a: number, b: number): number {
  let top = 0;
  for (const { a: x, b: y, r, h, crater = 0 } of hills) {
    const t = Math.hypot(a / 16 - x, b / 16 - y) / r;
    // A cone with a rounded tip and a soft foot; neighbours meet in a valley.
    if (t < 1) top = Math.max(top, h * (1 - Math.sqrt(Math.max(t, crater) ** 2 * 0.99 + 0.01)) ** 1.25 - (t < crater ? r * crater * 8 * (1 - (t / crater) ** 2) : 0));
  }
  return top;
}
/** Highest ground a player can make, and the top of the mountain. */
export const MAX_LEVEL = 3;
export const PEAK = 9;
/** The first island was made on a map this big; the sea around it came later. */
export const SIZE = 128;
const WIDE = 272;
/** Objects added to the island after the first version count from here. */
const LATER = 1_000_000;
/** The shrine terrace: everything near it is composed by hand. */
const HOME = { a: 50, b: 46 };
/** The bend of Arunika's pier, in ground units from its first post. */
export const JETTY: Point[] = [[0, 0], [66, 92], [80, 164], [46, 244]];
export const START = { a: HOME.a + 0.5, b: HOME.b + 2 };
/** Where the villager wakes up: on the walk in front of the shrine. */
export const WAKE = { a: HOME.a, b: HOME.b + 3.4 };

type Point = readonly [number, number];
/** Catmull-Rom through the points, sampled finely. */
function curve(points: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let t = 0; t < 1; t += 0.04) {
      const f = (k: 0 | 1) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

/** Distance from a point to a sampled line. */
const away = (line: Point[], a: number, b: number) => { let d = 1e9; for (const [x, y] of line) d = Math.min(d, (x - a) ** 2 + (y - b) ** 2); return Math.sqrt(d); };

export const seededWorld = (): World => archipelago(enrich(firstWorld()));

// --- the mountain: a snowy peak in the north where the river begins
const SUMMIT = { a: 61, b: 15 };
/** Tiles from the summit; the far side is steeper, because nobody sees it. */
const climb = (a: number, b: number) => Math.hypot(a - SUMMIT.a, b < SUMMIT.b ? (b - SUMMIT.b) * 1.55 : b - SUMMIT.b);
export const onMountain = (a: number, b: number): boolean => climb(a, b) < 20 || (a > 53 && a < 82 && b > 25 && b < 38);
/** Where the falls land, for their sound. */
export const FALLS = { a: 69.5, b: 29 };

/** The original island. Saves refer to its object ids, so this part must keep giving the same list. */
export function firstWorld(): World {
  const n = SIZE, mat = new Uint8Array(n * n), level = new Uint8Array(n * n), fresh = new Uint8Array(n * n);
  const inEll = (a: number, b: number, ca: number, cb: number, ra: number, rb: number) => ((a - ca) / ra) ** 2 + ((b - cb) / rb) ** 2;

  // Hand-placed lines: the stream runs from the north hills past the paddies to the sea; paths join the places.
  const stream = curve([[76, 14], [73, 26], [79, 37], [75, 49], [80, 60], [92, 68], [99, 80], [112, 90], [124, 98]]);
  const paths = [
    curve([[HOME.a, HOME.b + 5.5], [HOME.a, HOME.b + 12], [47, 66], [51, 76], [47, 88], [44, 101], [46, 114]]),
    curve([[50, 73], [60, 71], [68, 74], [74, 82], [84, 88], [92, 98]]),
    curve([[49, 82], [38, 80], [28, 74], [20, 66]]),
  ];
  const paddies: [number, number, number, number][] = [[58, 78, 10, 12], [69, 88, 10, 12], [57, 92, 10, 8], [82, 72, 8, 9], [70, 64, 7, 6]];
  const inPaddy = (a: number, b: number, m = 0) => paddies.some(([x, y, w, h]) => a > x - m && a < x + w + m && b > y - m && b < y + h + m);

  const at = (i: number, j: number) => j * n + i;
  const hills = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = i + 0.5, b = j + 0.5, k = at(i, j);
      const wa = a + (fbm(a / 17, b / 17, 201) - 0.5) * 17, wb = b + (fbm(a / 17, b / 17, 202) - 0.5) * 17;
      const coast = Math.min(Math.sqrt(inEll(wa, wb, 62, 62, 55, 53)), Math.sqrt(inEll(wa, wb, 96, 84, 24, 26)), Math.sqrt(inEll(wa, wb, 34, 96, 22, 22)));
      mat[k] = coast < 0.9 + (fbm(a / 12, b / 12, 203) - 0.5) * 0.12 ? Mat.Grass : coast < 1 ? Mat.Sand : Mat.Water;
      // Hills rise to the north, away from coast, stream and fields.
      const calm = Math.min(1, away(stream, a, b) / 9, away(paths[0], a, b) / 8, away(paths[1], a, b) / 8, away(paths[2], a, b) / 7);
      hills[k] = inPaddy(a, b, 4) ? 0 : (fbm(a / 24, b / 24, 205) * 1.5 + (62 - (a + b) / 2) / 70) * Math.min(1, (0.86 - coast) * 4) * Math.max(0, calm);
    }
  for (let k = 0; k < n * n; k++) level[k] = mat[k] !== Mat.Grass ? 0 : hills[k] > 1.22 ? 3 : hills[k] > 0.92 ? 2 : hills[k] > 0.6 ? 1 : 0;
  // The shrine terrace replaces the noise around it.
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = i + 0.5 - HOME.a, b = j + 0.5 - HOME.b, k = at(i, j);
      if (a * a / 330 + (b - 1) * (b - 1) / 240 > 1) continue;
      mat[k] = Mat.Grass;
      level[k] = a > -8 && a < 9 && b > -8 && b < 4.6 || inEll(a, b, 0.4, -1.2, 9.6, 7.4) < 1 ? 1 : 0;
    }
  // Majority smoothing: no 1-tile specks, no thin terraces.
  for (let round = 0; round < 3; round++) {
    const src = level.slice();
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const votes = [0, 0, 0, 0];
      for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) votes[src[at(i + x, j + y)]]++;
      const best = votes.indexOf(Math.max(...votes));
      if (votes[best] >= 5) level[at(i, j)] = best;
    }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = i + 0.5, b = j + 0.5, k = at(i, j), ra = a - HOME.a, rb = b - HOME.b;
      const wet = Math.min(away(stream, a, b) / (1.7 + noise(a / 7, b / 7, 207) * 0.9), Math.sqrt(inEll(a, b, 66, 52, 4.6, 3.4)));
      if (wet < 1) { if (mat[k] !== Mat.Water) { mat[k] = Mat.Water; fresh[k] = 1; } level[k] = 0; }
      else if (mat[k] === Mat.Grass && level[k] === 0 && inPaddy(a, b) && wet > 1.7) mat[k] = Mat.Paddy;
      else if (mat[k] !== Mat.Water && level[k] === 0 && paths.some((p) => away(p, a, b) < 1.05)) mat[k] = Mat.Path;
      if ((ra > -4.4 && ra < 3.6 && rb > 1.2 && rb < 3.6) || (Math.abs(ra) < 1 && rb > 1 && rb < 5)) mat[k] = Mat.Plaza;
    }

  const props = new Map<number, Prop>(), taken: { a: number; b: number; r: number }[][] = Array.from({ length: n * n }, () => []);
  const free = (a: number, b: number, r: number) => {
    for (let j = Math.floor(b - 4); j <= b + 4; j++) for (let i = Math.floor(a - 4); i <= a + 4; i++)
      if (i >= 0 && j >= 0 && i < n && j < n && taken[at(i, j)].some((t) => Math.hypot(t.a - a, t.b - b) < t.r + r)) return false;
    return true;
  };
  const put = (item: ItemId, a: number, b: number, variant = 0, facing = 0, r = 0.5) => {
    const id = props.size;
    props.set(id, { id, item, a, b, variant, facing });
    taken[at(Math.floor(a), Math.floor(b))].push({ a, b, r });
  };
  const near = (item: ItemId, a: number, b: number, variant = 0, facing = 0, r = 0.5) => put(item, HOME.a + a, HOME.b + b, variant, facing, r);
  // --- shrine grove
  near("shrine", 0, -0.5, 0, 0, 2.6);
  near("sakura", 5.5, 0.5);
  for (const [a, b, v] of [[-4.8, -2.4, 2], [-3.4, -3.7, 0], [-1.8, -4.4, 2], [-0.1, -4.8, 1], [1.6, -4.7, 2], [3.3, -4, 0], [4.9, -3.2, 2], [-5, -0.3, 1], [-3.5, -1.9, 1], [3.6, -2.5, 1], [6.4, -2.7, 1], [-5.4, 1.1, 0], [7.2, -1.1, 0]] as const) near("cedar", a, b, v);
  near("stoneLantern", -2.7, 2.7); near("stoneLantern", 2.5, 2.7); near("banner", -3.9, 3, 0, 0); near("banner", 3.4, 3, 0, 0);
  near("torii", 0, 9.4, 0, 0, 1.2); near("torii", -0.6, 12.4, 0, 0, 1.2); near("torii", -1.5, 15.4, 0, 0, 1.2);
  near("stoneLantern", -2, 6.6); near("stoneLantern", 2, 6.6);
  near("pine", 7.6, 5.7, 0); near("pine", -4, 6.9, 1);
  near("flowers", 2.6, 5.6, 0); near("flowers", -1.9, 5.4, 1); near("rocks", 4.6, 7); near("bush", 6, 6.6, 2); near("bush", -4.8, 2.4, 0);
  // --- farm village by the paddies
  const home = (item: ItemId, a: number, b: number, variant: number, facing: number) => put(item, a, b, variant, facing, 2.8);
  home("farmhouse", 55, 70.5, 1, 0); home("kura", 62.5, 67, 0, 0); home("farmhouse", 41.5, 73, 0, 1); home("farmhouse", 78.5, 78.5, 1, 1); home("kura", 41, 84.5, 1, 1); home("farmhouse", 53.5, 85, 0, 1); home("farmhouse", 24, 78, 1, 0);
  for (const [a, b, f] of [[52.5, 74.5, 0], [44.5, 77, 1], [62, 73.5, 0], [46.2, 92, 1], [74.5, 85, 0], [31.5, 79.5, 0], [66.5, 76, 0]] as const) put("paperLantern", a, b, 0, f);
  put("bench", 58.5, 73, 0, 0, 1); put("bench", 63.5, 55, 0, 0, 1); put("bench", 48.5, 99, 0, 1, 1);
  for (let i = 0; i < 4; i++) put("fence", 58.5 + i * 2, 76.9, 0, 0, 0.9);
  for (let i = 0; i < 3; i++) put("fence", 45, 69 + i * 2, 0, 1, 0.9);

  // --- woods and meadows: one try per jittered cell, thinned by what the place should feel like
  const open = (a: number, b: number, r: number) => {
    const i = Math.floor(a), j = Math.floor(b), l = level[at(i, j)];
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const k = at(i + x, j + y);
      if (mat[k] !== Mat.Grass || level[k] !== l) return false;
    }
    // Ground that rises just in front would hide the foot of the object.
    return level[at(i + 1, j + 1)] <= l && level[at(i + 2, j + 2)] <= l;
  };
  const wander = (step: number, seed: number, pick: (a: number, b: number, h: number, i: number, j: number) => [ItemId, number, number] | null, room = 1) => {
    for (let j = 1; j < (n - 4) / step; j++) for (let i = 1; i < (n - 4) / step; i++) {
      const a = (i + 0.15 + hash(i, j, seed) * 0.7) * step, b = (j + 0.15 + hash(i, j, seed + 1) * 0.7) * step;
      const got = pick(a, b, hash(i, j, seed + 2), i, j);
      if (got && open(a, b, room) && free(a, b, got[2])) put(got[0], Math.round(a * 4) / 4, Math.round(b * 4) / 4, got[1], 0, got[2]);
    }
  };
  const woods = (a: number, b: number) => fbm(a / 15, b / 15, 301) + level[at(Math.floor(a), Math.floor(b))] * 0.09 - (a + b - 100) / 900;
  const blossom = (a: number, b: number) => fbm(a / 11, b / 11, 302) + Math.max(0, 0.16 - Math.abs(away(stream, a, b) - 5) * 0.03);
  const clear = (a: number, b: number, d = 2.6) => paths.every((p) => away(p, a, b) > d);
  const v = (i: number, j: number, k: number) => Math.floor(hash(i, j, 310) * k);
  wander(1.35, 320, (a, b, h, i, j) => {
    const w = woods(a, b);
    return clear(a, b) && w > 0.53 && h < (w - 0.47) * 5.5 ? ["cedar", v(i, j, 3), 0.42] : null;
  });
  wander(2.9, 330, (a, b, h, i, j) => (clear(a, b, 4.4) && blossom(a, b) > 0.55 && h < 0.5 && woods(a, b) < 0.5 ? ["sakura", v(i, j, 2), 1.3] : null));
  wander(2.3, 340, (a, b, h, i, j) => (clear(a, b, 4) && h < 0.13 + Math.max(0, woods(a, b) - 0.44) ? ["pine", v(i, j, 2), 0.9] : null));
  wander(1.9, 350, (_a, _b, h, i, j) => (h < 0.26 ? ["bush", v(i, j, 3), 0.55] : null), 0);
  wander(2.2, 360, (a, b, h, i, j) => (h < 0.75 * Math.max(0, noise(a / 8, b / 8, 303) - 0.3) ? ["flowers", Math.floor(noise(a / 14, b / 14, 304) * 2.99), 0.5] : null), 0);
  wander(3.4, 370, (_a, _b, h, i, j) => (h < 0.24 ? ["rocks", v(i, j, 3), 0.7] : null), 0);

  return { size: n, mat, level, fresh, stairs: [{ a: HOME.a, b: HOME.b + 4.9, width: 1.25, steps: 5, turn: 0 }], walk: HOME.a, props, piers: [] };
}

/** Later additions: the east path with its bridge, the watermill, lily pads, and stairs that make every hill reachable. */
function enrich(w: World): World {
  const { size: n, mat, level, props } = w, at = (i: number, j: number) => j * n + i;
  let next = LATER;
  const add = (item: ItemId, a: number, b: number, variant = 0, facing = 0) => { props.set(next, { id: next, item, a, b, variant, facing }); next++; };
  const clearing = (a0: number, a1: number, b0: number, b1: number) => {
    for (const p of [...props.values()]) if (p.a > a0 && p.a < a1 && p.b > b0 && p.b < b1 && !["farmhouse", "kura", "shrine"].includes(p.item)) props.delete(p.id);
  };

  // --- path from the village over the stream to the east shore
  const cross = { a: 77.5, b: 54.5 };
  const line = curve([[59.5, 71], [66, 60.5], [71, 55.5], [cross.a - 3, cross.b], [cross.a + 3, cross.b], [86, 55.5], [95, 60], [105, 66], [115, 74]]);
  const near = (a: number, b: number) => { let d = 1e9; for (const [x, y] of line) d = Math.min(d, Math.hypot(x - a, y - b)); return d; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = at(i, j), d = near(i + 0.5, j + 0.5);
    if (d < 3 && level[k] && mat[k] !== Mat.Water) level[k] = 0;
    if (d < 1.05 && (mat[k] === Mat.Grass || mat[k] === Mat.Sand)) mat[k] = Mat.Path;
    // Trim the stream under the bridge to a width the bridge can span.
    if (Math.abs(j + 0.5 - cross.b) < 2.6 && !mat[k] && Math.abs(i + 0.5 - cross.a) > 2 && Math.abs(i + 0.5 - cross.a) < 6) { mat[k] = Math.abs(j + 0.5 - cross.b) < 1 ? Mat.Path : Mat.Grass; w.fresh[k] = 0; level[k] = 0; }
  }
  for (const p of [...props.values()]) {
    const d = near(p.a, p.b), k = at(Math.floor(p.a), Math.floor(p.b));
    if (d < 1.9 || (d < 4 && p.item === "sakura") || !mat[k]) props.delete(p.id);
  }
  clearing(cross.a - 5, cross.a + 5, cross.b - 2.4, cross.b + 4.5);
  add("bridge", cross.a, cross.b);

  // --- watermill on the west bank, wheel over the water
  const mb = 63.5;
  let shore = 60;
  while (shore < n && mat[at(shore, Math.floor(mb))]) shore++;
  const ma = shore - 1.35;
  clearing(ma - 3.4, ma + 4.4, mb - 2.6, mb + 5.4);
  for (let j = Math.floor(mb - 2); j < mb + 2; j++) for (let i = Math.floor(ma - 2); i <= shore; i++) {
    const k = at(i, j), land = i + 0.5 < shore;
    level[k] = 0;
    if (land) { if (!mat[k] || mat[k] === Mat.Paddy) mat[k] = Mat.Grass; w.fresh[k] = 0; } else { mat[k] = Mat.Water; w.fresh[k] = 1; }
  }
  add("watermill", ma, mb);

  for (const [a, b, v] of [[64.2, 50.6, 0], [68.4, 53.4, 1], [64.8, 53.8, 1]] as const) add("lily", a, b, v);

  const steep = raiseMountain(w, clearing);

  // --- stairs: join every sizeable plateau to the ground, one flight each, on a straight stretch of cliff
  const region = new Int32Array(n * n).fill(-1), sizes: number[] = [];
  for (let k = 0; k < n * n; k++) {
    if (region[k] >= 0 || !mat[k]) continue;
    const id = sizes.length, todo = [k];
    let count = 0;
    region[k] = id;
    while (todo.length) {
      const q = todo.pop()!;
      count++;
      for (const m of [q - 1, q + 1, q - n, q + n]) if (m >= 0 && m < n * n && region[m] < 0 && mat[m] && level[m] === level[q]) { region[m] = id; todo.push(m); }
    }
    sizes.push(count);
  }
  const root = sizes.map((_, i) => i), find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  root[find(region[at(HOME.a, HOME.b + 3)])] = find(region[at(HOME.a, HOME.b + 7)]);
  const spots: { i: number; j: number; turn: 0 | 1; rank: number }[] = [];
  for (let j = 6; j < n - 6; j++) for (let i = 6; i < n - 6; i++) for (const turn of [0, 1] as const) {
    const cellAt = (across: number, along: number) => (turn ? at(i + along, j + across) : at(i + across, j + along)), l = level[at(i, j)];
    let ok = l > 0 && !steep(i, j);
    for (let x = -1; x <= 1 && ok; x++) for (let y = -1; y <= 2 && ok; y++) {
      const k = cellAt(x, y);
      ok = (mat[k] === Mat.Grass || mat[k] === Mat.Path) && level[k] === (y <= 0 ? l : l - 1);
    }
    if (ok) spots.push({ i, j, turn, rank: hash(i, j, 401 + turn) });
  }
  for (const s of spots.sort((p, q) => p.rank - q.rank)) {
    const up = region[at(s.i, s.j)], down = region[s.turn ? at(s.i + 1, s.j) : at(s.i, s.j + 1)];
    if (sizes[up] < 14 || sizes[down] < 14 || find(up) === find(down)) continue;
    root[find(up)] = find(down);
    const a = s.i + 0.5 + (s.turn ? 0.4 : 0), b = s.j + 0.5 + (s.turn ? 0 : 0.4);
    w.stairs.push({ a, b, width: 1.25, steps: 5, turn: s.turn });
    if (s.turn) clearing(a - 1.8, a + 3.4, b - 1.7, b + 1.7); else clearing(a - 1.7, a + 1.7, b - 1.8, b + 3.4);
  }
  return w;
}

/** Raise the peak, lead the river down from it, and lay the long stairs. Returns which tiles are too steep for the usual small flights. */
function raiseMountain(w: World, clearing: (a0: number, a1: number, b0: number, b1: number) => void): (i: number, j: number) => boolean {
  const { size: n, mat, level, fresh, props } = w, at = (i: number, j: number) => j * n + i;
  // Its own number range: players' things were already counted from a million up.
  let next = 2 * LATER;
  const add = (item: ItemId, a: number, b: number, variant = 0, facing = 0) => { props.set(next, { id: next, item, a, b, variant, facing }); next++; };
  const inEll = (a: number, b: number, ca: number, cb: number, ra: number, rb: number) => ((a - ca) / ra) ** 2 + ((b - cb) / rb) ** 2 < 1;
  const flight = 58.5, spring = 66, out = FALLS.a - 0.5;
  /** Distance in tiles at which each level ends, from the summit down. The wide step is the ledge with the lake. */
  const ends = [3.4, 4.6, 5.9, 7.2, 10.2, 11.6, 13, 14.6, 16.6];
  const river = curve([[out, 30.5], [72, 33], [77, 35.5], [79, 39]]);
  const trail = curve([[flight, 32.5], [60.5, 36], [66, 39.5], [70.6, 45], [71.6, 50], [71, 55.5]]);

  for (let j = 3; j < n - 3; j++) for (let i = 3; i < n - 3; i++) {
    const a = i + 0.5, b = j + 0.5, k = at(i, j), d = climb(a, b) + (fbm(a / 6, b / 6, 501) - 0.5) * 5.5, foot = a > 54 && a < 82 && b > 27 && b < 37;
    if (d < 19) {
      if (d < 17.6 || (fresh[k] && b > 15)) mat[k] = Mat.Grass; else if (!mat[k] || fresh[k]) mat[k] = Mat.Sand;
      fresh[k] = 0;
      level[k] = 0;
      const step = ends.findIndex((e) => d < e);
      if (step >= 0) level[k] = PEAK - step;
    } else if (foot) level[k] = 0;
    // Level places the walk needs: summit, ledge, and the foot of the stairs.
    if (inEll(a, b, 60, 15.2, 4.4, 2.9)) level[k] = PEAK;
    if (inEll(a, b, 63.6, 11.6, 3.9, 3.9)) level[k] = PEAK;
    if (inEll(a, b, 64, 22.6, 9.6, 2.9)) level[k] = 5;
    if (Math.abs(a - flight) < 3 && b > 31 && b < 35) level[k] = 0;
    // The river's own steps: spring, ledge, a shelf, the plain. The banks share its height, so the falls stand free.
    if (Math.abs(a - spring) < 2.6 && b > 14.6 && b < 20) level[k] = b < 18 ? 8 : 5;
    if (Math.abs(a - out) < 4 && b > 22 && b < 32) level[k] = b < 25 ? 5 : b < 28 ? 2 : 0;
    const l = level[k];
    if (d < 18.5 && mat[k] !== Mat.Water && mat[k] !== Mat.Sand) mat[k] = l >= 8 || (l === 7 && noise(a / 2.5, b / 2.5, 503) > 0.45) ? Mat.Snow : l >= 6 || (l >= 3 && l !== 5 && noise(a / 3, b / 3, 502) > 0.4) ? Mat.Rock : Mat.Grass;
    const wet = (Math.abs(a - spring) < 1.1 && b > 15.6 && b < 20) || inEll(a, b, 67.2, 21.6, 3.5, 2.1) || (Math.abs(a - out) < 1.6 && b > 21 && b < 31) || inEll(a, b, out, 30, 3.2, 2) || away(river, a, b) < 1.7;
    if (wet) { mat[k] = Mat.Water; fresh[k] = 1; if (b > 32) level[k] = 0; }
    // The old upper stream is gone; a trail follows the new one down to the bridge.
    const t = away(trail, a, b);
    if (t < 3 && b > 30 && mat[k] !== Mat.Water) level[k] = 0;
    if (t < 1.05 && mat[k] !== Mat.Water) mat[k] = Mat.Path;
  }
  // Nothing old may stand on a slope, in the river, on the trail, or in front of the falls.
  for (const p of [...props.values()]) {
    if (p.item === "shrine" || p.item === "bridge") continue;
    const i = Math.floor(p.a), j = Math.floor(p.b);
    let uneven = !mat[at(i, j)] && p.item !== "lily";
    for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) if (level[at(i + r, j + q)] !== level[at(i, j)] || (onMountain(p.a, p.b) && !mat[at(i + r, j + q)])) uneven = true;
    if (climb(p.a, p.b) < 20 || away(trail, p.a, p.b) < 1.9 || (onMountain(p.a, p.b) && (uneven || p.b > 28))) props.delete(p.id);
  }

  // --- the pilgrims' stairs, with gates
  w.stairs.push({ a: flight, b: 25.4, width: 1.75, steps: 25, turn: 0 }, { a: flight, b: 17.4, width: 1.75, steps: 20, turn: 0 });
  clearing(flight - 2, flight + 2, 16, 34);
  add("crest", 63.6, 11.6);
  add("torii", flight, 33.5); add("torii", flight, 24.2); add("torii", 59.4, 14.6); add("stoneLantern", 56.6, 24); add("stoneLantern", 62.4, 16.4); add("bench", 62.5, 24, 0, 0); add("stoneLantern", 56.4, 33.5);

  // --- trees and stones where there is room, thinner with height
  const flat = (i: number, j: number) => { for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = at(i + x, j + y); if (!mat[k] || mat[k] === Mat.Path || level[k] !== level[at(i, j)]) return false; } return level[at(i + 2, j + 2)] <= level[at(i, j)]; };
  const inUse = (a: number, b: number, r: number) => [...props.values()].some((p) => Math.hypot(p.a - a, p.b - b) < r);
  for (let j = 6; j < 40; j++) for (let i = 40; i < 86; i++) {
    const h = hash(i, j, 510), l = level[at(i, j)], a = i + 0.5, b = j + 0.5;
    if (!onMountain(a, b) || !flat(i, j) || Math.abs(a - flight) < 2.4 || (b > 24 && a > 63 && a < 82)) continue;
    const item: ItemId | null = l >= 8 ? null : l >= 6 ? (h < 0.2 ? "rocks" : null) : h < 0.42 ? "cedar" : h < 0.5 ? "rocks" : h < 0.58 ? "pine" : h < 0.68 ? "bush" : null;
    if (item && !inUse(a, b, item === "cedar" ? 1.2 : 1.5)) add(item, a, b, Math.floor(hash(i, j, 511) * 2.99));
  }
  for (const [a, b, v] of [[65.8, 30.8, 1], [73.6, 30.2, 0], [64.8, 24.2, 2]] as const) add("rocks", a, b, v);
  return (i, j) => climb(i, j) < 21 || level[at(i, j)] > MAX_LEVEL;
}

// --- the sea and four more islands --------------------------------------------------------------------
export const HARBOR = { a: 78, b: 160 }, QUIET = { a: 150, b: 128 }, ARUNIKA = { a: 154, b: 65 }, BARAMAYA = { a: 227.5, b: 72.5 };
/** Tile of a place on the real island whose shape it borrows. The map lies on the screen as on paper: north is up. */
const geo = (lon: number, lat: number): [number, number] => { const x = 155 + (lon - 117.97) * 45, y = 150 - (lat + 8.57) * 45; return [y + x / 2, y - x / 2]; };
/** Borrowed coast: Sumbawa, Moyo and Sangeang from Natural Earth (public domain), in hundredths of a degree east of 116 and south of -8. */
const COAST = [
  [[320, 61], [317, 64], [319, 70], [318, 72], [315, 74], [312, 73], [311, 75], [308, 74], [297, 75], [293, 70], [290, 69], [288, 71], [281, 71], [279, 72], [276, 71], [270, 75], [273, 77], [282, 78], [293, 80], [295, 83], [293, 85], [285, 84], [283, 85], [276, 80], [271, 80], [246, 86], [241, 85], [239, 80], [244, 69], [241, 58], [240, 60], [239, 68], [234, 69], [230, 76], [216, 87], [214, 87], [208, 84], [204, 86], [203, 85], [200, 88], [189, 94], [186, 93], [184, 90], [177, 93], [173, 91], [152, 102], [139, 105], [133, 106], [119, 102], [117, 103], [113, 109], [101, 111], [95, 106], [91, 106], [76, 101], [73, 96], [75, 92], [74, 87], [78, 83], [82, 82], [82, 80], [79, 74], [77, 74], [77, 68], [75, 67], [79, 58], [83, 57], [84, 51], [88, 53], [98, 50], [113, 41], [112, 38], [119, 36], [122, 38], [126, 39], [135, 45], [143, 48], [143, 47], [144, 41], [152, 42], [156, 41], [158, 49], [159, 51], [161, 43], [163, 46], [165, 55], [170, 58], [174, 57], [174, 58], [177, 60], [177, 62], [179, 64], [176, 64], [178, 70], [181, 72], [188, 70], [190, 73], [194, 73], [197, 75], [208, 65], [216, 64], [219, 66], [224, 66], [228, 64], [229, 61], [227, 57], [223, 55], [221, 58], [213, 49], [212, 50], [208, 46], [206, 45], [200, 47], [195, 45], [182, 35], [177, 29], [170, 23], [172, 18], [174, 15], [190, 9], [196, 8], [198, 11], [200, 10], [207, 10], [215, 14], [217, 17], [218, 23], [225, 34], [227, 34], [231, 37], [236, 34], [240, 30], [246, 25], [250, 25], [253, 27], [258, 27], [265, 29], [269, 37], [266, 53], [267, 55], [273, 45], [272, 38], [275, 33], [281, 30], [286, 29], [297, 30], [300, 32], [302, 42], [305, 47], [303, 55], [305, 64], [308, 65], [313, 63], [314, 62], [313, 60], [316, 59], [317, 56]],
  [[167, 15], [169, 17], [169, 18], [164, 22], [157, 36], [153, 38], [149, 35], [151, 30], [151, 28], [148, 25], [149, 18], [155, 15]],
  [[309, 13], [313, 17], [314, 19], [310, 25], [305, 26], [302, 23], [302, 19], [304, 15]],
] as const;
/** The part of the sea where Baramaya lies. */
const inWest = (a: number, b: number): boolean => a - b > 90 && a + b > 236;
/** The flooded field in the west of Baramaya where buffalo race toward +a, up to the post. */
export const RACE = { a0: 207, a1: 230, b: 101 };
/** The old palace in Baramaya Besar, and the first rice barn at Wawo near Bima. */
export const PALACE = { a: 213, b: 81.5 }, BARNS = { a: 240.5, b: 49.5 };
/** The islands in the order of their piers, with the middle of each. */
export const PLACES = [{ name: "Home", a: 56, b: 62 }, { name: "Harbor Isle", ...HARBOR }, { name: "Quiet Isle", ...QUIET }, { name: "Arunika", ...ARUNIKA }, { name: "Baramaya", ...BARAMAYA, see: { a: PALACE.a, b: PALACE.b + 3 } }];
/** The waters around Arunika and Baramaya, a little shallower than elsewhere. */
const WARM = 28;
export const isWarm = (a: number, b: number): boolean => Math.hypot(a - ARUNIKA.a, b - ARUNIKA.b) < WARM || inWest(a, b);
/** Tile under a pixel of the photo that Arunika is traced from. */
const spot = (px: number, py: number): Point => { const x = (px - 328) * 1.7, y = (py - 285) * 1.7; return [ARUNIKA.a + (y + x / 2) / 16, ARUNIKA.b + (y - x / 2) / 16]; };
/** Footpaths over Arunika's grass, too thin to be tiles. The first one climbs the hill. */
const TRAILS = [[[352, 318], [330, 282], [312, 240], [290, 214], [262, 200], [238, 188], [232, 178], [218, 172], [210, 166], [217, 161], [223, 157], [219, 152]], [[312, 240], [360, 262], [420, 270], [462, 262]], [[330, 282], [286, 300], [240, 304]]].map((t) => curve(t.map(([x, y]) => spot(x, y))));
/** Is this ground point on a footpath? */
export const onTrail = (a: number, b: number): boolean => TRAILS.some((t, k) => t.some(([x, y]) => Math.abs(a / 16 - x) < 0.3 && Math.hypot(a / 16 - x, b / 16 - y) < (k ? 0.06 : 0.12)));
/** The hill of Arunika, measured in the same photo: foot of the summit (photo pixels), height and radius (ground units). */
const HILL = [[219, 151, 60, 66], [252, 149, 40, 47]].map(([x, y, h, r]) => { const [a, b] = spot(x, y); return { a: a * 16, b: b * 16, h, r }; });
export const HILLTOP = { a: HILL[0].a / 16, b: HILL[0].b / 16, h: HILL[0].h, /** Beyond this many tiles all is level. */ r: 8 };
function slope(a: number, b: number): number {
  let top = 0;
  for (const [i, { a: x, b: y, h, r }] of HILL.entries()) {
    const d = Math.hypot(a - x, b - y), u = (a - x) / (d || 1), v = (b - y) / (d || 1);
    // Straight sides, spurs that run out into the grass, and washed-out gullies between them.
    const spur = noise(u * 2.1 + 9, v * 2.1 + 9, 830 + i), s = 1 - d / (r * (0.86 + spur * 0.3)), gully = Math.abs(noise(u * 4.6 + 9, v * 4.6 + 9 + d / 60, 832 + i) - 0.5) * 2;
    if (s > 0) top = Math.max(top, h * s ** 1.06 - (1 - gully) ** 3 * 7 * Math.min(1, s * 5) * Math.min(1, (1 - s) * 1.6));
  }
  return top;
}
const heights = new Map<number, number>();
/** Height of that hill at a point in ground units, in pixels. Gentle enough everywhere to walk up. */
export function hillAt(a: number, b: number): number {
  if (Math.abs(a / 16 - HILLTOP.a) > HILLTOP.r || Math.abs(b / 16 - HILLTOP.b) > HILLTOP.r) return 0;
  const k = Math.round(b * 2) * 10000 + Math.round(a * 2);
  let h = heights.get(k);
  if (h === undefined) heights.set(k, (h = slope(Math.round(a * 2) / 2, Math.round(b * 2) / 2)));
  return h;
}
/** Lay the first island into a wider sea, and add Harbor Isle, Quiet Isle, Arunika and Baramaya. */
function archipelago(old: World): World {
  const n = WIDE, mat = new Uint8Array(n * n), level = new Uint8Array(n * n), fresh = new Uint8Array(n * n), { props } = old, at = (i: number, j: number) => j * n + i;
  for (let j = 0; j < old.size; j++) for (const [to, from] of [[mat, old.mat], [level, old.level], [fresh, old.fresh]]) to.set(from.subarray(j * old.size, (j + 1) * old.size), j * n);
  const w: World = { ...old, size: n, mat, level, fresh, piers: [] }, hills: Hill[] = [];
  let next = 3 * LATER;
  const add = (item: ItemId, a: number, b: number, variant = 0, facing = 0) => { props.set(next, { id: next, item, a, b, variant, facing }); next++; };
  const inUse = (a: number, b: number, r: number) => [...props.values()].some((p) => p.id >= 3 * LATER && Math.hypot(p.a - a, p.b - b) < r + (["farmhouse", "kura", "stall", "heartLantern"].includes(p.item) ? 2.2 : 0));

  const isle = (c: { a: number; b: number }, ra: number, rb: number, seed: number, hill: (a: number, b: number) => number) => {
    for (let j = Math.floor(c.b - rb - 4); j < c.b + rb + 4; j++) for (let i = Math.floor(c.a - ra - 4); i < c.a + ra + 4; i++) {
      const a = i + 0.5, b = j + 0.5, d = Math.hypot((a - c.a) / ra, (b - c.b) / rb) + (fbm(a / 8, b / 8, seed) - 0.5) * 0.42;
      if (d > 1) continue;
      mat[at(i, j)] = d > 0.84 ? Mat.Sand : Mat.Grass;
      if (d < 0.78) level[at(i, j)] = Math.max(0, Math.min(2, Math.floor(hill(a, b) + (fbm(a / 6, b / 6, seed + 1) - 0.5) * 0.8)));
    }
  };
  isle(HARBOR, 19, 15, 701, (a, b) => (b < 150 ? 1.4 : 0) + (a < 66 && b < 156 ? 1 : 0));
  isle(QUIET, 15, 14, 711, (a, b) => (a + b < 270 ? 1.5 : 0) + (a + b < 263 ? 1 : 0));

  const lay = (points: Point[], what: Mat, wide: number) => {
    for (const [x, y] of curve(points)) for (let j = Math.floor(y - 2); j <= y + 2; j++) for (let i = Math.floor(x - 2); i <= x + 2; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < wide && mat[at(i, j)]) { mat[at(i, j)] = what; level[at(i, j)] = 0; }
  };
  /** Find the waterline from a point on land, and build out from it. */
  const pier = (a: number, b: number, turn: 0 | 1) => {
    let s = turn ? a : b;
    const u = turn ? b : a, k = (v: number) => (turn ? at(Math.floor(v), Math.floor(u)) : at(Math.floor(u), Math.floor(v)));
    while (mat[k(s)] || mat[k(s + 1)]) s++;
    const out = (v: number) => (turn ? { a: s + v, b } : { a, b: s + v });
    add("pier", out(1.6).a, out(1.6).b, 0, turn ? 0 : 1);
    lay([[out(-4).a, out(-4).b], [out(-1).a, out(-1).b]], Mat.Path, 1.05);
    w.piers.push({ ...out(1.6), turn, tip: out(3.9), boat: out(6.6) });
    return out;
  };

  // --- the main island's beach
  const home = pier(46.5, 110, 0);
  for (const p of [...props.values()]) if (p.id < 3 * LATER && Math.hypot(p.a - 46.5, p.b - home(-2).b) < 5) props.delete(p.id);
  add("paperLantern", 48.6, home(-3).b, 0, 0); add("bench", 42.4, home(-3).b);

  // --- Harbor Isle: an inn, a stall and too many lanterns
  lay([[66, 160], [74, 160.5], [84, 160], [93, 160]], Mat.Path, 1.4);
  lay([[77, 160], [77, 166], [74, 170]], Mat.Path, 1.05);
  pier(90, 160, 1);
  add("farmhouse", 72, 155.5, 1, 0); add("stall", 80, 156.5); add("kura", 86, 155, 0, 0); add("farmhouse", 69, 166, 0, 0); add("stall", 83, 164.8, 0, 0); add("well", 76.5, 156.5);
  for (const [a, b] of [[75, 158.4], [83.6, 158.4], [88.8, 158.2], [66, 158.4], [79.4, 162.4], [87.6, 162.2], [72.6, 169]]) add("paperLantern", a, b);
  add("bench", 79, 164.2); add("koinobori", 90, 163.4); add("banner", 77.4, 154.6);

  // --- Quiet Isle: one house, one lantern, and bamboo
  lay([[150, 138], [150, 132], [148, 128.6]], Mat.Path, 1.05);
  pier(150, 134, 0);
  add("farmhouse", 154.2, 128, 0, 1); add("torii", 150, 136.4); add("bench", 145.4, 131.8); add("fox", 151.9, 134.2); add("well", 156, 133.4);

  const grow = (c: { a: number; b: number }, r: number, seed: number, pick: (h: number) => ItemId | null) => {
    for (let j = Math.floor(c.b - r); j < c.b + r; j++) for (let i = Math.floor(c.a - r); i < c.a + r; i++) {
      const l = level[at(i, j)];
      let ok = mat[at(i, j)] === Mat.Grass && level[at(i + 1, j + 1)] <= l && level[at(i + 2, j + 2)] <= l;
      for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (mat[at(i + x, j + y)] !== Mat.Grass || level[at(i + x, j + y)] !== l) ok = false;
      const item = ok ? pick(hash(i, j, seed)) : null, a = i + 0.25 + hash(i, j, seed + 1) * 0.5, b = j + 0.25 + hash(i, j, seed + 2) * 0.5;
      // Keep clear of the lantern's place and of what people stand in front of.
      if (item && !inUse(a, b, item === "flowers" ? 1 : 1.5) && Math.hypot(a - SECOND.a, b - SECOND.b) > 3.4) add(item, Math.round(a * 4) / 4, Math.round(b * 4) / 4, Math.floor(hash(i, j, seed + 3) * 2.99));
    }
  };
  grow(HARBOR, 20, 720, (h) => (h < 0.07 ? "sakura" : h < 0.09 ? "pine" : h < 0.24 ? "bush" : h < 0.4 ? "flowers" : h < 0.43 ? "rocks" : null));
  grow(QUIET, 16, 730, (h) => (h < 0.44 ? "bamboo" : h < 0.5 ? "pine" : h < 0.56 ? "bush" : h < 0.6 ? "rocks" : h < 0.68 ? "flowers" : null));

  // --- Arunika, traced from an aerial photo of the real island. Points are pixels of that photo.
  next = 4 * LATER;
  const shore = curve(([[118, 190], [133, 238], [163, 272], [204, 316], [250, 356], [300, 387], [350, 406], [395, 413], [440, 399], [482, 376], [512, 346], [531, 310], [538, 270], [528, 238], [500, 214], [450, 194], [400, 181], [350, 171], [322, 160], [285, 148], [230, 140], [175, 142], [135, 152], [115, 168], [118, 190]] as const).map(([x, y]) => spot(x, y)));
  for (let j = ARUNIKA.b - WARM; j < ARUNIKA.b + WARM; j++) for (let i = ARUNIKA.a - WARM; i < ARUNIKA.a + WARM; i++) {
    const a = i + 0.5, b = j + 0.5;
    let inside = false, d = 99;
    shore.forEach(([x, y], k) => { const [u, v] = shore[(k || shore.length) - 1]; if (y > b !== v > b && a < ((u - x) * (b - y)) / (v - y) + x) inside = !inside; d = Math.min(d, Math.hypot(a - x, b - y)); });
    // The beach is widest where the pier is, and thin under the mangroves.
    if (inside) mat[at(i, j)] = d < (a + b > ARUNIKA.a + ARUNIKA.b + 8 ? 2.4 : 1.5) ? Mat.Sand : Mat.Savanna;
  }
  const hill = (px: number, py: number, r: number, h: number) => { const [a, b] = spot(px, py); hills.push({ a, b, r, h }); };
  hill(214, 164, 7, 100); hill(262, 164, 5.4, 70); hill(294, 166, 3.6, 36);
  const trail = (points: Point[], wide = 0.8) => lay(points.map(([x, y]) => spot(x, y)), Mat.Path, wide);
  trail([[392, 402], [388, 380], [372, 350], [352, 318]]);
  trail([[388, 378], [420, 352], [448, 322], [474, 306]]); trail([[372, 350], [340, 340], [314, 336]]);
  const put = (item: ItemId, px: number, py: number, variant = 0, facing = 0) => { const [a, b] = spot(px, py); add(item, Math.round(a * 4) / 4, Math.round(b * 4) / 4, variant, facing); };
  // The red pier: down from the beach, then a bend to the left.
  const [ja, jb] = spot(393, 396);
  add("jetty", ja, jb);
  const [ta, tb] = JETTY[JETTY.length - 1], tip = { a: ja + ta / 16, b: jb + tb / 16 };
  w.piers.push({ ...tip, turn: 0, tip, boat: { a: tip.a, b: tip.b + 2.9 } });
  for (const [x, y, v, f] of [[318, 322, 0, 0], [300, 312, 1, 1], [418, 330, 0, 1], [452, 338, 0, 0], [428, 360, 0, 1], [470, 270, 1, 0], [446, 290, 1, 1], [474, 292, 1, 0], [390, 292, 1, 0], [362, 187, 1, 1]] as const) put("beachHut", x, y, v, f);
  put("jukung", 560, 322, 0, 1); put("jukung", 566, 284, 1, 1);
  put("bench", 352, 384); put("paperLantern", 402, 384); put("banner", 372, 390);
  // The dark line of mangroves on the left shore, then the shade trees around the village.
  for (const [x, y, v] of [[100, 166, 0], [112, 176, 1], [106, 154, 2], [124, 160, 0], [128, 182, 2], [136, 196, 0], [122, 200, 1], [142, 210, 1], [132, 216, 2], [150, 224, 0], [160, 236, 2], [150, 242, 1], [172, 248, 0], [184, 258, 1], [196, 270, 2], [206, 280, 0], [220, 296, 1], [234, 318, 2], [248, 312, 0], [324, 162, 1], [336, 168, 0],
    [340, 308, 2], [352, 330, 0], [300, 336, 1], [334, 350, 2], [286, 326, 0], [390, 345, 1], [380, 364, 0], [402, 362, 2], [416, 304, 1], [430, 310, 0], [456, 312, 2], [492, 282, 0], [500, 300, 1], [484, 262, 2], [512, 268, 1], [402, 188, 0], [414, 192, 2], [346, 366, 1]] as const) put("mangrove", x, y, v);

  // --- Baramaya: the real coast, with things standing about where they stand in life
  next = 6 * LATER;
  const fjord = curve([geo(118.72, -8.24), geo(118.69, -8.33), geo(118.68, -8.42), geo(118.65, -8.49)]);
  for (const [r, ring] of COAST.entries()) {
    // Moyo moves two tiles west, so that the strait beside it stays open.
    // Sangeang is drawn half as big again, so that its cone can be seen.
    const line = ring.map(([x, y]) => (r === 2 ? geo(119.08 + ((x - 308) / 100) * 1.5, -8.2 - ((y - 19.5) / 100) * 1.5) : geo(116 + (r === 1 ? -0.045 : 0) + x / 100, -8 - y / 100)));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i + 0.5, b = j + 0.5;
      if (!inWest(a, b)) continue;
      let inside = false, d = 99;
      line.forEach(([x, y], k) => {
        const [u, v] = line[(k || line.length) - 1], t = Math.max(0, Math.min(1, ((a - u) * (x - u) + (b - v) * (y - v)) / ((x - u) ** 2 + (y - v) ** 2 || 1)));
        if (y > b !== v > b && a < ((u - x) * (b - y)) / (v - y) + x) inside = !inside;
        d = Math.min(d, Math.hypot(a - u - (x - u) * t, b - v - (y - v) * t));
      });
      // The thin arm south of Waworada Bay is narrower than a tile in places; it is widened to hold together.
      // Bima Bay is a narrow fjord; here it is wide enough for a boat.
      if (away(fjord, a, b) < 1.9) continue;
      if (inside || (d < 0.9 && a - b > 187 && a - b < 192 && a + b > 312)) mat[at(i, j)] = d < 1.25 + (fbm(a / 6, b / 6, 751) - 0.5) * 1.6 ? Mat.Sand : Mat.Savanna;
    }
  }
  // Fill holes of a single tile.
  for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) if (inWest(i, j) && !mat[at(i, j)] && [1, -1, n, -n].filter((q) => mat[at(i, j) + q]).length > 2) mat[at(i, j)] = Mat.Sand;
  // Tambora with its crater first, then the hills of the west, the middle and Bima, and the cone of Sangeang.
  for (const [lon, lat, r, h, crater] of [[117.96, -8.23, 9, 150, 0.25], [117.2, -8.47, 5, 58], [117.36, -8.68, 4, 40], [117.62, -8.72, 4.2, 46], [116.98, -8.93, 3.8, 38], [118.52, -8.34, 4.4, 50], [118.9, -8.38, 4.6, 54], [118.6, -8.72, 3.6, 34], [119.08, -8.2, 3.6, 58, 0.2], [117.53, -8.2, 2.6, 22]] as const) { const [a, b] = geo(lon, lat); hills.push({ a, b, r, h, crater }); }
  // The road from Poto Tano by Baramaya Besar and Dompu to Bima and Sape, and the way up Tambora.
  const road = (points: Point[], wide = 1.05) => lay(points.map(([lon, lat]) => geo(lon, lat)), Mat.Path, wide);
  road([[116.84, -8.6], [116.98, -8.58], [117.2, -8.6], [117.42, -8.57], [117.56, -8.6], [117.72, -8.76], [117.95, -8.78], [118.13, -8.75], [118.24, -8.68], [118.32, -8.61], [118.46, -8.56], [118.6, -8.55], [118.74, -8.54], [118.87, -8.57], [119.0, -8.65]]);
  road([[116.9, -8.59], [116.9, -8.625]]); road([[118.32, -8.6], [118.29, -8.48], [118.2, -8.38], [118.06, -8.31], [117.99, -8.27]], 0.8);
  for (let j = RACE.b - 2; j < RACE.b + 2; j++) for (let i = RACE.a0 - 1; i < RACE.a1 + 1; i++) mat[at(i, j)] = Mat.Mud;
  pier(...geo(116.86, -8.6), 0);
  const set = (item: ItemId, lon: number, lat: number, variant = 0, facing = 0) => { const [a, b] = geo(lon, lat); add(item, Math.round(a * 4) / 4, Math.round(b * 4) / 4, variant, facing); };
  add("dalamLoka", PALACE.a, PALACE.b);
  road([[117.42, -8.57], [117.42, -8.55]], 1.4);
  for (const [k, [x, y]] of [[0, 0], [3, 0], [6, 0], [1.5, -3.5], [4.5, -3.5]].entries()) add("umaLengge", BARNS.a + x, BARNS.b + y, k);
  add("saka", RACE.a1, RACE.b); for (let k = 0; k < 5; k++) add("saka", RACE.a0 + 2 + k * 4, RACE.b - 2.5, 1 + (k % 3));
  // Taliwang, Baramaya Besar, Dompu, Bima and Calabai.
  for (const [lon, lat, v, f] of [[116.86, -8.79, 0, 0], [116.95, -8.82, 1, 1], [116.86, -8.88, 1, 0], [117.29, -8.55, 1, 0], [117.54, -8.55, 0, 0], [117.51, -8.64, 1, 1], [118.4, -8.52, 1, 0], [118.48, -8.5, 0, 1], [118.52, -8.6, 1, 0], [118.41, -8.62, 1, 1], [118.8, -8.6, 1, 1], [118.73, -8.61, 1, 0], [117.83, -8.36, 1, 0], [118.96, -8.58, 1, 0]] as const) set("beachHut", lon, lat, v, f);
  for (const [lon, lat, v, f] of [[117.06, -8.68, 0, 0], [117.12, -8.71, 1, 1], [117.1, -8.65, 0, 1], [117.92, -8.85, 0, 0], [117.98, -8.83, 1, 0], [118.48, -8.67, 0, 1], [118.53, -8.64, 0, 0], [118.57, -8.47, 1, 1]] as const) set("buffalo", lon, lat, v, f);
  set("bench", 117.47, -8.59); set("jukung", 117.37, -8.31, 0); set("jukung", 118.69, -8.29, 1, 1); set("jukung", 117.9, -8.58, 1);
  // Palms along the beaches, mangroves where the sea is quiet, a few palms inland.
  const saleh = geo(117.9, -8.6), bima = geo(118.7, -8.4);
  for (let j = 2; j < n - 3; j++) for (let i = 2; i < n - 3; i++) {
    const m = mat[at(i, j)], a = i + 0.5, b = j + 0.5, h = hash(i, j, 760);
    if (!isWarm(a, b) || Math.hypot(a - ARUNIKA.a, b - ARUNIKA.b) < 25 || (m !== Mat.Sand && m !== Mat.Savanna) || coneAt(hills, a * 16, b * 16)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => [Mat.Path, Mat.Mud].includes(mat[at(i + p, j + q)])) || w.piers.some((p) => Math.hypot(p.a - a, p.b - b) < 5) || (a > RACE.a0 - 3 && a < RACE.a1 + 4 && Math.abs(b - RACE.b - 1.5) < 4.5)) continue;
    const quiet = Math.hypot(a - saleh[0], b - saleh[1]) < 17 || Math.hypot(a - bima[0], b - bima[1]) < 8;
    const item: ItemId | null = m === Mat.Sand ? (h < 0.2 ? (quiet && h < 0.13 ? "mangrove" : "palm") : null) : h < 0.03 ? "palm" : h < 0.045 ? "mangrove" : null;
    if (item && !inUse(a, b, 2.2) && !(Math.abs(a - PALACE.a) < 5 && Math.abs(b - PALACE.b - 1.5) < 5)) add(item, a, b, Math.floor(hash(i, j, 761) * 2.99));
  }

  // --- both southern islands grow what the first island grows: groves, bushes, flowers, stones and some blossom
  next = 7 * LATER;
  const huts = [...props.values()].filter((p) => p.item === "beachHut");
  for (let j = 2; j < n - 3; j++) for (let i = 2; i < n - 3; i++) {
    const a = i + 0.5, b = j + 0.5, h = hash(i, j, 780), rise = coneAt(hills, a * 16, b * 16), far = inWest(a, b) && Math.hypot(a - ARUNIKA.a, b - ARUNIKA.b) > 25;
    if (mat[at(i, j)] !== Mat.Savanna || rise > 34 || onTrail(a * 16, b * 16)) continue;
    let ok = true;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (mat[at(i + p, j + q)] !== Mat.Savanna) ok = false;
    // Room in front of the palace and the barns, and a clear view of the race.
    if (!ok || (a > PALACE.a - 5 && a < PALACE.a + 9 && b > PALACE.b - 4 && b < PALACE.b + 10) || (a > BARNS.a - 2 && a < BARNS.a + 9 && Math.abs(b - BARNS.b + 1) < 5) || (a > RACE.a0 - 3 && a < RACE.a1 + 4 && Math.abs(b - RACE.b - 1.5) < 5)) continue;
    const grove = noise(a / 6.5, b / 6.5, 781) > (far ? 0.6 : 0.74);
    const item: ItemId | null = grove && h < 0.4 ? (h < 0.24 ? "cedar" : "pine") : h < 0.07 ? "bush" : h < 0.16 ? "flowers" : h < 0.18 ? "rocks" : h < (far ? 0.225 : 0.192) && rise === 0 ? "sakura" : null;
    // Tall trees keep away from the houses.
    if ((item === "cedar" || item === "pine") && huts.some((p) => Math.hypot(p.a - a, p.b - b) < 3.6)) continue;
    if (item && !inUse(a, b, item === "flowers" ? 1 : item === "sakura" ? 2 : 1.4)) add(item, a, b, Math.floor(hash(i, j, 782) * 2.99));
  }

  // --- daily life on the first island: somewhere to eat, to shop and to play, and two buffalo by the fields
  next = 8 * LATER;
  for (const [item, a, b, v, f] of [["warung", 59, 68.5, 0, 0], ["lapak", 51.6, 63.6, 0, 1], ["lapak", 51.6, 67.8, 1, 1], ["playground", 63.2, 75.1, 0, 0], ["buffalo", 65.5, 90.5, 0, 0], ["buffalo", 58.5, 91, 1, 1]] as const) {
    // Bushes and stones that stood there make room.
    for (const [id, p] of props) if (["bush", "rocks", "flowers"].includes(p.item) && Math.hypot(p.a - a, p.b - b) < (item === "buffalo" ? 1 : 2.4)) props.delete(id);
    add(item, a, b, v, f);
  }
  // Every release that seeds objects starts a new block: what a player placed counts on from the end of the one before.
  next = 9 * LATER;
  for (const [id, p] of props) if (["bush", "rocks", "flowers", "cedar"].includes(p.item) && Math.abs(p.a - MUSALA_AT.a - 1) < 4 && Math.abs(p.b - MUSALA_AT.b) < 3) props.delete(id);
  add("musala", MUSALA_AT.a, MUSALA_AT.b, 0, 1); add("fox", MUSALA_AT.a + 2.6, MUSALA_AT.b - 2.2, 0, 1);
  // The musala stands at the foot of the only stairs up the western hill, so there is a second flight in the south.
  const flight: Stairs = { a: 38.5, b: 73.9, width: 1.25, steps: 5, turn: 0 };
  for (const [id, p] of props) if (Math.abs(p.a - flight.a) < 1.7 && p.b > flight.b - 1.8 && p.b < flight.b + 3.4) props.delete(id);
  w.stairs.push(flight);
  // The road goes round the farmhouse by the market, and no house stands on a road or in a field.
  for (let a = 52; a < 63; a++) for (const b of [72, 73]) if (b === 72 || a < 58) w.mat[b * w.size + a] = Mat.Path;
  for (const p of props.values()) if (isHouse(p.item)) {
    const f = footprintOf(p.item, p.facing), under: number[] = [];
    let ground: number = Mat.Grass;
    for (let j = Math.floor(p.b + (f.b0 - 5) / TILE); j <= Math.floor(p.b + (f.b1 + 5) / TILE); j++) for (let i = Math.floor(p.a + (f.a0 - 5) / TILE); i <= Math.floor(p.a + (f.a1 + 5) / TILE); i++) { const m = w.mat[j * w.size + i]; if (OPEN.has(m)) under.push(j * w.size + i); else if (m === Mat.Savanna) ground = m; }
    for (const k of under) w.mat[k] = ground;
  }
  // --- the goods harbour, at the end of the road through the fields
  next = 10 * LATER;
  const haul = curve([[91, 96.5], [94.5, 101], [98.6, 105], [100, 111]]), size = w.size, off = (a: number, b: number) => Math.min(...haul.map(([x, y]) => Math.hypot(x - a, y - b)));
  for (let j = 94; j < 111; j++) for (let i = 88; i < 104; i++) { const k = j * size + i; if (w.mat[k] && !w.level[k] && off(i + 0.5, j + 0.5) < 1.05) w.mat[k] = Mat.Path; }
  for (const [id, p] of props) if (id < next && (off(p.a, p.b) < 2 || (p.a > PORT_AT.a - 3.6 && p.a < PORT_AT.a + 5.2 && p.b > PORT_AT.b - 2.4 && p.b < PORT_AT.b + 2.4))) props.delete(id);
  add("pier", PORT_PIER.a, PORT_PIER.b, 0, 1); add("port", PORT_AT.a, PORT_AT.b); add("paperLantern", 102, 109.4);
  terrace(w, hills);
  return w;
}
/** The mountain of Baramaya, for its smoke: its middle, and how high the crater lies over the sea in pixels. */
export const VOLCANO = { a: 212, b: 57.4, h: 118 };
export const isPeak = (item: ItemId): boolean => item === "volcano" || item === "crag";
/** Tiles that changed when the cones became terraces. */
export const onTerraces = (a: number, b: number): boolean => [[212, 57.4, 11], [205.7, 85.3, 6], [218.7, 91.2, 5], [226.4, 87.1, 5.2], [221.4, 111, 4.8], [229.5, 49.8, 5.4], [239.9, 43, 5.6], [248.4, 65.1, 4.6], [235.8, 30.9, 4.6], [201, 65.7, 3.6]].some(([x, y, r]) => Math.hypot(a - x, b - y) < r);

/** Cut the hills of the southern islands into terraces with walls and stairs, like those of the first island. */
function terrace(w: World, hills: Hill[]): void {
  const { size: n, mat, level, props } = w, at = (i: number, j: number) => j * n + i, all = [...props.values()];
  const PLANTS = ["bush", "flowers", "rocks", "cedar", "pine", "palm", "mangrove", "sakura"], built = all.filter((p) => !PLANTS.includes(p.item) && p.item !== "buffalo" && isWarm(p.a, p.b));
  const far = (h: { a: number; b: number }, a: number, b: number) => Math.hypot(a - h.a, b - h.b), tiles: number[] = [];
  const volcano = hills.find((h) => h.r === 9)!;
  for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) {
    const k = at(i, j);
    if (!onTerraces(i + 0.5, j + 0.5)) continue;
    // The old way up the mountain ends at its foot.
    if (mat[k] === Mat.Path && far(volcano, i + 0.5, j + 0.5) < 8.4) mat[k] = Mat.Savanna;
    if (mat[k] === Mat.Savanna) tiles.push(k);
  }
  const low = (i: number, j: number) => { for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if ([Mat.Path, Mat.Mud].includes(mat[at(i + p, j + q)])) return true; return built.some((p) => Math.abs(p.a - i - 0.5) < 2.6 && Math.abs(p.b - j - 0.5) < 2.6); };
  const flat = new Set(tiles.filter((k) => low(k % n, Math.floor(k / n))));
  // Low, broad steps of uneven width: the summit above them makes the mountain, not a stack of walls.
  const crags = hills.filter((h) => h !== volcano && h.a > 180 && h.h > 44), cramped = (h: Hill) => crags.includes(h) && tiles.some((k) => flat.has(k) && far(h, (k % n) + 0.5, Math.floor(k / n) + 0.5) < 2.6);
  // A crag among houses or beside a road stands on the level ground.
  const ledge = (h: Hill) => (cramped(h) ? 0 : h.h < 30 ? 1 : 2);
  const skirts = [{ ...VOLCANO, r: 6.6, step: 1.3, top: 2 }, ...hills.filter((h) => h.a > 180 && h !== volcano).map((h) => ({ a: h.a, b: h.b, r: crags.includes(h) ? 3.4 : h.r * 0.42, step: crags.includes(h) ? 1.1 : 1.5, top: ledge(h) })).filter((s) => s.top)];
  for (const k of tiles) {
    const a = (k % n) + 0.5, b = Math.floor(k / n) + 0.5, wild = (fbm(a / 4.5, b / 4.5, 811) - 0.5) * 3;
    let l = 0;
    for (const s of skirts) { const d = far(s, a, b) - s.r; l = Math.max(l, d < 0 ? s.top : Math.min(s.top, Math.ceil(s.top - (d + wild) / s.step))); }
    // Toward the beach the walls step back unevenly, or the coast would cut them straight.
    if (l && [1, -1, n, -n, n + 1, -n - 1, n - 1, 1 - n].some((q) => mat[k + q] < Mat.Grass)) l -= noise(a / 1.7, b / 1.7, 815) > 0.5 ? 2 : 1;
    if (flat.has(k) || l < 0) l = 0;
    level[k] = l;
    if (l > 1 && far(volcano, a, b) < 10 && noise(a / 3, b / 3, 812) > 0.55) mat[k] = Mat.Rock;
  }
  // No posts and no slivers: ground that stands out over three of its neighbours sinks to theirs.
  for (let pass = 0; pass < 3; pass++) for (const k of tiles) { const by = [1, -1, n, -n].map((q) => level[k + q]).sort((x, y) => x - y); if (level[k] > by[2]) level[k] = by[2]; }
  // --- one flight for each hill, from its top to the foot
  const lane = (turn: 0 | 1, along: number, across: number) => (turn ? at(along, across) : at(across, along));
  const flight = (h: { a: number; b: number }, turns: (0 | 1)[], wide: number): boolean => {
    const summit = level[at(Math.floor(h.a), Math.floor(h.b))];
    if (summit) for (const turn of turns) for (const off of [0, 1, -1, 2, -2, 3, -3]) {
      const across = Math.floor(turn ? h.b : h.a) + off;
      let edge = Math.floor(turn ? h.a : h.b);
      if (level[lane(turn, edge, across)] !== summit) continue;
      while (level[lane(turn, edge, across)] === summit) edge++;
      const foot = Math.floor(edge + summit * 1.25 + 0.35);
      let ok = true;
      for (let v = edge; v <= foot + 1 && ok; v++) for (let u = across - 1; u <= across + 1 && ok; u++) { const k = lane(turn, v, u); ok = !!mat[k] && (v < foot || !level[k]); }
      if (!ok || built.some((p) => { const [v, u] = turn ? [p.a, p.b] : [p.b, p.a]; return v > edge - 2 && v < foot + 2 && Math.abs(u - across - 0.5) < 2.4; })) continue;
      for (let v = edge - 2; v < edge; v++) for (let u = across - 1; u <= across + 1; u++) { const k = lane(turn, v, u); if (mat[k]) level[k] = summit; }
      w.stairs.push(turn ? { a: edge, b: across + 0.5, width: wide, steps: summit * 5, turn } : { a: across + 0.5, b: edge, width: wide, steps: summit * 5, turn });
      return true;
    }
    return false;
  };
  flight(volcano, [1, 0], 1.75);
  for (const h of hills) if (h.a > 180 && h !== volcano) flight(h, [1, 0], 1.25);

  const peaks: [ItemId, number, number, number][] = [["volcano", VOLCANO.a, VOLCANO.b, 0], ...crags.map((h, i): [ItemId, number, number, number] => ["crag", h.a, h.b, i % 3])];
  const underPeak = (a: number, b: number) => peaks.some(([item, x, y]) => Math.hypot(a - x, b - y) < def(item).footprint.a1 / TILE * 1.33 + 0.4);
  // What stood on a slope and would now hang over an edge, or stand on the stairs, is gone. The rest stands on its ledge.
  const even = (a: number, b: number) => { const i = Math.floor(a), j = Math.floor(b); for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (level[at(i + p, j + q)] !== level[at(i, j)] || !mat[at(i + p, j + q)]) return false; return true; };
  const onStairs = (a: number, b: number) => w.stairs.some((s) => { const [v, u] = s.turn ? [a - s.a, b - s.b] : [b - s.b, a - s.a]; return Math.abs(u) < s.width / 2 + 0.9 && v > -1.6 && v < s.steps / 4 + 1.6; });
  for (const p of all) if (PLANTS.includes(p.item) && onTerraces(p.a, p.b) && (!even(p.a, p.b) || onStairs(p.a, p.b) || underPeak(p.a, p.b))) props.delete(p.id);
  let next = 11 * LATER;
  // Nothing but grass, flowers and a few bushes at the foot grows on the hill of Arunika.
  // No tree stands between it and the village, so it is seen from the pier.
  for (const p of all) if (PLANTS.includes(p.item) && p.item !== "flowers" && hillAt(p.a * TILE, p.b * TILE) || ["sakura", "pine", "cedar"].includes(p.item) && far(HILLTOP, p.a, p.b) < 15) props.delete(p.id);
  for (const [x, y] of [[190, 164], [222, 171], [262, 166], [287, 160], [296, 163]]) { const [a, b] = spot(x, y); peaks.push(["bush", Math.round(a * 4) / 4, Math.round(b * 4) / 4, 1]); }
  for (const [item, a, b, variant] of peaks) { props.set(next, { id: next, item, a, b, variant, facing: 0 }); next++; }
  for (const k of tiles) {
    const i = k % n, j = Math.floor(k / n), h = hash(i, j, 813), a = i + 0.5, b = j + 0.5, l = level[k];
    const room = [1, -1, n, -n].every((q) => level[k + q] === l), item: ItemId | null = mat[k] === Mat.Rock ? (h < 0.12 ? "rocks" : null) : h < 0.12 ? "rocks" : h < 0.4 ? "bush" : h < 0.6 ? "flowers" : h < 0.7 && even(a, b) ? "pine" : null;
    if (!l || !item || !room || onStairs(a, b) || underPeak(a, b) || [...props.values()].some((p) => Math.hypot(p.a - a, p.b - b) < 1.5)) continue;
    props.set(next, { id: next, item, a, b, variant: Math.floor(hash(i, j, 814) * 2.99), facing: 0 }); next++;
  }
  // Where the cedars meet the beach: the wood that Goro wants to build in.
  next = 12 * LATER;
  for (let j = 101; j < 108; j++) for (let i = 52; i < 80; i++) {
    const a = i + 0.2 + hash(i, j, 821) * 0.6, b = j + 0.2 + hash(i, j, 822) * 0.6;
    if (((a - 65) / 14) ** 2 + ((b - 104.4) / 4.4) ** 2 > 1 || mat[at(i, j)] !== Mat.Grass || hash(i, j, 823) > 0.94) continue;
    // A clearing stays open for whoever stands there, and the way down to the beach.
    if (Math.hypot(a - 62, b - 103.4) < 1.5 || Math.abs(a - 71) < 0.8 || [...props.values()].some((p) => Math.hypot(p.a - a, p.b - b) < (p.item === "flowers" || p.item === "bush" ? 0.8 : 1.25))) continue;
    props.set(next, { id: next, item: "cedar", a: Math.round(a * 8) / 8, b: Math.round(b * 8) / 8, variant: Math.floor(hash(i, j, 824) * 2.99), facing: 0 }); next++;
  }
}
/** The shed of the goods harbour and its pier, and the berths beside the pier. */
export const PORT_AT = { a: 95.4, b: 107.4 }, PORT_PIER = { a: 100, b: 112.6 };
export const BERTHS = [{ a: 101.9, b: 114 }, { a: 98.1, b: 114.6 }, { a: 101.9, b: 118.6 }, { a: 98.1, b: 119.2 }] as const;
/** Ground that stays open: no house on a road or in a rice field. Gates may stand over a road. */
export const OPEN: ReadonlySet<number> = new Set([Mat.Path, Mat.Paddy]);
export const isHouse = (item: ItemId): boolean => { const { category } = def(item); return category === "Public" || (category === "Houses" && item !== "torii" && item !== "gapura"); };
/** The musala of the first island, beside the path across from the market. */
export const MUSALA_AT = { a: 42.8, b: 66.2 };
/** The other lantern of the story. */
export const SECOND = { a: 146.5, b: 129 };
