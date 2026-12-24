import { box, gableRoof, type Solid } from "./iso";
import { cell } from "./noise";
import { R } from "./palette";
import { tileCourses } from "./shrine";

const mod = (v: number, m: number) => ((v % m) + m) % m;
export const FARMHOUSE = { frontage: 60, depth: 40, height: 22 };
export const KURA = { frontage: 38, depth: 36, height: 27 };

/** Thatch: long soft clusters running down the slope. */
const thatch: Solid["paint"] = (a, run) => {
  const q = cell(a, run, 3.2, 9, 171);
  if (run < 4) return R.wood[mod(Math.floor(a), 8) < 2 ? 1 : 3];
  return R.wood[q.id > 0.78 ? 2 : q.id > 0.22 ? 3 : 4];
};

/** Design 0 has a tiled roof, design 1 thatch. */
export function farmhouseSolids(variant: number, lit: boolean): Solid[] {
  const { frontage, depth, height } = FARMHOUSE, F = frontage / 2, D = depth / 2, floor = 6, top = floor + height;
  const { stone, wood, plaster, roof, paper, bark } = R, straw = variant % 2 === 1;
  const frame = (f: string) => wood[f === "left" ? 1 : 0];
  const wall: Solid["paint"] = (a, b, z, f) => {
    const h = z - floor;
    if (f === "left") {
      if (h > height - 5) return plaster[1];
      const u = mod(a + F, 13);
      if (u < 1.6 || h < 1.5) return frame(f);
      if (a > -4 && a < 22) { // sliding paper screens
        if (h < 4) return wood[2];
        return Math.floor(u) % 4 === 1 || Math.floor(h) % 5 === 4 ? wood[lit ? 2 : 1] : lit ? paper[2] : plaster[4];
      }
      if (a < -17 && h < 14) return wood[Math.floor(a) % 3 ? 1 : 0]; // plank door
      return plaster[3];
    }
    const u = mod(b + D, 12);
    if (u < 1.6 || Math.abs(h - 9) < 0.8 || h < 1.5) return frame(f);
    if (b > -4 && b < 6 && h > 10 && h < 16) return Math.floor(b) % 2 ? wood[0] : lit ? paper[1] : roof[1];
    return plaster[h > height - 5 ? 1 : 2];
  };
  const eave = top, rise = straw ? 27 : 20;
  const cover = gableRoof({
    halfA: F + 5, halfB: D + 6, rc: 0, eave, rise, flare: straw ? 0 : 0.5, tiles: straw ? thatch : tileCourses,
    edge: straw ? [wood[1], wood[4]] : [roof[0], roof[3]], barge: straw ? [wood[1], wood[2]] : [bark[0], wood[2]],
    fringe: (a) => (straw ? wood[mod(Math.floor(a), 3) ? 2 : 1] : mod(Math.floor(a), 4) < 2 ? wood[3] : bark[0]),
  });
  const gable: Solid = {
    hit(A, B) {
      const z = F - 2 - A, b = B + z;
      return z >= top - 2 && z < cover.top(F - 2, b) - 1 && Math.abs(b) < D - 1 ? { z, face: "right" } : null;
    },
    paint: (_a, b) => (Math.abs(b) < 1 ? wood[0] : plaster[1]),
  };
  const ridge = top + rise;
  return [
    box(-F, F, -D, D, 0, 3, (a, b, _z, f) => f === "top" ? stone[3] : mod(Math.floor(f === "left" ? a : b), 9) === 0 ? stone[0] : stone[f === "left" ? 2 : 1]),
    { ...box(-F + 1, F - 1, -D + 1, D + 1, 3, floor, (a, _b, _z, f) => f === "top" ? wood[mod(Math.floor(a), 6) ? 3 : 2] : wood[f === "left" ? 2 : 1]), dry: true },
    box(-F + 2, F - 2, -D + 2, D - 5, floor, top, wall),
    ...[-F + 4, -9, 9, F - 4].map((a) => box(a - 1, a + 1, D - 1.5, D + 0.5, floor, top + 1, (_a, _b, _z, f) => wood[f === "left" ? 2 : 0])),
    gable, cover,
    box(-F - 4, F + 4, -2.5, 2.5, ridge - 1, ridge + 3, (a, _b, z, f) => straw ? (f === "top" ? wood[4] : wood[f === "left" ? 2 : 1])
      : f === "top" ? roof[4] : f === "right" ? roof[1] : z > ridge + 1.5 ? roof[3] : roof[mod(Math.floor(a), 6) ? 1 : 0]),
    ...(straw ? [-20, -10, 0, 10, 20].map((a) => box(a - 1.2, a + 1.2, -5, 5, ridge + 3, ridge + 5, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 0])) : []),
  ];
}

/** Storehouse: thick white walls over a dark lattice skirt. Design 1 is timber-clad. */
export function kuraSolids(variant: number, lit: boolean): Solid[] {
  const { frontage, depth, height } = KURA, F = frontage / 2, D = depth / 2, top = 4 + height;
  const { stone, plaster, roof, paper, wood, bark } = R, clad = variant % 2 === 1;
  const wall: Solid["paint"] = (a, b, z, f) => {
    const h = z - 4, left = f === "left", u = left ? a : b;
    if (h > height - 4) return plaster[left ? 1 : 0];
    if (left && Math.abs(a) < 6 && h < 15) return Math.abs(a) > 4.6 || h > 13.6 ? stone[1] : Math.abs(a) < 0.6 ? bark[0] : wood[Math.floor(h) % 5 ? 1 : 0];
    if (h > 17 && h < 23 && Math.abs(u) < 3.4) return Math.abs(u) > 2.4 || h < 18 || h > 22 ? stone[1] : Math.floor(u + 9) % 2 ? bark[0] : lit ? paper[2] : roof[1];
    if (h < 11) {
      if (clad) return mod(Math.floor(u), 5) === 0 ? bark[0] : wood[left ? 1 : 0];
      // White diagonal joints between dark tiles.
      return mod(Math.floor(u + h), 6) === 0 || mod(Math.floor(u - h), 6) === 0 ? plaster[left ? 3 : 1] : roof[left ? 1 : 0];
    }
    return h < 12.5 ? stone[left ? 1 : 0] : plaster[left ? 4 : 2];
  };
  const cover = gableRoof({
    halfA: F + 4, halfB: D + 4, rc: 0, eave: top, rise: 17, flare: 0.3, tiles: tileCourses, edge: [roof[0], roof[3]], barge: [plaster[1], plaster[3]],
    fringe: () => plaster[2],
  });
  const gable: Solid = {
    hit(A, B) {
      const z = F - 1 - A, b = B + z;
      return z >= top - 2 && z < cover.top(F - 1, b) - 1 && Math.abs(b) < D - 1 ? { z, face: "right" } : null;
    },
    paint: (_a, b, z) => (Math.hypot(b, z - top - 6) < 2.6 ? roof[1] : plaster[2]),
  };
  return [
    box(-F, F, -D, D, 0, 4, (a, b, _z, f) => f === "top" ? stone[3] : mod(Math.floor(f === "left" ? a : b), 8) === 0 ? stone[0] : stone[f === "left" ? 2 : 1]),
    box(-6, 6, D, D + 5, 0, 2.5, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]),
    box(-F + 1, F - 1, -D + 1, D - 1, 4, top, wall), gable, cover,
    box(-F - 3, F + 3, -2.5, 2.5, top + 16, top + 20, (a, _b, z, f) =>
      f === "top" ? roof[4] : f === "right" ? plaster[2] : z > top + 18.5 ? roof[3] : roof[mod(Math.floor(a), 6) ? 1 : 0]),
  ];
}
