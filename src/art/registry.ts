import { flowerSprite, lanternSolids, lanternSprite, rockShades, rockSprite } from "./decor";
import { shadowSprite, type Sprite } from "./iso";
import { SHRINE, shrineSolids, shrineSprite } from "./shrine";
import { bushShades, bushSprite, cedarShades, cedarSprite, pineShades, pineSprite, sakuraShades, sakuraSprite, SWAY_FRAMES } from "./tree";

export type Look = { variant: number; frame: number; lit: boolean; winter: boolean };
export type Lamp = { a: number; b: number; z: number; r: number };
/** Everything game code knows about an object. The drawing behind a key can be swapped without touching the engine. */
export type SpriteDef = {
  name: string;
  /** Footprint in ground units around the anchor. */
  footprint: { a0: number; a1: number; b0: number; b1: number };
  variants: number; frames: number; lights: Lamp[];
  draw(look: Look): Sprite;
  shades?(variant: number): (a: number, b: number) => boolean;
};

const round = (r: number) => ({ a0: -r, a1: r, b0: -r, b1: r });
const F = SHRINE.frontage / 2, D = SHRINE.depth / 2;
const shrineParts = shrineSolids(SHRINE, false), lanternParts = lanternSolids(false);

export const REGISTRY = {
  shrine: {
    name: "Shrine", footprint: { a0: -F, a1: F, b0: -D, b1: D + 9 }, variants: 1, frames: 1,
    lights: [{ a: -F + 12, b: D - 3, z: 22, r: 34 }, { a: F - 12, b: D - 3, z: 22, r: 34 }, { a: 0, b: D + 6, z: 6, r: 58 }, { a: F, b: 0, z: 20, r: 30 }],
    draw: (o) => shrineSprite(SHRINE, o.lit, o.winter),
    shades: () => (a, b) => shrineParts.some((s) => s.shades?.(a, b)),
  },
  sakura: { name: "Sakura", footprint: round(5), variants: 2, frames: SWAY_FRAMES, lights: [], draw: sakuraSprite, shades: () => sakuraShades },
  pine: { name: "Pine", footprint: round(5), variants: 2, frames: SWAY_FRAMES, lights: [], draw: pineSprite, shades: (v) => pineShades[v % 2] },
  cedar: { name: "Cedar", footprint: round(5), variants: 3, frames: SWAY_FRAMES, lights: [], draw: cedarSprite, shades: (v) => cedarShades[v % 3] },
  bush: { name: "Bush", footprint: round(7), variants: 3, frames: 1, lights: [], draw: bushSprite, shades: () => bushShades },
  rocks: { name: "Rocks", footprint: round(8), variants: 3, frames: 1, lights: [], draw: (o) => rockSprite(o.variant, o.winter), shades: (v) => rockShades[v % 3] },
  flowers: { name: "Flower patch", footprint: round(6), variants: 3, frames: 1, lights: [], draw: (o) => flowerSprite(o.variant, o.winter) },
  stoneLantern: {
    name: "Stone lantern", footprint: round(6.5), variants: 1, frames: 1, lights: [{ a: 0, b: 0, z: 20, r: 40 }],
    draw: (o) => lanternSprite(o.lit, o.winter), shades: () => (a, b) => lanternParts.some((s) => s.shades?.(a, b)),
  },
} satisfies Record<string, SpriteDef>;

export type ItemId = keyof typeof REGISTRY;
export const def = (id: ItemId): SpriteDef => REGISTRY[id];
export const drawShadow = (id: ItemId, variant: number): Sprite | null => {
  const s = def(id).shades;
  return s ? shadowSprite(s(variant)) : null;
};
