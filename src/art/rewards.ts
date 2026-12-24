import { egg } from "./critters";
import { box, decal, gableRoof, type Solid } from "./iso";
import { R } from "./palette";
import { tileCourses } from "./shrine";

const { stone, wood, bark, water, roof, lacquer, plaster, maple } = R;
const beam: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 3 : f === "left" ? 2 : 1];

/** Stone well under a small tiled roof, with a bucket on its rope. */
export function wellSolids(): Solid[] {
  const wall: Solid["paint"] = (a, b, z, f) => {
    const u = Math.floor(f === "left" ? a : b), row = Math.floor(z / 4);
    if (f === "top") return stone[4];
    if (z % 4 < 0.8 || (((u + row * 4) % 7) + 7) % 7 === 0) return stone[f === "left" ? 1 : 0];
    return stone[f === "left" ? 3 : 1];
  };
  const cover = gableRoof({ halfA: 15, halfB: 13, rc: 0, eave: 31, rise: 11, flare: 0.4, tiles: tileCourses, edge: [roof[0], roof[3]], barge: [wood[1], wood[2]], fringe: () => wood[2] });
  return [
    box(-9, 9, -9, -6, 0, 11, wall), box(-9, -6, -9, 9, 0, 11, wall), box(-6, 6, -6, 6, 0, 6, () => water[1]), box(-9, 9, 6, 9, 0, 11, wall), box(6, 9, -9, 9, 0, 11, wall),
    box(-10, -8, -1, 1, 11, 34, beam), box(8, 10, -1, 1, 11, 34, beam), box(-9, 9, -0.8, 0.8, 26, 28, beam),
    box(-0.5, 0.5, -0.5, 0.5, 19, 27, () => wood[4]), box(-2.5, 2.5, -2.5, 2.5, 13, 19, (_a, _b, z, f) => (z > 17 || z < 14.2 ? bark[1] : wood[f === "top" ? 1 : f === "left" ? 3 : 2])),
    { ...cover }, box(-14, 14, -1.6, 1.6, 41, 44, (_a, _b, _z, f) => roof[f === "top" ? 4 : f === "left" ? 2 : 1]),
  ];
}

/** Seated fox guardian on a plinth, with a red bib. Looks toward +b. */
export function foxSolids(): Solid[] {
  const fur = [stone[1], stone[2], plaster[2], plaster[3], plaster[4]], red = [lacquer[0], lacquer[1], lacquer[2], lacquer[3], lacquer[3]], ink = [bark[0], bark[0], bark[0], bark[0], bark[0]];
  const block = (r: number, z0: number, z1: number) => box(-r, r, -r, r, z0, z1, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]);
  return [
    block(7, 0, 3), block(5.5, 3, 9), block(6.5, 9, 11),
    egg(0, -1.4, 15.5, 3.6, 5, fur), egg(0, 0.6, 18.5, 2.7, 4, fur), egg(-1.5, 3, 12.8, 1.2, 3.6, fur), egg(1.5, 3, 12.8, 1.2, 3.6, fur),
    egg(0, 1.6, 20.4, 2.8, 1.5, red), egg(0, 2.4, 18.6, 1.9, 2, red),
    egg(0, 1.2, 24, 3, 2.8, fur), egg(0, 3.8, 23.2, 1.3, 1.1, fur), egg(0, 5, 23.4, 0.6, 0.6, ink),
    egg(-1.8, 0.6, 27.4, 1, 2.6, fur), egg(1.8, 0.6, 27.4, 1, 2.6, fur), egg(-1.5, 3.6, 24.6, 0.6, 0.7, ink), egg(1.5, 3.6, 24.6, 0.6, 0.7, ink),
    egg(3.4, -3.4, 17, 1.7, 5, fur), egg(3.9, -3.9, 22, 1.2, 2.2, [plaster[4], plaster[4], plaster[4], plaster[4], plaster[4]]),
  ];
}

/** Carp streamers. Frames go from hanging to flying as the wind picks up. */
export function koinoboriSolids(frame: number): Solid[] {
  const colors = [[roof[0], roof[1], roof[2]], [lacquer[1], lacquer[2], lacquer[3]], [maple[2], maple[3], maple[4]]], lift = frame / 3;
  const carp = colors.map((c, k): Solid => decal("b", 0.5 + k * 0.1, (a, z) => {
    const long = 27 - k * 4, u = (a - 1.5) / long;
    if (u < 0 || u > 1) return 0;
    const mid = 58 - k * 11 - (1 - lift) * 13 * u ** 1.4 + Math.sin(u * 5 + frame * 1.7 + k) * 1.1 * u, half = 4.4 - k * 0.5 - u * 1.4, d = z - mid;
    const fork = u > 0.84 ? Math.abs(d) > (u - 0.84) * 9 : true;
    if (Math.abs(d) > half + (u > 0.84 ? (u - 0.84) * 12 : 0) || !fork) return 0;
    if (u < 0.06) return plaster[4];
    if (Math.hypot(a - 1.5 - long * 0.17, d - 0.8) < 1.7) return Math.hypot(a - 1.5 - long * 0.17, d - 0.8) < 0.9 ? bark[0] : plaster[4];
    if (u > 0.3 && u < 0.82 && (Math.floor(a) + (Math.floor(z / 2) % 2) * 2) % 4 === 0) return plaster[3];
    return c[d > half * 0.35 ? 2 : d > -half * 0.4 ? 1 : 0];
  }));
  return [
    box(-3, 3, -3, 3, 0, 3, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]),
    box(-1, 1, -1, 1, 3, 66, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1]), egg(0, 0, 67.5, 2, 2, [maple[1], maple[2], maple[3], maple[4], maple[4]]), ...carp,
  ];
}

/** Noodle stall: a counter under a striped awning, a red cloth and a lantern. */
export function stallSolids(lit: boolean): Solid[] {
  const { lacquer, plaster, paper, bark, water } = R;
  const posts = [[-17, -9], [17, -9], [-17, 9], [17, 9]].map(([a, b]) => box(a - 1.2, a + 1.2, b - 1.2, b + 1.2, 0, 30, beam));
  return [
    ...posts,
    box(-17, 17, -9, -7.5, 2, 26, (a, _b, z, f) => (f === "left" ? (Math.abs(z - 16) < 1 || Math.abs(z - 9) < 1 ? wood[3] : (Math.floor(a) & 3) === 0 && z % 7 > 3 ? plaster[3] : bark[1]) : wood[1])),
    box(-17, 17, 4, 11, 0, 11, (a, _b, z, f) => (f === "top" ? (Math.hypot((((a + 21) % 10) + 10) % 10 - 5, 0) < 2 ? paper[2] : wood[4]) : z > 9 ? wood[3] : (Math.floor(f === "left" ? a : _b) & 3) === 0 ? wood[1] : wood[f === "left" ? 2 : 1])),
    box(-6, -1, 5, 9, 11, 15, (_a, _b, _z, f) => (f === "top" ? water[4] : lacquer[f === "left" ? 2 : 1])),
    // Awning, sloping to the front.
    { hit(A, B) { for (let z = 38; z > 26; z -= 0.5) { const a = A + z, b = B + z; if (Math.abs(a) < 21 && b > -12 && b < 15 && Math.abs(z - (36 - (b + 12) * 0.3)) < 1.2) return { z, face: "top" }; } return null; },
      paint: (a, b) => (b > 13 ? lacquer[1] : (Math.floor((a + 21) / 6) & 1 ? plaster[4] : lacquer[2])), shades: (a, b) => Math.abs(a - 16) < 21 && b > -20 && b < 9 },
    ...[-10, 0, 10].map((c) => box(c - 4.4, c + 4.4, 12.6, 13.2, 18, 27, (a, _b, z, f) => (f === "left" && Math.hypot(a - c, z - 23) < 2.2 ? plaster[4] : lacquer[f === "left" ? 3 : 2]))),
    box(18, 23, 10, 15, 14, 23, (_a, _b, z, f) => (z > 21.5 || z < 15.5 ? bark[1] : lit ? paper[f === "left" ? 3 : 2] : lacquer[f === "left" ? 3 : 2])),
  ];
}
