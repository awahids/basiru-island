import { Bitmap, cleanup } from "./bitmap";
import { box, hipRoof, render, type Solid, type Sprite } from "./iso";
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
export const lanternSprite = (lit: boolean, winter: boolean): Sprite => render(lanternSolids(lit), 40, 62, 20, 48, winter);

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
