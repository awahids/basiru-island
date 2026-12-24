export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function noise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x: number, y: number, seed = 0): number =>
  noise(x, y, seed) * 0.6 + noise(x * 2.1, y * 2.1, seed + 1) * 0.27 + noise(x * 4.3, y * 4.3, seed + 2) * 0.13;

export type Cell = { x: number; y: number; id: number; edge: number };
/** Nearest point of a jittered grid: turns smooth shading into hand-placed looking clusters. */
export function cell(x: number, y: number, w: number, h: number, seed: number): Cell {
  const gx = Math.floor(x / w), gy = Math.floor(y / h);
  let d1 = 1e9, d2 = 1e9, bx = 0, by = 0, id = 0;
  for (let j = gy - 1; j <= gy + 1; j++)
    for (let i = gx - 1; i <= gx + 1; i++) {
      const cx = (i + 0.15 + 0.7 * hash(i, j, seed)) * w, cy = (j + 0.15 + 0.7 * hash(i, j, seed + 77)) * h;
      const d = ((x - cx) / w) ** 2 + ((y - cy) / h) ** 2;
      if (d < d1) { d2 = d1; d1 = d; bx = cx; by = cy; id = hash(i, j, seed + 991); }
      else if (d < d2) d2 = d;
    }
  return { x: bx, y: by, id, edge: Math.sqrt(d2) - Math.sqrt(d1) };
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 4x4 Bayer threshold in 0..1. */
export const bayer = (x: number, y: number): number => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
