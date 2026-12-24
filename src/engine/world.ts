import type { ItemId } from "../art/registry";

export const enum Mat { Water, Sand, Grass, Path, Plaza }
export type Stairs = { a: number; b: number; width: number; steps: number };
export type Prop = { item: ItemId; a: number; b: number; variant: number };

/** Plain-data world: this is what later phases save, edit and undo. a, b are tile coordinates. */
export type World = {
  version: 1;
  size: number;
  mat: number[];
  level: number[];
  stairs: Stairs[];
  props: Prop[];
};

/** The 24x24 vertical-slice patch: a shrine terrace in a cedar grove, with one flight of steps down to the beach. */
export function sliceWorld(): World {
  const size = 24, mat: number[] = [], level: number[] = [];
  const ell = (a: number, b: number, ca: number, cb: number, ra: number, rb: number) =>
    ((a - ca) / ra) ** 2 + ((b - cb) / rb) ** 2 < 1;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const a = i + 0.5, b = j + 0.5;
      const terrace = ell(a, b, 9.4, 7.2, 6.6, 5.6) || ell(a, b, 14, 7.6, 3.8, 3.6) || (a > 4 && a < 15 && b > 3 && b < 12);
      const grass = terrace || ell(a, b, 10.6, 9.8, 8.8, 7.8) || ell(a, b, 9, 14, 6.6, 4.8) || ell(a, b, 16.4, 11.4, 4.4, 5);
      const sand = grass || ell(a, b, 11, 10.6, 10.6, 10) || ell(a, b, 11.5, 17, 6.8, 5) || ell(a, b, 18.6, 13, 3.8, 5.2);
      const plaza = a > 4.6 && a < 12.6 && b > 9 && b < 11.4 && !(a < 5.4 && b < 9.6) || (a > 8 && a < 10 && b > 9 && b < 12);
      const path = (i === 8 || i === 9) && b > 12 && b < 18;
      mat.push(plaza ? Mat.Plaza : path ? Mat.Path : grass ? Mat.Grass : sand ? Mat.Sand : Mat.Water);
      level.push(terrace ? 1 : 0);
    }
  const p = (item: ItemId, a: number, b: number, variant = 0): Prop => ({ item, a, b, variant });
  return {
    version: 1, size, mat, level,
    stairs: [{ a: 9, b: 11.9, width: 1.25, steps: 5 }],
    props: [
      p("shrine", 9, 7.4), p("sakura", 14.4, 8.4),
      p("cedar", 4.2, 5.4, 2), p("cedar", 5.6, 4.2, 0), p("cedar", 7.2, 3.5, 2), p("cedar", 8.9, 3.1, 1), p("cedar", 10.6, 3.2, 2),
      p("cedar", 12.3, 3.9, 0), p("cedar", 13.9, 4.7, 2), p("cedar", 4, 7.6, 1), p("cedar", 5.5, 6, 1), p("cedar", 12.6, 5.4, 1), p("cedar", 15.4, 5.2, 1), p("cedar", 6.6, 5, 0), p("cedar", 11.4, 4.6, 1), p("cedar", 3.6, 9, 0), p("cedar", 16.2, 6.8, 0),
      p("pine", 16.6, 13.2, 0), p("pine", 5.2, 14.6, 1),
      p("stoneLantern", 6.4, 10.7), p("stoneLantern", 11.6, 10.7),
      p("bush", 16.8, 8.6, 1), p("bush", 4.8, 9, 0), p("bush", 13.6, 13.2, 2), p("bush", 4, 12.6, 1), p("bush", 18.2, 10.6, 0), p("bush", 11.6, 16.4, 0),
      p("rocks", 12.4, 14.6, 0), p("rocks", 17.8, 15.8, 1), p("rocks", 6.6, 18, 2), p("rocks", 15.8, 10.4, 2), p("rocks", 3, 12, 0),
      p("flowers", 11.6, 13.2, 0), p("flowers", 7, 13.4, 1), p("flowers", 13.2, 10.6, 2), p("flowers", 14.8, 14.4, 1), p("flowers", 5, 11, 0), p("flowers", 6.6, 15.8, 0), p("flowers", 17.6, 12.4, 2),
    ],
  };
}

export const tileAt = (grid: number[], size: number, i: number, j: number): number =>
  i < 0 || j < 0 || i >= size || j >= size ? 0 : grid[j * size + i];
