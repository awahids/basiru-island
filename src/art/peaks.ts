import { Bitmap } from "./bitmap";
import type { Sprite } from "./iso";
import { cell, fbm, noise } from "./noise";
import { R } from "./palette";

/**
 * The mountains of the southern islands: a raised surface drawn as one sprite on top of low terraces, as the snow peak of
 * the first island is. `r` is the radius of the foot and `tall` the summit, both in ground units.
 */
export type Peak = { r: number; tall: number; seed: number; /** A volcano: how wide the hollow is, as a share of r. */ crater?: number; /** Grass up to the ridges, gold along them. */ meadow?: boolean; /** Summits: a, b, height, radius. */ tops: [number, number, number, number][] };
export const PEAKS = {
  volcano: { r: 108, tall: 122, seed: 860, crater: 0.33, tops: [[0, 0, 262, 106]] },
  // One long grassy ridge: the summit on the left, a lower hump, and a tail down to the shore.
  green: { meadow: true, r: 92, tall: 108, seed: 870, tops: [[-20, 16, 108, 76], [18, -20, 74, 58], [46, -46, 44, 44], [-50, 42, 42, 42]] },
  crag: { r: 48, tall: 62, seed: 880, tops: [[-4, -4, 62, 42], [18, -16, 42, 30], [-16, 20, 36, 28]] },
} satisfies Record<string, Peak>;

/** The height of the rock over every ground unit around the middle. */
function relief(p: Peak): (a: number, b: number) => number {
  const n = p.r * 2 + 1, z = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = i - p.r, b = j - p.r, wa = a + (fbm(a / 15, b / 15, p.seed) - 0.5) * 17, wb = b + (fbm(a / 15, b / 15, p.seed + 3) - 0.5) * 17;
    let top = 0;
    for (const [ca, cb, h, r] of p.tops) {
      const x = wa - ca, y = wb - cb, far = Math.hypot(x, y) / r, turn = Math.atan2(y, x);
      // Ridges run down from the top and widen; between them lie the gullies.
      const ridge = Math.abs(((turn * 1.27 + noise(far * 2.2 + 9, turn * 1.3 + 9, p.seed + 5) * 1.5 + 20) % 1) - 0.5) * 2;
      const d = far * (1.02 + ridge * 0.34 * Math.min(1, far * 2.4));
      if (d < 1) top = Math.max(top, h * (1 - d) ** (p.crater ? 1.8 : 1.3));
    }
    if (p.crater) {
      // The mountain lost its top: a jagged rim, lowest toward the viewer, round a hollow.
      const turn = Math.atan2(b, a), far = Math.hypot(a, b) / p.r, low = Math.max(0, Math.cos(turn - 0.95)) ** 3, rim = p.tall * (0.94 - low * 0.26 + (noise(turn * 2.2 + 9, 3, p.seed + 7) - 0.5) * 0.12);
      top = Math.min(top, rim - Math.max(0, p.crater - far) * p.r * 1.7);
    }
    z[j * n + i] = Math.max(0, top);
  }
  return (a, b) => { const i = Math.round(a) + p.r, j = Math.round(b) + p.r; return i < 0 || j < 0 || i >= n || j >= n ? 0 : z[j * n + i]; };
}

export function peakSprite(p: Peak, winter: boolean): Sprite {
  const at = relief(p), ax = Math.ceil(p.r * 1.75) + 2, w = ax * 2, ay = p.tall + (p.r >> 1), bmp = new Bitmap(w, ay + p.r + 2), { stone, dry, roof, snow, grass, foliage, bark, earth } = R;
  for (let y = 0; y < bmp.h; y++) for (let x = 0; x < w; x++) {
    const sx = x - ax + 0.5, sy = y - ay + 0.5, A = sy + sx / 2, B = sy - sx / 2;
    let z = p.tall + 2;
    while (z > 0.5 && at(A + z, B + z) < z) z -= 0.5;
    if (z <= 0.5) continue;
    const a = A + z, b = B + z, na = at(a - 3, b) - at(a + 3, b), nb = at(a, b - 3) - at(a, b + 3), steep = Math.hypot(na, nb) / 6, inside = !!p.crater && Math.hypot(a, b) < p.crater * p.r;
    // Light comes from the left: 0 lit, 1 between, 2 in shade.
    const lean = nb - na + (noise(a / 6, b / 6, p.seed + 11) - 0.5) * 3, side = lean > (inside ? 6 : 1.6) ? 0 : lean > -1.6 ? 1 : 2, q = cell(a - b, z * 1.1, 9, 11, p.seed + 13), up = z / p.tall, rough = noise((a - b) / 7, z / 15, p.seed + 15);
    let c: number;
    if (winter && up + (rough - 0.5) * 0.6 > (side === 2 ? 0.62 : 0.42)) c = snow[side === 0 ? 4 : side === 1 ? 3 : 1];
    else if (!inside && up + (rough - 0.5) * 0.7 < (p.crater ? 0.42 : p.meadow ? 1.12 : 0.62) - Math.max(0, steep - 1.5) * 0.12) {
      // Grass on everything that is not too steep, in tufts.
      const tuft = cell(a - b, z * 1.4 + (a + b) / 3, 6, 4, p.seed + 17);
      const gold = p.meadow && up * 0.75 + noise(a / 9, b / 9, p.seed + 21) * 0.75 > 0.72;
      c = winter ? snow[side === 2 ? 1 : 3] : gold ? dry[side === 2 ? (tuft.id < 0.5 ? 0 : 1) : side === 1 ? 2 : tuft.id > 0.8 ? 4 : 3] : side === 2 ? (tuft.id < 0.3 ? foliage[1] : grass[1]) : side === 1 ? grass[tuft.id < 0.25 ? 1 : 2] : grass[tuft.id < 0.2 ? 2 : tuft.id > 0.86 ? 4 : 3];
    } else {
      const warm = !!p.crater && noise((a - b) / 16, z / 40, p.seed + 19) + q.id * 0.25 > (inside ? 0.98 : 0.86), ramp = q.id < 0.2 ? roof : stone;
      c = q.edge < 0.08 ? stone[side === 0 ? 1 : 0] : warm ? (side === 0 ? (q.id > 0.5 ? earth[2] : earth[1]) : side === 1 ? earth[1] : bark[0]) : ramp[Math.max(0, (side === 0 ? 3 : side === 1 ? 2 : 1) - (q.id > 0.74 ? 1 : 0) - (inside ? 1 : 0))];
    }
    bmp.set(x, y, c);
  }
  return { bmp, ax, ay };
}
