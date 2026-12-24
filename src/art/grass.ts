import { Bitmap } from "./bitmap";
import type { Sprite } from "./iso";
import { hash } from "./noise";
import { R } from "./palette";

export const TUFT_VARIANTS = 6;
/** Frames lean -1, 0, 1, 2, 3 px at the tip. */
export const TUFT_FRAMES = 5;

export function tuftSprite(variant: number, frame: number): Sprite {
  const bmp = new Bitmap(20, 12), lean = frame - 1, flower = variant === 5, blades = 4 + (variant % 3) * 2;
  // Thin separate blades with light tips; only the roots are dark, so a meadow reads as fine strokes.
  for (let i = 0; i < blades; i++) {
    const u = (i / (blades - 1)) * 2 - 1, tall = 2 + Math.round((1 - Math.abs(u) * 0.55) * (2.4 + hash(i, variant, 3) * 2.4));
    const x0 = 9 + Math.round(u * blades * 0.85), foot = Math.round(hash(i, variant, 4) * 1.4);
    for (let y = 0; y < tall; y++) {
      const t = y / tall;
      bmp.set(x0 + Math.round((u * 1.4 + lean) * t * t), 10 - y - foot, R.grass[y === 0 ? 1 : t < 0.5 ? 2 : i % 2 ? 3 : 4]);
    }
  }
  if (flower) {
    const x = 9 + Math.round(lean * 0.8);
    for (const [dx, dy, c] of [[0, 3, R.plaster[4]], [1, 3, R.plaster[3]], [0, 4, R.paper[1]]]) bmp.set(x + dx, dy, c);
  }
  return { bmp, ax: 10, ay: 10 };
}

/** Petal tumbling through four spins. */
export function petalSprite(frame: number): Sprite {
  const bmp = new Bitmap(4, 4), [, , m, l, h] = R.sakura;
  const shapes = [[[1, 1, h], [2, 1, l], [1, 2, l]], [[1, 1, h], [2, 1, h]], [[2, 1, l], [1, 2, h], [2, 2, m]], [[1, 1, l], [1, 2, m]]];
  for (const [x, y, c] of shapes[frame]) bmp.set(x, y, c);
  return { bmp, ax: 2, ay: 2 };
}

/** Dust kicked up by something landing. */
export function puffSprite(frame: number): Sprite {
  const bmp = new Bitmap(9, 9), r = [2.2, 3.2, 3.4, 2.6][frame];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    const d = Math.hypot(x - 4, (y - 4) * 1.2);
    if (d < r && !(frame > 1 && (x + y) % 2) && !(frame === 3 && d < 1.4)) bmp.set(x, y, R.plaster[x + y < 7 ? 4 : 3]);
  }
  return { bmp, ax: 4, ay: 4 };
}
