import { Bitmap, cleanup } from "./bitmap";
import type { Sprite } from "./iso";
import { cell, hash, noise } from "./noise";
import { EVERGREEN, R, step } from "./palette";

export const SWAY_FRAMES = 4;
export type TreeOptions = { variant: number; frame: number; winter: boolean };

/** One leaf mass, back to front. x, y are its center; up is negative y; the trunk base is (0, 0). */
type Clump = { x: number; y: number; r: number; ry: number; sway: number };
type Leaves = {
  ramp: number[];
  /** Leaf cluster size: small for blossom, wide and flat for needles. */
  cw: number; ch: number;
  /** Middle height and half size of the whole crown, for its overall light. */
  cy: number; half: number;
  snow?: boolean; strays?: boolean;
};
const inside = (c: Clump, x: number, y: number, k = 1) => ((x - c.x) / c.r) ** 2 + ((y - c.y) / c.ry) ** 2 < k;
const LIGHT = [-0.56, -0.68, 0.47];
const TONES = [-0.3, 0, 0.3, 0.6];
const toneOf = (light: number) => TONES.filter((t) => light > t).length;

function paintLeaves(bmp: Bitmap, ax: number, ay: number, clumps: Clump[], o: Leaves, seed: number): void {
  const leaf = new Bitmap(bmp.w, bmp.h);
  for (let py = 0; py < bmp.h; py++)
    for (let px = 0; px < bmp.w; px++) {
      const X = px - ax, Y = py - ay;
      for (let k = clumps.length - 1; k >= 0; k--) {
        const c = clumps[k], x = X - c.sway;
        if (!inside(c, x, Y, 1.8)) continue;
        // Shade per leaf cluster, not per pixel, so tones come in readable groups with leafy edges.
        const q = cell(x + 0.5, Y + 0.5, o.cw, o.ch, seed * 31 + k);
        if (!inside(c, q.x, q.y)) continue;
        const nx = (q.x - c.x) / c.r, ny = (q.y - c.y) / c.ry, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        let light = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * 0.64
          + (-q.x / o.half) * 0.2 + ((o.cy - q.y) / o.half) * 0.22 + (q.id - 0.5) * 0.24;
        for (let j = k + 1; j < clumps.length; j++) if (inside(clumps[j], q.x - 2, q.y - 3, 1.05)) { light -= 0.2; break; }
        let tone = toneOf(light);
        if (q.id > 0.94 && tone > 1) tone--;
        leaf.px[py * bmp.w + px] = o.snow && light > 0.12 + (q.id - 0.5) * 0.3 ? R.snow[Math.max(2, tone)] : o.ramp[tone];
        break;
      }
    }
  cleanup(leaf);
  for (let y = 0; y < bmp.h; y++)
    for (let x = 0; x < bmp.w; x++) {
      const c = leaf.get(x, y);
      if (c) bmp.set(x, y, !leaf.get(x, y + 1) || !leaf.get(x + 1, y) ? step(c, -1) : c);
    }
  if (!o.strays) return;
  for (let i = 0; i < 26; i++) {
    const c = clumps[Math.floor(hash(i, 40, seed) * clumps.length)], t = hash(i, 41, seed) * Math.PI * 2;
    const x = Math.round(c.x + c.sway + Math.cos(t) * (c.r + 2)) + ax, y = Math.round(c.y + Math.sin(t) * (c.ry + 2)) + ay;
    if (bmp.get(x, y) || !(leaf.get(x - 2, y) || leaf.get(x + 2, y) || leaf.get(x, y - 2) || leaf.get(x, y + 2))) continue;
    bmp.set(x, y, o.ramp[t > Math.PI ? 3 : 2]);
    if (i % 2) bmp.set(x + 1, y, o.ramp[2]);
  }
}

type Limb = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, bend: number) => void;
const limbs = (bmp: Bitmap, ax: number, ay: number): Limb => (x0, y0, x1, y1, w0, w1, bend) => {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = w0 + (w1 - w0) * t;
    const cx = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * bend, cy = Math.round(y0 + (y1 - y0) * t);
    const l = Math.round(cx - w / 2), r = Math.round(cx + w / 2);
    for (let x = l; x < Math.max(r, l + 1); x++) {
      const u = w < 2 ? 0.5 : (x - l) / (r - l);
      const knot = hash(Math.floor(cy / 3), Math.floor(x / 2), 5) > 0.74 ? -1 : 0;
      bmp.set(x + ax, cy + ay, step(u < 0.3 ? R.bark[3] : u < 0.62 ? R.bark[2] : R.bark[1], knot));
    }
  }
};
function roots(bmp: Bitmap, ax: number, ay: number): void {
  for (const [x, y, c] of [[-7, 1, 3], [-6, 0, 3], [-6, 1, 2], [-5, 2, 2], [5, 1, 1], [6, 2, 1], [4, 2, 1], [5, 0, 1], [1, 2, 1], [0, 2, 1], [-1, 3, 1]])
    bmp.set(x + ax, y + ay, R.bark[c]);
}

// --- sakura (and maple: same tree, its ramp swaps with the season) ------------------------------
const CROWN: [number, number, number][] = [
  [-4, -72, 15], [14, -69, 14], [-22, -63, 14], [30, -60, 13], [4, -62, 16],
  [-36, -52, 12], [42, -49, 11], [-14, -55, 15], [20, -54, 15],
  [-29, -44, 12], [33, -43, 12], [2, -47, 14], [-44, -41, 8], [48, -38, 7], [-14, -40, 10], [18, -40, 10],
];
export const mapleSprite = (o: TreeOptions): Sprite => sakuraSprite(o, R.maple, 7);
export function sakuraSprite({ variant, frame, winter }: TreeOptions, ramp = R.sakura, shape = 1): Sprite {
  const seed = variant + shape, ax = 62, ay = 98, bmp = new Bitmap(128, 106), limb = limbs(bmp, ax, ay);
  const clumps = CROWN.map(([x, y, r], i): Clump => {
    const rr = r + Math.round((hash(i, 3, seed) - 0.5) * 3);
    // Higher clumps lean further. Frame 0 is rest; offsets are whole pixels.
    return {
      x: x + Math.round((hash(i, 1, seed) - 0.5) * 6), y: y + Math.round((hash(i, 2, seed) - 0.5) * 5), r: rr, ry: rr * 0.78,
      sway: Math.round(frame * (y < -58 ? 1 : y < -45 ? 0.7 : 0.4)),
    };
  });
  const tip = (i: number) => [clumps[i].x + clumps[i].sway, clumps[i].y] as const;
  if (winter) {
    // Every clump becomes a forked twig, growing from the nearest main limb.
    const forks: [number, number, number][] = [[9, 5, -24], [9, 12, -18], [9, 2, -14], [10, 6, 26], [10, 13, 24], [10, 3, 18], [7, 0, -6], [7, 4, 1], [8, 1, 10], [8, 4, 6]];
    for (const [from, to, bend] of forks) {
      const [fx, fy] = tip(from), [tx, ty] = tip(to), sx = Math.round(fx * 0.62), sy = Math.round(-30 + (fy + 30) * 0.62), way = Math.sign(bend);
      limb(sx, sy, tx, ty, 2, 1, bend / 8);
      const mx = (sx + tx) / 2 + bend / 8, my = (sy + ty) / 2;
      limb(mx, my, mx + way * 9, my - 9, 1, 1, 1);
      limb(tx, ty, tx - way * 5, ty - 8, 1, 1, 0);
    }
  }
  limb(-1, -27, ...tip(9), 5, 2, -3);
  limb(2, -28, ...tip(10), 5, 2, 4);
  limb(1, -30, ...tip(7), 4, 2, 0);
  limb(3, -31, ...tip(8), 4, 1, 2);
  limb(0, 1, 1, -32, 10, 7, -3);
  roots(bmp, ax, ay);
  if (!winter) paintLeaves(bmp, ax, ay, clumps, { ramp, cw: 3.4, ch: 2.5, cy: -54, half: 50, strays: true }, seed);
  return { bmp, ax, ay };
}

// --- pine: a bent trunk carrying flat needle pads -----------------------------------------------
const PADS: [number, number, number, number][][] = [
  [[4, -86, 13, 6], [-9, -77, 15, 6], [15, -72, 16, 6], [-19, -62, 16, 6], [20, -57, 18, 7], [-2, -66, 14, 6], [-23, -45, 15, 6], [27, -40, 15, 6], [6, -50, 15, 6]],
  [[-8, -78, 14, 6], [7, -70, 15, 6], [-22, -64, 14, 6], [21, -58, 15, 6], [-4, -58, 16, 6], [-27, -46, 16, 6], [16, -43, 17, 6], [-7, -40, 12, 5]],
];
export function pineSprite({ variant, frame, winter }: TreeOptions): Sprite {
  const ax = 50, ay = 98, bmp = new Bitmap(102, 106), limb = limbs(bmp, ax, ay), way = variant % 2 ? -1 : 1;
  const clumps = PADS[variant % 2].map(([x, y, r, ry]): Clump => ({ x, y, r, ry, sway: Math.round(frame * (y < -65 ? 1 : 0.5)) }));
  limb(-4 * way, 1, 6 * way, -30, 8, 6, 5 * way);
  limb(6 * way, -30, -3 * way, -58, 6, 4, -4 * way);
  limb(-3 * way, -58, 4 * way, -84, 4, 2, 3 * way);
  for (const c of clumps) if (Math.abs(c.x) > 12) limb(c.y > -52 ? 5 * way : -2 * way, c.y + 13, c.x * 0.8 + c.sway, c.y + 2, 3, 1, 0);
  roots(bmp, ax - 4 * way, ay);
  paintLeaves(bmp, ax, ay, clumps, { ramp: R.conifer, cw: 7, ch: 1.9, cy: -62, half: 46, snow: winter }, variant + 5);
  return { bmp, ax, ay };
}

// --- cedar: a tall cone of drooping tiers -------------------------------------------------------
const CEDAR = [{ tall: 98, wide: 21 }, { tall: 84, wide: 19 }, { tall: 108, wide: 22 }];
/** `young` is the sapling that comes up beside a stump. */
export function cedarSprite({ variant, frame, winter }: TreeOptions, young = false): Sprite {
  const { tall, wide } = young ? { tall: 34, wide: 9 } : CEDAR[variant % 3], ax = 28, ay = tall + 6, bmp = new Bitmap(60, tall + 12), seed = variant + 60;
  limbs(bmp, ax, ay)(0, 1, 0, young ? -6 : -12, young ? 3 : 7, young ? 2 : 6, 0);
  const leaf = new Bitmap(bmp.w, bmp.h), hem = young ? 5 : 9;
  for (let py = 0; py < bmp.h; py++)
    for (let px = 0; px < bmp.w; px++) {
      const up = ay - py, X = px - ax + 0.5 - Math.round(frame * (up / tall) ** 1.5 * 0.9);
      if (up < hem - 3 || up > tall + 2) continue;
      const q = cell(X, up, 5.5, 2.3, seed), t = 1 - (q.y - hem) / (tall - hem);
      if (t < 0 || t > 1.05) continue;
      // Tiers: each one flares toward its hem, then tucks back in under the next.
      const tier = (t * (tall / 11) + noise(q.x / 9, 3, seed) * 0.7) % 1;
      const r = (1.5 + wide * t ** 0.82) * (0.84 + tier * 0.2) + (q.id - 0.5) * 4;
      if (Math.abs(q.x) > r) continue;
      const nx = q.x / (wide * t + 3);
      const light = -nx * 0.62 + (0.5 - tier) * 0.26 + (q.id - 0.5) * 0.62 + 0.04 + (0.5 - t) * 0.16;
      const tone = light > 0.62 ? 4 : light > 0.28 ? 3 : light > -0.08 ? 2 : light > -0.44 ? 1 : 0;
      leaf.px[py * bmp.w + px] = winter && tier < 0.5 && light > -0.02 ? R.snow[light > 0.3 ? 4 : light > 0.1 ? 3 : 2] : R.conifer[tone];
    }
  cleanup(leaf);
  leaf.px.forEach((c, i) => { if (c) bmp.px[i] = c; });
  return { bmp, ax, ay };
}

// --- bush ---------------------------------------------------------------------------------------
const BUSH: [number, number, number, number][][] = [
  [[-7, -9, 9, 7], [6, -11, 10, 8], [-1, -6, 11, 6], [12, -5, 7, 5]],
  [[-4, -9, 11, 8], [9, -6, 8, 6], [-12, -5, 7, 5]],
];
export function bushSprite({ variant, winter }: TreeOptions): Sprite {
  const ax = 24, ay = 24, bmp = new Bitmap(50, 30), blossoms = variant % 3 === 2;
  const clumps = BUSH[variant % 2].map(([x, y, r, ry]): Clump => ({ x, y, r, ry, sway: 0 }));
  paintLeaves(bmp, ax, ay, clumps, { ramp: R.foliage, cw: 4, ch: 2.8, cy: -8, half: 16, snow: winter }, variant + 90);
  if (blossoms && !winter)
    for (let i = 0; i < 26; i++) {
      const x = ax - 16 + Math.floor(hash(i, 1, 95) * 34), y = ay - 19 + Math.floor(hash(i, 2, 95) * 16);
      if (bmp.get(x, y) && bmp.get(x + 1, y) && bmp.get(x, y - 2)) { bmp.set(x, y, R.plaster[4]); bmp.set(x + 1, y, R.plaster[3]); }
    }
  return { bmp, ax, ay };
}

// --- shadows: tests on ground points around the base ---------------------------------------------
type Blob = readonly [x: number, y: number, r: number, ...rest: number[]];
/** Each clump throws an ellipse, shifted by its height. */
const crownShades = (blobs: readonly Blob[], trunk: number) => (a: number, b: number): boolean => {
  const x = a - b, y = (a + b) / 2;
  if ((x / 7) ** 2 + (y / 3) ** 2 < 1) return true;
  if (x > 0 && x < trunk && Math.abs(y - x * 0.28) < 2.2) return true;
  const q = cell(x, y, 6, 3, 9);
  return blobs.some(([cx, cy, r]) => ((q.x - cx * 0.95 + cy * 0.85) / (r * 1.05)) ** 2 + ((q.y + cy * 0.24) / (r * 0.54)) ** 2 < 1);
};
export const sakuraShades = crownShades(CROWN, 38);
export const pineShades = [0, 1].map((v) => crownShades(PADS[v].map(([x, y, r]) => [x, y, r * 0.95] as const), 40));
export const bushShades = crownShades(BUSH[0], 0);
export const cedarShades = CEDAR.map(({ tall, wide }) => (a: number, b: number): boolean => {
  const x = a - b, y = (a + b) / 2, q = cell(x, y, 5, 2.6, 12);
  for (let h = 6; h < tall; h += 4) {
    const r = (1 - h / tall) * wide + 2;
    if (((q.x - h * 0.85) / r) ** 2 + ((q.y - h * 0.24) / (r * 0.5)) ** 2 < 1) return true;
  }
  return (x / 6) ** 2 + (y / 3) ** 2 < 1;
});

// --- bamboo ---------------------------------------------------------------------------------------
export function bambooSprite(o: { variant: number; frame: number; winter: boolean }): Sprite {
  const w = 72, h = 100, ax = 36, ay = 90, bmp = new Bitmap(w, h), G = R.conifer, F = R.foliage, lean = o.frame - 1;
  for (let i = 0; i < 8; i++) {
    const v = 660 + o.variant * 20, x0 = ax - 14 + i * 4 + Math.floor(hash(i, 1, v) * 3), foot = Math.floor(hash(i, 2, v) * 7) - 3, tall = 52 + Math.floor(hash(i, 3, v) * 24);
    const bend = (t: number) => Math.round((x0 - ax) * 0.22 * t * t + lean * t * t * 1.5);
    for (let k = 0; k < tall; k++) {
      const x = x0 + bend(k / tall), y = ay + foot - k, joint = (k + i * 3) % 9 === 0;
      bmp.set(x, y, joint ? F[4] : F[3]); bmp.set(x + 1, y, joint ? G[2] : G[3]);
    }
    // Leaves: sprays of drooping blades, thick at the top, dark on the side away from the sun.
    for (let q = 0; q < 17; q++) {
      const t = 0.34 + hash(i, q + 10, v) * 0.68, side = hash(i, q + 50, v) < 0.5 ? -1 : 1, x = x0 + bend(Math.min(1, t)) + side * Math.floor(1 + hash(i, q + 90, v) * 6), y = ay + foot - Math.round(t * tall), dark = side > 0 || hash(i, q + 130, v) < 0.3;
      for (let l = 0; l < 4; l++) for (let d = 0; d < 7 - l; d++) {
        const X = x + side * (d + (l & 1)) , Y = y + l * 2 + (d >> 1) + (d >> 2);
        bmp.set(X, Y, o.winter && l === 0 && d < 5 ? R.snow[4] : dark ? G[d < 2 ? 1 : 2] : F[l === 0 ? 4 : 3]);
      }
    }
  }
  return { bmp, ax, ay };
}
export const bambooShades = (a: number, b: number): boolean => Math.hypot((a - 20) / 30, (b + 3) / 12) < 1;

// --- mangrove: a low, dark crown on arching stilt roots ------------------------------------------
export function mangroveSprite({ variant, winter }: { variant: number; winter: boolean }): Sprite {
  const ax = 32, ay = 44, bmp = new Bitmap(64, 52), limb = limbs(bmp, ax, ay), seed = 90 + variant, big = 1 + (variant % 3) * 0.12;
  for (const [x, bend] of [[-9, -2], [-4, -1], [2, 0], [6, 1], [11, 2]]) limb(x * 0.25, -12, x, 1 + (Math.abs(x) < 5 ? 2 : 0), 2, 1, bend);
  const clumps = ([[1, -31, 11], [-10, -27, 10], [12, -26, 10], [-17, -19, 9], [18, -18, 8], [-6, -18, 11], [7, -17, 11]] as const).map(([x, y, r], i): Clump => {
    const rr = r * big + (hash(i, 3, seed) - 0.5) * 2;
    return { x: x + (hash(i, 1, seed) - 0.5) * 5, y: y + (hash(i, 2, seed) - 0.5) * 4, r: rr, ry: rr * 0.72, sway: 0 };
  });
  paintLeaves(bmp, ax, ay, clumps, { ramp: EVERGREEN, cw: 3.2, ch: 2.2, cy: -22, half: 26, snow: winter }, seed);
  return { bmp, ax, ay };
}

// --- coconut palm: a leaning trunk under a wheel of fronds ----------------------------------------
export function palmSprite({ variant, frame, winter }: TreeOptions): Sprite {
  const ax = 40, ay = 82, bmp = new Bitmap(84, 90), way = variant % 2 ? -1 : 1, tall = variant % 2 ? 50 : 56, limb = limbs(bmp, ax, ay), cx = 9 * way + Math.round(frame * 0.7), cy = -tall;
  limb(0, 1, cx, cy, 5, 3, -5 * way);
  for (let y = 4; y < tall; y += 4) { const x = Math.round(cx * (y / tall) - Math.sin((y / tall) * Math.PI) * 5 * way); if (bmp.get(ax + x, ay - y)) bmp.set(ax + x, ay - y, R.bark[1]); }
  roots(bmp, ax, ay);
  // Back fronds first. Each is an arc whose leaflets hang down.
  for (const [i, t] of [2.5, 0.62, 1.95, 1.2, 2.95, 0.2, 3.5, -0.35, 1.57].entries()) {
    const dx = Math.cos(t), dy = -Math.sin(t), long = 25 + (hash(i, 1, 95 + variant) - 0.5) * 5, tone = i > 5 ? 3 : i > 2 ? 3 : 2;
    for (let s = 0; s <= long; s += 0.5) {
      const u = s / long, x = Math.round(cx + dx * s + frame * u * 0.9), y = Math.round(cy + dy * s * 0.5 + u * u * 15 - Math.sin(u * 3) * 5), hang = Math.round(Math.sin(Math.min(1, u * 1.15) * Math.PI) * 7 * (0.7 + 0.3 * hash(Math.floor(s), i, 96)));
      for (let k = hang; k > 0; k--) if ((Math.floor(s) + k) % 3) bmp.set(ax + x + Math.round(dx * k * 0.35), ay + y + k, EVERGREEN[k > hang * 0.6 ? tone - 1 : tone]);
      bmp.set(ax + x, ay + y, winter && u < 0.8 ? R.snow[4] : EVERGREEN[Math.min(4, tone + 1)]);
    }
  }
  for (const [x, y] of [[-3, 3], [1, 4], [4, 2]]) for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) bmp.set(ax + cx + x + p - 1, ay + cy + y + q, q + p < 1 ? R.wood[4] : q + p > 2 ? R.wood[1] : R.wood[3]);
  return { bmp, ax, ay };
}
