import { Mat, tileAt, type World } from "../engine/world";
import { Bitmap, cleanup } from "./bitmap";
import { LEVEL, SUN, TILE } from "./iso";
import { bayer, cell, fbm, hash, noise } from "./noise";
import { R, step } from "./palette";

/** Heightfield samples per ground unit. 2 keeps organic edges free of 2 px stair-steps. */
const G = 2;
/** Water around the patch, in units, so the shore can fade to deep sea. */
const PAD = 64;

export type TerrainBake = {
  bmp: Bitmap;
  /** Per pixel: 1 where the terrace throws its shadow. Same flag the object shadow sprites set. */
  shade: Uint8Array;
  /** World pixel of the bitmap's top-left corner. */
  x0: number; y0: number;
  /** Per pixel: distance to shore in units (0 on land, 255 = open sea). */
  shore: Uint8Array;
  /** Per pixel visible ground point, for placing things only where the ground can be seen. */
  groundA: Float32Array; groundB: Float32Array; kind: Uint8Array;
  height(a: number, b: number): number;
  mat(a: number, b: number): number;
};
export const enum Kind { Water, Sand, Grass, Path, Plaza, Cliff, Stone }

/**
 * Marching squares over tile data: tiles are samples, the outline is the 0.5 contour of their
 * (quadratic B-spline) interpolation. A world-space wobble makes it look hand drawn, and because the
 * wobble never depends on the tile or chunk there is no seam to hide.
 */
function field(a: number, b: number, inside: (i: number, j: number) => number): number {
  const x = a / TILE, y = b / TILE, i = Math.floor(x), j = Math.floor(y);
  // Most tiles sit inside one material: nothing to interpolate.
  const first = inside(i, j);
  let same = true;
  for (let q = -1; q < 2 && same; q++) for (let p = -1; p < 2; p++) if (inside(i + p, j + q) !== first) { same = false; break; }
  if (same) return first ? 2 : -1;
  const u = x - i - 0.5, v = y - j - 0.5;
  const wx = [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2];
  const wy = [0.5 * (0.5 - v) ** 2, 0.75 - v * v, 0.5 * (0.5 + v) ** 2];
  let s = 0;
  for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) s += wx[p] * wy[q] * inside(i + p - 1, j + q - 1);
  return s;
}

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

export function bakeTerrain(world: World): TerrainBake {
  const { size } = world, span = size * TILE, n = (span + PAD * 2) * G;
  const H = new Float32Array(n * n), M = new Uint8Array(n * n);
  const atLeast = (m: number) => (i: number, j: number) => (tileAt(world.mat, size, i, j) >= m ? 1 : 0);
  const atSand = atLeast(Mat.Sand), atGrass = atLeast(Mat.Grass);
  const isPath = (i: number, j: number) => (tileAt(world.mat, size, i, j) === Mat.Path ? 1 : 0);
  const isPlaza = (i: number, j: number) => (tileAt(world.mat, size, i, j) === Mat.Plaza ? 1 : 0);
  const maxLevel = Math.max(...world.level);

  for (let gy = 0; gy < n; gy++)
    for (let gx = 0; gx < n; gx++) {
      const a = gx / G - PAD, b = gy / G - PAD, i = gy * n + gx;
      if (a < 0 || b < 0 || a >= span || b >= span) continue;
      const beach = field(a, b, atSand);
      if (beach < 0) continue;
      const soft = fbm(a / 26, b / 26, 11) - 0.5, crisp = noise(a / 5, b / 5, 12) - 0.5;
      if (beach + soft * 0.7 < 0.5) continue;
      M[i] = Mat.Sand;
      if (field(a, b, atGrass) + soft * 0.5 + crisp * 0.16 >= 0.5) M[i] = Mat.Grass;
      if (field(a, b, isPath) + soft * 0.16 + crisp * 0.2 >= 0.5) M[i] = Mat.Path;
      if (field(a, b, isPlaza) + soft * 0.12 >= 0.5) M[i] = Mat.Plaza;
      for (let l = maxLevel; l > 0; l--)
        if (field(a, b, (p, q) => (tileAt(world.level, size, p, q) >= l ? 1 : 0)) + soft * 0.24 + crisp * 0.05 >= 0.5) { H[i] = l * LEVEL; break; }
    }
  // Stairs: a stone ramp of steps with low side walls, cut into a cliff facing +b.
  const STONE = 9;
  for (const s of world.stairs) {
    const ca = s.a * TILE, hw = (s.width * TILE) / 2, b0 = s.b * TILE, tread = 4, rise = LEVEL / s.steps;
    for (let gy = 0; gy < n; gy++)
      for (let gx = 0; gx < n; gx++) {
        const a = gx / G - PAD, b = gy / G - PAD, side = Math.abs(a - ca);
        if (side > hw + 3 || b < b0 - 8 || b >= b0 + tread * s.steps) continue;
        const k = Math.floor((b - b0) / tread) + 1, i = gy * n + gx;
        const wall = side > hw;
        if (b < b0) { if (H[i] >= LEVEL && b < b0 - 3) continue; H[i] = wall ? LEVEL + 2 : LEVEL; }
        else H[i] = Math.max(0, Math.round(LEVEL - k * rise)) + (wall ? 4 : 0);
        M[i] = STONE;
      }
  }

  const dWater = distance(M.map((m) => (m === Mat.Water ? 1 : 0)), n, n);
  const dLand = distance(M.map((m) => (m === Mat.Water ? 0 : 1)), n, n);
  const at = (a: number, b: number) => {
    const x = Math.floor((a + PAD) * G), y = Math.floor((b + PAD) * G);
    return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
  };
  const height = (a: number, b: number) => { const i = at(a, b); return i < 0 ? 0 : H[i]; };
  const mat = (a: number, b: number) => { const i = at(a, b); return i < 0 ? 0 : M[i]; };

  const x0 = -(span + PAD), y0 = -PAD - LEVEL * maxLevel, w = (span + PAD) * 2, h = span + PAD * 2 + LEVEL * maxLevel;
  const bmp = new Bitmap(w, h), kind = new Uint8Array(w * h), shore = new Uint8Array(w * h).fill(255);
  const groundA = new Float32Array(w * h), groundB = new Float32Array(w * h), depthBelow = new Float32Array(w * h);
  const lit = new Uint8Array(w * h);

  // Pass 1: what does each pixel see?
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const X = x + x0 + 0.5, Y = y + y0 + 0.5, i = y * w + x;
      let z = maxLevel * LEVEL + 6, a = 0, b = 0, hh = 0;
      for (; z >= 0; z -= 0.5) {
        a = Y + z + X / 2; b = Y + z - X / 2; hh = height(a, b);
        if (hh >= z) break;
      }
      z = Math.max(z, 0);
      const g = at(a, b), m = g < 0 ? Mat.Water : M[g];
      groundA[i] = a; groundB[i] = b;
      if (m === Mat.Water) { shore[i] = g < 0 ? 255 : Math.min(255, Math.round((dLand[g] / G) * 3)); continue; }
      const face = hh - z >= 1;
      kind[i] = m === STONE ? Kind.Stone : face ? Kind.Cliff : m;
      depthBelow[i] = face ? hh - z : 0;
      if (face) {
        // Which way does the wall look? Compare the drop on both sides, slightly widened to ignore wobble.
        let na = 0, nb = 0;
        for (const d of [4, 8, 13]) { na += height(a - d, b) - height(a + d, b); nb += height(a, b - d) - height(a, b + d); }
        const k = Math.hypot(na, nb) || 1;
        lit[i] = nb / k > 0.82 ? 2 : nb > na ? 1 : 0;
      }
    }

  // Small wobbles must not flip a sliver of wall to another light value: take the majority along the row.
  const rawLit = lit.slice();
  for (let i = 0; i < lit.length; i++) {
    if (!depthBelow[i]) continue;
    const votes = [0, 0, 0];
    for (let d = -9; d <= 9; d++) if (depthBelow[i + d]) votes[rawLit[i + d]]++;
    lit[i] = votes.indexOf(Math.max(...votes));
  }

  // Pass 2: color.
  const K = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : kind[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = kind[i];
      if (k === Kind.Water) continue;
      const a = groundA[i], b = groundB[i], X = x + x0, z = depthBelow[i], Y = Math.round((a + b) / 2);
      if (k === Kind.Cliff) bmp.px[i] = cliff(X, z, lit[i]);
      else if (k === Kind.Stone) bmp.px[i] = stairs(a, b, z, lit[i]);
      else if (k === Kind.Sand) bmp.px[i] = sand(X, Y, dWater[at(a, b)] / G);
      else if (k === Kind.Path) bmp.px[i] = path(X, Y);
      else if (k === Kind.Plaza) bmp.px[i] = plaza(a, b);
      else bmp.px[i] = grass(X, Y);
    }
  const drawn = bmp.px.slice();
  cleanup(bmp);
  // The coastline belongs to pass 1: cleanup may recolor land but not add or remove any.
  drawn.forEach((c, i) => { if (!c !== !bmp.px[i]) bmp.px[i] = c; });

  // Pass 3: edges, contact lines and cast shadows.
  const src = bmp.px.slice(), shade = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = kind[i];
      if (k === Kind.Water) continue;
      let c = src[i], down = 0;
      const a = groundA[i], b = groundB[i];
      const above = K(x, y - 1), below = K(x, y + 1);
      const soft = (q: number) => q === Kind.Sand || q === Kind.Path || q === Kind.Plaza;
      if (k === Kind.Grass) {
        if (soft(below)) c = R.grass[1];
        else if (soft(K(x, y + 2))) c = R.grass[2];
        else if (soft(above) || soft(K(x - 1, y))) c = R.grass[4];
        else if (below === Kind.Cliff) c = R.grass[4];
      }
      if (soft(k) && above === Kind.Grass) down = 1;
      if ((k === Kind.Grass || soft(k)) && (above === Kind.Cliff || K(x, y - 2) === Kind.Cliff)) down = 2;
      if (k !== Kind.Cliff && k !== Kind.Stone) {
        // Shadow the terrace throws on lower ground.
        const here = height(a, b);
        let dark = false;
        for (let t = 2; t <= LEVEL - 2 && !dark; t += 1) dark = height(a - SUN.a * t, b - SUN.b * t) >= here + t + 1;
        if (dark) shade[i] = 1;
      }
      bmp.px[i] = down ? step(c, -down) : c;
    }
  return { bmp, shade, x0, y0, shore, groundA, groundB, kind, height, mat };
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

/** Pale slabs laid along the ground axes, with a darker walk leading from the steps to the shrine. */
function plaza(a: number, b: number): number {
  const walk = Math.abs(a - 9 * TILE) < 11, w = walk ? 11 : 16, h = walk ? 8 : 6;
  const row = Math.floor(b / h), u = a + (walk ? 11 - 9 * TILE : (row % 3) * 5.3), col = Math.floor(u / w), id = hash(col, row, walk ? 57 : 56);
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

function path(X: number, Y: number): number {
  const v = fbm(X / 26, Y / 12, 52) + (bayer(X, Y) - 0.5) * 0.05;
  const gx = Math.floor(X / 17), oy = Y + Math.floor(hash(gx, 1, 54) * 9), gy = Math.floor(oy / 9), r = hash(gx, gy, 53);
  const u = X - gx * 17 - 1 - Math.floor(hash(gx, gy, 55) * 11), w = oy - gy * 9 - 1 - Math.floor(hash(gx, gy, 58) * 6);
  if (r < 0.22 && u >= 0 && u <= 3 && w >= 0 && w <= 1) return w ? R.stone[1] : R.stone[3];
  return v > 0.56 ? R.earth[4] : v > 0.4 ? R.earth[3] : R.earth[2];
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
