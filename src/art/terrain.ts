import { hillAt, isWarm, Mat, onTrail, PEAK, type World } from "../engine/world";
import { Bitmap, cleanup } from "./bitmap";
import { LEVEL, SUN, TILE } from "./iso";
import { bayer, cell, fbm, hash, noise } from "./noise";
import { R, step } from "./palette";

/** Heightfield samples per ground unit. 2 keeps organic edges free of 2 px stair-steps. */
const G = 2;
/** Field pages cover 4x4 tiles. */
const FT = 4, FU = FT * TILE, FN = FU * G;
/** Shore pages cover 8x8 tiles. */
const WT = 8, WU = WT * TILE;
/** Shore distances are exact up to this many units; beyond it is open sea. */
const REACH = 85;
/** Material of stairs. */
export const STONE = 11;
/** Terrain is baked in square pieces of the screen plane, so culling and caching are trivial. */
export const CHUNK = 256;
/** Extra rim around a piece, so edges, cleanup and contact lines see their neighbours. */
const RIM = 10;

export const enum Kind { Water, Sand, Grass, Path, Plaza, Paddy, Rock, Snow, Savanna, Mud, Cliff, Stone }
export type TuftSpot = { x: number; y: number; a: number; b: number; key: number };
export type ChunkBake = {
  /** RGBA: palette index, shade flag, 0, opaque where there is land. */
  ground: Uint8Array;
  /** RGBA: distance to land x3, fresh water flag, waterfall (255, red is then the height over its foot x3) or churning water (128). */
  shore: Uint8Array;
  tufts: TuftSpot[];
};
type Field = { H: Uint8Array; M: Uint8Array };
type Shore = { land: Float32Array; water: Float32Array } | null;

/** Quadratic B-spline weights of three neighbouring tiles, for a position inside the middle one. */
const spline = (t: number): [number, number, number] => [0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2];

/** Exact Euclidean distance to the nearest set cell (Felzenszwalb), in cells. */
export function distance(set: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e8, out = new Float32Array(w * h), n = Math.max(w, h);
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < out.length; i++) out[i] = set[i] ? 0 : INF;
  const pass = (start: number, stride: number, len: number) => {
    for (let q = 0; q < len; q++) f[q] = out[start + q * stride];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s: number;
      do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      out[start + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < w; x++) pass(x, w, h);
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  return out.map(Math.sqrt);
}

export class Terrain {
  private readonly n: number;
  /** Pages reach one page past the world on every side. */
  private readonly pages: number;
  private readonly shorePages: number;
  private readonly fields: (Field | undefined)[];
  private readonly shores: (Shore | undefined)[];

  /** Per tile, how many levels the smooth hills add at least and at most. */
  private readonly rise = new Map<number, [number, number]>();

  private readonly volcanoes: World["hills"];

  constructor(readonly world: World) {
    this.volcanoes = world.hills.filter((h) => h.crater);
    this.n = world.size;
    for (const h of world.hills) for (let j = Math.floor(h.b - h.r); j <= h.b + h.r; j++) for (let i = Math.floor(h.a - h.r); i <= h.a + h.r; i++) {
      let lo = 1e9, hi = 0;
      for (let q = 0; q <= 4; q++) for (let p = 0; p <= 4; p++) { const v = hillAt(world.hills, (i + p / 4) * TILE, (j + q / 4) * TILE); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi) this.rise.set(j * this.n + i, [Math.floor(lo / LEVEL), Math.ceil((hi + 2) / LEVEL)]);
    }
    this.pages = world.size / FT + 4;
    this.fields = new Array(this.pages ** 2);
    this.shorePages = world.size / WT + 2;
    this.shores = new Array(this.shorePages ** 2);
  }

  private tile(grid: Uint8Array, i: number, j: number): number {
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? 0 : grid[j * this.n + i];
  }
  private page(a: number, b: number): number {
    const i = Math.floor(a / FU) + 2, j = Math.floor(b / FU) + 2;
    return i < 0 || j < 0 || i >= this.pages || j >= this.pages ? -1 : j * this.pages + i;
  }

  // --- heightfield and material, sampled lazily ---------------------------------------------------

  private fieldAt(k: number): Field {
    return (this.fields[k] ??= this.sample((k % this.pages) - 2, Math.floor(k / this.pages) - 2));
  }
  private sample(pi: number, pj: number): Field {
    const { mat, level, stairs } = this.world, H = new Uint8Array(FN * FN), M = new Uint8Array(FN * FN), cells = TILE * G, tall = new Float64Array(PEAK + 1);
    const m = (i: number, j: number) => this.tile(mat, i, j), l = (i: number, j: number) => this.tile(level, i, j);
    for (let tj = 0; tj < FT; tj++)
      for (let ti = 0; ti < FT; ti++) {
        const i = pi * FT + ti, j = pj * FT + tj, m0 = m(i, j), l0 = l(i, j);
        const near: { m: number; l: number }[] = [];
        for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) near.push({ m: m(i + p, j + q), l: l(i + p, j + q) });
        const high = near.some((t) => !t.m && t.l > 0);
        const calm = near.every((t) => t.m === m0 && t.l === l0);
        for (let y = tj * cells; y < (tj + 1) * cells; y++) {
          // Most tiles sit inside one material: nothing to interpolate.
          if (calm) { const o = y * FN + ti * cells; M.fill(m0, o, o + cells); if (l0) H.fill(l0 * LEVEL, o, o + cells); continue; }
          for (let x = ti * cells; x < (ti + 1) * cells; x++) {
            const a = pi * FU + x / G, b = pj * FU + y / G, o = y * FN + x;
            // Marching squares over tile data: tiles are samples, an outline is the 0.5 contour of their
            // B-spline interpolation. The world-space wobble makes it look hand drawn, and because it never
            // depends on the tile or the page there is no seam to hide.
            const wx = spline((x - ti * cells) / cells - 0.5), wy = spline((y - tj * cells) / cells - 0.5);
            let dry = 0, green = 0, pathy = 0, paved = 0, farmed = 0, rocky = 0, snowy = 0, golden = 0, muddy = 0;
            tall.fill(0);
            for (let k = 0; k < 9; k++) {
              const t = near[k], f = wx[k % 3] * wy[(k / 3) | 0];
              if (t.m >= Mat.Sand) dry += f;
              if (t.m >= Mat.Grass) green += f;
              if (t.m === Mat.Path) pathy += f; else if (t.m === Mat.Plaza) paved += f; else if (t.m === Mat.Paddy) farmed += f; else if (t.m === Mat.Savanna) golden += f; else if (t.m === Mat.Mud) muddy += f;
              if (t.m === Mat.Rock || t.m === Mat.Snow) rocky += f;
              if (t.m === Mat.Snow) snowy += f;
              tall[t.l] += f;
            }
            const soft = fbm(a / 26, b / 26, 11) - 0.5, crisp = noise(a / 5, b / 5, 12) - 0.5;
            const lift = soft * 0.24 + crisp * 0.05, wet = dry + soft * (high ? 0.2 : 0.7) * (dry < 1 ? 1 : 0) < 0.5;
            // Water lies at sea level, except where the river comes down the mountain.
            if (wet && !high) continue;
            let up = PEAK, share = tall[PEAK];
            while (up > 0 && share + lift < 0.5) share += tall[--up];
            H[o] = up * LEVEL;
            if (wet) continue;
            let v = green < 1 && green + soft * 0.5 + crisp * 0.16 < 0.5 ? Mat.Sand : Mat.Grass;
            if (farmed + crisp * 0.06 >= 0.5 && v === Mat.Grass) v = Mat.Paddy;
            if (rocky + crisp * 0.3 >= 0.36) v = snowy + crisp * 0.3 >= rocky * 0.5 ? Mat.Snow : Mat.Rock;
            if (v === Mat.Grass && golden + pathy + paved + muddy + soft * 0.3 >= 0.5 && golden) v = Mat.Savanna;
            if (muddy + crisp * 0.12 >= 0.5) v = Mat.Mud;
            if (pathy + soft * 0.16 + crisp * 0.2 >= 0.5) v = Mat.Path;
            if (paved + soft * 0.12 >= 0.5) v = Mat.Plaza;
            M[o] = v;
          }
        }
      }
    if (this.world.hills.some((h) => h.a + h.r > pi * FT && h.a - h.r < (pi + 1) * FT && h.b + h.r > pj * FT && h.b - h.r < (pj + 1) * FT))
      for (let o = 0; o < H.length; o++) if (M[o]) H[o] += Math.round(hillAt(this.world.hills, pi * FU + (o % FN) / G, pj * FU + Math.floor(o / FN) / G));
    // Stairs: stone steps with low side walls, cut into a cliff facing +b.
    for (const s of stairs) {
      // Work in the flight's own axes: `across` it and `along` it, downhill.
      const top = (s.turn ? s.a : s.b) * TILE, mid = (s.turn ? s.b : s.a) * TILE, hw = (s.width * TILE) / 2, tread = 4, rise = 4, run = s.steps * tread;
      const beyond = run / TILE + 0.35, base = (s.turn ? l(Math.floor(s.a + beyond), Math.floor(s.b)) : l(Math.floor(s.a), Math.floor(s.b + beyond))) * LEVEL, up = base + s.steps * rise;
      const u0 = (s.turn ? pj : pi) * FU, v0 = (s.turn ? pi : pj) * FU;
      if (mid + 24 < u0 || mid - 24 > u0 + FU || top + run + 20 < v0 || top - 24 > v0 + FU) continue;
      for (let y = 0; y < FN; y++)
        for (let x = 0; x < FN; x++) {
          const along = v0 + (s.turn ? x : y) / G, side = Math.abs(u0 + (s.turn ? y : x) / G - mid), o = y * FN + x;
          if (side > hw + 3 || along < top - 8 || along >= top + run) continue;
          const wall = side > hw;
          if (along < top) { if (H[o] >= up && along < top - 3) continue; H[o] = wall ? up + 2 : up; }
          else H[o] = Math.max(base, Math.round(up - (Math.floor((along - top) / tread) + 1) * rise)) + (wall ? 4 : 0);
          M[o] = STONE;
        }
    }
    return { H, M };
  }
  private read(a: number, b: number, what: "H" | "M"): number {
    const k = this.page(a, b);
    if (k < 0) return 0;
    return this.fieldAt(k)[what][(Math.floor(b * G) & (FN - 1)) * FN + (Math.floor(a * G) & (FN - 1))];
  }
  height(a: number, b: number): number { return this.read(a, b, "H"); }
  mat(a: number, b: number): number { return this.read(a, b, "M"); }

  // --- distance to the waterline --------------------------------------------------------------------

  private shoreAt(k: number): Shore {
    const known = this.shores[k];
    if (known !== undefined) return known;
    const pi = (k % this.shorePages) - 1, pj = Math.floor(k / this.shorePages) - 1, far = 6;
    let wet = false, dry = false;
    for (let j = pj * WT - far; j < (pj + 1) * WT + far && !(wet && dry); j++) for (let i = pi * WT - far; i < (pi + 1) * WT + far; i++) if (this.tile(this.world.mat, i, j)) dry = true; else wet = true;
    if (!(wet && dry)) return (this.shores[k] = null);
    const pad = REACH + 3, w = WU + 1 + pad * 2, land = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) land[y * w + x] = this.mat(pi * WU + x - pad, pj * WU + y - pad) ? 1 : 0;
    const crop = (d: Float32Array) => {
      const out = new Float32Array((WU + 1) ** 2);
      for (let y = 0; y <= WU; y++) out.set(d.subarray((y + pad) * w + pad, (y + pad) * w + pad + WU + 1), y * (WU + 1));
      return out;
    };
    return (this.shores[k] = { land: crop(distance(land, w, w)), water: crop(distance(land.map((v) => 1 - v), w, w)) });
  }
  /** Units to the nearest land (seen from water) or water (seen from land). */
  private toShore(a: number, b: number, what: "land" | "water"): number {
    const p = Math.floor(a / WU) + 1, q = Math.floor(b / WU) + 1;
    const s = p < 0 || q < 0 || p >= this.shorePages || q >= this.shorePages ? null : this.shoreAt(q * this.shorePages + p);
    if (!s) return REACH;
    const x = a - (p - 1) * WU, y = b - (q - 1) * WU, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, d = s[what], w = WU + 1, o = j * w + i;
    return (d[o] * (1 - u) + d[o + 1] * u) * (1 - v) + (d[o + w] * (1 - u) + d[o + w + 1] * u) * v;
  }
  /** Rice that is gone for the story only, in tiles. */
  eaten: { a0: number; a1: number; b0: number; b1: number } | null = null;
  /** Rice that still stands in water when everything else is dry. */
  watered: Terrain["eaten"] = null;
  private isWatered(a: number, b: number): boolean { const e = this.watered; return !!e && a >= e.a0 * TILE && a < e.a1 * TILE && b >= e.b0 * TILE && b < e.b1 * TILE; }
  /** On paddies the fresh-water flag means the rice was harvested. */
  isCut(a: number, b: number): boolean {
    const e = this.eaten;
    // Ragged at the end, where she stopped in every row.
    if (e && b >= e.b0 * TILE && b < e.b1 * TILE && a >= e.a0 * TILE && a < (e.a1 - hash(Math.floor(b / 5), 0, 147) * 2.5) * TILE) return true;
    return this.tile(this.world.fresh, Math.floor(a / TILE), Math.floor(b / TILE)) === 1;
  }
  freshAt(a: number, b: number): number {
    const i = Math.floor(a / TILE), j = Math.floor(b / TILE);
    if (!this.tile(this.world.mat, i, j)) return this.tile(this.world.fresh, i, j);
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (this.tile(this.world.fresh, i + p, j + q) && !this.tile(this.world.mat, i + p, j + q)) return 1;
    return 0;
  }

  // --- editing ----------------------------------------------------------------------------------------

  /** Forget cached samples around a changed tile. `shore`: the waterline may have moved. */
  touch(i: number, j: number, shore: boolean): void {
    const drop = (cache: unknown[], tiles: number, rim: number, across: number, r: number) => {
      for (let y = Math.floor((j - r) / tiles); y <= Math.floor((j + r) / tiles); y++) for (let x = Math.floor((i - r) / tiles); x <= Math.floor((i + r) / tiles); x++)
        if (x >= -rim && y >= -rim && x < across - rim && y < across - rim) cache[(y + rim) * across + x + rim] = undefined;
    };
    drop(this.fields, FT, 2, this.pages, 1);
    if (shore) drop(this.shores, WT, 1, this.shorePages, 7);
  }

  // --- what is where on screen ------------------------------------------------------------------------

  /** Ground point seen at a world pixel. */
  pick(X: number, Y: number): { a: number; b: number; h: number } {
    for (let z = PEAK * LEVEL + 6; z >= 0; z -= 0.5) {
      const a = Y + z + X / 2, b = Y + z - X / 2, h = this.height(a, b);
      if (h >= z) return { a, b, h };
    }
    return { a: Y + X / 2, b: Y - X / 2, h: 0 };
  }

  /** Lowest and highest level this block of pixels could see. If equal, no ray needs casting. */
  private levels(X: number, Y: number, r: number): [number, number] {
    let lo = 9, hi = 0;
    for (let z = 0; z <= PEAK * LEVEL + 24; z += 8) {
      const i0 = Math.floor((Y + z + X / 2 - r) / TILE) - 1, i1 = Math.floor((Y + z + X / 2 + r) / TILE) + 1;
      const j0 = Math.floor((Y + z - X / 2 - r) / TILE) - 1, j1 = Math.floor((Y + z - X / 2 + r) / TILE) + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const l = this.tile(this.world.level, i, j), up = this.rise.get(j * this.n + i);
        lo = Math.min(lo, l + (up?.[0] ?? 0));
        hi = Math.max(hi, l + (up?.[1] ?? 0));
      }
    }
    return [lo, hi];
  }

  /** Highest level that could throw a shadow on this block: a look toward the sun. */
  private shading(a: number, b: number): number {
    let hi = 0;
    for (let t = 0; t <= PEAK * LEVEL; t += TILE) {
      const i = Math.floor((a - SUN.a * t) / TILE), j = Math.floor((b - SUN.b * t) / TILE);
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const l = this.tile(this.world.level, i + p, j + q) + (this.rise.get((j + q) * this.n + i + p)?.[1] ?? 0); if (l > hi && l * LEVEL > t - 2 * TILE) hi = l; }
    }
    return hi;
  }

  /** How much a hillside faces the sun: 0 on level ground, up to about 1 either way. */
  private sunny(a: number, b: number): number {
    if (!this.rise.has(Math.floor(b / TILE) * this.n + Math.floor(a / TILE))) return 0;
    const { hills } = this.world, da = hillAt(hills, a + 2, b) - hillAt(hills, a - 2, b), db = hillAt(hills, a, b + 2) - hillAt(hills, a, b - 2);
    return ((da * SUN.a + db * SUN.b) / 4 / Math.hypot(SUN.a, SUN.b)) * 1.1;
  }

  /** Nothing but open sea in this piece. */
  isOpenSea(cx: number, cy: number): boolean {
    for (let y = -16; y <= CHUNK + PEAK * LEVEL + 20; y += 12) for (let x = -16; x <= CHUNK + 16; x += 12) {
      const X = cx * CHUNK + x, Y = cy * CHUNK + y, i = Math.floor((Y + X / 2) / TILE), j = Math.floor((Y - X / 2) / TILE);
      for (const [p, q] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]]) if (this.tile(this.world.mat, i + p, j + q)) return false;
    }
    return true;
  }

  /** Draw one piece. Yields often, so the caller can spread the work over frames. */
  *bake(cx: number, cy: number): Generator<void, ChunkBake> {
    const w = CHUNK + RIM * 2, h = w, x0 = cx * CHUNK - RIM, y0 = cy * CHUNK - RIM, walk = this.world.walk * TILE;
    const bmp = new Bitmap(w, h), kind = new Uint8Array(w * h), dist = new Uint8Array(w * h).fill(255), fresh = new Uint8Array(w * h), fall = new Uint8Array(w * h), high = new Uint8Array(w * h);
    const A = new Float32Array(w * h), B = new Float32Array(w * h), below = new Float32Array(w * h), lit = new Uint8Array(w * h);
    /** Highest ground nearby, 0 where all is flat. */
    const top = new Uint8Array(w * h);

    // Pass 1: what does each pixel see?
    const S = 12;
    for (let by = 0; by < h; by += S) {
      for (let bx = 0; bx < w; bx += S) {
        const mx = bx + x0 + S / 2, my = by + y0 + S / 2, [lo, hi] = this.levels(mx, my, S);
        let shade = 0;
        for (let l = lo; l <= hi; l++) shade = Math.max(shade, this.shading(my + l * LEVEL + mx / 2, my + l * LEVEL - mx / 2));
        for (let y = by; y < Math.min(h, by + S); y++)
          for (let x = bx; x < Math.min(w, bx + S); x++) {
            const X = x + x0 + 0.5, Y = y + y0 + 0.5, i = y * w + x;
            let z = lo * LEVEL, a = Y + z + X / 2, b = Y + z - X / 2, hh = z;
            if (lo !== hi) {
              for (z = hi * LEVEL + 6; z >= 0; z -= 0.5) {
                a = Y + z + X / 2; b = Y + z - X / 2; hh = this.height(a, b);
                if (hh >= z) break;
              }
              z = Math.max(z, 0);
            }
            if (shade > lo) top[i] = shade * LEVEL;
            const m = this.mat(a, b);
            A[i] = a; B[i] = b;
            if (m === Mat.Water && hh - z >= 1) {
              fall[i] = 255; fresh[i] = 1;
              dist[i] = Math.min(255, Math.round((z - Math.min(this.height(a + 9, b + 5), this.height(a + 4, b + 12))) * 3));
              continue;
            }
            if (m === Mat.Water) {
              // Water just below a fall boils.
              for (let t = 2; t < 13 && !fall[i]; t += 3) if (this.height(a, b - t) > hh + 4 && this.mat(a, b - t) === Mat.Water) fall[i] = 128;
              const d = this.toShore(a, b, "land");
              // The warm islands stand on a wide shelf of clear, shallow water: their shore counts as nearer than it is.
              dist[i] = Math.min(255, Math.round((d > 6 && isWarm(a / TILE, b / TILE) ? 6 + (d - 6) * 0.75 : d) * 3));
              if (d < REACH) fresh[i] = this.freshAt(a, b);
              continue;
            }
            // On a smooth hill the ray always lands a little inside; that is a slope, not a wall.
            const face = hh - z >= (this.rise.has(Math.floor(b / TILE) * this.n + Math.floor(a / TILE)) ? 5 : 1);
            kind[i] = m === STONE ? Kind.Stone : face ? Kind.Cliff : m;
            if (!face) continue;
            below[i] = hh - z;
            high[i] = m === Mat.Snow ? 2 : m === Mat.Rock || hh > 3 * LEVEL ? 1 : 0;
            // Which way does the wall look? Compare the drop on both sides, widened to ignore wobble.
            let na = 0, nb = 0;
            for (const d of [4, 8, 13]) { na += this.height(a - d, b) - this.height(a + d, b); nb += this.height(a, b - d) - this.height(a, b + d); }
            lit[i] = nb / (Math.hypot(na, nb) || 1) > 0.82 ? 2 : nb > na ? 1 : 0;
          }
      }
      yield;
    }
    // Small wobbles must not flip a sliver of wall to another light value: take the majority along the row.
    const rawLit = lit.slice();
    for (let i = 0; i < lit.length; i++) {
      if (!below[i]) continue;
      const votes = [0, 0, 0];
      for (let d = -9; d <= 9; d++) if (below[i + d]) votes[rawLit[i + d]]++;
      lit[i] = votes.indexOf(Math.max(...votes));
    }

    // Pass 2: color.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x, k = kind[i], a = A[i], b = B[i], X = x + x0, Y = Math.round((a + b) / 2);
        if (k === Kind.Grass) bmp.px[i] = grass(X, Y);
        else if (k === Kind.Sand) bmp.px[i] = sand(X, Y, this.toShore(a, b, "water"));
        else if (k === Kind.Mud) bmp.px[i] = mud(a, b, X, Y);
        else if (k === Kind.Savanna) bmp.px[i] = savanna(X, Y, a, b, this.sunny(a, b), hillAt(this.volcanoes, a, b));
        else if (k === Kind.Path) bmp.px[i] = step(path(X, Y), Math.min(0, Math.round(this.sunny(a, b) * 1.5)));
        else if (k === Kind.Paddy) bmp.px[i] = paddy(a, b, X, Y, this.isCut(a, b), this.isWatered(a, b));
        else if (k === Kind.Rock) bmp.px[i] = rock(X, Y);
        else if (k === Kind.Snow) bmp.px[i] = snow(X, Y);
        else if (k === Kind.Plaza) bmp.px[i] = plaza(a, b, walk);
        else if (k === Kind.Cliff) bmp.px[i] = high[i] ? crag(X, below[i], lit[i], high[i] === 2) : cliff(X, below[i], lit[i]);
        else if (k === Kind.Stone) bmp.px[i] = stairs(a, b, below[i], lit[i]);
      }
      if (y % 24 === 0) yield;
    }
    const drawn = bmp.px.slice();
    cleanup(bmp);
    // The coastline belongs to pass 1: cleanup may recolor land but not add or remove any.
    drawn.forEach((c, i) => { if (!c !== !bmp.px[i]) bmp.px[i] = c; });
    yield;

    // Pass 3: edges, contact lines and the terraces' own shadow.
    const src = bmp.px, ground = new Uint8Array(CHUNK * CHUNK * 4), shore = new Uint8Array(CHUNK * CHUNK * 4), K = (x: number, y: number) => kind[y * w + x];
    const soft = (q: number) => q === Kind.Sand || q === Kind.Mud || (q >= Kind.Path && q <= Kind.Paddy);
    for (let y = RIM; y < h - RIM; y++)
      for (let x = RIM; x < w - RIM; x++) {
        const i = y * w + x, k = kind[i], o = ((y - RIM) * CHUNK + x - RIM) * 4;
        shore[o] = dist[i]; shore[o + 1] = fresh[i] * 255; shore[o + 2] = fall[i]; shore[o + 3] = 255;
        if (k === Kind.Water) continue;
        let c = src[i], down = 0;
        const above = K(x, y - 1), under = K(x, y + 1);
        if (k === Kind.Grass || k === Kind.Savanna) {
          const ramp = R.grass;
          if (soft(under)) c = ramp[1];
          else if (under === Kind.Water) c = R.earth[1];
          else if (K(x, y + 2) === Kind.Water) c = ramp[1];
          else if (soft(K(x, y + 2))) c = ramp[2];
          else if (soft(above) || soft(K(x - 1, y)) || under === Kind.Cliff) c = ramp[4];
        }
        if (k === Kind.Rock || k === Kind.Snow) {
          const ramp = k === Kind.Rock ? R.stone : R.snow;
          if (under === Kind.Water) c = R.stone[0]; else if (under === Kind.Cliff) c = ramp[4]; else if (above === Kind.Cliff) c = ramp[1];
        }
        if (soft(k) && (above === Kind.Grass || above === Kind.Savanna)) down = 1;
        if ((k === Kind.Grass || soft(k)) && (above === Kind.Cliff || K(x, y - 2) === Kind.Cliff)) down = 2;
        ground[o] = down ? step(c, -down) : c;
        ground[o + 3] = 255;
        if (!top[i] || k === Kind.Cliff || k === Kind.Stone) continue;
        const here = this.height(A[i], B[i]);
        for (let t = 2; t < top[i] - here; t += 1) if (this.height(A[i] - SUN.a * t, B[i] - SUN.b * t) >= here + t + 1) { ground[o + 1] = 64; break; }
      }
    yield;

    const tufts: TuftSpot[] = [];
    for (let gy = Math.floor(cy * CHUNK / 5); gy <= (cy + 1) * CHUNK / 5; gy++)
      for (let gx = Math.floor(cx * CHUNK / 8); gx <= (cx + 1) * CHUNK / 8; gx++) {
        const X = gx * 8 + Math.floor(hash(gx, gy, 101) * 7), Y = gy * 5 + Math.floor(hash(gx, gy, 102) * 4), x = X - x0, y = Y - y0, i = y * w + x;
        if (x < RIM || y < RIM || x >= w - RIM || y >= h - RIM || ![i, i + 3, i - 3].every((q) => kind[q] === Kind.Grass || kind[q] === Kind.Savanna)) continue;
        const a = A[i], b = B[i];
        if (hillAt(this.volcanoes, a, b) > 62) continue; // bare ash
        // Meadows: tufts gather in patches and thin out between them.
        if (hash(gx, gy, 103) > (fbm(a / 30, b / 30, 104) - 0.44) * 2.6 || [3, 6, 9].some((d) => K(x, y - d) === Kind.Cliff)) continue;
        const flower = noise(a / 20, b / 20, 105) > 0.66 && hash(gx, gy, 106) > 0.5;
        tufts.push({ x: X, y: Y, a, b, key: flower ? 5 : Math.floor(hash(gx, gy, 107) * 5) });
      }
    return { ground, shore, tufts };
  }
}

// --- materials: world-space functions, so nothing repeats per tile -----------------------------

function grass(X: number, Y: number): number {
  // Broad calm areas with a narrow dithered border, like the references. No speckle inside an area.
  const wx = X + (noise(X / 21, Y / 11, 24) - 0.5) * 26, wy = Y + (noise(X / 21, Y / 11, 25) - 0.5) * 13;
  const v = fbm(wx / 78, wy / 36, 5) + (bayer(X, Y) - 0.5) * 0.022;
  const tone = v > 0.63 ? 4 : v > 0.47 ? 3 : v > 0.32 ? 2 : 1;
  // Sparse "v" blade marks and the odd fallen petal.
  const gx = Math.floor(X / 13), oy = Y + Math.floor(hash(gx, 0, 34) * 7), gy = Math.floor(oy / 7), r = hash(gx, gy, 31);
  if (r < 0.16) {
    const u = X - gx * 13 - 2 - Math.floor(hash(gx, gy, 32) * 8), w = oy - gy * 7 - 1 - Math.floor(hash(gx, gy, 33) * 4);
    if (((u === 0 || u === 2) && w === 0) || (u === 1 && w === 1)) return R.grass[Math.max(1, tone - 1)];
    if (r < 0.02 && u === 5 && w === 0) return R.sakura[3];
  }
  return R.grass[tone];
}

/** Grass of the southern islands: the same meadow as at home, with drifts of golden grass and smooth hills. */
function savanna(X: number, Y: number, a: number, b: number, sun: number, high: number): number {
  const q = cell(X, Y, 7, 2.6, 171), streak = (noise(X / 5, Y / 26, 174) - 0.5) * 1.6;
  // The top of a volcano is bare ash and stone.
  if (high + (q.id - 0.5) * 22 > 74) return R.stone[Math.max(0, Math.min(4, Math.round(1.8 + sun * 2 + streak)))];
  if (onTrail(a, b)) return step(R.earth[3], sun < -0.2 ? -1 : 0);
  // Arunika keeps more gold than the long island.
  const golden = fbm(a / 52, b / 52, 173) + (q.id - 0.5) * 0.07 > (a < 180 * TILE ? 0.55 : 0.61), plain = grass(X, Y);
  if (!sun && !golden) return plain;
  const v = fbm(q.x / 52, q.y / 22, 172) + (q.id - 0.5) * 0.12, k = Math.max(1, Math.min(4, Math.round((v > 0.52 ? 4 : v > 0.3 ? 3 : 2) + (sun ? sun * 1.9 + streak : 0))));
  return (golden ? R.dry : R.grass)[k];
}

/** Flooded race field: ruts along a, with sky in the puddles. */
function mud(a: number, b: number, X: number, Y: number): number {
  const q = cell(X, Y, 13, 3.4, 181), wet = fbm(q.x / 34, q.y / 9, 182), rut = noise(a / 40, b / 2.2, 183);
  if (wet > 0.59) return q.id > 0.8 ? R.roof[4] : R.roof[3];
  return rut < 0.3 ? R.earth[1] : wet > 0.5 ? R.wood[2] : R.earth[2];
}

/** Pale slabs laid along the ground axes, with a darker walk leading from the steps to the shrine. */
function plaza(a: number, b: number, axis: number): number {
  const walk = Math.abs(a - axis) < 11, w = walk ? 11 : 16, h = walk ? 8 : 6;
  const row = Math.floor(b / h), u = a + (walk ? 11 - axis : (row % 3) * 5.3), col = Math.floor(u / w), id = hash(col, row, walk ? 57 : 56);
  const fa = u - col * w, fb = b - row * h;
  if (fa < 0.9 || fb < 0.9) return walk ? R.stone[1] : R.slab[1];
  if (walk) return id > 0.6 ? R.stone[3] : id > 0.25 ? R.slab[2] : R.stone[2];
  if (fb < 1.8 && id > 0.3) return R.slab[4];
  return id > 0.86 ? R.slab[2] : R.slab[3];
}

function sand(X: number, Y: number, toWater: number): number {
  const wob = (noise(X / 9, Y / 5, 42) - 0.5) * 3;
  if (toWater + wob < 3.2) return R.sand[1];
  const q = cell(X, Y, 10, 4, 41), v = fbm(q.x / 40, q.y / 18, 43);
  const gx = Math.floor(X / 21), oy = Y + Math.floor(hash(gx, 0, 45) * 11), gy = Math.floor(oy / 11), r = hash(gx, gy, 44);
  const u = X - gx * 21 - 2 - Math.floor(hash(gx, gy, 46) * 9), w = oy - gy * 11 - 1 - Math.floor(hash(gx, gy, 47) * 7);
  if (r < 0.2 && w === (u < 2 || u > 6 ? 1 : 0) && u >= 0 && u <= 8) return R.sand[1]; // wind ripple
  if (r > 0.93 && u >= 1 && u <= 3 && w >= 0 && w <= 1) return w ? R.stone[2] : R.stone[3]; // pebble
  return v > 0.56 ? R.sand[3] : R.sand[2];
}

/** Rice paddy: 5x4-tile parcels with grass dikes, seedlings in rows. Its colors follow the season. */
function paddy(a: number, b: number, X: number, Y: number, cut = false, green = false): number {
  const pw = 5 * TILE, ph = 4 * TILE, u = a - Math.floor(a / pw) * pw, v = b - Math.floor(b / ph) * ph;
  // The colors of the one field with water are left alone by the dry year.
  const rice = green ? [R.foliage[2], R.conifer[3], R.foliage[1], R.foliage[4]] : R.paddy;
  if (green && (u < 3.4 || v < 3.4)) return R.foliage[u < 1 || v < 1 ? 1 : 3];
  if (u < 3.4 || v < 3.4) return R.grass[u < 1 || v < 1 ? 2 : (u < 3.4 && u > 2.4) || (v < 3.4 && v > 2.4) ? 4 : 3];
  if (u < 4.8 || v < 4.8) return rice[2];
  const row = Math.floor(v / 5), along = u + hash(row, 0, 141) * 4, plant = Math.floor(along / 4);
  if (cut) {
    // Stubble on bare soil: short dark stalks and a little straw. Only seen in autumn.
    if (v - row * 5 < 1.1 && along - plant * 4 < 1.6) return R.wood[3];
    return hash(X >> 1, Y, 145) > 0.965 ? R.maple[4] : R.earth[cell(X, Y, 13, 4, 146).id > 0.5 ? 3 : 2];
  }
  if (v - row * 5 < 2.1 && along - plant * 4 < 2.2 && hash(plant, row, 142) > 0.08) return rice[v - row * 5 < 1.1 ? 3 : 2];
  const q = cell(X, Y, 15, 4, 143);
  return rice[fbm(q.x / 40, q.y / 16, 144) > 0.5 ? 1 : 0];
}

function path(X: number, Y: number): number {
  const v = fbm(X / 26, Y / 12, 52) + (bayer(X, Y) - 0.5) * 0.05;
  const gx = Math.floor(X / 17), oy = Y + Math.floor(hash(gx, 1, 54) * 9), gy = Math.floor(oy / 9), r = hash(gx, gy, 53);
  const u = X - gx * 17 - 1 - Math.floor(hash(gx, gy, 55) * 11), w = oy - gy * 9 - 1 - Math.floor(hash(gx, gy, 58) * 6);
  if (r < 0.22 && u >= 0 && u <= 3 && w >= 0 && w <= 1) return w ? R.stone[1] : R.stone[3];
  return v > 0.56 ? R.earth[4] : v > 0.4 ? R.earth[3] : R.earth[2];
}

/** Bare mountain ground: broad worn slabs with a little moss. */
function rock(X: number, Y: number): number {
  const q = cell(X, Y, 17, 7, 81), v = fbm(q.x / 44, q.y / 20, 82);
  if (q.edge < 0.07) return R.stone[1];
  if (q.id > 0.9) return R.grass[3];
  return R.stone[v > 0.55 ? 3 : 2];
}
function snow(X: number, Y: number): number {
  const v = fbm(X / 40, Y / 15, 83) + (bayer(X, Y) - 0.5) * 0.05;
  return R.snow[v > 0.44 ? 4 : v > 0.3 ? 3 : 2];
}
/** Mountain wall: tall broken pillars of grey stone, with snow caught on its shelves. */
function crag(X: number, z: number, lit: number, white: boolean): number {
  const lip = 2 + hash(Math.floor(X / 4), 0, 84) * (white ? 6 : 2);
  if (z < lip) return white ? R.snow[lit === 0 ? 2 : 4] : R.stone[lit === 0 ? 2 : 4];
  const q = cell(X + z * 0.35, z, 8, 15, 85), base = lit === 2 ? 3 : lit === 1 ? 2 : 1;
  if (q.edge < 0.11) return R.stone[Math.max(0, base - 2)];
  if (white && q.id > 0.7 && z - q.y < -2) return R.snow[lit === 0 ? 1 : 3];
  const left = X + z * 0.35 - q.x < -0.6, ramp = q.id < 0.22 ? R.roof : R.stone;
  return ramp[Math.max(0, Math.min(4, base + (left ? 1 : 0) - (q.id > 0.55 ? 1 : 0)))];
}

function cliff(X: number, z: number, lit: number): number {
  // Grass lip hangs over the edge in uneven tufts.
  const g = Math.floor(X / 3), lip = 2 + hash(g, 0, 61) * 3.2 + (hash(Math.floor(X / 7), 0, 62) > 0.6 ? 1.6 : 0);
  if (z < lip) return R.grass[Math.max(0, (z < lip - 1.6 ? 2 : 1) + (lit === 2 ? 1 : lit === 0 ? -1 : 0))];
  if (z < lip + 1.6) return R.earth[0];
  // Chunky rocks packed in earth, lit from the top-left.
  const q = cell(X, z, 9, 5, 63), base = lit === 2 ? 3 : lit === 1 ? 2 : 1;
  if (q.edge < 0.13) return R.earth[Math.max(0, base - 2)];
  const top = z - q.y < -0.9 && X - q.x < 2.5, low = z - q.y > 1.1 || X - q.x > 3;
  const rock = q.id > 0.68, ramp = rock ? R.stone : R.earth;
  return ramp[Math.max(0, Math.min(4, base + (top ? 1 : low ? -1 : 0) - (rock ? 0 : z > LEVEL - 4 ? 1 : 0)))];
}

function stairs(a: number, b: number, z: number, lit: number): number {
  if (z >= 1) return lit === 0 ? R.stone[0] : R.stone[z < 2 ? 2 : 1];
  return hash(Math.floor(a / 7), Math.floor(b / 4), 71) > 0.75 ? R.stone[3] : R.stone[4];
}

/** One color of a ground material, for thumbnails. */
export function groundTile(kind: string, a: number, b: number): number {
  const X = Math.floor(a - b), Y = Math.floor((a + b) / 2);
  if (kind === "path") return path(X, Y);
  if (kind === "plaza") return plaza(a, b, -999);
  if (kind === "sand") return sand(X, Y, 50);
  if (kind === "paddy") return paddy(a - 2, b - 6, X, Y);
  if (kind === "water") return R.water[cell(X, Y, 9, 3, 7).id > 0.72 ? 3 : 2];
  return grass(X, Y);
}
