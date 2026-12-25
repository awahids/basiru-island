import { trim, type Bitmap } from "../art/bitmap";
import { box, render, type Solid } from "../art/iso";
import { R, SEASON_MAPS, type Season } from "../art/palette";
import { def, type ItemId } from "../art/registry";
import { groundTile } from "../art/terrain";
import type { Brush } from "../store";

/** A block of the material; shaping tools show the step they make. */
function brushPicture(brush: Brush): Bitmap {
  const side = (a: number, b: number, z: number, f: string) => (z > 5 ? R.grass[f === "left" ? 2 : 1] : R.earth[(f === "left" ? 2 : 1) + (Math.floor((a - b) / 5 + z / 3) % 3 === 0 ? 1 : 0)]);
  const slab = (size: number, z0: number, z1: number, top: Brush, da = 0): Solid => box(da - size, da + size, -size, size, z0, z1, (a, b, z, f) =>
    f !== "top" ? (top === "water" ? R.water[f === "left" ? 1 : 0] : side(a, b, z - z1 + 8, f)) : groundTile(top, a + 200, b + 200));
  const flat = brush === "raise" || brush === "lower" || brush === "flatten";
  const parts = !flat ? [slab(16, 0, 8, brush)] : brush === "raise" ? [slab(16, 0, 6, "grass"), slab(9, 6, 18, "grass")] : brush === "flatten" ? [slab(16, 0, 10, "grass")]
    : [box(-16, 16, -16, 16, 0, 12, (a, b, z, f) => (f !== "top" ? side(a, b, z - 4, f) : Math.max(Math.abs(a), Math.abs(b)) < 9 ? R.earth[a < -4 || b < -4 ? 1 : 2] : groundTile("grass", a + 200, b + 200)))];
  return render(parts, 80, 64, 40, 40).bmp;
}

/** Draw the real sprite at a whole-number scale. */
export function drawThumb(canvas: HTMLCanvasElement, what: { item: ItemId } | { brush: Brush }, season: Season): void {
  const { bmp: b } = trim("item" in what ? def(what.item).draw({ variant: def(what.item).work ? 2 : 0, frame: 0, facing: 0, lit: false, winter: season === "winter" }).bmp : brushPicture(what.brush));
  const scale = Math.max(1, Math.min(3, Math.floor(Math.min(92 / b.w, 96 / b.h))));
  canvas.width = b.w; canvas.height = b.h;
  // Tall trees and houses are bigger than the slot at 1x: show them cropped from the top, never squeezed.
  canvas.style.width = `${b.w * scale}px`;
  canvas.getContext("2d")!.putImageData(new ImageData(b.toRGBA(SEASON_MAPS[season]), b.w, b.h), 0, 0);
}
