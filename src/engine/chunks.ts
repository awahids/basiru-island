import { Container, Particle, ParticleContainer, Sprite as PixiSprite, Texture } from "pixi.js";
import { TUFT_FRAMES } from "../art/grass";
import { CHUNK, type ChunkBake, type Terrain, type TuftSpot } from "../art/terrain";
import { source } from "./atlas";
import type { Ask } from "./bake.worker";
import { makeWorker } from "./makeWorker";

type Tuft = TuftSpot & { p: Particle; frame: number };
type Chunk = {
  cx: number; cy: number;
  /** Null for open sea: nothing to draw. */
  view: { land: PixiSprite; shore: PixiSprite; tufts: Tuft[]; layer: ParticleContainer } | null;
  baked: boolean; dirty: boolean; pending: boolean; seen: number;
};
const KEEP = 90;

/** Bakes the ground piece by piece, nearest first: in workers, or in slices on this thread where workers are unavailable. */
export class Chunks {
  readonly ground = new Container();
  readonly tufts = new Container();
  readonly shore = new Container();
  private readonly chunks = new Map<string, Chunk>();
  private job: { chunk: Chunk; steps: Generator<void, ChunkBake> } | null = null;
  private workers: { w: Worker; busy: string | null }[] = [];
  private tick = 0;
  /** Chunks on screen now. */
  visible: Chunk[] = [];

  constructor(private readonly terrain: Terrain, private readonly frames: Texture[][], private readonly covered: (a: number, b: number) => boolean) {
    const { props: _props, ...world } = terrain.world, count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    try {
      for (let i = 0; i < count; i++) {
        const slot = { w: makeWorker(), busy: null as string | null };
        slot.w.onmessage = ({ data }: MessageEvent<{ key: string; bake: ChunkBake }>) => {
          slot.busy = null;
          const c = this.chunks.get(data.key);
          if (c) { c.pending = false; this.install(c, data.bake); }
        };
        slot.w.onerror = () => this.giveUpWorkers();
        slot.w.postMessage({ type: "world", world } satisfies Ask);
        this.workers.push(slot);
      }
    } catch { this.giveUpWorkers(); }
  }
  private giveUpWorkers(): void {
    for (const s of this.workers) s.w.terminate();
    this.workers = [];
    for (const c of this.chunks.values()) if (c.pending) { c.pending = false; c.dirty = true; }
  }
  /** Tell the workers about a changed tile. */
  tell(k: number, mat: number, level: number, fresh: number, shore: boolean): void {
    for (const s of this.workers) s.w.postMessage({ type: "tile", k, mat, level, fresh, shore } satisfies Ask);
  }

  /** Rice that is gone, and rice that still has water, for the story only. */
  eat(eaten: Terrain["eaten"], watered: Terrain["watered"]): void {
    Object.assign(this.terrain, { eaten, watered });
    for (const s of this.workers) s.w.postMessage({ type: "rice", eaten, watered } satisfies Ask);
  }
  /** World pixel rectangle on screen. Returns how much of it is drawn, 0..1. */
  update(x: number, y: number, w: number, h: number, budget: number, all = false): number {
    this.tick++;
    const c0 = Math.floor(x / CHUNK), c1 = Math.floor((x + w) / CHUNK), r0 = Math.floor(y / CHUNK), r1 = Math.floor((y + h) / CHUNK);
    const wanted: { c: Chunk; d: number }[] = [];
    for (const c of this.visible) if (c.view) for (const v of [c.view.land, c.view.shore, c.view.layer]) v.visible = false;
    this.visible = [];
    let done = 0;
    for (let cy = r0 - 1; cy <= r1 + 1; cy++)
      for (let cx = c0 - 1; cx <= c1 + 1; cx++) {
        const key = `${cx},${cy}`;
        let c = this.chunks.get(key);
        if (!c) {
          const sea = this.terrain.isOpenSea(cx, cy);
          this.chunks.set(key, c = { cx, cy, view: null, baked: sea, dirty: false, pending: false, seen: 0 });
        }
        c.seen = this.tick;
        const inside = cx >= c0 && cx <= c1 && cy >= r0 && cy <= r1;
        if (inside) {
          this.visible.push(c);
          if (c.baked) done++;
          if (c.view) for (const v of [c.view.land, c.view.shore, c.view.layer]) v.visible = true;
        }
        if ((!c.baked || c.dirty) && !c.pending) wanted.push({ c, d: Math.hypot((cx + 0.5) * CHUNK - x - w / 2, (cy + 0.5) * CHUNK - y - h / 2) + (inside ? 0 : 1e5) });
      }
    wanted.sort((p, q) => p.d - q.d);
    if (this.workers.length) {
      for (const s of this.workers) {
        const c = s.busy === null ? wanted.shift()?.c : undefined;
        if (!c) continue;
        c.dirty = false;
        c.pending = true;
        s.busy = `${c.cx},${c.cy}`;
        s.w.postMessage({ type: "bake", key: s.busy, cx: c.cx, cy: c.cy } satisfies Ask);
      }
      if (this.chunks.size > this.keep * 2) this.evict();
      // While loading nothing is on screen yet, so this thread helps out too.
      if (!all) return this.visible.length ? done / this.visible.length : 1;
    }
    const end = performance.now() + budget;
    // A job for a piece that scrolled away is dropped, unless nothing else is waiting.
    if (this.job && wanted.length && !wanted.some((q) => q.c === this.job!.chunk)) this.job = null;
    while (performance.now() < end) {
      if (!this.job) {
        const next = wanted.shift()?.c;
        if (!next) break;
        next.dirty = false;
        this.job = { chunk: next, steps: this.terrain.bake(next.cx, next.cy) };
      }
      const r = this.job.steps.next();
      if (!r.done) continue;
      this.install(this.job.chunk, r.value);
      this.job = null;
    }
    if (this.chunks.size > this.keep * 2) this.evict();
    return this.visible.length ? done / this.visible.length : 1;
  }

  /** Pictures nobody shows any more. They are filled again: destroying one that a shader still knows makes PixiJS complain in the console. */
  private readonly spare: Texture[] = [];
  private picture(data: Uint8Array): Texture {
    const old = this.spare.pop();
    if (!old) return new Texture({ source: source(data, CHUNK, CHUNK) });
    old.source.resource = data;
    old.source.update();
    return old;
  }
  private install(c: Chunk, bake: ChunkBake): void {
    const show = this.visible.includes(c);
    this.drop(c);
    const at = { x: c.cx * CHUNK, y: c.cy * CHUNK };
    const land = new PixiSprite({ texture: this.picture(bake.ground), ...at, visible: show });
    const shore = new PixiSprite({ texture: this.picture(bake.shore), ...at, visible: show });
    const layer = new ParticleContainer({ dynamicProperties: { position: false, vertex: false, uvs: true, rotation: false, color: false }, texture: this.frames[0][0], visible: show });
    const tufts = bake.tufts.map((t): Tuft => {
      const p = new Particle({ texture: this.frames[t.key][1], x: t.x - 10, y: t.y - 10 });
      layer.addParticle(p);
      return { ...t, p, frame: 1 };
    });
    this.ground.addChild(land); this.shore.addChild(shore); this.tufts.addChild(layer);
    c.view = { land, shore, tufts, layer };
    c.baked = true;
    this.combChunk(c);
  }
  private drop(c: Chunk): void {
    if (!c.view) return;
    for (const s of [c.view.land, c.view.shore]) { this.spare.push(s.texture); s.destroy(); }
    c.view.layer.destroy();
    c.view = null;
  }
  /** A wide view on a big monitor shows more pieces than the usual limit. */
  private get keep(): number { return Math.max(KEEP, this.visible.length * 1.5); }
  private evict(): void {
    const old = [...this.chunks].filter(([, c]) => c.seen < this.tick && !c.pending && c !== this.job?.chunk).sort((p, q) => p[1].seen - q[1].seen);
    for (const [key, c] of old.slice(0, this.chunks.size - this.keep)) { this.drop(c); this.chunks.delete(key); }
  }

  /** Something in this world pixel rectangle changed: redraw it, keeping the old picture until the new one is ready. */
  invalidate(x0: number, y0: number, x1: number, y1: number): void {
    for (const c of this.chunks.values()) {
      const x = c.cx * CHUNK, y = c.cy * CHUNK;
      if (x1 < x - 12 || x0 > x + CHUNK + 12 || y1 < y - 12 || y0 > y + CHUNK + 12) continue;
      if (this.job?.chunk === c) this.job = null;
      c.dirty = true;
    }
  }

  private combChunk(c: Chunk): void {
    for (const t of c.view!.tufts) t.p.x = this.covered(t.a, t.b) ? -99999 : t.x - 10;
    c.view!.layer.update();
  }
  /** Hide tufts under objects near a ground point, and bring back the ones that are free again. */
  comb(X: number, Y: number): void {
    for (const c of this.chunks.values()) if (c.view && Math.abs(c.cx * CHUNK + 128 - X) < 210 && Math.abs(c.cy * CHUNK + 128 - Y) < 200) this.combChunk(c);
  }
  sway(wind: (a: number, b: number) => number): void {
    for (const c of this.visible) {
      if (!c.view) continue;
      for (const t of c.view.tufts) {
        const f = Math.max(0, Math.min(TUFT_FRAMES - 1, Math.round(wind(t.a, t.b) * 2.6 + 0.5)));
        if (f !== t.frame) { t.frame = f; t.p.texture = this.frames[t.key][f]; }
      }
      c.view.layer.update();
    }
  }
  destroy(): void {
    for (const s of this.workers) s.w.terminate();
    this.workers = [];
    for (const c of this.chunks.values()) this.drop(c);
    for (const t of this.spare) t.destroy(true);
  }
}
