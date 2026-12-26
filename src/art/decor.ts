import { Bitmap, cleanup } from "./bitmap";
import { box, decal, hipRoof, type Solid, type Sprite } from "./iso";
import { cell, hash } from "./noise";
import { R, step } from "./palette";

// --- stone lantern --------------------------------------------------------------------------------
export function lanternSolids(lit: boolean): Solid[] {
  const { stone, paper, maple } = R;
  const carved: Solid["paint"] = (a, b, z, f) => {
    const wear = cell(a - b, z * 1.4, 5, 4, 131).id > 0.78 ? -1 : 0;
    return step(f === "top" ? stone[4] : f === "left" ? stone[3] : stone[1], wear);
  };
  const block = (r: number, z0: number, z1: number, paint = carved) => box(-r, r, -r, r, z0, z1, paint);
  const fire: Solid["paint"] = (a, b, z, f) => {
    const u = f === "left" ? a : b;
    if (f !== "top" && Math.abs(u) < 2.2 && z > 19 && z < 25) return lit ? (Math.abs(u) < 1 ? paper[3] : paper[2]) : Math.abs(u) < 1.4 ? stone[0] : maple[0];
    return carved(a, b, z, f);
  };
  return [
    block(6.5, 0, 3), block(4.5, 3, 5), block(2.5, 5, 15), block(5.5, 15, 18), block(4, 18, 26, fire),
    hipRoof(9, 26, 36, (a, b, z, f) => f === "left" ? stone[2] : f === "right" ? stone[0] : Math.abs(Math.abs(a) - Math.abs(b)) < 0.9 && a > 0 && b > 0 ? stone[4]
      : b > Math.abs(a) ? (z < 28 ? stone[4] : stone[3]) : a > Math.abs(b) ? (z < 28 ? stone[1] : stone[2]) : stone[4]),
    block(1.4, 34, 39),
  ];
}

/** The old lantern of the story, dark or burning. Four small niches in its base hold the four lights. */
export function heartSolids(burns: boolean): Solid[] {
  const { stone, paper, maple, lacquer, roof } = R;
  const carved: Solid["paint"] = (a, b, z, f) => step(f === "top" ? stone[4] : f === "left" ? stone[3] : stone[1], cell(a - b, z * 1.4, 5, 4, 133).id > 0.76 ? -1 : 0);
  const block = (r: number, z0: number, z1: number, paint = carved) => box(-r, r, -r, r, z0, z1, paint);
  const ledge: Solid["paint"] = (a, b, z, f) => {
    if (f === "top") return stone[4];
    // Two small niches on each side that can be seen.
    const u = f === "left" ? a : b, d = Math.hypot(Math.abs(u) - 3.6, z - 23);
    return d < 1.9 ? (burns ? (d < 1 ? paper[3] : paper[1]) : stone[0]) : carved(a, b, z, f);
  };
  const fire: Solid["paint"] = (a, b, z, f) => {
    const u = f === "left" ? a : b;
    if (f === "top" || Math.abs(u) > 4.4 || z < 28 || z > 38) return f === "top" ? lacquer[3] : f === "left" ? lacquer[2] : lacquer[1];
    if (Math.abs(u) < 0.6 || Math.abs(z - 33) < 0.6) return lacquer[f === "left" ? 1 : 0];
    return burns ? (Math.hypot(u, z - 33) < 3.4 ? paper[3] : paper[2]) : maple[0];
  };
  return [
    block(9, 0, 3), block(7, 3, 6), block(3.6, 6, 18), block(7.6, 18, 27, ledge), block(5.8, 27, 40, fire),
    hipRoof(12, 40, 53, (a, b, z, f) => f === "left" ? roof[2] : f === "right" ? roof[0] : Math.abs(Math.abs(a) - Math.abs(b)) < 0.9 && a > 0 && b > 0 ? roof[4]
      : b > Math.abs(a) ? (z < 42 ? roof[4] : Math.floor(z / 2) % 2 ? roof[3] : roof[2]) : a > Math.abs(b) ? (z < 42 ? roof[1] : roof[1]) : roof[3]),
    block(1.8, 51, 57, (_a, _b, _z, f) => maple[f === "top" ? 4 : f === "left" ? 3 : 2]),
  ];
}

// --- what is left where something was cut ----------------------------------------------------------
export function stumpSolids(): Solid[] {
  const { wood, bark } = R;
  return [box(-4, 4, -4, 4, 0, 5, (a, b, z, f) => (f !== "top" ? (z < 1.5 ? bark[0] : bark[f === "left" ? 2 : 1]) : Math.max(Math.abs(a), Math.abs(b)) > 3 ? bark[2] : Math.hypot(a, b) < 1.2 ? wood[2] : Math.hypot(a, b) < 2.4 ? wood[4] : wood[3])),
    box(3, 6, -1, 1, 0, 1.6, (_a, _b, _z, f) => bark[f === "top" ? 2 : 0]), box(-1, 1, 3, 6, 0, 1.6, (_a, _b, _z, f) => bark[f === "top" ? 2 : 1])];
}
export function rubbleSolids(): Solid[] {
  return [[-4, 1, 2.4, 3], [2, -3, 1.8, 2], [3, 3, 2.6, 3], [-1, 5, 1.4, 1.6], [6, -1, 1.2, 1.2]].map(([a, b, r, h]) => box(a - r, a + r, b - r, b + r, 0, h, (_a, _b, _z, f) => R.stone[f === "top" ? 4 : f === "left" ? 3 : 1]));
}

// --- rocks ----------------------------------------------------------------------------------------
const ROCKS: [number, number, number, number][][] = [
  [[0, -6, 12, 10]],
  [[-5, -7, 11, 11], [9, -4, 8, 7]],
  [[-8, -4, 8, 6], [5, -5, 10, 8], [15, -2, 5, 4]],
];
export function rockSprite(variant: number, winter: boolean): Sprite {
  const ax = 24, ay = 20, bmp = new Bitmap(48, 26);
  for (const [k, [cx, cy, r, ry]] of ROCKS[variant % 3].entries())
    for (let y = 0; y < bmp.h; y++)
      for (let x = 0; x < bmp.w; x++) {
        const X = x - ax + 0.5, Y = y - ay + 0.5;
        const u = (X - cx) / r, v = (Y - cy) / ry;
        // Cut corners instead of a round outline, and a flat foot in the grass.
        if (Math.max(Math.abs(u) * 0.8 + Math.abs(v) * 0.62, Math.abs(u), Math.abs(v)) > 0.98 || Y > 1 - Math.abs(u) * 1.6) continue;
        // A few big facets, each one flat tone.
        const q = cell(X + k * 40, Y, 8, 6.5, 140 + variant), n = -(q.x - k * 40 - cx) / r * 0.62 - (q.y - cy) / ry * 0.75 + (q.id - 0.5) * 0.3;
        const top = v < -0.35 + u * 0.25;
        let c = R.stone[top ? (n > 0.1 ? 4 : 3) : n > 0.28 ? 3 : n > -0.22 ? 2 : 1];
        if (winter && top) c = R.snow[n > 0.1 ? 4 : 3];
        else if (!winter && variant !== 1 && q.id > 0.72 && v > -0.6 && v < 0.35) c = R.foliage[n > 0 ? 3 : 2]; // moss
        if (Y > -1) c = step(c, -1);
        bmp.set(x, y, c);
      }
  const src = cleanup(bmp).px.slice();
  for (let i = 0; i < src.length; i++) if (src[i] && (!src[i + 1] || !src[i + bmp.w])) bmp.px[i] = step(src[i], -1);
  return { bmp, ax, ay };
}
export const rockShades = ROCKS.map((rs) => (a: number, b: number): boolean => {
  const x = a - b, y = (a + b) / 2;
  return rs.some(([cx, , r, ry]) => ((x - cx - ry * 0.7) / (r + 3)) ** 2 + ((y - 2) / (r * 0.5)) ** 2 < 1);
});

// --- flowers --------------------------------------------------------------------------------------
export function flowerSprite(variant: number, winter: boolean): Sprite {
  const ax = 18, ay = 16, bmp = new Bitmap(36, 24);
  const heads = [[R.lacquer[3], R.lacquer[2], R.maple[4]], [R.plaster[4], R.plaster[2], R.paper[1]], [R.maple[3], R.maple[2], R.paper[2]]][variant % 3];
  for (let i = 0; i < 22; i++) {
    const t = hash(i, 1, variant + 150) * 6.28, d = Math.sqrt(hash(i, 2, variant + 150));
    const x = Math.round(ax + Math.cos(t) * d * 14), y = Math.round(ay + Math.sin(t) * d * 6), tall = 3 + Math.floor(hash(i, 3, variant) * 4);
    for (let k = 0; k < tall; k++) bmp.set(x, y - k, winter ? R.bark[k ? 2 : 1] : R.grass[k ? 3 : 1]);
    if (i % 2) bmp.set(x + 1, y - 1, winter ? R.bark[2] : R.grass[2]); else bmp.set(x - 1, y - 2, winter ? R.bark[2] : R.grass[4]);
    if (winter) { bmp.set(x, y - tall, R.snow[3]); continue; }
    const top = y - tall;
    bmp.set(x, top, heads[2]); bmp.set(x - 1, top, heads[0]); bmp.set(x + 1, top, heads[1]); bmp.set(x, top - 1, heads[0]);
    if (i % 3) bmp.set(x, top + 1, heads[1]);
  }
  return { bmp, ax, ay };
}

// --- torii ----------------------------------------------------------------------------------------
const red: Solid["paint"] = (_a, _b, _z, f) => R.lacquer[f === "top" ? 3 : f === "left" ? 2 : 1];
export const TORII = 17;
export function toriiSolids(): Solid[] {
  const { stone, roof, maple, plaster } = R, post = TORII - 4;
  const lintel = Array.from({ length: 17 }, (_, i): Solid => {
    const a = (i - 8) * 3, lift = Math.round((Math.abs(i - 8) / 8) ** 2.4 * 5);
    return box(a - 1.5, a + 1.5, -3, 3, 44 + lift, 51 + lift, (_a, _b, z, f) =>
      f === "top" ? roof[3] : z > 48 + lift ? (f === "left" ? roof[1] : roof[0]) : red(_a, _b, z, f));
  });
  return [
    ...[-post, post].flatMap((a) => [
      box(a - 4, a + 4, -4, 4, 0, 4, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]),
      box(a - 2.5, a + 2.5, -2.5, 2.5, 4, 45, (x, y, z, f) => (z < 9 ? R.bark[f === "left" ? 1 : 0] : red(x, y, z, f))),
    ]),
    box(-post - 6, post + 6, -1.5, 1.5, 32, 36, red),
    box(-3, 3, -2, 2, 36, 44, (a, _b, z, f) => (f === "left" ? (Math.abs(a) > 2 || z < 37 || z > 43 ? maple[3] : plaster[4]) : maple[2])),
    ...lintel,
  ];
}

// --- paper lantern, bench, fence, banner ------------------------------------------------------------
export function paperLanternSolids(lit: boolean): Solid[] {
  const { wood, paper, lacquer, bark, plaster } = R;
  const beam: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 2 : 1];
  const shade: Solid["paint"] = (a, b, z, f) => {
    if (z < 17 || z > 27) return bark[0];
    const rib = Math.floor(z) % 3 === 0;
    if (lit) return rib ? paper[1] : f === "right" ? paper[2] : paper[3];
    const u = f === "left" ? a : b;
    if (f !== "top" && Math.abs(u - (f === "left" ? 7 : 0)) < 1.2 && z > 19 && z < 25) return plaster[4];
    return lacquer[(f === "left" ? 2 : 1) + (rib ? -1 : 0)] ?? lacquer[0];
  };
  return [
    box(-3, 3, -3, 3, 0, 2, (_a, _b, _z, f) => R.stone[f === "top" ? 3 : f === "left" ? 2 : 1]),
    box(-1.5, 1.5, -1.5, 1.5, 2, 36, beam), box(-3, 11, -1, 1, 33, 35, beam),
    box(4, 10, -3, 3, 16, 28, shade), box(6.4, 7.6, -0.6, 0.6, 28, 33, () => bark[0]),
  ];
}
export function benchSolids(): Solid[] {
  const { wood, lacquer } = R;
  const leg = (a: number) => box(a - 1.5, a + 1.5, -4, 4, 0, 6, (_a, _b, _z, f) => wood[f === "left" ? 1 : 0]);
  return [leg(-10), leg(10), box(-13, 13, -5, 5, 6, 8.5, (a, b, _z, f) =>
    Math.abs(a) < 8 ? red(a, b, 0, f) : f === "top" ? wood[Math.floor(b + 5) % 3 ? 4 : 3] : wood[f === "left" ? 2 : 1]),
  box(-3, 1, -2, 1, 8.5, 10, (_a, _b, _z, f) => (f === "top" ? R.foliage[3] : lacquer[0]))];
}
export function fenceSolids(): Solid[] {
  const bamboo = (hi: number): Solid["paint"] => (_a, _b, z, f) =>
    f === "top" ? R.dry[4] : R.dry[(f === "left" ? 3 : 2) - (Math.floor(z) % 6 === 5 ? 1 : 0) + (z > hi - 1 ? 1 : 0)];
  const rail = (z: number) => box(-16, 16, -1, 0.2, z, z + 1.6, (a, _b, _z, f) => (Math.abs((((a + 100) % 8) + 8) % 8 - 4) < 1 ? R.bark[1] : R.dry[f === "left" ? 2 : 3]));
  return [
    ...[-14, -10, -6, -2, 2, 6, 10, 14].map((a, i) => box(a - 1, a + 1, -0.8, 1, 0, i % 2 ? 12 : 14, bamboo(i % 2 ? 12 : 14))), rail(4), rail(9),
  ];
}
export function bannerSolids(): Solid[] {
  const { wood, lacquer, plaster } = R;
  const pole: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1];
  return [
    box(-1, 1, -1, 1, 0, 48, pole), box(-1, 13, -0.6, 0.6, 45, 46.4, pole),
    decal("b", 0.8, (a, z) => {
      if (a < 1.5 || a > 12 || z < 12 || z > 45) return 0;
      const r = Math.hypot(a - 6.8, z - 35);
      if (r < 1.4 || (r > 2.6 && r < 4)) return plaster[4];
      if (Math.abs(a - 6.8) < 1 && z > 17 && z < 28 && Math.floor(z) % 4 !== 0) return plaster[3];
      return lacquer[a > 10.5 ? 1 : a < 3 ? 3 : 2];
    }),
  ];
}
