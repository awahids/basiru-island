import { egg } from "./critters";
import { box, decal, gableRoof, SUN, turned, type Solid } from "./iso";
import { cell, noise } from "./noise";
import { Bitmap } from "./bitmap";
import { render, type Sprite } from "./iso";
import { R, step } from "./palette";
import { tileCourses } from "./shrine";
import { JETTY } from "../engine/world";

const mod = (v: number, m: number) => ((v % m) + m) % m;

// --- arched bridge: spans along a -----------------------------------------------------------------
export const BRIDGE = { long: 104, wide: 24, rise: 15 };
/** Height of the walkway above its banks. */
export const bridgeDeck = (a: number): number => BRIDGE.rise * Math.max(0, 1 - (a / (BRIDGE.long / 2)) ** 2);
const red = (f: string, lift = 0) => R.lacquer[Math.max(0, Math.min(3, (f === "top" ? 3 : f === "left" ? 2 : 1) + lift))];

/** The bridge comes in two halves, so someone can walk between them: the deck with the far railing, and the near railing. */
export function bridgeSolids(part: "whole" | "floor" | "near"): Solid[] {
  const L = BRIDGE.long / 2, W = BRIDGE.wide / 2, { wood, bark, maple } = R;
  const deck: Solid = {
    hit(A, B) {
      const zMax = Math.min(BRIDGE.rise + 3, L - A, W - B);
      for (let z = zMax; z > -4; z -= 0.5) {
        const a = A + z, b = B + z;
        if (a < -L || b < -W) return null;
        const top = bridgeDeck(a) + 1;
        if (z <= top && z > top - 5) return { z, face: z !== zMax ? "top" : W - B < L - A ? "left" : "right" };
      }
      return null;
    },
    paint(a, _b, z, f) {
      if (f === "left") return bridgeDeck(a) + 1 - z < 1.5 ? red("top") : red(bridgeDeck(a) + 1 - z < 3.5 ? "left" : "right");
      if (f === "right") return red("right");
      return mod(Math.floor(a + 200), 5) === 0 ? wood[1] : cell(a, 0, 5, 9, 88).id > 0.6 ? wood[3] : wood[2];
    },
    shades: (a, b) => Math.abs(a - 6) < L && b > -W - 4 && b < W + 2,
  };
  const rail = (at: number): Solid[] => {
    const bar = (lift: number, thick: number): Solid => decal("b", at, (a, z) => {
      const d = z - bridgeDeck(a) - lift;
      return Math.abs(a) < L - 1 && d >= 0 && d < thick ? red(d > thick - 1 ? "top" : "left") : 0;
    });
    const posts = Array.from({ length: 9 }, (_, i) => {
      const a = (i - 4) * ((L - 3) / 4), z = bridgeDeck(a), big = i % 4 === 0;
      return box(a - 1.4, a + 1.4, at - 1.4, at + 1.4, z, z + (big ? 14 : 11), (_a, _b, q, f) => (big && q > z + 12 ? maple[f === "top" ? 4 : 3] : red(f)));
    });
    return [bar(8.5, 2), bar(4, 1.4), ...posts];
  };
  const piers = [-26, 0, 26].flatMap((a) => [box(a - 1.6, a + 1.6, W - 5, W - 2, -4, bridgeDeck(a) - 2, (_a, _b, z, f) => (z < 2 ? bark[f === "left" ? 1 : 0] : red(f, -1)))]);
  return part === "near" ? rail(W - 1) : part === "floor" ? [...piers, deck, ...rail(-W + 2)] : [...piers, deck, ...rail(-W + 2), ...rail(W - 1)];
}

// --- watermill: thatched hut with a wheel on its +a side -------------------------------------------
export const MILL = { frontage: 34, depth: 38, height: 20, wheel: 17 };
export const MILL_FRAMES = 8;
export function millSolids(frame: number, lit: boolean): Solid[] {
  const { frontage, depth, height, wheel } = MILL, F = frontage / 2, D = depth / 2, top = 4 + height, { wood, bark, stone, paper, water, roof } = R;
  const planks: Solid["paint"] = (a, b, z, f) => {
    const h = z - 4, u = f === "left" ? a : b, dim = f === "left" ? 1 : 0;
    if (h > height - 4) return bark[0];
    if (f === "left" && Math.abs(a + 4) < 5 && h < 14) return Math.abs(a + 4) > 3.8 || h > 12.8 ? wood[0] : lit ? paper[1] : bark[mod(Math.floor(a), 3) ? 1 : 0];
    if (f === "left" && Math.abs(a - 9) < 3 && h > 8 && h < 14) return mod(Math.floor(a), 2) ? wood[0] : lit ? paper[2] : roof[1];
    return mod(Math.floor(u), 5) === 0 ? bark[dim] : wood[dim + (cell(u, h, 5, 14, 191).id > 0.6 ? 1 : 0)];
  };
  const thatch: Solid["paint"] = (a, run) => {
    const q = cell(a, run, 3.2, 9, 172);
    return run < 4 ? wood[mod(Math.floor(a), 8) < 2 ? 1 : 3] : wood[q.id > 0.72 ? 2 : q.id > 0.25 ? 3 : 4];
  };
  const cover = gableRoof({ halfA: F + 4, halfB: D + 5, rc: 0, eave: top, rise: 22, flare: 0, tiles: thatch, edge: [wood[1], wood[4]], barge: [wood[1], wood[2]], fringe: (a) => wood[mod(Math.floor(a), 3) ? 2 : 1] });
  const gable: Solid = {
    hit(A, B) {
      const z = F - 1 - A, b = B + z;
      return z >= top - 2 && z < cover.top(F - 1, b) - 1 && Math.abs(b) < D - 1 ? { z, face: "right" } : null;
    },
    paint: (_a, b) => (mod(Math.floor(b), 5) === 0 ? bark[0] : wood[1]),
  };
  const hub = 11, turn = (frame / MILL_FRAMES) * (Math.PI / 4);
  const disc = (at: number, near: boolean): Solid => decal("a", at, (b, z) => {
    const y = z - hub, r = Math.hypot(b, y);
    if (r > wheel) return 0;
    const spoke = mod(Math.atan2(y, b) + turn, Math.PI / 4), off = Math.min(spoke, Math.PI / 4 - spoke) * r;
    if (r < 2.6) return near ? wood[3] : wood[1];
    if (r > wheel - 2.6) return y < -8 ? wood[1] : wood[near ? (off < 1.4 ? 4 : 3) : 1];
    if (off < 1) return wood[near ? 2 : 0];
    if (Math.abs(r - wheel * 0.55) < 0.8) return wood[near ? 2 : 0];
    return 0;
  });
  // Paddles between the two rims; the ones coming up are wet.
  const paddles = Array.from({ length: 8 }, (_, i): Solid => {
    const t = i * (Math.PI / 4) - turn, b = Math.cos(t) * (wheel - 1.5), z = hub + Math.sin(t) * (wheel - 1.5);
    return box(F + 3, F + 9, b - 1.6, b + 1.6, z - 1.6, z + 1.6, (_a, _b, _z, f) => (z < hub - 4 && b > -6 ? water[f === "top" ? 5 : 4] : wood[f === "top" ? 4 : f === "left" ? 3 : 1]));
  });
  return [
    box(-F, F, -D, D, 0, 4, (a, b, _z, f) => f === "top" ? stone[3] : mod(Math.floor(f === "left" ? a : b), 8) === 0 ? stone[0] : stone[f === "left" ? 2 : 1]),
    box(-F + 1, F - 1, -D + 1, D - 1, 4, top, planks), gable, cover,
    box(-F - 3, F + 3, -2.5, 2.5, top + 21, top + 25, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 2 : 1]),
    ...[-10, 0, 10].map((a) => box(a - 1.2, a + 1.2, -5, 5, top + 25, top + 27, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 0])),
    box(F, F + 11, -1.4, 1.4, hub - 1.4, hub + 1.4, (_a, _b, _z, f) => bark[f === "top" ? 3 : 1]),
    disc(F + 3, false), ...paddles, disc(F + 9, true),
  ];
}

// --- lily pads --------------------------------------------------------------------------------------
export function lilySprite(variant: number): Sprite {
  const ax = 17, ay = 9, bmp = new Bitmap(34, 20), pads = [[[-7, 1, 6], [5, -2, 5], [6, 5, 4]], [[0, 0, 7], [-10, -3, 4], [9, 4, 4]]][variant % 2];
  for (const [cx, cy, r] of pads)
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y * 2), t = Math.atan2(y * 2, x);
      if (d > r || (Math.abs(t - 0.6) < 0.32 && d > 1.2)) continue;
      const rim = d > r - 1.2;
      bmp.set(cx + x + ax, cy + y + ay, rim ? R.foliage[y < 0 || x < 0 ? 3 : 1] : R.foliage[x + y * 2 < -r * 0.3 ? 4 : x + y < r * 0.4 ? 3 : 2]);
    }
  const [fx, fy] = pads[0];
  const s = variant % 2 ? R.plaster : R.sakura, x = fx + ax - 1, y = fy + ay - 2;
  for (const [dx, dy, c] of [[0, 0, 4], [1, 0, 3], [2, 0, 4], [-1, -1, 3], [1, -1, 4], [3, -1, 3], [0, -2, 4], [2, -2, 4], [1, -3, 4], [1, 1, 2], [2, 1, 2], [0, 1, 2]]) bmp.set(x + dx, y + dy, s[c]);
  bmp.set(x + 1, y - 1, R.paper[1]);
  return { bmp, ax, ay };
}

// --- the pinnacle on the mountain -----------------------------------------------------------------
export const CREST = { r: 56, tall: 134 };
/** Rock needles leaning together, as a height over the ground plane. */
const needles: [number, number, number, number][] = [[-2, -5, 134, 53], [25, 9, 84, 32], [-27, 17, 70, 30], [5, 31, 48, 23], [-32, -20, 78, 24], [32, -18, 62, 24]];
/** Heights already worked out, a quarter of a unit apart: drawing asks for each of them many times. */
const known = new Float32Array((CREST.r * 8 + 1) ** 2).fill(-1);
function crest(a: number, b: number): number {
  if (Math.hypot(a, b) > CREST.r) return 0;
  const k = Math.round((b + CREST.r) * 4) * (CREST.r * 8 + 1) + Math.round((a + CREST.r) * 4);
  return known[k] < 0 ? (known[k] = needle(a, b)) : known[k];
}
function needle(a: number, b: number): number {
  const wa = a + (noise(a / 9, b / 9, 601) - 0.5) * 9, wb = b + (noise(a / 9, b / 9, 602) - 0.5) * 9;
  let top = 0;
  for (const [ca, cb, h, r] of needles) {
    // Between a pyramid and a diamond, so every needle shows clear faces.
    const x = Math.abs(wa - ca), y = Math.abs(wb - cb), d = Math.max(Math.max(x, y), (x + y) * 0.74) / r;
    if (d < 1) top = Math.max(top, h * (1 - d) ** 1.18);
  }
  return top;
}
export function crestSolids(): Solid[] {
  return [{
    hit(A, B) {
      for (let z = CREST.tall; z > 0.5; z -= 0.5) if (crest(A + z, B + z) >= z) return { z, face: "left" };
      return null;
    },
    paint(a, b, z) {
      const na = crest(a - 3, b) - crest(a + 3, b), nb = crest(a, b - 3) - crest(a, b + 3), q = cell(a - b, z * 1.1, 9, 11, 603), left = nb > na;
      // Snow lies on the high parts and runs down the gullies.
      const white = z + (noise((a - b) / 5, z / 26, 604) - 0.5) * 66 > (left ? 46 : 60);
      if (white) return R.snow[left ? (q.id > 0.8 ? 3 : 4) : q.id > 0.55 ? 1 : 2];
      return q.edge < 0.09 ? R.stone[left ? 1 : 0] : (q.id < 0.2 ? R.roof : R.stone)[(left ? 3 : 1) - (q.id > 0.72 ? 1 : 0)];
    },
  }];
}

// --- pier: runs along a, land end at -a -------------------------------------------------------------
export const PIER = { long: 96, wide: 26, deck: 5 };
export function pierSolids(part: "floor" | "near" | "whole"): Solid[] {
  const L = PIER.long / 2, W = PIER.wide / 2, { wood, bark, sand } = R;
  const post = (a: number, b: number, tall: number) => [
    box(a - 2, a + 2, b - 2, b + 2, -6, tall, (_a, _b, z, f) => (f === "top" ? wood[4] : z < 1 ? bark[f === "left" ? 1 : 0] : wood[f === "left" ? 2 : 1])),
    box(a - 2.5, a + 2.5, b - 2.5, b + 2.5, tall - 5, tall - 3, (_a, _b, _z, f) => sand[f === "left" ? 2 : 1]),
  ];
  const at = [-L + 20, 0, L - 5], floor = [
    ...at.flatMap((a) => [box(a - 1.6, a + 1.6, W - 4, W - 1, -6, 2, (_a, _b, _z, f) => bark[f === "left" ? 2 : 1])]),
    box(-L, L, -W, W, 2, PIER.deck, (a, _b, _z, f) => (f !== "top" ? wood[f === "left" ? 1 : 0] : mod(Math.floor(a + 200), 6) === 0 ? wood[1] : cell(a, 0, 6, 9, 89).id > 0.55 ? wood[3] : wood[4])),
    ...at.flatMap((a) => post(a, -W + 2, 13)),
  ], near = at.flatMap((a) => post(a, W - 2, 13));
  return part === "near" ? near : part === "floor" ? floor : [...floor, ...near];
}

// --- the boat: a cedar hull with a patched sail, in eight directions ---------------------------------
/** What lies in a cargo boat: nothing, wood, stone or food. */
export type Load = "none" | "wood" | "stone" | "food";
/** With `load` it is a cargo boat: longer, tarred below, with a brown striped sail and the goods behind the mast. */
export function boatSprite(dir: number, eight: number, load?: Load): Sprite {
  const t = (dir / eight) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), { wood, bark, plaster, lacquer, paper, maple, stone, sand } = R, L = load ? 31 : 25, B = load ? 11.5 : 9.5;
  /** Color of the boat at a point: l toward the bow, w to starboard. 0 is air. */
  const matter = (l: number, w: number, z: number): number => {
    const u = l / L, half = B * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)), rim = 7 + 6 * Math.max(0, u - 0.2) ** 1.5 + 3 * Math.max(0, -u - 0.4);
    const side = Math.abs(w), hull = half * (0.72 + 0.28 * Math.min(1, z / 7));
    if (z >= -2 && z <= rim && side < hull && Math.abs(u) < 1) {
      if (side > hull - 1.9 || Math.abs(u) > 0.9) return z > rim - 1.4 ? wood[4] : z < 1.5 ? bark[1] : lacquer[2] && z > rim - 3.2 ? lacquer[2] : wood[2];
      if (load && load !== "none" && l > -19 && l < 0 && side < B - 3.4) {
        // Logs lie along, stones in a heap, food in sacks.
        if (load === "wood") { const row = Math.floor((z - 2) / 3), k = mod(w + (row % 2) * 1.6, 3.2) - 1.6; if (z < 12 - row && Math.hypot(k, mod(z - 2, 3) - 1.5) < 1.75) return l < -17.6 || l > -1.4 ? wood[4] : bark[mod(Math.floor(l + 40), 7) ? 2 : 3]; }
        else if (load === "stone") { const top = 11 - 0.09 * (l + 9.5) ** 2 * 0.6 - 0.1 * w * w + 1.6 * cell(l, w, 4, 4, 77).id; if (z < top) return stone[2 + Math.floor(cell(l + z, w, 4, 4, 78).id * 2.99)]; }
        else { const k = mod(l + 19, 6.3) - 3.15, j = mod(w + 8, 5.4) - 2.7; if (z < 10.5 - 0.18 * k * k - 0.3 * j * j) return Math.abs(k) < 0.8 && z > 9 ? maple[2] : sand[mod(Math.floor(l + 19) / 6.3 + Math.floor((w + 8) / 5.4), 2) < 1 ? 3 : 2]; }
      }
      if (z < 2.5) return mod(Math.floor(l + 90), 6) < 1 ? wood[1] : wood[3];
      if (z < 5 && (Math.abs(l + 13) < 2.4 || Math.abs(l - 12) < 2)) return wood[4];
    }
    if (Math.hypot(l - 6, w) < 1.1 && z > 2 && z < 50) return wood[1];
    // The sail bellies toward the bow.
    if (z > 15 && z < 46) { const reach = 12.5 - (z - 15) * 0.1, belly = 6 + 3.4 * (1 - (w / reach) ** 2); if (side < reach && Math.abs(l - belly) < 0.9) return z > 44.6 || z < 16.4 ? wood[2] : load ? (mod(Math.floor(z / 5), 2) ? maple[2] : plaster[3]) : Math.hypot(w, z - 31) < 5 ? lacquer[2] : mod(Math.floor(z), 8) === 0 ? plaster[2] : plaster[4]; }
    if (Math.hypot(l + 21, w) < 1.6 && z > 7 && z < 15) return z > 13.6 ? bark[1] : paper[2];
    return 0;
  };
  const inside = (a: number, b: number, z: number) => matter(a * c + b * s, b * c - a * s, z);
  return render([{
    hit(A, B) { for (let z = 50; z > -2; z -= 0.5) if (inside(A + z, B + z, z)) return { z, face: "left" }; return null; },
    paint(a, b, z) {
      const col = inside(a, b, z);
      // Which way does the surface look? Lit from the top left, like everything else.
      if (!inside(a, b, z + 1)) return col;
      return inside(a, b + 1.2, z) ? step(col, -1) : col;
    },
  }], load ? 104 : 84, load ? 100 : 92, load ? 52 : 42, load ? 68 : 64);
}

// --- the goods harbour: an open shed full of crates, and a crane that lifts them over to the pier -----
export const PORT = { F: 32, D: 17, tall: 66 };
export function portSolids(lit: boolean): Solid[] {
  const { F, D } = PORT, { wood, bark, stone, roof, sand, lacquer, paper, maple, plaster, water } = R, eave = 27;
  const beam: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 2 : 1];
  const crate = (a: number, b: number, z: number, h = 8) => box(a - 4.5, a + 4.5, b - 4.5, b + 4.5, z, z + h, (p, q, y, f) => { const u = f === "left" ? p - a : q - b; return f === "top" ? wood[mod(Math.floor(p), 4) ? 4 : 3] : Math.abs(u) > 3.4 || y > z + h - 1.3 || y < z + 1.2 ? wood[f === "left" ? 4 : 3] : Math.abs(u - (y - z - h / 2)) < 0.9 ? wood[3] : wood[f === "left" ? 2 : 1]; });
  const sack = (a: number, b: number, z: number) => egg(a, b, z + 2.4, 4, 2.9, [sand[0], sand[1], sand[2], sand[3], sand[4]]);
  const barrel = (a: number, b: number) => ({ hit(A: number, B: number) { for (let z = 9; z > 0; z -= 0.5) { const r = 3.9 - 0.045 * (z - 4.5) ** 2; if (Math.hypot(A + z - a, B + z - b) < r) return { z, face: z > 8.4 ? "top" as const : "left" as const }; } return null; }, paint: (p: number, _q: number, z: number, f: string) => (f === "top" ? wood[1] : Math.abs(z - 2.4) < 0.7 || Math.abs(z - 6.8) < 0.7 ? bark[1] : p - a > 1 ? wood[1] : wood[3]) });
  const cover = gableRoof({ halfA: F + 3, halfB: D + 6, rc: 0, eave, rise: 17, flare: 0.3, tiles: tileCourses, edge: [roof[0], roof[3]], barge: [lacquer[1], lacquer[2]], fringe: (a) => (mod(Math.floor(a), 4) < 2 ? wood[3] : bark[0]) });
  const at = F + 12, arm = 41;
  return [
    box(-F, F, -D, D, 0, 3, (a, _b, _z, f) => (f === "top" ? (mod(Math.floor(a), 6) ? wood[3] : wood[2]) : stone[f === "left" ? (mod(Math.floor(a), 8) ? 2 : 1) : 1])),
    // Boards at the back and on the far side, open to the water.
    box(-F + 1, F - 1, -D + 1, -D + 3, 3, eave + 1, (a, _b, _z, f) => (f === "right" ? wood[1] : mod(Math.floor(a), 5) ? wood[lit ? 2 : 1] : bark[1])),
    box(-F + 1, -F + 3, -D + 1, D - 1, 3, eave + 1, beam),
    ...[-F + 2, -10, 11, F - 2].map((a) => box(a - 1.2, a + 1.2, D - 3, D - 0.6, 3, eave + 1, beam)), box(F - 3, F - 0.6, -D + 1, -D + 3.4, 3, eave + 1, beam),
    crate(-23, -7, 3), crate(-13, -7, 3), crate(-22, -7.5, 11), crate(-23, 4, 3, 7), sack(-9, 3, 3), sack(-3, 5, 3), sack(-6, 4, 6.6), sack(-1, -5, 3), sack(6, -5, 3), sack(2.5, -5, 6.4), crate(19, -6, 3), crate(20, -6, 11, 7), barrel(17, 6), barrel(25, 5),
    cover, box(-F - 2, F + 2, -1.8, 1.8, eave + 16, eave + 19, (_a, _b, _z, f) => roof[f === "top" ? 4 : f === "left" ? 2 : 1]),
    // The board with a boat on it, and a lamp.
    box(-8, 8, D + 5, D + 6, eave - 3, eave + 5, (a, _b, z, f) => { const y = z - eave; return f !== "left" ? wood[1] : Math.abs(a) > 7 || y < -2 || y > 4 ? bark[1] : Math.abs(a) < 4.4 - (y < 0 ? -y : 0) && y < 0.6 && y > -1.4 ? water[2] : a > -0.6 && a < 3.4 - y * 0.9 && y > 0.6 ? plaster[4] : paper[2]; }),
    box(F - 4, F - 0.4, D + 1, D + 4.6, eave - 9, eave - 3, (_a, _b, z, f) => (z > eave - 4 || z < eave - 8 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2])),
    // The crane: a post on stones, an arm toward the pier, and a crate on the rope.
    box(at - 5, at + 5, -5, 5, 0, 3, (a, b, _z, f) => (f === "top" ? stone[cell(a, b, 5, 5, 61).id > 0.5 ? 4 : 3] : stone[f === "left" ? 2 : 1])),
    box(at - 1.7, at + 1.7, -1.7, 1.7, 3, arm + 3, (_a, _b, z, f) => (mod(z, 13) < 1.6 ? bark[1] : wood[f === "left" ? 3 : 1])),
    box(at - 8, at + 25, -1.3, 1.3, arm, arm + 2.6, beam), box(at - 9, at - 4, -2.6, 2.6, arm - 4, arm + 1, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]),
    decal("b", 1.4, (a, z) => { const u = a - at; return u > 1 && u < 14 && Math.abs(z - (arm - 14 + u)) < 1.1 ? wood[2] : 0; }),
    decal("b", 0.4, (a, z) => (Math.abs(a - at - 22) < 0.6 && z < arm && z > 19 ? sand[2] : 0)), crate(at + 22, 0, 11, 8),
  ];
}

// --- Arunika: the red pier with its bend, beach huts and outrigger boats ------------------------------
/** Half width of the red pier. */
export const JETTY_WIDE = 11;
/** Units from a point to the middle line of the pier; negative numbers never occur. The end is a wider platform. */
export function jettyAway(a: number, b: number): number {
  let best = 1e9;
  for (let i = 1; i < JETTY.length; i++) {
    const [x, y] = JETTY[i - 1], [u, v] = JETTY[i], t = Math.max(0, Math.min(1, ((a - x) * (u - x) + (b - y) * (v - y)) / ((u - x) ** 2 + (v - y) ** 2)));
    best = Math.min(best, Math.hypot(a - x - (u - x) * t, b - y - (v - y) * t));
  }
  const [x, y] = JETTY[JETTY.length - 1];
  return Math.min(best, Math.max(Math.abs(a - x), Math.abs(b - y)) - 7);
}
export function jettySolids(): Solid[] {
  const { bark, wood } = R, along = JETTY.flatMap(([a, b], i) => {
    if (!i) return [];
    const [x, y] = JETTY[i - 1], long = Math.hypot(a - x, b - y), n = Math.round(long / 24);
    return Array.from({ length: n }, (_, k) => { const t = (k + 0.5) / n; return { a: x + (a - x) * t, b: y + (b - y) * t, u: (a - x) / long, v: (b - y) / long }; });
  });
  const top = PIER.deck, deck: Solid = {
    hit(A, B) {
      for (let z = top + 4; z > top - 4; z -= 0.5) {
        const d = jettyAway(A + z, B + z);
        if (d < JETTY_WIDE && z <= (d > JETTY_WIDE - 1.8 ? top + 4 : top)) return { z, face: jettyAway(A + z, B + z + 1.5) >= JETTY_WIDE ? "left" : jettyAway(A + z + 1.5, B + z) >= JETTY_WIDE ? "right" : "top" };
      }
      return null;
    },
    paint(a, b, z, f) {
      if (z > top) return red(z > top + 3 ? "top" : f === "top" ? "right" : f);
      if (f !== "top") return red(f, -1);
      const near = along.reduce((p, q) => (Math.hypot(q.a - a, q.b - b) < Math.hypot(p.a - a, p.b - b) ? q : p)), run = a * near.u + b * near.v;
      return mod(Math.floor(run), 5) === 0 ? red("right") : cell(run, 0, 5, 9, 91).id > 0.8 ? red("top") : red("left");
    },
  };
  return [deck, ...along.flatMap(({ a, b, u, v }) => [-1, 1].map((s) => { const x = a - v * s * 9, y = b + u * s * 9; return box(x - 1.3, x + 1.3, y - 1.3, y + 1.3, -6, top + 8, (_a, _b, z, f) => (z < 2 ? bark[f === "left" ? 1 : 0] : z > top + 6.5 ? wood[4] : red(f))); }))];
}

export const HUT = { frontage: 26, depth: 20 };
/** Beach hut on short posts. Design 0 has a blue roof, design 1 a pale one. */
export function hutSolids(variant: number, lit: boolean): Solid[] {
  const F = HUT.frontage / 2, D = HUT.depth / 2, floor = 5, top = 19, { wood, bark, plaster, paper, water, stone, roof } = R, tin = variant % 2 ? [stone[1], stone[2], plaster[2], plaster[3], plaster[4]] : [water[0], water[0], water[1], roof[3], roof[4]];
  const wall: Solid["paint"] = (a, b, z, f) => {
    const left = f === "left", u = left ? a : b;
    if (left && Math.abs(a - 3) < 3.4 && z < 16) return lit ? paper[2] : bark[0];
    if (left && Math.abs(a + 6) < 2.4 && z > 10 && z < 15) return lit ? paper[2] : bark[1];
    return mod(Math.floor(u), 4) === 0 ? wood[left ? 1 : 0] : wood[left ? 3 : 1];
  };
  const cover = gableRoof({
    halfA: F + 3, halfB: D + 5, rc: 0, eave: top - 1, rise: 11, flare: 0,
    // Corrugated sheets: ribs run from ridge to eave.
    tiles: (a, b, _z, f) => tin[(mod(Math.floor(a), 3) === 0 ? 2 : 3) + (f === "top" && b < 2 ? 1 : 0)], edge: [tin[1], tin[3]], barge: [tin[1], tin[2]], fringe: () => tin[1],
  });
  const gable: Solid = { hit(A, B) { const z = F - 1 - A, b = B + z; return z >= top - 2 && z < cover.top(F - 1, b) - 1 && Math.abs(b) < D ? { z, face: "right" } : null; }, paint: () => wood[1] };
  return [
    ...[-F + 2, F - 2].flatMap((a) => [-D + 2, D - 2].map((b) => box(a - 1.3, a + 1.3, b - 1.3, b + 1.3, 0, floor, (_a, _b, _z, f) => bark[f === "left" ? 2 : 1]))),
    box(-F, F, -D, D + 4, floor - 2, floor, (a, _b, _z, f) => (f === "top" ? wood[mod(Math.floor(a), 5) ? 4 : 2] : wood[f === "left" ? 2 : 1])),
    box(-F + 1, F - 1, -D + 1, D - 1, floor, top, wall), gable, cover,
    box(0.5, 5.5, D + 4, D + 7, 0, 2.5, (_a, _b, _z, f) => wood[f === "top" ? 4 : 2]),
  ];
}

/** Jukung: a slim painted hull along a, a float on each side, and a canopy. */
export function jukungSolids(variant: number): Solid[] {
  const L = 27, { wood, bark, plaster, water, lacquer } = R, stripe = variant % 2 ? lacquer : [water[1], water[2], water[3], water[4]];
  const hull: Solid = {
    hit(A, B) {
      for (let z = 12; z > -1; z -= 0.5) {
        const a = A + z, b = B + z, u = Math.abs(a) / L;
        if (u < 1 && Math.abs(b) < 5 * Math.sqrt(1 - u ** 2.4) && z <= 5 + 7 * Math.max(0, u - 0.6) ** 1.4 * 3.2 && !(z > 2.5 && u < 0.86 && Math.abs(b) < 5 * Math.sqrt(1 - u ** 2.4) - 1.5)) return { z, face: Math.abs(b) >= 5 * Math.sqrt(1 - u ** 2.4) - 1.5 && z < 4 ? "left" : "top" };
      }
      return null;
    },
    paint: (_a, b, z, f) => (f === "top" && z > 2.5 ? plaster[4] : z < 1 ? bark[1] : Math.abs(b) < 3 ? wood[2] : z > 3 ? stripe[3] : plaster[3]),
    shades: (a, b) => Math.abs(a) < L - 3 && Math.abs(b) < 5,
  };
  const pole = (a: number) => box(a - 0.8, a + 0.8, -16, 16, 5, 6.4, (_a, _b, _z, f) => wood[f === "top" ? 4 : 2]);
  const float = (b: number) => box(-19, 19, b - 1.1, b + 1.1, 0, 2, (_a, _b, _z, f) => (f === "top" ? plaster[4] : plaster[2]));
  return [
    hull, pole(-11), pole(11), ...[-15, 15].flatMap((b) => [float(b), ...[-11, 11].map((a) => box(a - 0.8, a + 0.8, b - 0.8, b + 0.8, 2, 6, () => wood[2]))]),
    ...[-8, 7].flatMap((a) => [-3.4, 3.4].map((b) => box(a - 0.6, a + 0.6, b - 0.6, b + 0.6, 3, 14, () => wood[1]))),
    box(-10, 9, -5.4, 5.4, 14, 15.5, (a, _b, _z, f) => (f === "top" ? stripe[mod(Math.floor(a), 5) ? 2 : 1] : stripe[0])),
  ];
}

// --- Baramaya: the old palace, rice barns and race posts ----------------------------------------------
const thatchTone = (u: number, z: number, base: number) => [R.bark[1], R.wood[1], R.wood[2], R.wood[3], R.wood[4]][Math.max(0, Math.min(4, base + (noise(u / 1.6, z / 9, 192) > 0.6 ? 1 : 0) - (noise(u / 2.2, z / 5, 193) < 0.3 ? 1 : 0)))];
/** Half width and half depth of the palace. */
export const LOKA = { F: 38, D: 32, tall: 90 };
/** Twin halls side by side on 99 posts, gables to the front, after an old palace in West Nusa Tenggara. */
export function lokaSolids(lit: boolean): Solid[] {
  const { F, D } = LOKA, floor = 16, top = 33, { wood, bark, paper, stone, maple, sand } = R;
  // Built with its ridges along a and turned, so that the front looks toward +b.
  const wall: Solid["paint"] = (a, b, z, f) => {
    const h = z - floor, front = f === "right", u = mod(front ? b + F : a + D, front ? 12.6 : 9);
    if (h < 2 || h > 15) return R.maple[h < 2 ? 1 : 3];
    if (front && Math.abs(b) < 4.5) return Math.abs(b) > 3.4 || h > 11.6 ? sand[2] : lit ? paper[1] : bark[0];
    if (u > 3 && u < 7 && h > 4 && h < 11) return u < 4 || u > 6 || h < 5 || h > 10 ? sand[1] : lit ? paper[2] : Math.floor(h) % 2 ? bark[0] : bark[1];
    return Math.floor(front ? b : a) % 3 ? wood[front ? 1 : 2] : wood[front ? 0 : 1];
  };
  const halls = [-F / 2, F / 2].flatMap((rc): Solid[] => {
    const cover = gableRoof({
      halfA: D + 5, halfB: F / 2 + 3, rc, eave: top - 1, rise: 24, flare: 0.12,
      tiles: (a, d) => { const row = Math.floor(d / 2.6), id = mod(Math.floor((a + (row % 2) * 2) / 4) * 7 + row * 5, 11); return d - row * 2.6 < 0.7 ? bark[1] : id > 8 ? wood[2] : bark[2]; },
      edge: [bark[0], maple[4]], barge: [maple[1], maple[3]], fringe: () => bark[1],
    });
    const gable: Solid = {
      hit(A, B) { const z = D + 1 - A, b = B + z; return z >= top - 2 && z < cover.top(D + 1, b) - 1 && Math.abs(b - rc) < F / 2 + 1 ? { z, face: "right" } : null; },
      paint: (_a, b, z) => { const u = Math.abs(b - rc), h = z - top; return Math.hypot(u, h - 6) < 3.4 ? (Math.hypot(u, h - 6) < 1.8 ? maple[1] : maple[4]) : mod(Math.floor(u + h), 6) === 0 ? sand[1] : wood[1]; },
    };
    // Crossed boards on each gable.
    return [gable, cover, box(D + 3, D + 5, rc - 1, rc + 1, top + 23, top + 31, (_a, _b, _z, f) => maple[f === "top" ? 4 : 3])];
  });
  const posts = Array.from({ length: 99 }, (_, k) => { const a = -D + 2 + (k % 11) * 6, b = -F + 2 + Math.floor(k / 11) * 9; return box(a - 1, a + 1, b - 1, b + 1, 0, floor, (_a, _b, z, f) => (z < 2 ? stone[2] : wood[f === "left" ? 2 : 1])); });
  return turned([
    ...posts, box(-D, D, -F, F, floor - 2, floor, (a, _b, _z, f) => (f === "top" ? wood[4] : wood[mod(Math.floor(a), 6) ? 3 : 2])),
    box(-D + 1, D, -F + 1, F - 1, floor, top, wall), ...halls,
    box(D, D + 8, -7, 7, floor - 2, floor, (_a, b, _z, f) => wood[f === "top" ? (mod(Math.floor(b), 4) ? 4 : 3) : 2]),
    ...[-6, 6].map((b) => box(D + 6, D + 8, b - 1, b + 1, 0, floor + 7, (_a, _b, _z, f) => wood[f === "left" ? 3 : 2])),
    ...[0, 1, 2, 3, 4].map((k) => box(D + 8 + k * 2, D + 10 + k * 2, -5, 5, 0, floor - 2.8 - k * 2.8, (_a, b, _z, f) => (Math.abs(b) > 4 ? maple[3] : wood[f === "top" ? 4 : 2]))),
  ]);
}

/** Uma Lengge of the Mbojo of Bima: a tall thatched roof on four posts, with the rice under its ridge. */
export const LENGGE = { half: 12, tall: 52 };
/** The barn that was away for eighty-two years. Stage 0 is four swept stones, 5 the finished barn with a lantern on its hook. */
export function sixthSolids(stage: number, lit: boolean): Solid[] {
  const r = LENGGE.half, z0 = 12, up = 34, { wood, stone, bark, paper, lacquer } = R, ends = [-7, 7].flatMap((a) => [-7, 7].map((b) => [a, b]));
  const stones = ends.map(([a, b]) => box(a - 3, a + 3, b - 3, b + 3, 0, 1.6, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 3 : 2]));
  if (!stage) return stones;
  const posts = ends.flatMap(([a, b]) => [box(a - 1.3, a + 1.3, b - 1.3, b + 1.3, 1.6, z0, (_a, _b, _z, f) => wood[f === "left" ? 2 : 1]), box(a - 2.6, a + 2.6, b - 2.6, b + 2.6, 8, 9.2, (_a, _b, _z, f) => wood[f === "top" ? 4 : 3])]);
  if (stage === 1) return [...stones, ...posts];
  const floor = box(-9, 9, -9, 9, z0 - 2.4, z0 - 0.6, (a, _b, _z, f) => wood[f === "top" ? (mod(Math.floor(a), 4) ? 4 : 3) : f === "left" ? 3 : 1]);
  if (stage === 2) return [...stones, ...posts, floor];
  if (stage < 5) {
    const slope = (b: number) => z0 + up * (1 - Math.abs(b) / r) ** 0.86;
    const frames = [-4, 0, 4].map((a) => decal("a", a, (b, z) => (Math.abs(b) < r && z > z0 - 1 && (Math.abs(z - slope(b)) < 1.7 || Math.abs(z - z0 - 14) < 0.8 && z < slope(b)) ? wood[a ? 4 : 3] : 0)));
    const half = stage === 4 ? lenggeSolids(false).filter((s) => s.shades).slice(-3, -2).map((s): Solid => ({ ...s, hit: (A, B) => { const h = s.hit(A, B); return h && h.z < z0 + 18 ? h : null; } })) : [];
    return [...stones, ...posts, floor, ...frames, box(-6, 6, -0.7, 0.7, z0 + up - 1.4, z0 + up, () => wood[4]), ...half];
  }
  return [...stones, ...lenggeSolids(lit), box(9, 10, 9, 14, 23, 24, () => bark[1]), box(8, 11, 12, 15, 15, 22, (_a, _b, z, f) => (z > 21 || z < 16 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2]))];
}
export function lenggeSolids(lit: boolean): Solid[] {
  const r = LENGGE.half, z0 = 12, up = 34, { wood, bark, stone, paper } = R;
  const top = (a: number, b: number) => z0 + up * (1 - Math.max(Math.abs(b) / r, Math.max(0, Math.abs(a) - 4) / (r - 4))) ** 0.86;
  const inside = (a: number, b: number) => Math.abs(a) < r && Math.abs(b) < r;
  const cover: Solid = {
    hit(A, B) { for (let z = z0 + up; z > z0 - 2; z -= 0.5) { const a = A + z, b = B + z; if (inside(a, b) && z <= top(a, b)) return { z, face: "top" }; } return null; },
    paint(a, b, z) {
      const front = b / r > Math.max(0, Math.abs(a) - 4) / (r - 4);
      if (z < z0 + 0.6) return R.bark[1];
      if (front && Math.abs(a) < 3 && z > z0 + 5 && z < z0 + 13) return Math.abs(a) > 2 || z > z0 + 12 ? wood[1] : lit ? paper[1] : bark[0];
      return thatchTone(front ? a : b, z, front ? 3 : 1);
    },
    shades(a, b, sun = SUN) { for (let z = z0; z < z0 + up; z += 1) { const p = a - sun.a * z, q = b - sun.b * z; if (inside(p, q) && top(p, q) >= z) return true; } return false; },
  };
  return [
    ...[-7, 7].flatMap((a) => [-7, 7].flatMap((b) => [box(a - 1.3, a + 1.3, b - 1.3, b + 1.3, 0, z0, (_a, _b, z, f) => (z < 2 ? stone[2] : wood[f === "left" ? 2 : 1])), box(a - 2.6, a + 2.6, b - 2.6, b + 2.6, 8, 9.2, (_a, _b, _z, f) => wood[f === "top" ? 4 : 3])])),
    box(-9, 9, -9, 9, z0 - 2.4, z0 - 0.6, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1]), cover,
    ...[-4, 4].map((a) => box(a - 0.7, a + 0.7, -0.7, 0.7, z0 + up - 2, z0 + up + 4, () => wood[1])),
  ];
}

/** Design 0 is the saka, the post a rider must touch; the others are pennants beside the field. */
export function sakaSolids(variant: number): Solid[] {
  const { wood, lacquer, paper, water, maple } = R, cloth = [lacquer[2], lacquer[2], paper[1], water[3]][variant % 4], lite = [lacquer[3], lacquer[3], paper[2], water[4]][variant % 4], tall = variant % 4 ? 34 : 26;
  const flag: Solid = decal("b", 0, (a, z) => (a > 0 && a < (variant % 4 ? 5 : 11) - Math.max(0, tall - 12 - z) * 0.2 && z > tall - (variant % 4 ? 22 : 9) && z < tall - 1 ? (Math.floor(a + z * 0.3) % 4 ? cloth : lite) : 0));
  return [box(-1, 1, -1, 1, 0, tall, (_a, _b, z, f) => (variant % 4 === 0 && Math.floor(z / 4) % 2 ? maple[f === "left" ? 4 : 2] : wood[f === "left" ? 3 : 1])), flag];
}

// --- public works: a building site in two stages, the market hall and the lighthouse ------------------
/** Stage 0: staked out, with timber and stone waiting. Stage 1: frame and scaffold. */
export function siteSolids(F: number, D: number, stage: number, tall: number): Solid[] {
  const { wood, stone, earth, paper } = R, plank = (_a: number, _b: number, _z: number, f: string) => wood[f === "top" ? 4 : f === "left" ? 3 : 2];
  const corners = [-F + 1, F - 1].flatMap((a) => [-D + 1, D - 1].map((b) => [a, b])), ground: Solid = box(-F, F, -D, D, 0, 0.6, (a, b) => (cell(a, b, 6, 6, 201).id > 0.6 ? earth[3] : earth[2]));
  const heap = [box(-F + 4, -F + 20, -D + 4, -D + 10, 0.6, 5, (a, _b, z, f) => wood[Math.floor(z) % 2 && f !== "top" ? 1 : f === "top" ? (mod(Math.floor(a), 5) ? 4 : 3) : 2]), box(F - 12, F - 3, -D + 3, -D + 11, 0.6, 6, (a, b, z, f) => (cell(f === "left" ? a : b, z, 4, 3, 202).edge < 0.16 ? stone[1] : stone[f === "top" ? 4 : f === "left" ? 3 : 2]))];
  if (!stage) return [ground, ...corners.map(([a, b]) => box(a - 0.8, a + 0.8, b - 0.8, b + 0.8, 0, 9, plank)), ...[-D + 1, D - 1].map((b) => decal("b", b, (a, z) => (Math.abs(a) < F - 1 && Math.abs(z - 7.4) < 0.5 ? paper[Math.floor(a) % 3 ? 2 : 0] : 0))), ...[-F + 1, F - 1].map((a) => decal("a", a, (b, z) => (Math.abs(b) < D - 1 && Math.abs(z - 7.4) < 0.5 ? paper[Math.floor(b) % 3 ? 2 : 0] : 0))), ...heap];
  const h = tall * 0.62, posts = [-F + 1, 0, F - 1].flatMap((a) => [-D + 1, D - 1].map((b) => box(a - 1, a + 1, b - 1, b + 1, 0, h, plank)));
  return [
    ground, box(-F + 3, F - 3, -D + 3, D - 3, 0.6, h * 0.45, (a, b, z, f) => (f === "top" ? earth[1] : cell(f === "left" ? a : b, z, 7, 4, 203).edge < 0.14 ? stone[1] : stone[f === "left" ? 3 : 2])),
    ...posts, ...[h * 0.5, h - 1].flatMap((z) => [box(-F, F, D - 1, D + 1, z, z + 1.6, plank), box(F - 1, F + 1, -D, D, z, z + 1.6, plank), box(-F, F, -D - 1, -D + 1, z, z + 1.6, plank)]),
    box(-F, F, D - 1, D + 4, h * 0.5 - 1, h * 0.5, plank), decal("b", D + 1, (a, z) => (z < 0 ? 0 : z < h && Math.abs(Math.abs(a + F * 0.55 - z * 0.15) - 2.4) < 0.7 ? wood[3] : Math.abs(a + F * 0.55 - z * 0.15) < 2.4 && z < h && Math.floor(z) % 4 === 0 ? wood[4] : 0)),
  ];
}

export const MARKET = { F: 34, D: 18, tall: 62 };
/** Open hall on posts, with goods on long tables. */
export function marketSolids(lit: boolean): Solid[] {
  const { F, D } = MARKET, top = 24, { wood, bark, paper, lacquer, plaster, maple, sand, foliage, stone } = R;
  const goods = [maple[3], foliage[3], paper[1], lacquer[3], sand[3], foliage[4]];
  const table = (b: number) => [box(-F + 5, F - 5, b - 4, b + 4, 0, 8, (a, _b, z, f) => (f === "top" ? wood[4] : z > 6.4 ? wood[3] : mod(Math.floor(f === "left" ? a : _b), 4) ? wood[1] : wood[2])),
    ...[-22, -13, -4, 5, 14, 23].map((a, i) => box(a - 3.4, a + 3.4, b - 3, b + 3, 8, 11.5, (p, q, z, f) => (z < 9.6 && f !== "top" ? wood[f === "left" ? 3 : 2] : (Math.floor(p) + Math.floor(q)) % 2 ? goods[(i + (b > 0 ? 2 : 0)) % 6] : step(goods[(i + (b > 0 ? 2 : 0)) % 6], -1))))];
  const roof = gableRoof({ halfA: F + 4, halfB: D + 6, rc: 0, eave: top, rise: 17, flare: 0.25, tiles: (a, d) => (d % 4 < 0.8 ? lacquer[1] : mod(Math.floor(a / 7), 2) ? plaster[3] : lacquer[2]), edge: [lacquer[0], lacquer[3]], barge: [bark[1], wood[3]], fringe: (a) => (mod(Math.floor(a / 7), 2) ? plaster[2] : lacquer[1]) });
  return [
    box(-F, F, -D, D, 0, 1, (a, b) => (cell(a, b, 9, 7, 204).edge < 0.08 ? stone[2] : stone[3])),
    ...[-F + 2, -F / 3, F / 3, F - 2].flatMap((a) => [-D + 2, D - 2].map((b) => box(a - 1.4, a + 1.4, b - 1.4, b + 1.4, 1, top + 1, (_a, _b, _z, f) => wood[f === "left" ? 3 : 1]))),
    ...table(-8), ...table(9), roof,
    ...[-F / 1.6, 0, F / 1.6].map((a) => box(a - 2, a + 2, D - 1, D + 2, top - 8, top - 2, (_a, _b, z, f) => (z > top - 3 || z < top - 7 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2]))),
  ];
}

export const LIGHTHOUSE = { r: 13, tall: 96 };
export function lighthouseSolids(lit: boolean): Solid[] {
  const { plaster, lacquer, stone, paper, bark, roof, wood } = R, wide = (z: number) => (z < 5 ? 12.5 : z < 66 ? 10.5 - (z - 5) * 0.062 : z < 69 ? 9.5 : z < 79 ? 4.6 : z < 81 ? 7 : z < 90 ? 7 - (z - 81) * 0.72 : z < 94 ? 0.8 : 0);
  const tower: Solid = {
    hit(A, B) { for (let z = 94; z > 0; z -= 0.5) if (Math.hypot(A + z, B + z) < wide(z)) return { z, face: "left" }; return null; },
    paint(a, b, z) {
      const flat = Math.hypot(a, b) > wide(z + 0.8), light = (b - a) / (Math.hypot(a, b) || 1) * 0.72, tone = light > 0.62 ? 1 : light < -0.3 ? -1 : 0, pick = (r: number[], base: number) => r[Math.max(0, Math.min(r.length - 1, base + tone))];
      if (z < 5) return flat ? stone[4] : cell(Math.atan2(b, a) * 12, z, 5, 3, 205).edge < 0.16 ? stone[1] : pick(stone, 2);
      if (z < 66) {
        if (b > 3 && Math.abs(a - 1) < 2.6 && z < 15) return z > 14 || Math.abs(a - 1) > 1.8 ? wood[1] : bark[0];
        if (b > 3 && Math.abs(a - 1) < 1.5 && [30, 48].some((q) => Math.abs(z - q) < 2.6)) return lit ? paper[2] : roof[1];
        return Math.floor((z - 5) / 12.2) % 2 ? pick(lacquer, 2) : pick(plaster, 3);
      }
      if (z < 69) return flat ? stone[3] : bark[1];
      if (z < 79) return mod(Math.floor(Math.atan2(b, a) * 4), 3) === 0 ? bark[1] : lit ? paper[z > 72 && z < 77 ? 3 : 2] : roof[4];
      return z < 90 ? pick(lacquer, 2) : bark[1];
    },
    shades: (a, b, sun = SUN) => { for (let z = 0; z < 92; z += 1.5) if (Math.hypot(a - sun.a * z, b - sun.b * z) < wide(z)) return true; return false; },
  };
  return [tower];
}
/** Berugak: an open platform under a thatched roof, where people of Lombok and Sumbawa sit, talk and nap. */
export const BERUGAK = { F: 23, D: 16, tall: 54 };
export function berugakSolids(lit: boolean): Solid[] {
  const { F, D } = BERUGAK, { wood, bark, stone, paper, lacquer, plaster, sand } = R, eave = 29, plank: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1];
  const roof = gableRoof({ halfA: F + 2, halfB: D + 4, rc: 0, eave, rise: 17, flare: 0.35, tiles: (a, d) => thatchTone(a, d, 2), edge: [bark[1], wood[3]], barge: [bark[1], wood[4]], fringe: (a) => (mod(Math.floor(a), 3) ? wood[2] : bark[1]) });
  return [
    ...[-F + 4, 0, F - 4].flatMap((a) => [-D + 3, D - 3].flatMap((b) => [
      box(a - 2.2, a + 2.2, b - 2.2, b + 2.2, 0, 2.4, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 3 : 2]),
      box(a - 1.2, a + 1.2, b - 1.2, b + 1.2, 2.4, eave + 1, (_a, _b, z, f) => (z > 24 && z < 26 ? lacquer[f === "left" ? 3 : 2] : wood[f === "left" ? 3 : 1])),
    ])),
    { ...box(-F + 1, F - 1, -D + 1, D - 1, 8.4, 11, (a, _b, _z, f) => (f === "top" ? (mod(Math.floor(a), 5) ? wood[4] : wood[3]) : wood[f === "left" ? 2 : 1])), dry: true },
    // A woven mat, and tea for whoever comes by.
    ...[box(-13, 6, -7, 7, 11, 11.6, (a, b, _z, f) => (f !== "top" ? lacquer[1] : Math.abs(a + 3.5) > 8 || Math.abs(b) > 5.6 ? lacquer[2] : (Math.floor(a / 2) + Math.floor(b / 2)) % 2 ? paper[2] : sand[2])),
    box(8, 12, 0, 4, 11, 14.6, (_a, _b, z, f) => (z > 13.6 ? wood[1] : plaster[f === "left" ? 4 : 2])), box(13.4, 15.4, 3, 5, 11, 12.6, () => plaster[4])].map((s) => ({ ...s, dry: true })),
    box(-F + 1, F - 1, D - 1.8, D - 0.6, 16, 17.4, (a, _b, _z, f) => (Math.abs(a) < 6 ? 0 : wood[f === "top" ? 4 : 2])),
    roof, box(-F - 1, F + 1, -1.4, 1.4, eave + 16, eave + 18.4, plank),
    box(-2, 2, D - 2, D + 1, eave - 8, eave - 2, (_a, _b, z, f) => (z > eave - 3 || z < eave - 7 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2])),
  ];
}

/** Town gate: two stepped stone pillars, a beam with a painted board, and a small tiled roof. */
export const GAPURA = { F: 27, D: 7, tall: 66 };
export function gapuraSolids(lit: boolean): Solid[] {
  const { stone, wood, bark, maple, plaster, roof, paper, lacquer } = R, at = 19;
  const block = (a: number, r: number, z0: number, z1: number, plain = false) => box(a - r, a + r, -r, r, z0, z1, (p, q, z, f) => {
    if (f === "top") return stone[4];
    if (plain) return stone[f === "left" ? 4 : 2];
    const c = cell((f === "left" ? p : q) + a, z, 6, 4, 231);
    return c.edge < 0.13 ? stone[1] : stone[f === "left" ? (c.id > 0.75 ? 4 : 3) : c.id > 0.75 ? 3 : 2];
  });
  const pillar = (a: number) => [block(a, 7, 0, 5), block(a, 5.4, 5, 31), block(a, 6.8, 31, 33.4, true), block(a, 5, 33.4, 38), block(a, 6, 38, 40, true), block(a, 3.6, 40, 45), block(a, 4.4, 45, 46.6, true), block(a, 1.8, 46.6, 52, true)];
  const cover = gableRoof({ halfA: 13, halfB: 5.5, rc: 0, eave: 44, rise: 8, flare: 0.4, tiles: tileCourses, edge: [roof[0], roof[3]], barge: [bark[1], wood[3]], fringe: () => wood[2] });
  return [
    ...pillar(-at), ...pillar(at),
    box(-at + 5, at - 5, -2, 2, 38, 43, (a, _b, _z, f) => (f === "top" ? wood[4] : mod(Math.floor(a), 7) ? wood[f === "left" ? 3 : 1] : wood[1])),
    box(-11, 11, 3, 4.4, 26, 36.4, (a, _b, z, f) => (f !== "left" || Math.abs(a) > 9.8 || z < 27.2 || z > 35.2 ? maple[f === "left" ? 4 : 2] : Math.abs(z - 31.2) < 1.8 && mod(Math.floor(a), 4) && Math.abs(a) < 8 ? plaster[4] : lacquer[1])), ...[-8, 8].map((a) => box(a - 0.6, a + 0.6, 3.2, 4.2, 36, 40, () => bark[1])),
    cover, box(-14, 14, -1.2, 1.2, 51.4, 53.6, (_a, _b, _z, f) => roof[f === "top" ? 4 : f === "left" ? 2 : 1]),
    ...[-at, at].map((a) => box(a - 2, a + 2, 6, 9, 20, 27, (_a, _b, z, f) => (z > 26 || z < 21 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2]))),
  ];
}
/** Pole with a red and white flag. */
export const flagSolids = (a: number, b: number): Solid[] => [
  box(a - 0.8, a + 0.8, b - 0.8, b + 0.8, 0, 46, (_a, _b, _z, f) => R.plaster[f === "left" ? 3 : 1]),
  decal("b", b, (p, z) => (p > a + 0.8 && p < a + 14 && z > 36 + Math.sin(p * 0.5) * 0.8 && z < 45 + Math.sin(p * 0.5) * 0.8 ? (z > 40.5 + Math.sin(p * 0.5) * 0.8 ? R.lacquer[2] : R.plaster[4]) : 0)),
];

export const WEIR = { long: 104, deep: 14 };
/** A weir across the river: stone at both ends, boards between posts, three gates with cranks on a walkway. Stage 0 is staked out, 1 has its posts. */
export function weirSolids(stage: number): Solid[] {
  const { wood, bark, stone, water, paper } = R, L = WEIR.long / 2;
  const pier = (a0: number, a1: number, h: number) => box(a0, a1, -7, 7, -4, h, (a, b, z, f) => (f === "top" ? (cell(a, b, 6, 6, 311).edge < 0.16 ? stone[2] : stone[4]) : cell(f === "left" ? a : b, z, 7, 4, 312).edge < 0.16 ? stone[0] : stone[f === "left" ? 3 : 1]));
  const pole = (a: number, b: number, h: number) => box(a - 1.6, a + 1.6, b - 1.6, b + 1.6, -4, h, (_a, _b, z, f) => (z < 1 ? bark[0] : f === "top" ? wood[4] : wood[f === "left" ? 3 : 1]));
  const ends = [pier(-L, -L + 14, stage ? 12 : 4), pier(L - 14, L, stage ? 12 : 4)];
  if (!stage) return [...ends, ...[-24, 0, 24].map((a) => pole(a, 0, 7)), decal("b", 1.8, (a, z) => (Math.abs(a) < L - 14 && Math.abs(z - 6) < 0.6 ? paper[mod(Math.floor(a), 6) < 3 ? 3 : 1] : 0))];
  const posts = [-37, -13, 13, 37].flatMap((a) => [pole(a, -4, 22), pole(a, 5, 22)]);
  if (stage === 1) return [...ends, ...posts, box(-37, 37, 4.4, 5.6, 14, 15.6, (_a, _b, _z, f) => wood[f === "top" ? 4 : 3])];
  const wall = box(-L + 12, L - 12, -1.4, 1.4, -4, 13, (a, _b, z, f) => (f === "top" ? wood[4] : z < 2.4 ? water[4] : z < 4 ? bark[1] : mod(Math.floor(z), 4) === 0 ? wood[0] : wood[(f === "left" ? 2 : 1) + (cell(a, z, 13, 4, 313).id > 0.55 ? 1 : 0)]));
  const gate = (a: number): Solid[] => [
    // The gate stands a hand's breadth open, and water runs out below it.
    decal("b", 2, (x, z) => (Math.abs(x - a) > 8 || z > 15 || z < -3 ? 0 : z < 3.4 ? (mod(Math.floor(x * 1.3), 3) ? water[4] : paper[4]) : Math.abs(x - a) > 6.8 || mod(Math.floor(z), 5) === 0 ? bark[1] : bark[mod(Math.floor(x), 4) ? 2 : 3])),
    box(a - 1, a + 1, 0, 2, 15, 27, (_a, _b, _z, f) => wood[f === "top" ? 4 : 2]),
    decal("b", 3.4, (x, z) => { const r = Math.hypot(x - a, z - 27), w = Math.atan2(z - 27, x - a); return r < 5.6 && (r > 4.4 || r < 1.2 || Math.abs(Math.sin(w * 2)) < 0.24) ? (r > 4.4 ? wood[4] : wood[2]) : 0; }),
  ];
  const walk = box(-L + 8, L - 8, -6, -1.6, 13, 14.6, (a, _b, _z, f) => (f === "top" ? (mod(Math.floor(a), 5) ? wood[4] : wood[2]) : wood[f === "left" ? 2 : 1]));
  return [...ends, walk, wall, ...posts, ...[-25, 0, 25].flatMap(gate)];
}
