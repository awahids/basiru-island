import { Bitmap, selOut } from "./bitmap";
import { box, render, SUN, type Solid, type Sprite } from "./iso";
import { hash } from "./noise";
import { R } from "./palette";

const mod = (v: number, m: number) => ((v % m) + m) % m;

/** Egg shape: radius r on the ground plane, rz upward. Tone follows the surface toward the sun. */
export function egg(ca: number, cb: number, cz: number, r: number, rz: number, ramp: number[], bias = 0): Solid {
  const n = Math.hypot(SUN.a, SUN.b, 1), la = -SUN.a / n, lb = -SUN.b / n, lz = 1 / n;
  return {
    hit(A, B) {
      const p = A - ca, q = B - cb, k = 1 / (r * r), m = 1 / (rz * rz);
      const a = 2 * k + m, b = 2 * k * (p + q) - 2 * m * cz, c = k * (p * p + q * q) + m * cz * cz - 1, d = b * b - 4 * a * c;
      return d < 0 ? null : { z: (-b + Math.sqrt(d)) / (2 * a), face: "left" };
    },
    paint(a, b, z) {
      const x = (a - ca) / r, y = (b - cb) / r, w = (z - cz) / rz, light = x * la + y * lb + w * lz;
      const tone = 2 + bias + (light > 0.62 ? 1 : light < -0.05 ? -1 : 0);
      return ramp[Math.max(0, Math.min(ramp.length - 1, tone))];
    },
  };
}
/** Wide straw hat: a shallow cone. */
function hat(ca: number, cb: number, z0: number, r: number, tall: number): Solid {
  return {
    hit(A, B) {
      for (let z = z0 + tall; z > z0 - 1; z -= 0.25) {
        const d = Math.hypot(A + z - ca, B + z - cb);
        if (d < r * (1 - (z - z0) / (tall + 0.6)) && d < r) return { z, face: "top" };
      }
      return null;
    },
    paint(a, b, z) {
      const x = (a - ca) / r, y = (b - cb) / r, d = Math.hypot(x, y);
      if (z < z0 + 0.3) return R.wood[1];
      const light = -x * 0.72 + y * 0.2;
      return R.wood[d < 0.25 ? 4 : light > 0.05 ? 4 : light > -0.45 ? 3 : 2];
    },
  };
}

/** Eight ways to face: direction k points k * 45 degrees from +a toward +b on the ground. */
export const DIRECTIONS = 8;
export const WALK_FRAMES = 4;
/** Frame 0 stands; 1..4 are the walk. */
type Outfit = { coat: number[]; legs: number[]; scarf: number[] | null; hat: boolean; hair: number[]; /** A headscarf instead of hair. */ veil?: number[]; /** A flat cap. */ cap?: number[]; /** Gold on the head, for a wedding. */ crown?: true };
/** 0 is the player; the others are the people of the village. */
export const OUTFITS: Outfit[] = [
  { coat: R.roof, legs: R.stone, scarf: R.lacquer, hat: true, hair: R.bark },
  { coat: R.conifer, legs: R.wood, scarf: R.paper, hat: false, hair: R.bark },
  { coat: R.stone, legs: R.roof, scarf: null, hat: true, hair: R.plaster },
  { coat: R.maple, legs: R.bark, scarf: R.plaster, hat: true, hair: R.bark },
  { coat: R.plaster, legs: R.lacquer, scarf: null, hat: false, hair: [R.roof[0], R.roof[0], R.roof[1], R.roof[1]] },
  { coat: R.roof, legs: R.bark, scarf: R.plaster, hat: false, hair: R.bark },
  { coat: R.lacquer, legs: R.bark, scarf: R.plaster, hat: false, hair: [R.roof[0], R.roof[0], R.roof[1], R.roof[1]] },
  { coat: R.wood, legs: R.stone, scarf: R.lacquer, hat: true, hair: R.plaster },
  { coat: R.water, legs: R.roof, scarf: R.paper, hat: true, hair: R.bark },
  { coat: R.bark, legs: R.stone, scarf: null, hat: false, hair: R.plaster },
  { coat: [R.roof[1], R.roof[2], R.sakura[0], R.roof[4]], legs: R.roof, scarf: R.lacquer, hat: false, hair: R.plaster },
  { coat: R.conifer, legs: R.wood, scarf: R.maple, hat: false, hair: R.bark },
  { coat: R.lacquer, legs: R.paper, scarf: null, hat: true, hair: R.bark },
  { coat: R.paper, legs: R.roof, scarf: null, hat: false, hair: R.plaster },
  { coat: R.lacquer, legs: R.paper, scarf: R.paper, hat: false, hair: R.bark },
  { coat: R.sakura, legs: R.maple, scarf: null, hat: false, hair: R.bark, veil: R.maple },
  // 16 on: hired hands, in the order of their jobs.
  { coat: R.water, legs: R.sand, scarf: R.plaster, hat: true, hair: R.bark },
  { coat: R.sand, legs: R.earth, scarf: R.conifer, hat: true, hair: R.bark },
  { coat: R.maple, legs: R.conifer, scarf: null, hat: false, hair: R.bark },
  { coat: R.stone, legs: R.earth, scarf: R.paper, hat: false, hair: R.plaster },
  { coat: R.conifer, legs: R.sand, scarf: R.sakura, hat: true, hair: R.bark },
  { coat: R.paper, legs: R.roof, scarf: R.lacquer, hat: false, hair: R.bark },
  // 22 on: people who came later.
  { coat: R.maple, legs: R.lacquer, scarf: null, hat: false, hair: R.bark, veil: R.sakura },
  { coat: R.plaster, legs: R.roof, scarf: R.water, hat: false, hair: R.plaster },
  // 24 the hunter; 25 on: children.
  { coat: R.foliage, legs: R.bark, scarf: R.sand, hat: true, hair: R.bark },
  { coat: R.water, legs: R.stone, scarf: null, hat: false, hair: R.bark },
  { coat: R.lacquer, legs: R.plaster, scarf: null, hat: false, hair: R.bark, veil: R.plaster },
  { coat: R.foliage, legs: R.earth, scarf: null, hat: false, hair: R.bark },
  { coat: R.sakura, legs: R.maple, scarf: null, hat: false, hair: R.bark, veil: R.sakura },
  // 29 the keeper of the musala, 30 the teacher, 31 Samsu.
  { coat: R.plaster, legs: R.conifer, scarf: null, hat: false, hair: R.plaster, cap: R.roof },
  { coat: R.sand, legs: R.roof, scarf: null, hat: false, hair: R.bark, veil: R.water },
  { coat: R.maple, legs: R.roof, scarf: null, hat: false, hair: R.bark },
  // 32 on: only in scenes. Haru's grandmother, Riku, and two who have no name.
  { coat: [R.roof[1], R.sakura[0], R.sakura[1], R.sakura[2]], legs: R.stone, scarf: R.plaster, hat: false, hair: R.plaster },
  { coat: R.wood, legs: R.conifer, scarf: R.maple, hat: false, hair: R.bark },
  { coat: R.sand, legs: R.earth, scarf: null, hat: false, hair: R.bark, veil: R.conifer },
  { coat: R.stone, legs: R.bark, scarf: R.sand, hat: false, hair: R.bark },
  // 36 the sailors, in striped blue and white with a red cap.
  { coat: R.plaster, legs: R.water, scarf: R.water, hat: false, hair: R.bark, cap: R.lacquer },
  // 37 the bride and 38 the groom, in red and gold.
  { coat: R.paper, legs: R.lacquer, scarf: null, hat: false, hair: R.bark, veil: R.lacquer, crown: true },
  { coat: R.paper, legs: R.lacquer, scarf: R.lacquer, hat: false, hair: R.bark, cap: R.lacquer, crown: true },
];
export const SAILOR = 36, HUNTER = 24, KID = 25, KIDS = 4, SAMSU = 31;
const globe = egg;
export function villagerSprite(dir: number, frame: number, who = 0): Sprite {
  const o = OUTFITS[who], pick = (r: number[]) => [0, 1, 2, 3, 4].map((i) => r[Math.min(r.length - 1, i)]), coat = pick(o.coat), hair = pick(o.hair);
  const t = (dir / DIRECTIONS) * Math.PI * 2, fa = Math.cos(t), fb = Math.sin(t), sa = -fb, sb = fa;
  const swing = [0, 1, 0, -1, 0][frame] * 2.1, bob = frame === 2 || frame === 4 ? 0.8 : 0;
  const { wood, bark, sand } = R, skin = [wood[1], bark[3], sand[1], sand[2], sand[3]];
  const at = (f: number, s: number) => [fa * f + sa * s, fb * f + sb * s] as const;
  const [l0, l1] = at(swing, 1.5), [r0, r1] = at(-swing, -1.5), [al, bl] = at(-swing * 0.9 + 0.3, 3), [ar, br] = at(swing * 0.9 + 0.3, -3);
  // Children are drawn smaller, with a head that is large for them.
  const small = (who >= KID && who < KID + KIDS) || who === SAMSU ? 0.7 : 1, egg: typeof globe = (a, b, z, r, rz, ramp, bias) => { const head = z > 12.5 ? small + (1 - small) * 0.45 : small; return globe(a * small, b * small, z * small + (z > 12.5 ? (1 - small) * 1.4 : 0), r * head, rz * head, ramp, bias); };
  const solids: Solid[] = [
    egg(l0, l1, 2, 1.5, 2.4, pick(o.legs), -1), egg(r0, r1, 2, 1.5, 2.4, pick(o.legs), -1),
    egg(0, 0, 7.6 + bob, 2.9, 4.4, coat),
    egg(al, bl, 7.6 + bob, 1.2, 2.6, coat), egg(ar, br, 7.6 + bob, 1.2, 2.6, coat),
    egg(al, bl, 5.2 + bob, 0.9, 1, skin), egg(ar, br, 5.2 + bob, 0.9, 1, skin),
    ...(o.scarf ? [egg(...at(0.2, 0), 10.8 + bob, 2.9, 1.2, pick(o.scarf))] : []),
    egg(...at(0.4, 0), 14 + bob, 3, 3, skin),
    ...(o.veil ? [egg(...at(-0.9, 0), 14.9 + bob, 3.4, 3.3, pick(o.veil)), egg(...at(-0.5, 0), 11.2 + bob, 3.3, 2.2, pick(o.veil))] : [egg(...at(-0.8, 0), 14.6 + bob, 3, 3, hair, -1)]),
    ...(o.veil ? [] : o.cap ? [box(-2.7, 2.7, -2.7, 2.7, 16 + bob, 19.2 + bob, (_a, _b, _z, f) => pick(o.cap!)[f === "top" ? 3 : f === "left" ? 2 : 1])] : o.hat ? [hat(-fa * 0.4, -fb * 0.4, 16.2 + bob, 4.9, 3.4)] : [egg(...at(-0.5, 0), 16 + bob, 3.1, 2, hair, -1), egg(...at(-2.6, 0), 17.4 + bob, 1.4, 1.5, hair, -1)]),
  ];
  if (o.crown) for (const [f, s] of [[0.6, 0], [0, 1.7], [0, -1.7]]) solids.push(egg(...at(f, s), 19.6 + bob - Math.abs(s) * 0.5, 0.9, 2, pick(R.paper), -1));
  // Eyes sit low under the brim so they show in this steep view.
  for (const s of [1.25, -1.25]) { const [x, y] = at(3.1, s); solids.push(egg(x, y, 13.3 + bob, 0.62, 0.9, [bark[0], bark[0], bark[0], bark[0], bark[0]])); }
  const s = render(solids, 26, 36, 13, 29);
  return { ...s, bmp: selOut(s.bmp, 0, -1) };
}
export const villagerShades = (a: number, b: number): boolean => {
  const x = a - b, y = (a + b) / 2;
  return ((x - 6) / 10) ** 2 + ((y - 1.5) / 3.4) ** 2 < 1;
};

/** Seen from above: a body along `dir` on screen, with a beating tail. */
export const KOI_FRAMES = 3;
export function koiSprite(dir: number, frame: number, kind: number): Sprite {
  const bmp = new Bitmap(17, 13), t = (dir / DIRECTIONS) * Math.PI * 2, dx = Math.cos(t), dy = Math.sin(t) * 0.62, n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
  const long = 5.2 * (0.72 + 0.28 * Math.abs(ux)), wag = frame - 1;
  for (let y = 0; y < 13; y++) for (let x = 0; x < 17; x++) {
    const X = x - 8, Y = y - 6, f = X * ux + Y * uy, s = -X * uy + Y * ux, body = (f / long) ** 2 + (s / 1.75) ** 2;
    const back = -f - long * 0.75, tail = back > 0 && back < 3.2 && Math.abs(s - wag * back * 0.55) < 0.5 + back * 0.42;
    if (body > 1 && !tail) continue;
    const patch = kind === 0 ? f > 2.4 || (f < 0.6 && f > -3 && s < 0.9) : kind === 1 ? f < 2 && f > -1.6 : true;
    const lit = Y < 0 || (Y === 0 && X < 0);
    bmp.set(x, y, tail ? R.plaster[2] : patch ? (kind === 2 ? R.maple[lit ? 4 : 3] : R.lacquer[lit ? 3 : 2]) : R.plaster[lit ? 4 : 3]);
  }
  return { bmp, ax: 8, ay: 6 };
}

const art = (rows: string[], key: Record<string, number>, ax: number, ay: number, flip = false): Sprite => {
  const w = Math.max(...rows.map((r) => r.length)), bmp = new Bitmap(w, rows.length);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (key[c]) bmp.set(flip ? w - 1 - x : x, y, key[c]); }));
  return { bmp, ax: flip ? w - 1 - ax : ax, ay };
};
/** Frames 0..3 flap, 4 sits, 5 pecks. Drawn flying right. */
export const BIRD_FRAMES = 6;
export function birdSprite(frame: number, kind: number, flip: boolean): Sprite {
  const { stone, plaster, maple, roof, earth } = R;
  const k = kind ? { d: earth[1], m: earth[2], l: earth[4], w: plaster[3], b: maple[3], e: R.bark[0] } : { d: roof[1], m: plaster[2], l: plaster[4], w: plaster[4], b: maple[3], e: stone[0] };
  const rows = [
    ["   dl      ", "   mll     ", "    mll  w ", " d  mmlllew", " dmmmllllwb", "   mmmmm   ", "           ", "           "],
    ["           ", "           ", "  mlll   w ", " d mmmlllew", " dmmmllllwb", "   mmmmm   ", "           ", "           "],
    ["           ", "           ", "         w ", " d  llllllew".slice(0, 11), " dmmmllllwb", "   mmmmm   ", "    mml    ", "    dm     "],
    ["           ", "           ", "         w ", " d mllllllew".slice(0, 11), " dmmmllllwb", "  dmmmmm   ", "           ", "           "],
    ["           ", "      ww   ", "      wew  ", "    lllwbb ", "  mmlllw   ", " dmmmmll   ", "d   mmm    ", "     b     "],
    ["           ", "           ", "   mll     ", "  mmlllww  ", " dmmmllwew ", "d   mmm bb ", "     b     ", "           "],
  ][frame];
  return art(rows, k, 5, 6, flip);
}
export function butterflySprite(frame: number, kind: number): Sprite {
  const c = [R.paper[1], R.plaster[4], R.maple[3], R.sakura[3]][kind % 4], d = [R.maple[3], R.plaster[2], R.maple[2], R.sakura[2]][kind % 4];
  return art([["w w", "wbw", "d d"], ["ww ", " b ", "dd "], [" w ", " b ", " d "]][frame], { w: c, d, b: R.bark[0] }, 1, 1);
}
/** Glows at night: drawn with the "own light" flag. */
export function fireflySprite(frame: number): Sprite {
  return art([[" . ", ".o.", " . "], ["   ", " o ", "   "], ["   ", " . ", "   "]][frame], { o: R.paper[2], ".": R.grass[4] }, 1, 1);
}
export function smokeSprite(frame: number): Sprite {
  const bmp = new Bitmap(11, 11), r = [2, 3, 4, 4.4][frame];
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
    const d = Math.hypot(x - 5, (y - 5) * 1.15);
    if (d < r && (frame < 2 ? !(frame === 1 && d > 2 && (x + y) & 1) : (x + y) & 1 && !(frame === 3 && (x & 1 ? y & 2 : 0)))) bmp.set(x, y, R.plaster[x + y < 9 ? 4 : 2]);
  }
  return { bmp, ax: 5, ay: 5 };
}
/** 0, 1 rain streaks; 2, 3 snowflakes; 4 crumbs. */
export function dropSprite(kind: number): Sprite {
  const { water, snow, wood, plaster } = R;
  return [
    art(["   a", "   a", "  a ", "  a ", " b  ", " b  ", "b   "], { a: water[5], b: water[4] }, 0, 6),
    art(["  a", "  a", " b ", " b ", "b  "], { a: water[4], b: water[3] }, 0, 4),
    art(["aa", "ab"], { a: snow[4], b: snow[3] }, 1, 1),
    art(["a"], { a: snow[4] }, 0, 0),
    art(["a b", " a "], { a: wood[4], b: wood[3] }, 1, 1),
    art(["ab", "a "], { a: plaster[3], b: plaster[2] }, 1, 1),
    art(["a"], { a: plaster[2] }, 0, 0),
  ][kind];
}
/** 0..2 rain splash, 3..6 widening ring on water. */
export const RIPPLE_FRAMES = 7;
export function rippleSprite(frame: number): Sprite {
  const { water } = R;
  if (frame < 3) return art([["  a  ", " aba "], ["a   a", " b b "], ["     ", "b   b"]][frame], { a: water[5], b: water[4] }, 2, 1);
  const r = 2 + (frame - 3) * 2.4, w = Math.ceil(r) * 2 + 3, h = Math.ceil(r) + 3, bmp = new Bitmap(w, h), cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - cx, (y - cy) * 2);
    if (Math.abs(d - r) < 0.75 && !(frame > 4 && (x >> 1) + y & 1)) bmp.set(x, y, water[y < cy ? 5 : 4]);
  }
  return { bmp, ax: Math.floor(cx), ay: Math.floor(cy) };
}
/** Where the villager is heading. */
export function targetSprite(frame: number): Sprite {
  const r = [7, 5.5][frame], bmp = new Bitmap(19, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 19; x++) {
    const d = Math.hypot(x - 9, (y - 5) * 2);
    if (Math.abs(d - r) < 0.8 && Math.abs(Math.atan2((y - 5) * 2, x - 9) % (Math.PI / 2)) > 0.32) bmp.set(x, y, R.plaster[4]);
  }
  return { bmp, ax: 9, ay: 5 };
}

/** Lightning: a jagged main channel with a few dead ends. The anchor is where it strikes. */
export function boltSprite(variant: number): Sprite {
  const h = 230, w = 110, bmp = new Bitmap(w, h), { plaster, paper } = R;
  const run = (x: number, y: number, end: number, drift: number, thick: number, seed: number) => {
    let lean = 0;
    for (let k = 0; y < end; k++, y++) {
      if (k % 7 === 0) lean = (hash(k, seed, 640 + variant) - 0.5) * 2.6 + drift;
      x += lean;
      for (let q = -thick; q <= thick; q++) bmp.set(Math.round(x) + q, y, Math.abs(q) < thick || !thick ? plaster[4] : paper[2]);
      if (thick && k > 24 && hash(k, seed + 1, 640 + variant) > 0.965) run(x, y, Math.min(h - 26, y + 26 + hash(k, 3, 641) * 44), hash(k, 4, 642) < 0.5 ? -0.9 : 0.9, 0, seed + k);
    }
    return x;
  };
  const foot = Math.max(6, Math.min(w - 6, Math.round(run(w / 2, 1, h - 2, 0, 1, 1))));
  return { bmp, ax: foot, ay: h - 3 };
}

/** A water buffalo around (0, cb), facing `turn` (radians from +a). Design 1 is a pale one; 2 and 3 are the same two with ribbons. */
function buffaloParts(cb: number, turn: number, variant: number, stride: number, eat = false): Solid[] {
  const hide = variant % 2 ? [R.plaster[0], R.plaster[1], R.plaster[2], R.plaster[3], R.plaster[3]] : [R.roof[0], R.stone[0], R.stone[1], R.stone[1], R.stone[2]], horn = [R.wood[2], R.wood[3], R.sand[2], R.sand[3], R.sand[3]];
  const e = (a: number, b: number, z: number, r: number, rz: number, ramp = hide, bias = 0) => egg(a * c - b * s, cb + a * s + b * c, z, r, rz, ramp, bias), c = Math.cos(turn), s = Math.sin(turn), low = eat ? 7.6 : 0, up = Math.abs(stride) * 1.2;
  const leg = (a: number, b: number, s: number) => e(a + stride * s * 3.4, b, 3 + (stride * s > 0 ? 1 : 0), 1.7, 3.8, hide, -1);
  return [
    leg(-6, -2.8, 1), leg(-6, 2.8, -1), leg(6, -2.8, -1), leg(6, 2.8, 1),
    e(-5.5, 0, 9.5 + up, 5.4, 5.2), e(0, 0, 9.8 + up, 5.6, 5.4), e(5.5, 0, 10 + up, 5, 5.2),
    ...(eat ? [e(9.4, 0, 8, 3, 3.2)] : []), e(11.5, 0, 11.5 + up - low, 3.3, 3.2), e(14.2, 0, 9.8 + up - low, 2.2, 2, hide, -1),
    ...[-1, 1].flatMap((k) => [e(11, k * 3, 14.2 + up - low, 1.2, 1.2, horn), e(9.4, k * 4.6, 15.2 + up - low, 1.1, 1.1, horn), e(7.4, k * 5.2, 16.4 + up - low, 0.9, 1, horn)]),
    e(-11.2, 0, 8 + up, 0.9, 3.4, hide, -1),
    ...(variant > 1 ? [e(8.6, 0, 12.6 + up - low, 1.5, 4.4, R.lacquer, 1), ...[-1, 1].flatMap((k) => [e(9.4, k * 4.6, 17 + up - low, 1.5, 1.5, R.lacquer, 1), e(8.4, k * 5.6, 12.6 + up - low, 0.9, 3, R.lacquer)])] : []),
  ];
}
export const buffaloSolids = (variant: number): Solid[] => buffaloParts(0, 0, variant, 0);
/** One that walks about: frame 0 stands, 1..4 walk or run, 5 grazes. */
export function buffaloSprite(dir: number, frame: number, variant: number): Sprite {
  const out = render(buffaloParts(0, (dir / DIRECTIONS) * Math.PI * 2, variant, [0, 1, 0, -1, 0, 0][frame], frame === 5), 64, 52, 32, 38);
  return { ...out, bmp: selOut(out.bmp, 0, -1) };
}
/** Racing pair under one yoke, with the sledge the rider stands on. `way` as above; frame 0 stands, 1..4 run. */
export function teamSprite(way: number, frame: number): Sprite {
  const s = [0, 1, 0, -1, 0][frame] || (frame ? 0.3 : 0), bar = (a0: number, a1: number, b0: number, b1: number, z0: number, z1: number, c: number) => box(Math.min(a0 * way, a1 * way), Math.max(a0 * way, a1 * way), b0, b1, z0, z1, (_a, _b, _z, f) => R.wood[f === "top" ? c : c - 2]);
  const out = render([...buffaloParts(-8, way < 0 ? Math.PI : 0, 0, s), ...buffaloParts(8, way < 0 ? Math.PI : 0, 1, -s), bar(6, 8, -12, 12, 15, 17, 4), bar(-20, 6, -1, 1, 8, 9.5, 3), bar(-22, -14, -5, 5, 2, 3.6, 4)], 92, 64, 46, 42);
  return { ...out, bmp: selOut(out.bmp, 0, -1) };
}
