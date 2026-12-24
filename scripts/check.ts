// npm run check: the rules that would silently break the look.
import assert from "node:assert/strict";
import type { Bitmap } from "../src/art/bitmap";
import { TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../src/art/grass";
import { PALETTE_SIZE, R, step } from "../src/art/palette";
import { def, REGISTRY, type ItemId } from "../src/art/registry";
import { shrineSprite } from "../src/art/shrine";
import { bakeTerrain, distance, Kind } from "../src/art/terrain";
import { sakuraSprite } from "../src/art/tree";
import { gradeAt, PALETTE_ROWS, writePalette } from "../src/engine/grade";
import { sliceWorld } from "../src/engine/world";

const inPalette = (b: Bitmap) => b.px.every((c) => c < PALETTE_SIZE);
const uncut = (name: string, b: Bitmap) => {
  for (let x = 0; x < b.w; x++) assert(!b.get(x, 0) && !b.get(x, b.h - 1), `${name} is cut off vertically`);
  for (let y = 0; y < b.h; y++) assert(!b.get(0, y) && !b.get(b.w - 1, y), `${name} is cut off sideways`);
};
uncut("resized shrine", shrineSprite({ frontage: 84, depth: 60, height: 34 }).bmp);
for (const id of Object.keys(REGISTRY) as ItemId[])
  for (let variant = 0; variant < def(id).variants; variant++) for (let frame = 0; frame < def(id).frames; frame++) for (const winter of [false, true]) {
    const { bmp } = def(id).draw({ variant, frame, winter, lit: winter });
    assert(inPalette(bmp)); uncut(`${id} ${variant}:${frame}`, bmp);
  }
for (let v = 0; v < TUFT_VARIANTS; v++) for (let f = 0; f < TUFT_FRAMES; f++) uncut(`tuft ${v}:${f}`, tuftSprite(v, f).bmp);
assert.deepEqual(sakuraSprite({ variant: 3, frame: 1, winter: false }).bmp.px, sakuraSprite({ variant: 3, frame: 1, winter: false }).bmp.px, "same seed, same tree");
for (const ramp of Object.values(R)) for (const c of ramp) assert(step(c, -9) > 0);

// Distance transform against brute force.
const set = new Uint8Array(20 * 14); set[3] = set[150] = set[279] = 1;
distance(set, 20, 14).forEach((d, i) => {
  const want = Math.min(...[3, 150, 279].map((j) => Math.hypot((i % 20) - (j % 20), Math.floor(i / 20) - Math.floor(j / 20))));
  assert(Math.abs(d - want) < 1e-3);
});

const w = sliceWorld(), t = bakeTerrain(w);
assert(t.kind.every((k, i) => (k === Kind.Water) === (t.bmp.px[i] === 0)), "every land pixel is painted, no water pixel is");
// No stray specks of land or water: each region of land/water is large.
assert(PALETTE_SIZE - 1 >= 64 && PALETTE_SIZE - 1 <= 80, `palette has ${PALETTE_SIZE - 1} colors`);
const seen = new Uint8Array(t.kind.length), W = t.bmp.w;
for (let i = 0; i < seen.length; i++) {
  if (seen[i]) continue;
  const water = t.kind[i] === Kind.Water, todo = [i]; let n = 0; seen[i] = 1;
  while (todo.length) {
    const j = todo.pop()!; n++;
    for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < seen.length && !seen[k] && (t.kind[k] === Kind.Water) === water) { seen[k] = 1; todo.push(k); }
  }
  assert(n > 60, `speck of ${n} px at ${i % W},${Math.floor(i / W)}`);
}
const bytes = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4);
for (let h = 0; h < 24; h += 0.25) writePalette(bytes, gradeAt(h), "spring");
console.log(`ok: ${PALETTE_SIZE - 1} colors, all sprites whole, coastline clean`);
