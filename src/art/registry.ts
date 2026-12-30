import { bannerSolids, benchSolids, fenceSolids, flowerSprite, heartSolids, lanternSolids, paperLanternSolids, rockShades, rockSprite, rubbleSolids, stumpSolids, TORII, toriiSolids } from "./decor";
import { buffaloSolids } from "./critters";
import { jarSolids, LAPAK, lapakSolids, MUSALA, musalaSolids, PLAYGROUND, playgroundSolids, SWING_FRAMES, WARUNG, warungSolids } from "./daily";
import { R } from "./palette";
import { bookSolids, boxesSolids, cartSolids, DAM, damSolids, fireSolids, potSolids, rackSolids, ribbonSolids, ropeSolids, sacksSolids, TABLE, tableSolids, tentSolids, troughSolids, umbrellaSolids, washSolids, wreckSolids } from "./props";
import { clinicSolids, FARMHOUSE, farmhouseSolids, INN, innSolids, KURA, kuraSolids } from "./house";
import { box, render, shadowSprite, turned, type Solid, type Sprite } from "./iso";
import { koinoboriSolids, stallSolids, wellSolids } from "./rewards";
import { SHRINE, shrineSolids } from "./shrine";
import { PEAKS, peakSprite, type Peak } from "./peaks";
import { BERUGAK, berugakSolids, BRIDGE, bridgeSolids, GAPURA, gapuraSolids, CREST, crestSolids, flagSolids, HUT, hutSolids, jettySolids, JETTY_WIDE, jukungSolids, LENGGE, lenggeSolids, LIGHTHOUSE, lighthouseSolids, lilySprite, LOKA, lokaSolids, MARKET, marketSolids, MILL, MILL_FRAMES, millSolids, PIER, pierSolids, PORT, portSolids, sakaSolids, siteSolids, sixthSolids, WEIR, weirSolids } from "./works";
import { bambooShades, bambooSprite, bushShades, bushSprite, cedarShades, cedarSprite, mangroveSprite, mapleSprite, palmSprite, pineShades, pineSprite, sakuraShades, sakuraSprite, SWAY_FRAMES } from "./tree";

export type Look = { variant: number; frame: number; facing: number; lit: boolean; winter: boolean };
export type Lamp = { a: number; b: number; z: number; r: number };
/** Extent in ground units around the anchor. */
export type Footprint = { a0: number; a1: number; b0: number; b1: number };
export type Category = "Nature" | "Houses" | "Decor" | "Lights" | "Public" | "Story";
type Shades = (a: number, b: number) => boolean;
/** Everything game code knows about an object. The drawing behind a key can be swapped without touching the engine. */
type SpriteDef = {
  name: string; category: Category;
  footprint: Footprint;
  variants: number; frames: number; facings: number; lights: Lamp[];
  /** Dragging scatters copies instead of moving one. Minimum gap in units. */
  scatter?: number;
  /** A public work: designs are the building stages, and the last one is the finished building. */
  work?: true;
  /** Comes with the story and is never offered in Build. */
  gift?: true;
  /** Must be bought once with coins before it can be placed. */
  price?: number;
  /** What the island must have become before it can be placed: 1 a village, 2 a harbour town. */
  rank?: 1 | 2;
  /** Where it may stand. Land by default; "span" needs both ends on land and water between them. */
  on?: "water" | "span";
  /** What stops a walker, if not the whole footprint. Empty: walk right through. */
  solid?: Footprint[];
  /** Frames are a loop, such as a turning wheel, instead of sway positions. */
  loop?: boolean;
  /** Chimney or smoke hole, in ground units. */
  smoke?: { a: number; b: number; z: number };
  /** Drawn in two layers, so a walker can be between them. */
  layers?: { floor(look: Look): Sprite; near?(look: Look): Sprite };
  draw(look: Look): Sprite;
  shades?(variant: number, facing: number): Shades;
};

const round = (r: number): Footprint => ({ a0: -r, a1: r, b0: -r, b1: r });
const slab = (frontage: number, depth: number, front = 0): Footprint => ({ a0: -frontage / 2, a1: frontage / 2, b0: -depth / 2, b1: depth / 2 + front });

/** Object made of iso solids: facings, snow and shadow come for free. */
function built(name: string, category: Category, footprint: Footprint, tall: number, solids: (variant: number, lit: boolean, frame: number) => Solid[], extra: Partial<SpriteDef> = {}): SpriteDef {
  const reach = Math.ceil(Math.max(footprint.a1, footprint.b1, -footprint.a0, -footprint.b0)), half = Math.ceil(Math.max(reach * 2 + 14, tall > 70 ? 36 : 0));
  const face = (s: Solid[], facing: number) => (facing % 2 ? turned(s) : s);
  return {
    name, category, footprint, variants: 1, frames: 1, facings: 2, lights: [],
    draw: (o) => render(face(solids(o.variant, o.lit, o.frame), o.facing), half * 2, tall + reach + 34, half, tall + 16, o.winter),
    shades: (variant, facing) => {
      const parts = face(solids(variant, false, 0), facing);
      return (a, b) => parts.some((s) => s.shades?.(a, b));
    },
    ...extra,
  };
}
const tree = { category: "Nature" as Category, frames: SWAY_FRAMES, facings: 1, lights: [] as Lamp[] } satisfies Partial<SpriteDef>;
/** A mountain. Its foot is round, so the square that stops a walker is smaller than the drawing. */
const mountain = (name: string, looks: Peak[]): SpriteDef => ({ name, category: "Story", footprint: round(Math.round(looks[0].r * 0.75)), variants: looks.length, frames: 1, facings: 1, lights: [], draw: (o) => peakSprite(looks[o.variant], o.winter) });
/** One layer of the bridge. */
const bridge = (part: "floor" | "near") => built("", "Decor", slab(BRIDGE.long, BRIDGE.wide), 40, () => bridgeSolids(part)).draw;
const pierPart = (part: "floor" | "near") => built("", "Story", slab(PIER.long, PIER.wide), 24, () => pierSolids(part)).draw;
/** A public work: staked out, half up, finished. */
const work = (name: string, f: Footprint, tall: number, done: (lit: boolean) => Solid[], lights: Lamp[]) => built(name, "Public", f, tall, (v, lit) => (v === 2 ? done(lit) : siteSolids((f.a1 - f.a0) / 2, Math.min(-f.b0, f.b1), v, Math.min(tall, 60))), { work: true, variants: 3, lights });
const JETTY_BOX: Footprint = { a0: -JETTY_WIDE, a1: 80 + JETTY_WIDE, b0: -JETTY_WIDE, b1: 244 + JETTY_WIDE + 8 };
const drawJetty = (): Sprite => render(jettySolids(), 330, 210, 270, 24);
const crate = (a: number, b: number, h: number): Solid => box(a - 4, a + 4, b - 4, b + 4, 0, h, (p, q, z, f) => (Math.abs((f === "left" ? p - a : q - b)) > 3 || z > h - 1.2 || z < 1 ? R.wood[f === "top" ? 4 : 3] : R.wood[f === "left" ? 2 : 1]));
const log = (a: number, b: number, z: number): Solid => box(a, a + 30, b, b + 3.4, z, z + 3.6, (x, _y, _z, f) => (f === "right" ? R.wood[4] : f === "top" ? R.bark[3] : R.bark[Math.floor(x / 5) % 3 ? 2 : 1]));
const paving = (r: number): Solid => box(-r, r, -r, r, 0, 0.8, (a, b) => (Math.hypot(a, b) > r ? 0 : Math.floor(a / 6 + 50) % 2 === Math.floor(b / 6 + 50) % 2 ? R.stone[3] : R.stone[2]));
const F = SHRINE.frontage / 2, D = SHRINE.depth / 2;

const REGISTRY = {
  sakura: { ...tree, name: "Sakura", footprint: round(5), variants: 2, scatter: 34, draw: (o) => sakuraSprite(o), shades: () => sakuraShades },
  maple: { ...tree, name: "Red maple", footprint: round(5), variants: 2, scatter: 34, price: 40, draw: (o) => mapleSprite(o), shades: () => sakuraShades },
  pine: { ...tree, name: "Pine", footprint: round(5), variants: 2, scatter: 26, draw: pineSprite, shades: (v) => pineShades[v % 2] },
  cedar: { ...tree, name: "Cedar", footprint: round(5), variants: 3, scatter: 18, draw: cedarSprite, shades: (v) => cedarShades[v % 3] },
  bamboo: { ...tree, name: "Bamboo", footprint: round(6), variants: 2, scatter: 20, price: 60, draw: (o) => bambooSprite(o), shades: () => bambooShades },
  bush: { ...tree, frames: 1, name: "Bush", footprint: round(6), variants: 3, scatter: 16, draw: bushSprite, shades: () => bushShades },
  flowers: { ...tree, frames: 1, name: "Flowers", footprint: round(5), variants: 3, scatter: 14, solid: [], draw: (o) => flowerSprite(o.variant, o.winter) },
  rocks: { ...tree, frames: 1, name: "Rocks", footprint: round(7), variants: 3, scatter: 22, draw: (o) => rockSprite(o.variant, o.winter), shades: (v) => rockShades[v % 3] },
  lily: { ...tree, frames: 1, name: "Lily pads", footprint: round(8), variants: 2, scatter: 24, on: "water", solid: [], draw: (o) => lilySprite(o.variant) },
  mangrove: { ...tree, frames: 1, name: "Mangrove", footprint: round(5), variants: 3, scatter: 18, draw: (o) => mangroveSprite(o), shades: () => bushShades },
  palm: { ...tree, name: "Coconut palm", footprint: round(4), variants: 2, scatter: 24, draw: (o) => palmSprite(o), shades: () => sakuraShades },
  farmhouse: built("Farmhouse", "Houses", slab(FARMHOUSE.frontage, FARMHOUSE.depth, 1), 62, farmhouseSolids, { variants: 2, lights: [{ a: 9, b: 22, z: 12, r: 44 }], smoke: { a: -14, b: -6, z: 50 } }),
  kura: built("Storehouse", "Houses", slab(KURA.frontage, KURA.depth, 5), 60, kuraSolids, { variants: 2, lights: [{ a: 0, b: 20, z: 24, r: 22 }] }),
  watermill: built("Watermill", "Houses", { a0: -MILL.frontage / 2, a1: MILL.frontage / 2 + 2, b0: -MILL.depth / 2, b1: MILL.depth / 2 }, 66, (_v, lit, frame) => millSolids(frame, lit), { frames: MILL_FRAMES, loop: true, lights: [{ a: -4, b: 20, z: 12, r: 34 }] }),
  shrine: built("Shrine", "Houses", { a0: -F, a1: F, b0: -D, b1: D + 9 }, 88, (_v, lit) => shrineSolids(SHRINE, lit), {
    lights: [{ a: -F + 12, b: D - 3, z: 22, r: 34 }, { a: F - 12, b: D - 3, z: 22, r: 34 }, { a: 0, b: D + 6, z: 6, r: 58 }, { a: F, b: 0, z: 20, r: 30 }],
  }),
  torii: built("Torii", "Houses", slab(TORII * 2, 8), 60, toriiSolids, { solid: [{ a0: -TORII, a1: -TORII + 8, b0: -4, b1: 4 }, { a0: TORII - 8, a1: TORII, b0: -4, b1: 4 }] }),
  bridge: built("Red bridge", "Decor", slab(BRIDGE.long, BRIDGE.wide), 40, () => bridgeSolids("whole"), {
    on: "span", layers: { floor: bridge("floor"), near: bridge("near") },
    solid: [{ a0: -BRIDGE.long / 2, a1: BRIDGE.long / 2, b0: -BRIDGE.wide / 2, b1: -BRIDGE.wide / 2 + 3 }, { a0: -BRIDGE.long / 2, a1: BRIDGE.long / 2, b0: BRIDGE.wide / 2 - 3, b1: BRIDGE.wide / 2 }],
  }),
  granary: work("Shared storehouse", slab(KURA.frontage + 10, KURA.depth + 4, 5), 60, (lit) => [...kuraSolids(1, lit), ...[[20, 12, 9], [21, 3, 7], [14, 21, 6]].map(([a, b, h]) => crate(a, b, h))], [{ a: 0, b: 20, z: 24, r: 26 }]),
  /** Across the river, like a bridge, but nobody walks on it. */
  weir: built("Weir", "Public", slab(WEIR.long, WEIR.deep), 40, (v) => weirSolids(v), { on: "span", work: true, variants: 3, shades: undefined }),
  lodge: work("Workers' lodge", slab(FARMHOUSE.frontage, FARMHOUSE.depth, 1), 62, (lit) => farmhouseSolids(1, lit), [{ a: 9, b: 22, z: 12, r: 44 }]),
  publicWell: work("Village well", round(17), 48, () => [paving(17), ...wellSolids(), crate(-12, 10, 4), crate(13, -9, 5)], []),
  market: work("Market hall", slab(MARKET.F * 2, MARKET.D * 2, 3), MARKET.tall, marketSolids, [{ a: 0, b: 19, z: 18, r: 56 }, { a: -21, b: 19, z: 18, r: 30 }]),
  school: work("School", slab(FARMHOUSE.frontage + 12, FARMHOUSE.depth, 14), 62, (lit) => [...farmhouseSolids(0, lit), ...flagSolids(-31, 28)], [{ a: 9, b: 22, z: 12, r: 44 }]),
  lighthouse: work("Lighthouse", round(LIGHTHOUSE.r), LIGHTHOUSE.tall, lighthouseSolids, [{ a: 0, b: 0, z: 74, r: 110 }]),
  /** Goro's inn on the first island: staked out, half up, then as it was agreed. It comes with the story; nobody else builds one. */
  inn: built("Goro's inn", "Houses", slab(INN.frontage + 4, INN.depth + 6, 6), INN.tall, (v, lit) => (v < 2 ? [...siteSolids(INN.frontage / 2, INN.depth / 2, v, 52), ...[0, 1, 2, 3].map((k) => log(-14 + (k % 2) * 3, 27 + (k % 2) * 1.5, k > 1 ? 4 : 0))] : innSolids(v - 2, lit)), { variants: 4, gift: true, lights: [{ a: -20, b: 28, z: 18, r: 56 }, { a: 20, b: 28, z: 18, r: 56 }, { a: 0, b: 28, z: 40, r: 46 }] }),
  /** The council's clinic, if that is what it chose: a house with a white cloth and a green leaf by the door. */
  clinic: built("Clinic", "Houses", slab(FARMHOUSE.frontage, FARMHOUSE.depth, 1), 62, clinicSolids, { gift: true, lights: [{ a: 9, b: 22, z: 12, r: 44 }], smoke: { a: -14, b: -6, z: 50 } }),
  stall: built("Noodle stall", "Houses", slab(42, 24, 3), 40, (_v, lit) => stallSolids(lit), { price: 120, lights: [{ a: 20, b: 13, z: 18, r: 46 }] }),
  musala: built("Musala", "Houses", slab(MUSALA.F * 2, MUSALA.D * 2, 6), MUSALA.tall, (_v, lit) => musalaSolids(lit), { lights: [{ a: 0, b: 21, z: 18, r: 74 }, { a: -12, b: 21, z: 18, r: 50 }] }),
  warung: built("Eating house", "Houses", slab(WARUNG.F * 2, WARUNG.D * 2), 44, (_v, lit) => warungSolids(lit), { lights: [{ a: 0, b: 0, z: 16, r: 60 }], smoke: { a: -10, b: -12, z: 38 }, solid: [{ a0: -21, a1: 21, b0: -WARUNG.D, b1: 1 }, { a0: -25, a1: -3, b0: 1, b1: 9 }, { a0: 3, a1: 25, b0: 1, b1: 9 }] }),
  lapak: built("Market table", "Houses", slab(LAPAK.F * 2, LAPAK.D * 2), 44, lapakSolids, { variants: 2 }),
  playground: built("Playground", "Houses", slab(PLAYGROUND.F * 2, PLAYGROUND.D * 2), 34, (_v, _l, frame) => playgroundSolids(frame), { frames: SWING_FRAMES, solid: [{ a0: 9, a1: 19, b0: -13, b1: 12 }] }),
  beachHut: built("Beach hut", "Houses", slab(HUT.frontage, HUT.depth, 5), 34, hutSolids, { variants: 2, price: 100, lights: [{ a: 3, b: 14, z: 10, r: 30 }] }),
  umaLengge: built("Rice barn", "Houses", round(LENGGE.half), LENGGE.tall, (_v, lit) => lenggeSolids(lit), { price: 120, lights: [{ a: 0, b: 12, z: 20, r: 22 }] }),
  berugak: built("Berugak", "Houses", slab(BERUGAK.F * 2, BERUGAK.D * 2, 1), BERUGAK.tall, (_v, lit) => berugakSolids(lit), { rank: 1, lights: [{ a: 0, b: 16, z: 24, r: 44 }] }),
  gapura: built("Town gate", "Houses", slab(GAPURA.F * 2, GAPURA.D * 2 + 4), GAPURA.tall, (_v, lit) => gapuraSolids(lit), { rank: 2, solid: [{ a0: -26, a1: -12, b0: -7, b1: 7 }, { a0: 12, a1: 26, b0: -7, b1: 7 }], lights: [{ a: -19, b: 9, z: 24, r: 34 }, { a: 19, b: 9, z: 24, r: 34 }] }),
  /** One of a kind; nobody can move it. */
  dalamLoka: built("The old palace", "Story", { a0: -LOKA.F, a1: LOKA.F, b0: -LOKA.D, b1: LOKA.D + 18 }, LOKA.tall, (_v, lit) => lokaSolids(lit), { facings: 1, solid: [{ a0: -LOKA.F, a1: LOKA.F, b0: -LOKA.D, b1: LOKA.D + 9 }, { a0: -5, a1: 5, b0: LOKA.D, b1: LOKA.D + 18 }], lights: [{ a: 0, b: LOKA.D + 6, z: 20, r: 54 }] }),
  saka: built("Race post", "Story", round(4), 38, sakaSolids, { variants: 4, facings: 1, solid: [] }),
  buffalo: built("Buffalo", "Decor", slab(26, 12), 20, buffaloSolids, { variants: 2, price: 90, /** It walks about by itself; see engine/herd.ts. */ solid: [], shades: (_v, facing) => (a, b) => { const [p, q] = facing % 2 ? [b, a] : [a, b]; return Math.hypot((p - 4) / 14, (q + 1) / 6) < 1; } }),
  jukung: built("Outrigger boat", "Decor", slab(54, 32), 20, jukungSolids, { variants: 2, price: 80, on: "water", solid: [] }),
  /** The red pier of Arunika. People walk on it, and nobody can move it. */
  jetty: { name: "Red pier", category: "Story", footprint: JETTY_BOX, variants: 1, frames: 1, facings: 1, lights: [], solid: [], draw: drawJetty, layers: { floor: drawJetty } },
  /** The goods harbour. It belongs to its pier, so nobody can move it either. */
  port: built("Goods harbour", "Story", { a0: -PORT.F, a1: PORT.F + 36, b0: -PORT.D, b1: PORT.D + 2 }, PORT.tall, (_v, lit) => portSolids(lit), { solid: [{ a0: -PORT.F, a1: PORT.F, b0: -PORT.D, b1: PORT.D }, { a0: PORT.F + 7, a1: PORT.F + 17, b0: -5, b1: 5 }], lights: [{ a: PORT.F - 2, b: PORT.D + 3, z: 20, r: 60 }] }),
  pier: built("Pier", "Story", slab(PIER.long, PIER.wide), 24, () => pierSolids("whole"), { layers: { floor: pierPart("floor"), near: pierPart("near") }, solid: [] }),
  bench: built("Bench", "Decor", slab(26, 10), 12, benchSolids),
  rack: built("Drying rack", "Decor", slab(44, 12), 30, (v) => rackSolids(v), { variants: 2 }),
  fence: built("Fence", "Decor", slab(32, 3), 16, fenceSolids),
  banner: built("Banner", "Decor", slab(6, 6), 50, bannerSolids),
  well: built("Well", "Decor", round(10), 48, wellSolids, { price: 30 }),
  fox: built("Water jar", "Decor", round(7), 34, jarSolids),
  koinobori: built("Carp streamers", "Decor", round(4), 74, (_v, _l, frame) => koinoboriSolids(frame), { price: 90, frames: SWAY_FRAMES }),
  stoneLantern: built("Stone lantern", "Lights", round(6.5), 40, (_v, lit) => lanternSolids(lit), { facings: 1, lights: [{ a: 0, b: 0, z: 20, r: 40 }] }),
  /** Stands by the shrine; never offered in Build. Design 1 burns. */
  sixthBarn: built("The sixth barn", "Story", round(LENGGE.half), LENGGE.tall + 2, (v, lit) => sixthSolids(v, lit), { variants: 6, facings: 1, lights: [{ a: 9, b: 14, z: 18, r: 62 }] }),
  heartLantern: built("The old lantern", "Story", round(9), 58, (v) => heartSolids(v === 1), { variants: 2, facings: 1, lights: [{ a: 0, b: 0, z: 30, r: 76 }] }),
  // Only the scenes of the story put these on the island, and take them away again.
  dam: built("The dam", "Story", slab(DAM.long * 2, 14, 4), 44, (v) => damSolids(v), { variants: 2 }),
  sacks: built("Rice sacks", "Story", round(9), 30, (v) => sacksSolids(v), { variants: 3, facings: 1, solid: [], shades: (v) => (a, b) => Math.hypot((a - 3) / (5 + v * 5), (b - 2 - v * 2) / (4 + v * 3)) < 1 }),
  campfire: built("Fire", "Story", round(9), 30, (_v, _l, frame) => fireSolids(frame), { frames: 3, loop: true, facings: 1, solid: [], lights: [{ a: 0, b: 0, z: 10, r: 74 }] }),
  longTable: built("A long table", "Story", slab(TABLE.long * 2, 14), 34, () => tableSolids(), { solid: [] }),
  bigPot: built("The big pot", "Story", round(9), 30, (_v, _l, frame) => potSolids(frame), { frames: 3, loop: true, facings: 1, solid: [], lights: [{ a: 0, b: 6, z: 4, r: 56 }], smoke: { a: 0, b: 0, z: 20 } }),
  cart: built("Seed cart", "Story", slab(48, 18), 44, () => cartSolids(), { solid: [] }),
  trough: built("Rice trough", "Story", slab(42, 10), 40, () => troughSolids(), { solid: [] }),
  wreck: built("Driftwood", "Story", round(9), 22, (v) => wreckSolids(v), { variants: 2, solid: [] }),
  rope: built("Rope", "Story", slab(40, 6), 20, () => ropeSolids(), { solid: [] }),
  tent: built("Tent", "Story", slab(30, 26), 36, (_v, lit) => tentSolids(lit), { solid: [], lights: [{ a: 16, b: 0, z: 6, r: 26 }] }),
  wash: built("Washing line", "Story", slab(44, 4), 30, (v) => washSolids(v), { variants: 2, solid: [] }),
  ribbon: built("Ribbon", "Story", round(5), 24, () => ribbonSolids(), { facings: 1, solid: [] }),
  book: built("The old book", "Story", round(7), 22, () => bookSolids(), { solid: [] }),
  boxes: built("Boxes of books", "Story", round(12), 44, () => boxesSolids(), { solid: [] }),
  umbrella: built("Umbrella", "Story", round(8), 30, () => umbrellaSolids(), { facings: 1, solid: [], shades: undefined }),
  /** The top of the mountain. Not offered in Build, and nobody can move it. */
  crest: built("The peak", "Story", round(CREST.r), CREST.tall, crestSolids, { facings: 1, shades: undefined }),
  volcano: mountain("The mountain of Baramaya", [PEAKS.volcano]),
  crag: mountain("Crag", [PEAKS.crag, { ...PEAKS.crag, seed: 890 }, { ...PEAKS.crag, seed: 900 }]),
  // What stands in for a tree or a rock that was cut, until it is whole again. Never an object of its own.
  stump: built("Stump", "Story", round(6), 10, () => stumpSolids(), { facings: 1 }),
  sapling: { ...tree, name: "Sapling", category: "Story", footprint: round(5), frames: 1, variants: 1, draw: (o) => cedarSprite(o, true) },
  rubble: built("Rubble", "Story", round(8), 8, () => rubbleSolids(), { facings: 1 }),
  paperLantern: built("Paper lantern", "Lights", round(4), 38, (_v, lit) => paperLanternSolids(lit), { lights: [{ a: 7, b: 0, z: 20, r: 44 }] }),
} satisfies Record<string, SpriteDef>;

export type ItemId = keyof typeof REGISTRY;
export const ITEMS = Object.keys(REGISTRY) as ItemId[];
export const def = (id: ItemId): SpriteDef => REGISTRY[id];
export const footprintOf = (id: ItemId, facing: number): Footprint => {
  const f = def(id).footprint;
  return facing % 2 ? { a0: f.b0, a1: f.b1, b0: f.a0, b1: f.a1 } : f;
};
/** Parts of an object that stop a walker. Trunks and rocks are slimmer than their footprint. */
export const solidsOf = (id: ItemId, facing: number): Footprint[] => {
  const { solid, category } = def(id), f = def(id).footprint;
  const parts = solid ?? [category === "Nature" ? { a0: f.a0 * 0.6, a1: f.a1 * 0.6, b0: f.b0 * 0.6, b1: f.b1 * 0.6 } : f];
  return facing % 2 ? parts.map((p) => ({ a0: p.b0, a1: p.b1, b0: p.a0, b1: p.a1 })) : parts;
};
export const lampsOf = (id: ItemId, facing: number): Lamp[] => def(id).lights.map((l) => (facing % 2 ? { ...l, a: l.b, b: l.a } : l));
export const drawShadow = (id: ItemId, variant: number, facing: number): Sprite | null => {
  const s = def(id).shades;
  return s ? shadowSprite(s(variant, facing)) : null;
};
