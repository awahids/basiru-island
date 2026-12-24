// npm run check: the rules that would silently break the look or lose somebody's island.
import assert from "node:assert/strict";
import type { Bitmap } from "../src/art/bitmap";
import { TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../src/art/grass";
import { PALETTE_SIZE, R, step } from "../src/art/palette";
import { def, drawShadow, ITEMS } from "../src/art/registry";
import { CHUNK, distance, Terrain, type ChunkBake } from "../src/art/terrain";
import { difference, load, save, setTile } from "../src/engine/edits";
import { gradeAt, PALETTE_ROWS, writePalette } from "../src/engine/grade";
import { Mat, seededWorld, START } from "../src/engine/world";

const DIGEST = -107207329;
const inPalette = (b: Bitmap) => b.px.every((c) => c < PALETTE_SIZE);
const uncut = (name: string, b: Bitmap) => {
  for (let x = 0; x < b.w; x++) assert(!b.get(x, 0) && !b.get(x, b.h - 1), `${name} is cut off vertically`);
  for (let y = 0; y < b.h; y++) assert(!b.get(0, y) && !b.get(b.w - 1, y), `${name} is cut off sideways`);
};
for (const id of ITEMS)
  for (let variant = 0; variant < def(id).variants; variant++) for (let facing = 0; facing < def(id).facings; facing++) {
    for (let frame = 0; frame < def(id).frames; frame++) for (const winter of [false, true]) {
      const { bmp } = def(id).draw({ variant, frame, facing, winter, lit: winter });
      assert(Number.isInteger(bmp.w) && Number.isInteger(bmp.h), `${id} has a fractional size`);
      assert(inPalette(bmp)); uncut(`${id} ${variant}:${facing}:${frame}`, bmp);
    }
    const s = drawShadow(id, variant, facing);
    if (s) { assert(s.bmp.px.some(Boolean), `${id} has an empty shadow`); uncut(`${id} shadow`, s.bmp); }
  }
for (let v = 0; v < TUFT_VARIANTS; v++) for (let f = 0; f < TUFT_FRAMES; f++) uncut(`tuft ${v}:${f}`, tuftSprite(v, f).bmp);
for (const ramp of Object.values(R)) for (const c of ramp) assert(step(c, -9) > 0);
assert(PALETTE_SIZE - 1 >= 64 && PALETTE_SIZE - 1 <= 80, `palette has ${PALETTE_SIZE - 1} colors`);

// Distance transform against brute force.
const set = new Uint8Array(20 * 14); set[3] = set[150] = set[279] = 1;
distance(set, 20, 14).forEach((d, i) => {
  const want = Math.min(...[3, 150, 279].map((j) => Math.hypot((i % 20) - (j % 20), Math.floor(i / 20) - Math.floor(j / 20))));
  assert(Math.abs(d - want) < 1e-3);
});

// Terrain: neighbouring pieces must agree, and an edit must not depend on what was cached before it.
const bake = (t: Terrain, cx: number, cy: number): ChunkBake => { const g = t.bake(cx, cy); for (;;) { const r = g.next(); if (r.done) return r.value; } };
const w = seededWorld(), t = new Terrain(w), cx = Math.floor((START.a - START.b) * 16 / CHUNK), cy = Math.floor((START.a + START.b) * 8 / CHUNK);
const here = bake(t, cx, cy);
assert(here.ground.some(Boolean));
for (let i = 0; i < here.ground.length; i += 4) assert(here.ground[i] < PALETTE_SIZE && (here.ground[i + 3] === 0) === (here.ground[i] === 0));
const k = Math.floor(START.b + 5) * w.size + Math.floor(START.a + 4), other = seededWorld();
setTile(w, k, { mat: Mat.Water, level: 0, fresh: 1 }); setTile(other, k, { mat: Mat.Water, level: 0, fresh: 1 });
t.touch(k % w.size, Math.floor(k / w.size), true);
assert.deepEqual(bake(t, cx, cy).ground, bake(new Terrain(other), cx, cy).ground, "edited terrain equals freshly built terrain");

// Saving: only differences, a round trip gives the same island, damage is refused.
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (q: string) => store.get(q) ?? null, setItem: (q: string, v: string) => store.set(q, v) } });
const seed = seededWorld(), [first] = w.props.keys();
w.props.delete(first);
w.props.set(99999, { id: 99999, item: "torii", a: 40, b: 40, variant: 0, facing: 1 });
save(seed, w);
const back = seededWorld();
assert.equal(load(back), "loaded");
assert.equal(difference(back, w).length, 0, "a reload changes nothing");
assert(store.get("pixel-island")!.length < 400, "a save holds only differences");
store.set("pixel-island", store.get("pixel-island")!.replace("torii", "tank"));
assert.equal(load(seededWorld()), "damaged");

// Saves name seeded objects by number, so the first island's list may never change. Later additions start at a million.
const digest = [...seededWorld().props.values()].filter((p) => p.id < 1e6).reduce((h, p) => (Math.imul(h, 31) + p.id * 7 + p.item.length * 13 + Math.round(p.a * 4) * 101 + Math.round(p.b * 4)) | 0, 7);
assert.equal(digest, DIGEST, "seeded object numbers changed: old saves would break");

const bytes = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4);
for (let h = 0; h < 24; h += 0.25) writePalette(bytes, gradeAt(h), "spring");
console.log(`ok: ${PALETTE_SIZE - 1} colors, ${ITEMS.length} items, terrain seamless, saves round-trip`);
