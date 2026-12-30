import { egg } from "./critters";
import { Bitmap } from "./bitmap";
import { box, decal, gableRoof, type Solid, type Sprite } from "./iso";
import { bayer, fbm, hash } from "./noise";
import { R } from "./palette";

/** Things that only the scenes of the story put on the island. Nobody can build them. */
const { wood, bark, sand, stone, plaster, lacquer, earth, paper, maple, roof, grass } = R;
const plank = (id: number): Solid["paint"] => (a, b, z, f) => (f === "top" ? wood[4] : Math.floor(z / 4 + id) % 3 === 0 ? wood[f === "left" ? 2 : 1] : wood[f === "left" ? 3 : 2]);
const post = (a: number, b: number, tall: number, r = 2) => box(a - r, a + r, b - r, b + r, 0, tall, (_a, _b, _z, f) => (f === "top" ? wood[4] : bark[f === "left" ? 2 : 1]));
const cloth = [sand[0], sand[1], sand[2], plaster[3], plaster[4]];
const sack = (a: number, b: number, z = 0): Solid[] => [egg(a, b, z + 3.4, 3.6, 3.6, cloth), egg(a, b, z + 7.4, 1.1, 1, [bark[1], bark[2], wood[3], sand[1], sand[2]])];

export const DAM = { long: 40, deep: 5 };
/** Planks between posts with bags in front, along a. Design 1 has been broken open in the middle. */
export function damSolids(variant: number): Solid[] {
  const L = DAM.long, gone = variant % 2 === 1, out: Solid[] = [];
  for (let a = -L + 4, i = 0; a < L; a += 12, i++) {
    if (gone && Math.abs(a) < 15) { out.push(box(a - 5, a + 5, -2 - (i % 2) * 5, 3 - (i % 2) * 5, 0, 3, plank(i))); continue; }
    out.push(box(a - 6, a + 6, -2, 1.5, 0, 17 - (hash(i, 4, 61) > 0.6 ? 2 : 0), plank(i)), post(a - 5, 2.5, 20));
    if (hash(i, 5, 61) > 0.25) out.push(...sack(a + 1, 7));
  }
  return out;
}
/** Bags of rice: one, four, or a whole heap. */
export function sacksSolids(variant: number): Solid[] {
  const at: number[][] = [[[0, 0, 0]], [[-4, 1, 0], [4, 0, 0], [0, 6, 0], [0, 2, 6]], [[-12, 0, 0], [-4, 1, 0], [4, 0, 0], [12, 1, 0], [-8, 8, 0], [0, 8, 0], [8, 8, 0], [-8, 3, 6], [0, 3, 6], [8, 3, 6], [-4, 4, 12], [4, 4, 12]]][variant % 3];
  return at.flatMap(([a, b, z]) => sack(a, b, z));
}
/** Three logs and a flame that never looks the same twice. */
export function fireSolids(frame: number): Solid[] {
  const flame = [maple[2], maple[2], maple[3], paper[1], paper[2]], up = [0, 1.6, 0.6][frame % 3], way = [0, 0.8, -0.7][frame % 3];
  return [
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => egg(Math.cos(i * 0.9) * 8, Math.sin(i * 0.9) * 8, 1.4, 2, 1.8, stone)),
    box(-6, 6, -1.4, 1.4, 0, 2.6, plank(1)), box(-1.4, 1.4, -6, 6, 0, 2.6, plank(2)),
    egg(way, 0, 6 + up, 3.6, 5 + up, flame), egg(-way, way, 11 + up * 1.6, 2, 3.6, [maple[3], paper[0], paper[1], paper[2], paper[3]]),
  ];
}
export const TABLE = { long: 34 };
/** One long low table with bowls, along a. */
export function tableSolids(): Solid[] {
  const L = TABLE.long, out: Solid[] = [box(-L, L, -6, 6, 6, 8, (a, _b, _z, f) => (f === "top" ? (Math.abs(_b) < 2 ? lacquer[2] : wood[4]) : wood[f === "left" ? 2 : 1]))];
  for (const a of [-L + 3, 0, L - 3]) out.push(post(a, -4, 6, 1.4), post(a, 4, 6, 1.4));
  for (let i = 0; i < 9; i++) { const a = -L + 5 + i * 7.2, b = i % 2 ? 3.6 : -3.6; out.push(egg(a, b, 9, 2.1, 1.6, [roof[1], roof[2], plaster[2], plaster[3], plaster[4]]), egg(a, b, 10, 1.3, 1, [earth[2], maple[2], maple[3], maple[4], paper[2]])); }
  return out;
}
/** Nami's big pot on its fire. */
export const potSolids = (frame: number): Solid[] => [
  ...[-1, 1].map((k) => egg(k * 3, 5 - k, 2.4, 1.8, 2.6 + (frame % 3) * 0.7, [maple[2], maple[2], maple[3], paper[1], paper[2]])),
  ...[[-6, -4], [6, -4], [0, 7]].map(([a, b]) => post(a, b, 6, 1.2)),
  egg(0, 0, 10, 8.4, 6.4, [roof[0], roof[0], roof[1], roof[2], roof[3]]), box(-6, 6, -6, 6, 13, 15.4, (a, b, _z, f) => (Math.hypot(a, b) > 6.4 ? 0 : f === "top" ? (Math.hypot(a, b) < 5 ? plaster[2] : roof[4]) : roof[1])),
];
/** A two-wheeled cart loaded with seed rice, along a. */
export const cartSolids = (): Solid[] => [
  box(-15, 15, -8, 8, 7, 9, plank(0)), box(-15, 15, 7, 8.4, 9, 12, plank(1)), box(14, 32, -5, -3.6, 8, 9.4, plank(1)), box(14, 32, 3.6, 5, 8, 9.4, plank(1)),
  { hit(A, B) { const z = 10 - B; const a = A + z; return z >= 0 && Math.hypot(a + 2, z - 6.5) < 6.8 ? { z, face: "left" } : null; }, paint: (a, _b, z) => { const r = Math.hypot(a + 2, z - 6.5); return r > 5 ? bark[1] : r < 1.6 ? wood[4] : Math.abs(Math.sin(Math.atan2(z - 6.5, a + 2) * 3)) > 0.86 ? wood[3] : 0; } },
  ...[[-9, -3], [-1, -3], [7, -3], [-9, 4], [-1, 4], [7, 4]].flatMap(([a, b]) => sack(a, b, 9)), ...[[-5, 0], [3, 0]].flatMap(([a, b]) => sack(a, b, 15)),
];
/** The long wooden trough that is pounded, and its pestles. */
export const troughSolids = (): Solid[] => [
  box(-20, 20, -4.5, 4.5, 2, 9, (a, b, _z, f) => (f === "top" ? (Math.abs(b) < 2.8 && Math.abs(a) < 17 ? bark[1] : wood[3]) : wood[f === "left" ? 2 : 1])), post(-14, 0, 2, 3), post(14, 0, 2, 3),
  box(8, 9.4, -1, 0.4, 6, 26, plank(1)), box(-4, -2.6, 0.4, 1.8, 6, 24, plank(2)),
];
/** What a flood leaves behind: planks, a branch, a bucket. */
export const wreckSolids = (variant: number): Solid[] => variant % 2
  ? [box(-12, 8, -2, 2, 0, 2, plank(0)), box(-3, 0, -9, 7, 1, 3, plank(2)), egg(8, 6, 3, 3, 3, [wood[1], wood[2], wood[3], wood[4], sand[2]]), egg(-9, 6, 2, 2.6, 2, [R.conifer[0], R.conifer[1], R.conifer[2], R.conifer[3], R.conifer[3]])]
  : [box(-9, 10, 1, 3.4, 0, 2.4, (_a, _b, _z, f) => bark[f === "top" ? 3 : 1]), box(-7, -5, -8, 4, 0, 2, plank(1)), egg(8, -4, 2.4, 4.5, 2.6, [R.conifer[0], R.conifer[1], R.conifer[2], R.conifer[3], R.conifer[4]]), egg(2, 7, 2, 3, 2, earth)];
/** A red ribbon round a trunk. */
export const ribbonSolids = (): Solid[] => [box(-3.4, 3.4, -3.4, 3.4, 9, 12.4, (_a, _b, _z, f) => lacquer[f === "left" ? 3 : 2]), box(-0.8, 1.4, 3.4, 4.6, 2, 11, () => lacquer[3]), box(3, 4.6, 0, 1.6, 4, 11, () => lacquer[2])];
/** The book with half a page left white, on a low stand. */
export const bookSolids = (): Solid[] => [post(0, 0, 8, 2), box(-7, 7, -5, 5, 8, 9, plank(1)), box(-6, 6, -4, 4, 9, 11, (a, b, _z, f) => (f !== "top" ? lacquer[f === "left" ? 2 : 1] : Math.abs(a) < 0.7 ? plaster[1] : a < 0 && Math.floor(b + 20) % 2 ? stone[2] : plaster[4]))];
/** The umbrella, open. Held over somebody by the scene. */
export const umbrellaSolids = (): Solid[] => [box(-0.7, 0.7, -0.7, 0.7, 0, 12, () => wood[2]), { hit(A, B) { for (let z = 18; z > 9; z -= 0.5) { const r = Math.hypot(A + z, B + z), top = 17.5 - (r * r) / 16; if (r < 10.5 && z <= top && z > top - 2) return { z, face: "top" }; } return null; }, paint: (a, b) => (Math.hypot(a, b) > 9.4 ? lacquer[3] : Math.floor((Math.atan2(b, a) / Math.PI) * 4 + 8) % 2 ? lacquer[2] : lacquer[1]) }];

/** A column of smoke and ash over the mountain, wide at the top. */
export function plumeSprite(frame: number): Sprite {
  const W = 190, H = 250, bmp = new Bitmap(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const up = 1 - y / H, wide = 9 + 74 * up ** 2.4 + 7 * Math.sin(up * 9 + frame), off = x - W / 2 - up * up * 14, n = fbm(x / 21, (y + frame * 5) / 17, 131), m = Math.abs(off) / wide + (n - 0.5) * 0.9;
    if (m + Math.max(0, 46 - y) / 60 > 0.92) continue;
    const l = n * 1.5 - (off / wide) * 0.42 - 0.36 + fbm(x / 7, (y + frame * 5) / 6, 133) * 0.5;
    bmp.set(x, y, stone[Math.max(0, Math.min(3, Math.floor(l * 4)))]);
  }
  return { bmp, ax: W / 2, ay: H - 2 };
}
/** What Naya brought from the city. */
export function boxesSolids(): Solid[] {
  const one = (a: number, b: number, z: number): Solid => box(a - 6, a + 6, b - 5, b + 5, z, z + 9, (p, q, y, f) => (f === "top" ? (Math.abs(q - b) < 1.2 ? sand[4] : earth[4]) : y > z + 7.6 ? earth[2] : f === "left" ? (Math.abs(p - a) < 2.2 && y > z + 3 && y < z + 6 ? paper[2] : earth[3]) : earth[2]));
  return [one(-7, -3, 0), one(6, -4, 0), one(-6, 8, 0), one(7, 7, 0), one(-6, -2, 9), one(6, 6, 9), one(-1, 1, 18)];
}
/** The first green after the ash, no wider than a finger. */
export function sproutSprite(k: number): Sprite {
  const bmp = new Bitmap(5, 6), [dark, mid, pale] = [grass[2], grass[3], grass[4]];
  for (const [x, y, c] of [[2, 5, dark], [2, 4, mid], [2, 3, mid], [1, 2, pale], [3, 2, mid], ...(k % 2 ? [[0, 1, pale], [4, 1, mid]] : [[3, 1, pale]])]) bmp.set(x, y, c);
  return { bmp, ax: 2, ay: 5 };
}
/** One billow of the wall of ash that comes over the sea. Many of them make the wall. */
export const WALL = { wide: 104, tall: 96 };
export function wallSprite(frame: number): Sprite {
  const { wide: W, tall: H } = WALL, bmp = new Bitmap(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - W / 2) / (W / 2), v = (y - H / 2) / (H / 2), n = fbm((x + frame * 57) / 17, (y + frame * 31) / 15, 171);
    if (Math.hypot(u, v) + (n - 0.5) * 0.8 > 0.86) continue;
    // Lit from the top left, and black underneath.
    const l = 0.42 - u * 0.24 - v * 0.34 + (n - 0.5) * 1.1 + (fbm((x + frame * 9) / 6, y / 6, 173) - 0.5) * 0.5;
    bmp.set(x, y, stone[Math.max(0, Math.min(3, Math.floor(l * 4)))]);
  }
  return { bmp, ax: W / 2, ay: H / 2 };
}
/** One of the small lights of the lantern, seen up close. */
export function moteSprite(frame: number): Sprite {
  const bmp = new Bitmap(7, 7);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const d = Math.abs(x - 3) + Math.abs(y - 3); if (d < 2) bmp.set(x, y, paper[3]); else if (d === 2) bmp.set(x, y, paper[2]); else if (d === 3 && !frame && (x === 3 || y === 3)) bmp.set(x, y, paper[1]); }
  return { bmp, ax: 3, ay: 3 };
}
/** The first moon of the month, thin as a scratch on a cup. */
export function moonSprite(): Sprite {
  const bmp = new Bitmap(17, 17);
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) if (Math.hypot(x - 8, y - 8) < 7.6 && Math.hypot(x - 10, y - 5.6) > 7.4) bmp.set(x, y, paper[3]);
  return { bmp, ax: 8, ay: 8 };
}

/** The night sky in pieces, `row` 0 at the bottom with the tops of the trees. */
export const SKY = { wide: 96, tall: 96, kinds: 4 };
export function skySprite(kind: number, row: number): Sprite {
  const { wide: W, tall: H, kinds } = SKY, { roof, water, plaster } = R, bmp = new Bitmap(W, H), span = W * kinds;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + kind * W, up = (row + 1) * H - y, tone = 1.9 - up / 110 + (bayer(X, y) - 0.5) * 0.9, seed = hash(X, up, 181), band = Math.abs(up - 150 - Math.sin((X / span) * 6.283) * 34);
    if (row === 0) {
      // Conifers and hills far away; the pattern repeats after `kinds` pieces.
      const n = Math.floor(X / 9), tree = 13 + hash(n, 0, 182) * 15 - Math.abs((X % 9) - 4) * 3.4, hill = 12 + Math.sin((X / span) * 12.566) * 5;
      if (up < Math.max(tree, hill)) { bmp.set(x, y, roof[0]); continue; }
    }
    // Most of them stand in the wide band that crosses the sky.
    if (seed > (band < 26 ? 0.982 : 0.9945)) { bmp.set(x, y, seed > 0.9985 ? plaster[4] : seed > 0.996 ? water[5] : roof[4]); continue; }
    bmp.set(x, y, tone > 1.55 ? water[0] : tone > 0.9 ? roof[1] : tone < 0.1 && band > 26 ? roof[0] : band < 20 && bayer(X, y) > 0.72 ? roof[2] : roof[1]);
  }
  return { bmp, ax: 0, ay: H };
}

/** A rope between two posts, and a board that says who may pass. */
export function ropeSolids(): Solid[] {
  const { wood, paper, bark } = R, sag = (a: number) => 11 - 3 * (1 - (a / 19) ** 2);
  return [
    ...[-19, 19].map((a) => box(a - 1.2, a + 1.2, -1.2, 1.2, 0, 14, (_a, _b, z, f) => (z > 12.6 ? wood[4] : wood[f === "left" ? 3 : 1]))),
    decal("b", 1.4, (a, z) => (Math.abs(a) < 19 && Math.abs(z - sag(a)) < 0.9 ? (Math.floor(a + 40) % 3 ? paper[2] : wood[3]) : 0)),
    box(-7, 7, 1.6, 2.6, 1.5, 7.5, (a, _b, z, f) => (f !== "left" ? wood[1] : Math.abs(a) > 6 || z < 2.4 || z > 6.6 ? wood[2] : Math.abs(z - 4.6) < 1 && Math.floor(a + 20) % 3 ? bark[0] : paper[3])),
  ];
}
/** White canvas over a pole, with a small flag. */
export function tentSolids(lit: boolean): Solid[] {
  const { plaster, paper, wood, maple, bark } = R, F = 15, D = 13, rise = 22;
  const cloth = gableRoof({ halfA: F, halfB: D, rc: 0, eave: 1, rise, flare: 0, tiles: (a, run) => (Math.floor(a + 60) % 9 === 0 ? plaster[2] : run < 3 ? plaster[2] : plaster[4]), edge: [plaster[1], plaster[3]], barge: [plaster[1], plaster[2]], fringe: () => plaster[1] });
  const front: Solid = {
    hit(A, B) { const z = F - 1 - A, b = B + z; return z >= 0 && z < cloth.top(F - 1, b) - 0.5 && Math.abs(b) < D ? { z, face: "right" } : null; },
    paint: (_a, b, z) => (Math.abs(b) < 4.5 - z * 0.24 ? (lit ? paper[2] : bark[0]) : plaster[Math.abs(b) < 5.6 - z * 0.24 ? 1 : 2]),
  };
  return [front, cloth, box(F - 1.6, F - 0.4, -0.6, 0.6, rise, rise + 10, (_a, _b, _z, f) => wood[f === "left" ? 3 : 1]), decal("a", F - 0.2, (b, z) => (b > 0.6 && b < 7 && z > rise + 5 && z < rise + 10 - (b - 0.6) * 0.3 ? maple[3] : 0))];
}
/** Everything that is made of cloth, hung out for the fog. */
/** Poles with fish hung up by the tail, to dry in the wind. Design 1: opened flat, like small sails. */
export function rackSolids(variant: number): Solid[] {
  const { wood, water, sand } = R, beam = (b: number, z: number) => box(-20, 20, b - 0.8, b + 0.8, z, z + 1.6, (_a, _b, _z, f) => (f === "top" ? wood[4] : wood[f === "left" ? 3 : 2]));
  const hung = (b: number, top: number, shift: number) => decal("b", b, (a, z) => {
    const k = Math.floor((a + 18 + shift) / 6), u = a + 18 + shift - k * 6 - 2.6, d = top - z;
    if (Math.abs(a) > 17.5 || d < 0 || d > 9.5) return 0;
    const wide = variant % 2 ? 2.4 - Math.abs(d - 4.6) * 0.32 : d < 1.6 ? 1.6 - d * 0.8 : 1.9 - Math.abs(d - 5.4) * 0.36;
    if (Math.abs(u) > wide) return 0;
    if (variant % 2) return Math.abs(u) < 0.6 ? sand[1] : sand[(k + Math.floor(d)) % 3 ? 3 : 4];
    return d > 8 ? water[1] : u < -0.4 ? water[4] : u > 0.8 ? water[2] : water[3];
  });
  return [
    ...[-20, 20].flatMap((a) => [-4, 4].map((b) => box(a - 1.2, a + 1.2, b - 1.2, b + 1.2, 0, 26, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 2 : 1]))),
    beam(-4, 24), beam(4, 21), hung(-3.6, 23.4, 3), hung(4.4, 20.4, 0),
  ];
}
export function washSolids(variant: number): Solid[] {
  const { wood, plaster, maple, roof, lacquer, water } = R, dyes = [[plaster, maple, roof], [lacquer, plaster, water]][variant % 2];
  return [
    ...[-21, 0, 21].map((a) => box(a - 1, a + 1, -1, 1, 0, 25, (_a, _b, _z, f) => wood[f === "top" ? 4 : f === "left" ? 3 : 1])),
    decal("b", 0.4, (a, z) => {
      const k = Math.floor((a + 21) / 14), u = a + 21 - k * 14, low = 6 + (k % 2) * 4;
      if (Math.abs(a) > 21 || z > 23.5) return 0;
      if (z > 22.4) return wood[4];
      if (u < 1.4 || u > 12.6 || z < low) return z > low - 3 && Math.floor(a + 60) % 5 === 0 && z < low - 1 ? water[4] : 0;
      return dyes[k % 3][Math.floor(u + z * 0.2) % 5 === 0 ? 2 : 3];
    }),
  ];
}
