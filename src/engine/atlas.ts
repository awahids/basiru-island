import { BufferImageSource, Rectangle, Texture } from "pixi.js";
import type { Bitmap } from "../art/bitmap";
import type { Sprite } from "../art/iso";

/** Raw RGBA bytes as a nearest-sampled source. */
export function source(data: Uint8Array, width: number, height: number): BufferImageSource {
  return new BufferImageSource({ resource: data, width, height, format: "rgba8unorm", scaleMode: "nearest", alphaMode: "no-premultiply-alpha" });
}
/** Palette index in red, opaque where drawn. */
export function indexBytes(b: Bitmap): Uint8Array {
  const out = new Uint8Array(b.w * b.h * 4);
  b.px.forEach((c, i) => { if (c) { out[i * 4] = c; out[i * 4 + 3] = 255; } });
  return out;
}

export type AtlasEntry = { texture: Texture; ax: number; ay: number };
const SIZE = 1024;

/** Sprites are drawn the first time their key is asked for, shelf-packed into shared pages and kept. */
export class Atlas {
  private readonly entries = new Map<string, AtlasEntry>();
  private readonly pages: { data: Uint8Array; src: BufferImageSource; x: number; y: number; shelf: number; dirty: boolean }[] = [];

  /** `flag` writes the shade flag (green) instead of colors, for shadow sprites drawn with additive blending. */
  get(key: string, draw: () => Sprite, flag = false): AtlasEntry {
    const known = this.entries.get(key);
    if (known) return known;
    const { bmp, ax, ay } = draw();
    let page = this.pages.at(-1);
    if (page && page.x + bmp.w + 1 > SIZE) { page.x = 1; page.y += page.shelf + 1; page.shelf = 0; }
    if (!page || page.y + bmp.h + 1 > SIZE) {
      const data = new Uint8Array(SIZE * SIZE * 4);
      page = { data, src: source(data, SIZE, SIZE), x: 1, y: 1, shelf: 0, dirty: true };
      this.pages.push(page);
    }
    for (let y = 0; y < bmp.h; y++)
      for (let x = 0; x < bmp.w; x++) {
        const c = bmp.px[y * bmp.w + x], o = ((page.y + y) * SIZE + page.x + x) * 4;
        if (!c) continue;
        if (flag) page.data[o + 1] = 64; else page.data[o] = c;
        page.data[o + 3] = 255;
      }
    const entry = { texture: new Texture({ source: page.src, frame: new Rectangle(page.x, page.y, bmp.w, bmp.h) }), ax, ay };
    page.x += bmp.w + 1;
    page.shelf = Math.max(page.shelf, bmp.h);
    page.dirty = true;
    this.entries.set(key, entry);
    return entry;
  }
  /** Upload pages that gained sprites. Call once per frame, before drawing. */
  flush(): void {
    for (const p of this.pages) if (p.dirty) { p.src.update(); p.dirty = false; }
  }
  destroy(): void {
    for (const e of this.entries.values()) e.texture.destroy(false);
    for (const p of this.pages) p.src.destroy();
  }
}
