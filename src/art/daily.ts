import { DIRECTIONS, egg } from "./critters";
import { selOut } from "./bitmap";
import { box, decal, gableRoof, hipRoof, render, type Solid, type Sprite } from "./iso";
import { R } from "./palette";
import { tileCourses } from "./shrine";

const { stone, wood, bark, water, lacquer, plaster, maple, paper, sand, earth, foliage, sakura } = R, mod = (v: number, m: number) => ((v % m) + m) % m;
const beam: Solid["paint"] = (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1];
const leg = (a: number, b: number, h: number) => box(a - 1, a + 1, b - 1, b + 1, 0, h, beam);
/** A long table with a bench on its near side, laid for lunch. */
const table = (a: number, b: number): Solid[] => [
  leg(a - 9, b, 8), leg(a + 9, b, 8), box(a - 11, a + 11, b - 4, b + 4, 8, 9.6, (p, q, _z, f) => (f !== "top" ? wood[f === "left" ? 2 : 1] : Math.hypot(mod(p - a + 11, 7.4) - 3.7, q - b) < 1.9 ? plaster[4] : Math.hypot(mod(p - a + 11, 7.4) - 3.7, q - b) < 2.6 ? lacquer[2] : wood[mod(Math.floor(q), 3) ? 4 : 3])),
  leg(a - 8, b + 8, 4), leg(a + 8, b + 8, 4), box(a - 10, a + 10, b + 6.6, b + 9.4, 4, 5.4, (_a, _b, _z, f) => wood[f === "top" ? 3 : 1]),
];

/** The musala: a low wooden hall under two roofs, one above the other, with the big drum on its porch. Built new; it borrows nothing from the shrine. */
export const MUSALA = { F: 25, D: 24, tall: 72 };
export function musalaSolids(lit: boolean): Solid[] {
  const { F, D } = MUSALA, { conifer } = R, floor = 7, top = 32, w = 17, front = 11;
  const slate = (r: number, z0: number, z1: number, at = 0): Solid => {
    const s = hipRoof(r, z0, z1, () => 1);
    return { ...s, paint: (a, b) => { const x = Math.abs(a), y = Math.abs(b), run = r - Math.max(x, y), side = y > x ? (b > 0 ? 1 : 0) : a > 0 ? 0 : 1, row = mod(run, 4), u = y > x ? a : b; if (Math.abs(x - y) < 1 && a > 0 && b > 0) return conifer[4]; if (run < 1.6) return wood[side ? 4 : 2]; return row > 3.1 || mod(Math.floor(u + Math.floor(run / 4) * 3 + at), 6) < 1 ? conifer[side ? 1 : 0] : conifer[side ? 3 : 2]; } };
  };
  const wall: Solid["paint"] = (a, b, z, f) => {
    const left = f === "left", u = left ? a : b, h = z - floor;
    if (h > 22 || h < 1.4 || Math.abs(Math.abs(u) - w + 1) < 1) return wood[left ? 3 : 1];
    // Pointed windows with a lattice, and on the front a door.
    const door = left && Math.abs(u) < 4.6 && h < 17 - Math.abs(u) * 0.5;
    if (door) return Math.abs(u) > 3.6 || h > 15.6 - Math.abs(u) * 0.5 ? wood[4] : lit ? paper[Math.abs(u) < 1 ? 3 : 2] : bark[1];
    const c = Math.abs(Math.abs(u) - 10.4), open = c < 3 && h > 4 && h < 15 - c * 0.9;
    if (open) return c > 2.2 || h < 5 ? wood[4] : mod(Math.floor(u), 2) || mod(Math.floor(h), 3) === 0 ? (lit ? paper[1] : conifer[2]) : lit ? paper[3] : bark[1];
    return plaster[left ? 4 : 2];
  };
  const post = (a: number, b: number) => box(a - 1.2, a + 1.2, b - 1.2, b + 1.2, floor, top + 1, beam), gold = [maple[2], maple[3], maple[4], paper[2], paper[2]];
  return [
    box(-F, F, -D, D, 0, 3.4, (a, b, z, f) => (f === "top" ? stone[4] : mod(Math.floor(f === "left" ? a : b) + Math.floor(z / 2) * 4, 8) < 1 ? stone[1] : stone[f === "left" ? 3 : 2])),
    box(-7, 7, D - 2, D + 5, 0, 2.2, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 3 : 1]),
    { ...box(-F + 3, F - 3, -D + 3, D - 3, 3.4, floor, (a, _b, _z, f) => (f === "top" ? wood[mod(Math.floor(a), 5) ? 4 : 3] : wood[f === "left" ? 2 : 1])), dry: true },
    box(-w, w, -D + 5, front, floor, top, wall),
    ...[-F + 5, -8, 8, F - 5].map((a) => post(a, D - 5)), post(F - 5, -D + 6), post(F - 5, 0),
    // The drum: a hollow trunk with a hide on each end, on a low stand.
    ...[-14.5].flatMap((a) => [
      ...[0, 1, 2, 3].map((k) => egg(a, front + 3 + k * 1.8, floor + 7, 4.4, 4.4, [bark[1], wood[1], wood[2], wood[2], wood[3]])),
      decal("b", front + 12, (u, z) => { const d = Math.hypot(u - a, z - floor - 7); return d < 3.4 ? plaster[d < 1.2 ? 3 : 4] : d < 4.6 ? wood[mod(Math.floor(Math.atan2(z - floor - 7, u - a) * 3), 2) ? 1 : 4] : 0; }),
      box(a - 4, a + 4, front + 8, front + 10, floor, floor + 2.6, beam),
    ]),
    slate(F + 3, top, top + 13), box(-9, 9, -9, 9, top + 6, top + 16, (a, b, z, f) => (z > top + 14.4 ? wood[3] : mod(Math.floor(f === "left" ? a : b), 4) < 1 ? wood[f === "left" ? 3 : 1] : lit ? paper[2] : plaster[f === "left" ? 4 : 2])),
    slate(14, top + 15, top + 27, 2), egg(0, 0, top + 28, 1.6, 1.7, gold), egg(0, 0, top + 31, 1, 1.4, gold),
    // The crescent, turned to whoever comes up the path.
    { hit: (A, B) => ({ z: (0.5 - A - B) / 2, face: "left" }), paint: (a, b, z) => { const u = (a - b) / 1.6, v = z - top - 35.4, d = Math.hypot(u, v); return Math.abs(a + b - 0.5) < 1 && d < 3 && Math.hypot(u - 0.9, v - 1.1) > 2.3 ? paper[2] : 0; } },
  ];
}

/** The eating house: woven walls, an open counter with dishes, two tables outside. */
const RED = [maple[0], maple[0], maple[1], maple[2], maple[3], maple[3]];
export const WARUNG = { F: 28, D: 21 };
export function warungSolids(lit: boolean): Solid[] {
  const back = -WARUNG.D + 1, front = -3, side = 21;
  const wall: Solid["paint"] = (a, b, z, f) => {
    const u = Math.floor(f === "left" ? a : b);
    if (f === "left" && Math.abs(a) < 15 && z > 9 && z < 20) return z > 18.4 ? wood[1] : lit ? paper[mod(u, 9) < 1 ? 1 : 2] : bark[mod(u, 9) < 1 ? 2 : 1];
    if (z < 2) return stone[f === "left" ? 3 : 1];
    if (mod(u, 14) < 1) return wood[1];
    return (mod(u, 4) < 2) === (mod(Math.floor(z), 4) < 2) ? sand[f === "left" ? 3 : 1] : sand[f === "left" ? 2 : 0];
  };
  const roof = gableRoof({ halfA: side + 4, halfB: 14, rc: -11, eave: 24, rise: 13, flare: 0.3, tiles: (...q) => RED[R.roof.indexOf(tileCourses(...q))] ?? maple[1], edge: [bark[1], wood[3]], barge: [bark[1], wood[3]], fringe: () => wood[2] });
  return [
    box(-side, side, back, front, 0, 25, wall),
    { ...box(-16, 16, front, front + 4, 7.4, 9, (_a, _b, _z, f) => wood[f === "top" ? 4 : 2]), dry: true },
    ...[-11, -5, 2, 9].map((a, i) => ({ ...egg(a, front + 2, 10, 2, 1.6, [[maple[1], maple[2], maple[3], maple[3], maple[4]], [foliage[1], foliage[2], foliage[3], foliage[4], foliage[4]], [plaster[1], plaster[2], plaster[3], plaster[4], plaster[4]], [bark[1], bark[2], bark[3], wood[2], wood[3]]][i]), dry: true })),
    roof, box(-side - 3, side + 3, -12.2, -9.8, 36.4, 38.4, beam),
    // The sign: a bowl with steam.
    box(17.5, 26, front + 1, front + 2, 13, 22, (a, _b, z, f) => (f === "left" && Math.abs(a - 21.7) < 2.8 && z > 14.6 && z < 17.6 ? lacquer[3] : f === "left" && z > 18.4 && z < 20.8 && mod(Math.floor(a), 2) ? plaster[4] : wood[f === "left" ? 4 : 1])), leg(25, front + 1.5, 13),
    ...table(-14, 5), ...table(14, 5),
  ];
}

/** A market table under a cloth: 0 vegetables and fruit, 1 cloth and baskets. */
export const LAPAK = { F: 17, D: 12 };
export function lapakSolids(variant: number): Solid[] {
  const { F, D } = LAPAK, heap = (a: number, b: number, c: number[]): Solid[] => [box(a - 3.6, a + 3.6, b - 3.2, b + 3.2, 9, 11.4, (p, _q, _z, f) => sand[f === "top" ? 3 : mod(Math.floor(p), 2) ? 2 : 1]), egg(a, b, 11.6, 3, 2.2, [c[0], c[1], c[2], c[2], c[2]])];
  const cloth = variant % 2 ? [R.water[2], R.water[4]] : [lacquer[2], plaster[4]];
  return [
    ...[[-F + 2, -D + 2], [F - 2, -D + 2], [-F + 2, D - 3], [F - 2, D - 3]].map(([a, b]) => box(a - 0.9, a + 0.9, b - 0.9, b + 0.9, 0, 32, beam)),
    box(-F + 3, F - 3, -4, 5, 0, 9, (a, _b, z, f) => (f === "top" ? wood[4] : z > 7.6 ? wood[3] : mod(Math.floor(a), 5) ? wood[f === "left" ? 2 : 1] : bark[1])),
    ...(variant % 2 ? [box(-12, -4, -3, 4, 9, 13, (_a, _b, z, f) => (z > 11 ? sakura[f === "top" ? 3 : 2] : maple[f === "left" ? 2 : 1])), box(-2, 5, -3, 4, 9, 12, (_a, _b, z, f) => (z > 10.5 ? foliage[f === "top" ? 3 : 2] : R.water[f === "left" ? 3 : 2])), ...heap(9.5, 0.5, [wood[1], wood[2], wood[3]])]
      : [...heap(-10, 0.5, [maple[2], maple[3], maple[4]]), ...heap(-2.4, 0.5, [foliage[2], foliage[3], foliage[4]]), ...heap(5, 0.5, [lacquer[1], lacquer[2], lacquer[3]]), ...heap(11.4, 0.5, [earth[2], earth[3], earth[4]])]),
    // The awning slopes to the front.
    { hit(A, B) { for (let z = 39; z > 26; z -= 0.5) { const a = A + z, b = B + z; if (Math.abs(a) < F + 1 && b > -D - 2 && b < D - 7 && Math.abs(z - (33 - b * 0.28)) < 1.1) return { z, face: "top" }; } return null; },
      paint: (a, b) => (b > D - 8.6 ? cloth[0] : cloth[Math.floor((a + 60) / 6) & 1]), shades: (a, b) => Math.abs(a - 14) < F && b > -D - 5 && b < D - 5 },
  ];
}

/** Swings and a slide on sand. The swings move by themselves, a little. */
export const PLAYGROUND = { F: 26, D: 17 }, SWING_FRAMES = 4;
export function playgroundSolids(frame: number): Solid[] {
  const { F, D } = PLAYGROUND, sway = [0, 1, 0, -1][frame % SWING_FRAMES] * 3, post = (a: number, b: number, h: number) => box(a - 1.1, a + 1.1, b - 1.1, b + 1.1, 0, h, (_a, _b, _z, f) => lacquer[f === "left" ? 3 : 1]);
  const seat = (a: number, s: number): Solid[] => [
    ...[-2.6, 2.6].map((d) => decal("a", a + d, (b, z) => (z > 6 && z < 25 && Math.abs(b + 7 - (s * (25 - z)) / 19) < 0.8 ? plaster[2] : 0))),
    box(a - 3.4, a + 3.4, -8.8 + s, -5.2 + s, 5, 6.6, (_a, _b, _z, f) => wood[f === "top" ? 4 : 2]),
  ];
  return [
    box(-F, F, -D, D, 0, 0.7, (a, b) => ((Math.abs(a) / F) ** 4 + (Math.abs(b) / D) ** 4 > 1 ? 0 : sand[mod(Math.floor(a * 0.7 + b * 1.3), 9) ? 3 : 2])),
    ...[-23, 0].flatMap((a) => [post(a, -11, 26), post(a, -3, 26)]), box(-24, 1, -8, -6, 25, 27, (_a, _b, _z, f) => lacquer[f === "top" ? 3 : 2]), box(-24, -22, -11, -3, 25, 27, (_a, _b, _z, f) => lacquer[f === "top" ? 3 : 1]), box(-1, 1, -11, -3, 25, 27, (_a, _b, _z, f) => lacquer[f === "top" ? 3 : 1]),
    ...seat(-16.5, sway), ...seat(-6.5, -sway),
    // The slide: a ladder at the back, a platform, and down toward the front.
    box(9, 19, -13, -6, 0, 17, (a, _b, z, f) => (f === "top" ? wood[4] : mod(Math.floor(z), 5) < 1 || Math.abs(a - 14) > 4 ? wood[f === "left" ? 3 : 1] : 0)),
    { hit(A, B) { for (let z = 19; z > 0; z -= 0.5) { const a = A + z, b = B + z; if (Math.abs(a - 14) < 5 && b > -7 && b < 13 && Math.abs(z - (17 - (b + 7) * 0.83 + (Math.abs(a - 14) > 3.6 ? 1.6 : 0))) < 0.9) return { z, face: "top" }; } return null; },
      paint: (a) => (Math.abs(a - 14) > 3.6 ? maple[2] : maple[4]), shades: (a, b) => Math.abs(a - 20) < 5 && b > -9 && b < 6 },
  ];
}

/** An earthen jar with a ladle on a stone foot: water for washing before prayer. */
export function jarSolids(): Solid[] {
  const clay = [earth[0], earth[1], earth[2], earth[3], earth[4]];
  return [
    box(-7, 7, -7, 7, 0, 3, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 3 : 1]), box(-5.5, 5.5, -5.5, 5.5, 3, 8, (_a, _b, _z, f) => stone[f === "top" ? 4 : f === "left" ? 2 : 1]),
    egg(0, 0, 15, 6, 7, clay), box(-3.6, 3.6, -3.6, 3.6, 20, 22.4, (a, b, _z, f) => (f === "top" ? (Math.max(Math.abs(a), Math.abs(b)) < 2.6 ? water[4] : earth[4]) : earth[f === "left" ? 3 : 1])),
    box(2.4, 9, -0.7, 0.7, 22.4, 23.6, beam), egg(3, 0, 22.4, 1.5, 1.2, [wood[1], wood[2], wood[3], wood[3], wood[4]]),
  ];
}

// --- wild and tame animals ----------------------------------------------------------------------------
export type Beast = "deer" | "rabbit";
export const GRAZE = 5;
/** Deer and rabbits. Frame 0 stands and listens, 1..4 run, 5 grazes. Deer of design 1 carry antlers. */
export function beastSprite(kind: Beast, dir: number, frame: number, variant = 0): Sprite {
  const t = (dir / DIRECTIONS) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), eat = frame === GRAZE, step = [0, 1, 0, -1, 0, 0][frame], white = [plaster[2], plaster[3], plaster[4], plaster[4], plaster[4]], ink = [bark[0], bark[0], bark[0], bark[0], bark[0]];
  const put = (coat: number[]) => (a: number, b: number, z: number, r: number, rz: number, ramp = coat, bias = 0) => egg((a * c - b * s) * big, (a * s + b * c) * big, z * big, r * big, rz * big, ramp, bias), big = kind === "rabbit" ? 1.4 : variant === 2 ? 0.62 : 1;
  if (kind === "rabbit") {
    const e = put(variant % 2 ? [stone[1], stone[2], plaster[2], plaster[3], plaster[4]] : [wood[0], wood[1], wood[3], sand[2], sand[3]]), up = [0, 1.4, 2.8, 1.2, 0.2, 0][frame], h = eat ? -1.2 : 0;
    const out = render([e(-1.2, 0, 2.6 + up, 2.4, 2.3), e(0.6, 0, 2.7 + up, 1.9, 2), e(2.6, 0, 4.4 + up + h, 1.6, 1.5), e(2, 0.8, 7 + up + h, 0.6, 1.9), e(2, -0.8, 7 + up + h, 0.6, 1.9), e(-3.5, 0, 3.2 + up, 1, 1, white), e(3.7, 0.8, 4.8 + up + h, 0.4, 0.5, ink), e(3.7, -0.8, 4.8 + up + h, 0.4, 0.5, ink)], 28, 28, 14, 21);
    return { ...out, bmp: selOut(out.bmp, 0, -1) };
  }
  const e = put(variant === 2 ? [wood[1], wood[2], wood[3], sand[2], plaster[3]] : [bark[1], wood[1], wood[2], wood[3], sand[2]]), up = Math.abs(step) * 1.6;
  const limb = (a: number, b: number, k: number) => e(a + step * k * 3.4, b, 4 + (step * k > 0 ? 1.4 : 0), 0.95, 4.4, undefined, -1);
  const head = eat ? [[7, 0, 9.4, 1.6, 2.4], [8.8, 0, 5.6, 1.4, 2.2], [10, 0, 3, 1.7, 1.5], [11.4, 0, 2.2, 1, 0.9]] : [[5.8, 0, 13.6, 1.8, 3.2], [7, 0, 17, 1.4, 2.4], [8.2, 0, 19.4, 1.9, 1.7], [10, 0, 18.6, 1.1, 1]];
  const [ha, , hz] = head[2], horn = [bark[2], wood[3], sand[2], sand[3], sand[3]];
  const out = render([
    limb(-4.6, -1.8, 1), limb(-4.6, 1.8, -1), limb(4, -1.8, -1), limb(4, 1.8, 1),
    e(-4, 0, 10.6 + up, 3.5, 3.4), e(0, 0, 10.6 + up, 3.3, 3.1), e(3.6, 0, 10.9 + up, 3.3, 3.4), e(-7.2, 0, 11.4 + up, 1.1, 1.5, white),
    ...head.map(([a, b, z, r, rz]) => e(a, b, z + up, r, rz)), ...[-1, 1].flatMap((k) => [e(ha - 1.2, k * 2, hz + 1.4 + up, 0.7, 1.2), e(ha + 0.9, k * 1.3, hz + 0.3 + up, 0.5, 0.6, ink)]),
    ...(variant % 2 ? [-1, 1].flatMap((k) => [[-1, 1.2, 2.8], [-1.8, 2.1, 4.6], [-1.6, 2.9, 6.4], [-0.6, 2.4, 5], [-0.8, 3.2, 8]].map(([a, b, z]) => e(ha + a, k * b, hz + z + up, 0.75, 1.2, horn))) : []),
  ], 44, 44, 22, 34);
  return { ...out, bmp: selOut(out.bmp, 0, -1) };
}
/** Shade under an animal, `r` ground units long. */
export const beastShades = (r: number) => (a: number, b: number): boolean => { const x = a - b, y = (a + b) / 2; return ((x - r * 0.5) / (r * 1.15)) ** 2 + ((y - 1.2) / (r * 0.42)) ** 2 < 1; };
