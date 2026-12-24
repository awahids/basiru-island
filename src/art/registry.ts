import { bannerSolids, benchSolids, fenceSolids, flowerSprite, lanternSolids, paperLanternSolids, rockShades, rockSprite, TORII, toriiSolids } from "./decor";
import { FARMHOUSE, farmhouseSolids, KURA, kuraSolids } from "./house";
import { render, shadowSprite, turned, type Solid, type Sprite } from "./iso";
import { SHRINE, shrineSolids } from "./shrine";
import { bushShades, bushSprite, cedarShades, cedarSprite, pineShades, pineSprite, sakuraShades, sakuraSprite, SWAY_FRAMES } from "./tree";

export type Look = { variant: number; frame: number; facing: number; lit: boolean; winter: boolean };
export type Lamp = { a: number; b: number; z: number; r: number };
/** Extent in ground units around the anchor. */
export type Footprint = { a0: number; a1: number; b0: number; b1: number };
export type Category = "Nature" | "Houses" | "Decor" | "Lights";
type Shades = (a: number, b: number) => boolean;
/** Everything game code knows about an object. The drawing behind a key can be swapped without touching the engine. */
export type SpriteDef = {
  name: string; category: Category;
  footprint: Footprint;
  variants: number; frames: number; facings: number; lights: Lamp[];
  /** Dragging scatters copies instead of moving one. Minimum gap in units. */
  scatter?: number;
  draw(look: Look): Sprite;
  shades?(variant: number, facing: number): Shades;
};

const round = (r: number): Footprint => ({ a0: -r, a1: r, b0: -r, b1: r });
const slab = (frontage: number, depth: number, front = 0): Footprint => ({ a0: -frontage / 2, a1: frontage / 2, b0: -depth / 2, b1: depth / 2 + front });

/** Object made of iso solids: facings, snow and shadow come for free. */
function built(name: string, category: Category, footprint: Footprint, tall: number, solids: (variant: number, lit: boolean) => Solid[], extra: Partial<SpriteDef> = {}): SpriteDef {
  const reach = Math.ceil(Math.max(footprint.a1, footprint.b1, -footprint.a0, -footprint.b0)), half = Math.ceil(reach * 2 + 14);
  const face = (s: Solid[], facing: number) => (facing % 2 ? turned(s) : s);
  return {
    name, category, footprint, variants: 1, frames: 1, facings: 2, lights: [],
    draw: (o) => render(face(solids(o.variant, o.lit), o.facing), half * 2, tall + reach + 34, half, tall + 16, o.winter),
    shades: (variant, facing) => {
      const parts = face(solids(variant, false), facing);
      return (a, b) => parts.some((s) => s.shades?.(a, b));
    },
    ...extra,
  };
}
const tree = { category: "Nature" as Category, frames: SWAY_FRAMES, facings: 1, lights: [] as Lamp[] } satisfies Partial<SpriteDef>;
const F = SHRINE.frontage / 2, D = SHRINE.depth / 2;

export const REGISTRY = {
  sakura: { ...tree, name: "Sakura", footprint: round(5), variants: 2, scatter: 34, draw: sakuraSprite, shades: () => sakuraShades },
  pine: { ...tree, name: "Pine", footprint: round(5), variants: 2, scatter: 26, draw: pineSprite, shades: (v) => pineShades[v % 2] },
  cedar: { ...tree, name: "Cedar", footprint: round(5), variants: 3, scatter: 18, draw: cedarSprite, shades: (v) => cedarShades[v % 3] },
  bush: { ...tree, frames: 1, name: "Bush", footprint: round(6), variants: 3, scatter: 16, draw: bushSprite, shades: () => bushShades },
  flowers: { ...tree, frames: 1, name: "Flowers", footprint: round(5), variants: 3, scatter: 14, draw: (o) => flowerSprite(o.variant, o.winter) },
  rocks: { ...tree, frames: 1, name: "Rocks", footprint: round(7), variants: 3, scatter: 22, draw: (o) => rockSprite(o.variant, o.winter), shades: (v) => rockShades[v % 3] },
  farmhouse: built("Farmhouse", "Houses", slab(FARMHOUSE.frontage, FARMHOUSE.depth, 1), 62, farmhouseSolids, { variants: 2, lights: [{ a: 9, b: 22, z: 12, r: 44 }] }),
  kura: built("Storehouse", "Houses", slab(KURA.frontage, KURA.depth, 5), 60, kuraSolids, { variants: 2, lights: [{ a: 0, b: 20, z: 24, r: 22 }] }),
  shrine: built("Shrine", "Houses", { a0: -F, a1: F, b0: -D, b1: D + 9 }, 88, (_v, lit) => shrineSolids(SHRINE, lit), {
    lights: [{ a: -F + 12, b: D - 3, z: 22, r: 34 }, { a: F - 12, b: D - 3, z: 22, r: 34 }, { a: 0, b: D + 6, z: 6, r: 58 }, { a: F, b: 0, z: 20, r: 30 }],
  }),
  torii: built("Torii", "Houses", slab(TORII * 2, 8), 60, toriiSolids),
  bench: built("Bench", "Decor", slab(26, 10), 12, benchSolids),
  fence: built("Fence", "Decor", slab(32, 3), 16, fenceSolids),
  banner: built("Banner", "Decor", slab(6, 6), 50, bannerSolids),
  stoneLantern: built("Stone lantern", "Lights", round(6.5), 40, (_v, lit) => lanternSolids(lit), { facings: 1, lights: [{ a: 0, b: 0, z: 20, r: 40 }] }),
  paperLantern: built("Paper lantern", "Lights", round(4), 38, (_v, lit) => paperLanternSolids(lit), { lights: [{ a: 7, b: 0, z: 20, r: 44 }] }),
} satisfies Record<string, SpriteDef>;

export type ItemId = keyof typeof REGISTRY;
export const ITEMS = Object.keys(REGISTRY) as ItemId[];
export const def = (id: ItemId): SpriteDef => REGISTRY[id];
export const footprintOf = (id: ItemId, facing: number): Footprint => {
  const f = def(id).footprint;
  return facing % 2 ? { a0: f.b0, a1: f.b1, b0: f.a0, b1: f.a1 } : f;
};
export const lampsOf = (id: ItemId, facing: number): Lamp[] => def(id).lights.map((l) => (facing % 2 ? { ...l, a: l.b, b: l.a } : l));
export const drawShadow = (id: ItemId, variant: number, facing: number): Sprite | null => {
  const s = def(id).shades;
  return s ? shadowSprite(s(variant, facing)) : null;
};
