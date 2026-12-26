// The only file that holds colors. Generators work in palette indices; index 0 is transparent.
// Ramps run dark to light, shadows lean blue/purple and highlights lean yellow. Ramps share colors on purpose.
const RAMP_HEX = {
  grass: ["#1e4048", "#2b5b48", "#457a42", "#629440", "#8db14f"],
  foliage: ["#172639", "#1e4048", "#336347", "#5c8c42", "#8db14f"],
  conifer: ["#172639", "#1c3a46", "#275048", "#3f6e42", "#77964a"],
  sakura: ["#8c4272", "#c2608f", "#e286a8", "#f3aebe", "#fcdad6"],
  maple: ["#5a2434", "#a3342e", "#d0632f", "#ea954a", "#f7c878"],
  bark: ["#331f32", "#57293a", "#7c3f3c", "#a2604a"],
  wood: ["#432638", "#6e3b3a", "#9a5a40", "#c58a55", "#e6bd85"],
  earth: ["#432638", "#6e3b3a", "#9c5743", "#bd7f57", "#d8a678"],
  plaster: ["#6f5c7c", "#b0969f", "#dfc5b4", "#f4e3c9", "#fff5e0"],
  slab: ["#6f5c7c", "#b0969f", "#c9afa6", "#dfc5b4", "#f4e3c9"],
  roof: ["#292645", "#3b3a5e", "#51527a", "#6f7398", "#a2a9c0"],
  stone: ["#363650", "#58576f", "#85838f", "#b0aca6", "#d9d2bd"],
  sand: ["#a2604a", "#d2a273", "#eccb95", "#f8e3b2"],
  water: ["#1a4664", "#266f82", "#368c93", "#58b0a3", "#8fd0c0", "#cdeedd"],
  lacquer: ["#5a2434", "#8d2a30", "#c43a30", "#ea6c48"],
  paper: ["#ea954a", "#f7c878", "#ffe9a6", "#fff5e0"],
  /** Flooded field: water dark, water light, seedling dark, seedling light. */
  paddy: ["#35606c", "#4b7a80", "#2f5648", "#6f9a5c"],
  // Season swaps for grass.
  summer: ["#1c3a46", "#254c42", "#386539", "#527a39", "#77964a"],
  dry: ["#373a3c", "#52543a", "#706f3a", "#958842", "#bfa958"],
  snow: ["#4d4c66", "#777a92", "#a4a9b9", "#ccd0d8", "#f0eff0"],
} as const;

type RampName = keyof typeof RAMP_HEX;

const hexes: string[] = ["transparent", ...new Set(Object.values(RAMP_HEX).flat())];
export const PALETTE_SIZE = hexes.length;

/** RGB triples, one per palette index. */
export const PALETTE = new Uint8Array(PALETTE_SIZE * 3);
hexes.forEach((h, i) => {
  if (i === 0) return;
  const n = parseInt(h.slice(1), 16);
  PALETTE.set([n >> 16, (n >> 8) & 255, n & 255], i * 3);
});

export const R = Object.fromEntries(
  Object.entries(RAMP_HEX).map(([k, v]) => [k, v.map((h) => hexes.indexOf(h))]),
) as Record<RampName, number[]>;

/** Leaves that share no color with grass, so they stay green in every season. */
export const EVERGREEN = [R.foliage[0], R.conifer[1], R.foliage[2], R.foliage[3], R.conifer[4]];

// One step down or up a color's own ramp. Shared colors follow the first ramp that lists them.
const DARK = new Uint8Array(PALETTE_SIZE).map((_, i) => i);
const LIGHT = DARK.slice();
for (const ramp of Object.values(R).reverse())
  ramp.forEach((c, i) => {
    DARK[c] = ramp[Math.max(0, i - 1)];
    LIGHT[c] = ramp[Math.min(ramp.length - 1, i + 1)];
  });
DARK[R.sand[0]] = R.earth[1];
DARK[R.grass[0]] = R.foliage[0];
// The next darker leaf green would turn to snow in winter; this one looks the same and does not.
DARK[R.foliage[2]] = R.conifer[1];
DARK[R.slab[0]] = R.stone[0];

/** Move `n` steps along the ramp: negative is darker. */
export function step(c: number, n: number): number {
  for (; n < 0; n++) c = DARK[c];
  for (; n > 0; n--) c = LIGHT[c];
  return c;
}

/** Season = ramp swap. Shapes never change, only which ramp a material reads from. */
export type Season = "spring" | "summer" | "autumn" | "winter";
export type RampMap = Uint8Array;
const swap = (...pairs: [number[], number[]][]): RampMap => {
  const m = new Uint8Array(PALETTE_SIZE).map((_, i) => i);
  for (const [from, to] of pairs) from.forEach((c, i) => (m[c] = to[Math.min(i, to.length - 1)]));
  return m;
};
export const SEASON_MAPS: Record<Season, RampMap> = {
  spring: swap(),
  summer: swap([R.grass, R.summer], [R.sakura, R.foliage], [R.paddy, [R.grass[1], R.foliage[2], R.grass[2], R.grass[4]]]),
  autumn: swap([R.grass, R.dry], [R.sakura, R.maple], [R.paddy, [R.wood[3], R.dry[4], R.wood[2], R.maple[4]]]),
  winter: swap([R.grass, R.snow], [R.paddy, [R.snow[1], R.snow[2], R.bark[2], R.snow[3]]]),
};
/** A summer without rain: straw where there was grass, and cracked earth where the rice stood in water. */
export const DROUGHT_MAP: RampMap = swap([R.grass, R.dry], [R.sakura, R.foliage], [R.paddy, [R.earth[2], R.earth[3], R.earth[1], R.dry[3]]]);
/** Under fresh ash everything that grows, and the sand, is grey. */
export const ASH_MAP: RampMap = swap([R.conifer, R.roof], [R.foliage, R.stone], [R.grass, R.stone], [R.dry, R.stone], [R.sakura, R.stone], [R.paddy, [R.stone[1], R.stone[2], R.stone[0], R.stone[2]]], [R.sand, R.stone.slice(1)], [R.maple, R.stone], [R.summer, R.stone], [R.earth, R.stone]);
/** For people in the ash: each color becomes the nearest one that ash leaves alone. Otherwise half of their clothes would look like the ground. */
export const IN_ASH = new Uint8Array(PALETTE_SIZE).map((_, c) => {
  const far = (i: number) => [0, 1, 2].reduce((n, k) => n + (PALETTE[i * 3 + k] - PALETTE[c * 3 + k]) ** 2, 0);
  let best = c && ASH_MAP[c] !== c ? 0 : c;
  if (c && !best) for (let i = 1; i < PALETTE_SIZE; i++) if (ASH_MAP[i] === i && (!best || far(i) < far(best))) best = i;
  return best;
});
