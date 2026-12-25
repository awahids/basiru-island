import { Sprite as PixiSprite, Texture } from "pixi.js";
import { bayer, fbm, noise } from "../art/noise";
import { TILE } from "../art/iso";
import { R } from "../art/palette";
import type { Terrain } from "../art/terrain";
import { source } from "./atlas";
import { DAM_AT } from "./dam";
import { Mat } from "./world";

/** The low ground between the river of the first island and the village, in tiles. */
const ZONE = { a0: 62, a1: 102, b0: 56, b1: 98 };
const X0 = (ZONE.a0 - ZONE.b1) * TILE + 200, Y0 = ((ZONE.a0 + ZONE.b0) / 2) * TILE + 40, W = 860, H = 560;
const NEVER = 9999;

/** How far water has to run from the river to each tile, in ground units; level ground only. Paths and fields carry it faster. */
export function reach(world: Pick<Terrain["world"], "size" | "mat" | "level" | "fresh">, dam: boolean): Float32Array {
  const w = ZONE.a1 - ZONE.a0, h = ZONE.b1 - ZONE.b0, far = new Float32Array(w * h).fill(NEVER), todo: number[] = [], n = world.size;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (world.fresh[(j + ZONE.b0) * n + i + ZONE.a0] && i + ZONE.a0 > 74) { far[j * w + i] = 0; todo.push(j * w + i); }
  // ponytail: a plain relaxing queue; the zone is 40 by 42 tiles. A heap if it ever covers the whole island.
  while (todo.length) {
    const k = todo.shift()!, i = k % w, j = (k / w) | 0;
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = i + p, y = j + q, a = x + ZONE.a0, b = y + ZONE.b0;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const t = b * n + a, m = world.mat[t];
      if (world.level[t]) continue;
      const wall = dam && a === Math.floor(DAM_AT.a) && Math.abs(b + 0.5 - DAM_AT.b) < 7, d = far[k] + Math.hypot(p, q) * TILE * (m === Mat.Path || m === Mat.Paddy ? 0.75 : 1) + (wall ? 400 : 0);
      if (d < far[y * w + x] - 0.01) { far[y * w + x] = d; todo.push(y * w + x); }
    }
  }
  return far;
}

/** Brown water over the fields, and the mud it leaves. One picture, redrawn where it is on screen. Lies over the ground and under everything that stands on it. */
export class Flood {
  readonly sprite = new PixiSprite({ visible: false, x: X0, y: Y0 });
  private readonly bytes = new Uint8Array(W * H * 4);
  private readonly src = source(this.bytes, W, H);
  /** Per pixel, how far the water must have come to stand there. With the dam, and without it. */
  private readonly maps: (Float32Array | undefined)[] = [];
  private dam = false;
  private mud = false;
  /** How far it has come, and how far it is going, in ground units. */
  now = 0; to = 0;
  private drawn = -1;

  constructor(private readonly terrain: Terrain) { this.sprite.texture = new Texture({ source: this.src }); }

  private map(dam: boolean): Float32Array {
    return (this.maps[+dam] ??= (() => {
      const far = reach(this.terrain.world, dam), w = ZONE.a1 - ZONE.a0, h = ZONE.b1 - ZONE.b0, out = new Float32Array(W * H).fill(NEVER);
      const at = (i: number, j: number) => far[Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const X = X0 + x + 0.5, Y = Y0 + y + 0.5, a = Y + X / 2, b = Y - X / 2, i = a / TILE - ZONE.a0 - 0.5, j = b / TILE - ZONE.b0 - 0.5;
        if (i < 0 || j < 0 || i > w - 1 || j > h - 1) continue;
        const p = Math.floor(i), q = Math.floor(j), u = i - p, v = j - q, d = (at(p, q) * (1 - u) + at(p + 1, q) * u) * (1 - v) + (at(p, q + 1) * (1 - u) + at(p + 1, q + 1) * u) * v;
        if (d > 900 || this.terrain.height(a, b) || this.terrain.mat(a, b) === Mat.Water) continue;
        out[y * W + x] = Math.max(0, d) + (fbm(a / 30, b / 30, 171) - 0.5) * 74 + (noise(a / 7, b / 7, 172) - 0.5) * 9;
      }
      return out;
    })());
  }
  /** Let it come to `to`. `still`: it is there already, without being seen to come. */
  set(to: number, { dam = false, mud = false, still = false } = {}): void {
    if (dam !== this.dam || mud !== this.mud) this.drawn = -1;
    this.dam = dam; this.mud = mud; this.to = to;
    if (still) { this.now = to; this.drawn = -1; }
  }
  /** Depth of the water at a ground point, in units, for the legs of whoever wades in it. */
  depth(a: number, b: number): number {
    const x = Math.floor(a - b - X0), y = Math.floor((a + b) / 2 - Y0);
    if (this.mud || this.now <= 0 || x < 0 || y < 0 || x >= W || y >= H) return 0;
    return Math.max(0, Math.min(5, (this.now - this.map(this.dam)[y * W + x]) / 12));
  }
  step(frame: number, dt: number, v: { x: number; y: number; w: number; h: number }): void {
    if (this.now !== this.to) this.now = this.now < this.to ? Math.min(this.to, this.now + dt * 34) : Math.max(this.to, this.now - dt * 60);
    this.sprite.visible = this.now > 0;
    // Mud lies still. Water moves on every second beat.
    if (!this.sprite.visible || (this.mud ? this.drawn === this.now : frame % 2 && this.drawn >= 0)) return;
    this.drawn = this.now;
    const map = this.map(this.dam), { bytes, mud, now } = this, f = frame >> 1, { water, paddy, earth, plaster, wood } = R;
    const x0 = mud ? 0 : Math.max(0, v.x - X0 - 8), x1 = mud ? W : Math.min(W, v.x + v.w - X0 + 8), y0 = mud ? 0 : Math.max(0, v.y - Y0 - 8), y1 = mud ? H : Math.min(H, v.y + v.h - Y0 + 8);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W + x, d = now - map[i], o = i * 4;
      let c = 0;
      if (d > 0) {
        const h = streak(x + X0, y + Y0);
        if (mud) c = d < 26 && bayer(x, y) * 26 > d ? 0 : h > 0.93 && d > 30 ? paddy[1] : h > 0.62 ? earth[2] : h > 0.2 || bayer(x, y) > 0.5 ? earth[1] : wood[0];
        else {
          // The current runs down the slope of the picture; long streaks slide with it.
          const s = streak(x + X0 + f * 3, y + Y0 - f), lap = 2 + 1.6 * Math.sin(f * 0.7 + map[i] / 9 + x / 23);
          c = d < lap ? plaster[2] : d < lap + 5 ? (bayer(x, y) > 0.4 ? earth[2] : earth[1]) : s > 0.95 ? plaster[2] : s > 0.9 ? water[4] : s > 0.8 ? earth[2] : s < 0.12 ? water[0] : d < 40 ? (bayer(x, y) * 34 > d - 6 ? earth[1] : paddy[0]) : s > 0.55 ? paddy[1] : s < 0.3 ? earth[1] : paddy[0];
        }
      }
      bytes[o] = c; bytes[o + 3] = c ? 255 : 0;
    }
    this.src.update();
  }
  destroy(): void { this.src.destroy(); }
}

/** Long flat patches of noise, 0..1, kept as one tile that repeats. */
const S = 256;
let tiled: Float32Array | null = null;
function streak(x: number, y: number): number {
  tiled ??= Float32Array.from({ length: S * S }, (_, k) => { const p = k % S, q = (k / S) | 0, at = (u: number, w: number) => noise(u / 17, w / 3.2, 173) * 0.65 + noise(u / 6, w / 1.7, 174) * 0.35, e = p / S, g = q / S; return Math.max(0, Math.min(1, ((at(p, q) * (1 - e) + at(p - S, q) * e) * (1 - g) + (at(p, q - S) * (1 - e) + at(p - S, q - S) * e) * g - 0.5) * 2.1 + 0.5)); });
  return tiled[(Math.floor(y) & 255) * S + (Math.floor(x) & 255)];
}
