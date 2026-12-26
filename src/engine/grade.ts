import { ASH_MAP, DROUGHT_MAP, PALETTE, PALETTE_SIZE, SEASON_MAPS, step, type Season } from "../art/palette";

export type TimeOfDay = "dawn" | "noon" | "dusk" | "night";
export type Grade = {
  /** Multipliers for dark and light colors, plus an additive lift. */
  shadow: number[]; light: number[]; lift: number[];
  saturation: number;
  /** Lamp glow strength; windows light up above 0.3. */
  glow: number;
};
export const GRADES: Record<TimeOfDay, Grade> = {
  dawn: { shadow: [0.84, 0.78, 1.0], light: [1.05, 0.93, 0.88], lift: [0.05, 0.02, 0.05], saturation: 0.86, glow: 0.4 },
  noon: { shadow: [1, 1, 1], light: [1.02, 1.01, 0.98], lift: [0, 0, 0], saturation: 1.04, glow: 0 },
  dusk: { shadow: [0.82, 0.62, 0.9], light: [1.04, 0.83, 0.72], lift: [0.055, 0.012, 0.045], saturation: 0.95, glow: 0.9 },
  night: { shadow: [0.38, 0.5, 0.82], light: [0.44, 0.57, 0.86], lift: [0.015, 0.03, 0.09], saturation: 0.72, glow: 1 },
};
export const PRESET_HOURS: Record<TimeOfDay, number> = { dawn: 6, noon: 12, dusk: 18.5, night: 22 };
/** Late afternoon: still day, already gold. */
const AFTERNOON: Grade = { shadow: [0.97, 0.93, 1], light: [1.05, 0.97, 0.88], lift: [0.012, 0, 0.01], saturation: 1, glow: 0 };
const DAY: [number, Grade][] = [
  [0, GRADES.night], [4.5, GRADES.night], [6, GRADES.dawn], [8.5, GRADES.noon], [14, GRADES.noon],
  [16.5, AFTERNOON], [18.5, GRADES.dusk], [20.5, GRADES.night], [24, GRADES.night],
];
export function gradeAt(hour: number): Grade {
  const i = Math.max(1, DAY.findIndex(([h]) => h >= hour)), [h0, a] = DAY[i - 1], [h1, b] = DAY[i];
  return mixGrade(a, b, (hour - h0) / (h1 - h0));
}
const SEASON_TINT: Record<Season, number[]> = {
  spring: [1, 1, 1], summer: [1, 1.01, 0.95], autumn: [1.02, 0.97, 0.92], winter: [0.95, 0.98, 1.04],
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function mixGrade(a: Grade, b: Grade, t: number): Grade {
  const v = (p: number[], q: number[]) => p.map((x, i) => mix(x, q[i], t));
  return {
    shadow: v(a.shadow, b.shadow), light: v(a.light, b.light), lift: v(a.lift, b.lift),
    saturation: mix(a.saturation, b.saturation, t), glow: mix(a.glow, b.glow, t),
  };
}

export const PALETTE_ROWS = 9;
/** Rebuild the lookup rows. The screen can only ever show these colors, whatever the hour. */
export function writePalette(out: Uint8Array, g: Grade, season: Season, land: "ash" | "dry" | null = null): void {
  const map = land === "ash" ? ASH_MAP : land === "dry" ? DROUGHT_MAP : SEASON_MAPS[season], tint = SEASON_TINT[season];
  const put = (row: number, i: number, rgb: number[]) => {
    const o = (row * PALETTE_SIZE + i) * 4;
    for (let k = 0; k < 3; k++) out[o + k] = Math.max(0, Math.min(255, Math.round(rgb[k] * 255)));
    out[o + 3] = 255;
  };
  const luma = (i: number) => PALETTE[i * 3] * 0.3 + PALETTE[i * 3 + 1] * 0.59 + PALETTE[i * 3 + 2] * 0.11;
  const raw = (i: number) => [0, 1, 2].map((k) => PALETTE[i * 3 + k] / 255);
  const graded = (i: number) => {
    const c = raw(i), y = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    return c.map((v, k) => mix(y, v, g.saturation) * mix(g.shadow[k], g.light[k], y) * tint[k] + g.lift[k] * (1 - y * 0.6));
  };
  for (let i = 1; i < PALETTE_SIZE; i++) {
    const c = map[i], own = graded(c);
    put(0, i, own);
    put(1, i, graded(map[step(i, -1)]));
    // Cast shadows drop two steps, unless that would punch a hole in a pale surface.
    const deep = map[step(i, -2)];
    put(2, i, graded(luma(deep) > luma(c) * 0.52 ? deep : map[step(i, -1)]));
    // Lamp light: pull toward amber so greens turn olive-gold instead of neon.
    const base = raw(c), y = base[0] * 0.4 + base[1] * 0.5 + base[2] * 0.1, amber = [1.12, 0.86, 0.5];
    const lamp = base.map((v, k) => mix(v, y * amber[k], 0.42) * [1.04, 0.9, 0.74][k]);
    put(3, i, lamp.map((v, k) => mix(own[k], v, 0.88)));
    put(4, i, lamp.map((v, k) => mix(own[k], v, 0.4)));
    // Editing tints stay readable at night, so they build on the ungraded brightness.
    put(5, i, [0.62, 0.95, 0.42].map((v, k) => mix(own[k], v * (0.35 + y * 0.8), 0.62)));
    put(6, i, [0.95, 0.27, 0.22].map((v, k) => mix(own[k], v * (0.4 + y * 0.8), 0.68)));
    put(8, i, raw(i)); // gives its own light: fireflies, signs, and the first green in the ash
    put(7, i, [1, 0.97, 0.8].map((v, k) => mix(own[k], v * (0.5 + y * 0.6), 0.34)));
  }
}
