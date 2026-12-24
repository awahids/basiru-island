import { Bitmap } from "./bitmap";
import { cell } from "./noise";
import { R, step } from "./palette";

// Ground axes: +a runs down-right on screen, +b runs down-left, z is up. One tile is 16 units = 32x16 px.
// screen x = a - b, screen y = (a + b) / 2 - z.
export const TILE = 16;
export const LEVEL = 20;
/** Ground offset of a shadow per unit of height. The sun sits top-left, so shadows fall right and slightly down. */
export const SUN = { a: 0.72, b: -0.2 };

export type Face = "top" | "left" | "right";
export type Hit = { z: number; face: Face };
export type Solid = {
  hit(A: number, B: number): Hit | null;
  /** Palette index, or 0 to let the ray pass through. */
  paint(a: number, b: number, z: number, face: Face): number;
  /** Does this solid shade ground point (a, b)? */
  shades?(a: number, b: number, sun?: typeof SUN): boolean;
  /** Sheltered: no snow on it. */
  dry?: boolean;
};

/** Heights z at which v - z * slope lies in lo..hi. */
const range = (v: number, lo: number, hi: number, slope: number) => {
  const p = (v - hi) / slope, q = (v - lo) / slope;
  return p < q ? [p, q] : [q, p];
};

export function box(
  a0: number, a1: number, b0: number, b1: number, z0: number, z1: number, paint: Solid["paint"],
): Solid {
  return {
    paint,
    hit(A, B) {
      const za = a1 - A, zb = b1 - B;
      const z = Math.min(z1, za, zb);
      if (z < Math.max(z0, a0 - A, b0 - B)) return null;
      return { z, face: z === z1 ? "top" : z === zb ? "left" : "right" };
    },
    shades(a, b, sun = SUN) {
      // Interval of heights whose shadow reaches (a, b).
      const lo = Math.max(z0, range(a, a0, a1, sun.a)[0], range(b, b0, b1, sun.b)[0]);
      const hi = Math.min(z1, range(a, a0, a1, sun.a)[1], range(b, b0, b1, sun.b)[1]);
      return lo <= hi;
    },
  };
}

/** Flat, see-through drawing on a b = const (left-facing) or a = const (right-facing) plane. */
export function decal(axis: "a" | "b", at: number, paint: (u: number, z: number) => number): Solid {
  const left = axis === "b";
  return {
    hit: (A, B) => ({ z: at - (left ? B : A), face: left ? "left" : "right" }),
    paint: (a, b, z) => paint(left ? a : b, z),
  };
}

export type Sprite = { bmp: Bitmap; ax: number; ay: number };

/** Snow rests in patches on every upward face. */
function snowOn(c: number, a: number, b: number): number {
  const q = cell(a, b, 9, 5, 301);
  return q.id < 0.16 ? c : R.snow[q.id < 0.42 ? 3 : 4];
}

/** Render solids. Where one part overlaps another, the part behind gets a one-step contact shadow. */
export function render(solids: Solid[], w: number, h: number, ax: number, ay: number, winter = false): Sprite {
  const bmp = new Bitmap(w, h);
  const depth = new Float32Array(w * h).fill(-1e9);
  const owner = new Int16Array(w * h).fill(-1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x - ax + 0.5, sy = y - ay + 0.5, A = sy + sx / 2, B = sy - sx / 2, i = y * w + x;
      solids.forEach((s, k) => {
        const p = s.hit(A, B);
        if (!p || p.z <= depth[i]) return;
        let c = s.paint(A + p.z, B + p.z, p.z, p.face);
        if (!c) return;
        if (winter && p.face === "top" && !s.dry) c = snowOn(c, A + p.z, B + p.z);
        depth[i] = p.z;
        owner[i] = k;
        bmp.px[i] = c;
      });
    }
  const src = bmp.px.slice();
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      if (!src[i]) continue;
      if ([i - w, i - 1].some((j) => src[j] && owner[j] !== owner[i] && depth[j] > depth[i] + 3)) bmp.px[i] = step(src[i], -1);
    }
  return { bmp, ax, ay };
}

/** Pre-baked drop shadow, drawn as its own sprite under every object. Nonzero = shaded; the rim is dithered. */
export function shadowSprite(shades: (a: number, b: number) => boolean): Sprite {
  const ax = 64, ay = 48, bmp = new Bitmap(224, 124), hit = new Uint8Array(224 * 124);
  for (let y = 0; y < bmp.h; y++)
    for (let x = 0; x < bmp.w; x++) {
      const X = x - ax + 0.5, Y = y - ay + 0.5;
      if (shades(Y + X / 2, Y - X / 2)) hit[y * bmp.w + x] = 1;
    }
  for (let y = 2; y < bmp.h - 2; y++)
    for (let x = 4; x < bmp.w - 4; x++) {
      const i = y * bmp.w + x;
      if (!hit[i]) continue;
      const core = hit[i - 3] && hit[i + 3] && hit[i - 2 * bmp.w] && hit[i + 2 * bmp.w];
      if (core || (x + y) & 1) bmp.px[i] = 1;
    }
  return { bmp, ax, ay };
}

/** Four-sided roof: apex at z1, eave half-width r at z0, slightly hollow slopes. */
export function hipRoof(r: number, z0: number, z1: number, paint: Solid["paint"]): Solid {
  const top = (a: number, b: number) => z0 + (z1 - z0) * (1 - Math.max(Math.abs(a), Math.abs(b)) / r) ** 1.35;
  return {
    paint,
    hit(A, B) {
      const zMax = Math.min(z1, r - A, r - B);
      for (let z = zMax; z > z0 - 2; z -= 0.5) {
        const a = A + z, b = B + z;
        if (a < -r || b < -r) return null;
        const h = top(a, b);
        if (z <= h && z > h - 3) return { z, face: Math.abs(z - zMax) < 0.1 && z < z0 + 1 ? (r - A < r - B ? "right" : "left") : "top" };
      }
      return null;
    },
    shades: (a, b, sun = SUN) => {
      for (let z = z0; z < z1; z += 1) if (Math.max(Math.abs(a - sun.a * z), Math.abs(b - sun.b * z)) < r * (1 - (z - z0) / (z1 - z0))) return true;
      return false;
    },
  };
}

/** Quarter turn: a and b trade places. The sun does not turn with the object, so faces trade brightness too. */
export function turned(solids: Solid[]): Solid[] {
  const flip = (f: Face): Face => (f === "left" ? "right" : f === "right" ? "left" : f);
  return solids.map((s) => ({
    dry: s.dry,
    hit(A, B) {
      const h = s.hit(B, A);
      return h && { z: h.z, face: flip(h.face) };
    },
    paint(a, b, z, face) {
      const c = s.paint(b, a, z, flip(face));
      return c && step(c, face === "left" ? 1 : face === "right" ? -1 : 0);
    },
    shades: s.shades && ((a, b) => s.shades!(b, a, { a: SUN.b, b: SUN.a })),
  }));
}

type Roof = {
  /** Half length along the ridge (a) and from ridge to eave (b); ridge position on b. */
  halfA: number; halfB: number; rc: number; eave: number; rise: number; flare: number;
  tiles: Solid["paint"]; edge: number[]; barge: number[]; fringe(a: number): number;
};
/** Gable roof: hollow slopes, upswept ends, 4 units thick. */
export function gableRoof(o: Roof): Solid & { top(a: number, b: number): number } {
  const { halfA, halfB, rc, eave, rise } = o;
  const top = (a: number, b: number) => {
    const t = Math.min(1, Math.abs(b - rc) / halfB);
    return eave + rise * (1 - t ** 0.84) + 15 * o.flare * Math.max(0, Math.abs(a) / halfA - 0.45) ** 2 * (0.4 + t);
  };
  return {
    top,
    hit(A, B) {
      const zMax = Math.min(eave + rise + 8, halfA - A, rc + halfB - B);
      for (let z = zMax; z > eave - 4; z -= 0.5) {
        const a = A + z, b = B + z;
        if (a < -halfA || b < rc - halfB) return null;
        const h = top(a, b);
        if (z <= h && z > h - 4) return { z, face: z !== zMax ? "top" : halfA - A < rc + halfB - B ? "right" : "left" };
      }
      return null;
    },
    paint(a, b, z, face) {
      const under = top(a, b) - z;
      if (face === "left") return under < 1.6 ? o.edge[1] : o.fringe(a);
      if (face === "right") return under < 1.2 ? o.edge[1] : under < 3.2 ? o.barge[1] : o.barge[0];
      return b < rc ? o.edge[0] : o.tiles(a, Math.abs(b - rc), z, face);
    },
    shades(a, b, sun = SUN) {
      for (let z = eave - 2; z < eave + rise; z += 1) {
        const pa = a - sun.a * z, pb = b - sun.b * z;
        if (Math.abs(pa) <= halfA && Math.abs(pb - rc) <= halfB && Math.abs(top(pa, pb) - z) < 3) return true;
      }
      return false;
    },
  };
}
