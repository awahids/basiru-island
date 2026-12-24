import { PALETTE, step, type RampMap } from "./palette";

/** Palette-index image. Pure data, so art runs in Node (checks, previews) and in the browser. */
export class Bitmap {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
  }
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.px[y * this.w + x];
  }
  set(x: number, y: number, c: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  toRGBA(map?: RampMap): Uint8ClampedArray<ArrayBuffer> {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    for (let i = 0; i < this.px.length; i++) {
      const c = map ? map[this.px[i]] : this.px[i];
      if (!c) continue;
      out[i * 4] = PALETTE[c * 3];
      out[i * 4 + 1] = PALETTE[c * 3 + 1];
      out[i * 4 + 2] = PALETTE[c * 3 + 2];
      out[i * 4 + 3] = 255;
    }
    return out;
  }
}

/** Remove orphan pixels: a pixel with no equal 8-neighbour takes the most common neighbour color. */
export function cleanup(b: Bitmap): Bitmap {
  const src = b.px.slice();
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= b.w || y >= b.h ? 0 : src[y * b.w + x]);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = at(x, y);
      const count = new Map<number, number>();
      let alone = true;
      for (let dy = -1; dy <= 1 && alone; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const n = at(x + dx, y + dy);
          if (n === c) { alone = false; break; }
          count.set(n, (count.get(n) ?? 0) + (dx && dy ? 1 : 2));
        }
      if (alone) b.px[y * b.w + x] = [...count].sort((p, q) => q[1] - p[1])[0][0];
    }
  return b;
}

/** Selective outline inside the silhouette: strong on the shaded side, soft or absent toward the sun. */
export function selOut(b: Bitmap, lit = 0, shade = -2): Bitmap {
  const src = b.px.slice();
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && src[y * b.w + x] > 0;
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x + 1, y) || !solid(x, y + 1)) b.set(x, y, step(src[y * b.w + x], shade));
      else if (lit && (!solid(x - 1, y) || !solid(x, y - 1))) b.set(x, y, step(src[y * b.w + x], lit));
    }
  return b;
}
