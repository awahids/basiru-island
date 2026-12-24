import {
  autoDetectRenderer, Container, Mesh, MeshGeometry, Particle, ParticleContainer, RenderTexture, Shader, Sprite as PixiSprite,
  Texture, type Renderer,
} from "pixi.js";
import { Bitmap } from "../art/bitmap";
import { petalSprite, puffSprite, TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../art/grass";
import { LEVEL, TILE, type Sprite } from "../art/iso";
import { fbm, hash, noise } from "../art/noise";
import { PALETTE_SIZE, R } from "../art/palette";
import { def, drawShadow, footprintOf, lampsOf, type Footprint, type ItemId } from "../art/registry";
import { Terrain } from "../art/terrain";
import { rememberSound, type Brush, type Store } from "../store";
import { Atlas, SLICE, source, type AtlasEntry, type Style } from "./atlas";
import { Chunks } from "./chunks";
import { difference, load, save, setTile, tileOf, type Edit } from "./edits";
import { gradeAt, mixGrade, PALETTE_ROWS, writePalette, type Grade } from "./grade";
import { GRADE, WATER } from "./shaders";
import { Sound } from "./sound";
import { Mat, MAX_LEVEL, seededWorld, START, type Prop, type Tile, type World } from "./world";

const TICK = 1 / 12; // animation clock: every sprite and water frame changes on this beat
const PETALS = 60, PUFFS = 24, MAX_LAMPS = 24;
/** Real seconds for one island day while time passes. */
const DAY_SECONDS = 240;
/** Whole-pixel hop of a freshly placed object, one step per beat. */
const HOP = [6, 3, 0, 1, 0];
/** Milliseconds per frame for drawing new ground: while loading, while painting, otherwise. */
const BUDGET = { load: 60, edit: 18, idle: 7 };

/** Brushes that change the shape of the land. They need at least 2x2 tiles. */
const SHAPING = new Set<Brush>(["raise", "lower", "flatten", "water"]);

type Placed = { prop: Prop; sprites: PixiSprite[]; shadow: PixiSprite | null; entry: AtlasEntry; x: number; y: number; frame: number; hop: number; shown: boolean };
type Petal = { p: Particle; z: number; a: number; b: number; spin: number; rest: number };
type Spot = { a: number; b: number };

/** Tileable noise lookups. r: slow noise, g: glint phase, b: caustic noise, a: clouds. */
function patternBytes(): Uint8Array {
  const S = 256, out = new Uint8Array(S * S * 4).fill(255);
  // Blend across the wrap so the texture tiles.
  const tile = (x: number, y: number, sx: number, sy: number, seed: number) => {
    const u = x / S, v = y / S, f = (p: number, q: number) => {
      // Warped, because plain value noise shows its square lattice in large flat shapes.
      const a = p + (noise(p / sx * 1.7, q / sy * 1.7, seed + 5) - 0.5) * sx * 0.9, b = q + (noise(p / sx * 1.7, q / sy * 1.7, seed + 6) - 0.5) * sy * 0.9;
      const s = a / sx, t = b / sy;
      return (fbm(s * 0.86 + t * 0.5, t * 0.86 - s * 0.5, seed) + fbm(s * 0.6 - t * 0.8, t * 0.6 + s * 0.8, seed + 40)) / 2;
    };
    return (f(x, y) * (1 - u) + f(x - S, y) * u) * (1 - v) + (f(x, y - S) * (1 - u) + f(x - S, y - S) * u) * v;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = (y * S + x) * 4;
      out[o] = 255 * Math.min(1, Math.max(0, (tile(x, y, 64, 19, 81) - 0.5) * 2.3 + 0.5));
      out[o + 2] = 255 * tile(x, y, 17, 8, 83);
      out[o + 3] = 255 * Math.min(1, Math.max(0, (tile(x, y, 62, 60, 87) - 0.5) * 2.9 + 0.5));
    }
  // Glints: short horizontal dashes, two rows of slightly different length, each with its own phase.
  for (let i = 0; i < 620; i++) {
    const x = Math.floor(hash(i, 1, 90) * S), y = Math.floor(hash(i, 2, 90) * S), len = 3 + Math.floor(hash(i, 3, 90) * 6);
    const phase = Math.floor(hash(i, 4, 90) * 8) * 24;
    for (let k = 0; k < len; k++) out[(y * S + ((x + k) & 255)) * 4 + 1] = phase;
    if (len > 5) for (let k = 2; k < len - 1; k++) out[(((y + 1) & 255) * S + ((x + k) & 255)) * 4 + 1] = phase;
  }
  return out;
}

/** Outline of a ground rectangle, 2 px thick. */
function frameSprite(f: Footprint): Sprite {
  const w = Math.ceil(f.a1 - f.a0 + f.b1 - f.b0) + 6, h = Math.ceil(w / 2) + 4, ax = Math.ceil(f.b1 - f.a0) + 3, ay = Math.ceil(-(f.a0 + f.b0) / 2) + 2, bmp = new Bitmap(w, h);
  const within = (a: number, b: number, m: number) => a > f.a0 + m && a < f.a1 - m && b > f.b0 + m && b < f.b1 - m;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x - ax + 0.5, Y = y - ay + 0.5, a = Y + X / 2, b = Y - X / 2;
    if (within(a, b, -0.5) && !within(a, b, 1)) bmp.set(x, y, R.plaster[4]);
  }
  return { bmp, ax, ay };
}

const quad = () => new MeshGeometry({
  positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});
const setQuad = (g: MeshGeometry, w: number, h: number) => { g.positions = new Float32Array([0, 0, w, 0, w, h, 0, h]); };
const target = () => RenderTexture.create({ width: 16, height: 16, scaleMode: "nearest", antialias: false, dynamic: true });
const cloneWorld = (w: World): World => ({ ...w, mat: w.mat.slice(), level: w.level.slice(), fresh: w.fresh.slice(), props: new Map(w.props) });

export class Engine {
  private readonly abort = new AbortController();
  private readonly cleanups: (() => void)[] = [];
  private raf = 0;
  private last = 0;
  private clock = 0;
  private frame = 0;

  // Scene, back to front: water, ground, grass, shadows, footprint, objects, petals.
  private readonly scene = new Container();
  private readonly view = new Container();
  private readonly shadows = new Container();
  private readonly marks = new Container();
  private readonly objects = new Container({ sortableChildren: true });
  private readonly shoreScene = new Container();
  private readonly screen = new Container();
  private readonly shoreMap = target();
  private readonly target = target();
  private readonly output = target();
  private readonly blit = new PixiSprite({ texture: this.output, roundPixels: true });
  private readonly waterQuad = quad();
  private readonly gradeQuad = quad();
  private readonly waterMesh: Mesh<MeshGeometry, Shader>;
  private readonly gradeMesh: Mesh<MeshGeometry, Shader>;
  private readonly paletteBytes = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4);
  private readonly paletteSource = source(this.paletteBytes, PALETTE_SIZE, PALETTE_ROWS);

  private readonly atlas = new Atlas();
  private readonly petalFrames: Texture[];
  private readonly puffFrames: Texture[];
  private readonly petals: Petal[] = [];
  private readonly puffs: { p: Particle; x: number; y: number; vx: number; age: number }[] = [];
  private bits!: ParticleContainer;
  private readonly sound: Sound;

  // World state. `seed` never changes; saves hold only the difference.
  private readonly seed = seededWorld();
  private readonly world: World;
  private readonly terrain: Terrain;
  private readonly chunks: Chunks;
  private readonly placed = new Map<number, Placed>();
  /** Objects by tile, for overlap tests. */
  private readonly grid = new Map<number, Set<number>>();
  private seen: Placed[] = [];
  private viewKey = "";
  private lit = false;
  private nextId = 0;

  // Editing.
  private readonly undone: Edit[][] = [];
  private readonly doneList: Edit[][] = [];
  private stroke: Edit[] | null = null;
  private saveTimer = 0;
  private ghost: { sprites: PixiSprite[]; mark: PixiSprite; key: string } | null = null;
  private ghostAt: Spot | null = null;
  private moving: { prop: Prop; from: Spot } | null = null;
  private hover = -1;
  private editing = 0;

  /** Camera center in art pixels; fractional. Only the final blit ever sees the fraction. */
  private cam = { x: (START.a - START.b) * TILE, y: ((START.a + START.b) / 2) * TILE - LEVEL };
  private velocity = { x: 0, y: 0 };
  private panning = false;
  private readonly keys = new Set<string>();
  private zoom: number;
  private grade: Grade;
  private hourWritten = -1;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");

  /** Async because WebGPU is. Resolves to null if the caller unmounted while we were starting. */
  static async create(host: HTMLElement, store: Store, cancelled: () => boolean): Promise<Engine | null> {
    const renderer = await autoDetectRenderer({
      preference: "webgpu", antialias: false, roundPixels: true, resolution: 1, width: 16, height: 16,
      backgroundColor: 0x1a4664, eventMode: "none", preserveDrawingBuffer: false,
    } as Parameters<typeof autoDetectRenderer>[0]);
    if (cancelled()) { renderer.destroy(); return null; }
    return new Engine(renderer, host, store);
  }

  private constructor(private readonly renderer: Renderer, private readonly host: HTMLElement, private readonly store: Store) {
    const state = store.getState();
    this.zoom = state.zoom;
    this.grade = gradeAt(state.hour);
    this.lit = this.grade.glow > 0.3;
    this.sound = new Sound(state.sound);
    this.world = cloneWorld(this.seed);
    if (load(this.world) === "damaged") state.set({ notice: "Your saved island could not be read, so this is a fresh one." });
    this.nextId = Math.max(0, ...this.world.props.keys()) + 1;
    this.terrain = new Terrain(this.world);

    // Particles first: they must share one atlas page.
    const tufts = Array.from({ length: TUFT_VARIANTS }, (_, v) => Array.from({ length: TUFT_FRAMES }, (_, f) => this.atlas.get(`tuft:${v}:${f}`, () => tuftSprite(v, f), { tight: false }).texture));
    this.petalFrames = Array.from({ length: 4 }, (_, f) => this.atlas.get(`petal:${f}`, () => petalSprite(f), { tight: false }).texture);
    this.puffFrames = Array.from({ length: 4 }, (_, f) => this.atlas.get(`puff:${f}`, () => puffSprite(f), { tight: false }).texture);
    this.chunks = new Chunks(this.terrain, tufts, (a, b) => this.isCovered(a, b));

    const pattern = source(patternBytes(), 256, 256);
    this.cleanups.push(() => pattern.destroy());
    this.waterMesh = new Mesh({
      geometry: this.waterQuad,
      shader: Shader.from({
        ...WATER,
        resources: {
          water: { uOrigin: { value: new Float32Array(2), type: "vec2<f32>" }, uFrame: { value: 0, type: "f32" }, uWaterIndex: { value: R.water[0], type: "f32" }, uFoamIndex: { value: R.plaster[4], type: "f32" } },
          uShore: this.shoreMap.source, uPattern: pattern,
        },
      }),
    });
    this.gradeMesh = new Mesh({
      geometry: this.gradeQuad,
      shader: Shader.from({
        ...GRADE,
        resources: {
          grade: {
            uLights: { value: new Float32Array(MAX_LAMPS * 4), type: "vec4<f32>", size: MAX_LAMPS }, uOrigin: { value: new Float32Array(2), type: "vec2<f32>" },
            uCloud: { value: new Float32Array(2), type: "vec2<f32>" }, uCover: { value: 0.4, type: "f32" }, uGlow: { value: 0, type: "f32" },
          },
          uWorld: this.target.source, uPalette: this.paletteSource, uPattern: pattern,
        },
      }),
    });
    this.addBits();
    this.view.addChild(this.chunks.ground, this.chunks.tufts, this.shadows, this.marks, this.objects, this.bits);
    this.scene.addChild(this.waterMesh, this.view);
    this.shoreScene.addChild(this.chunks.shore);
    this.screen.addChild(this.blit);
    for (const p of this.world.props.values()) this.addProp(p);

    host.appendChild(renderer.canvas);
    renderer.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none;user-select:none;-webkit-user-select:none;opacity:0";
    this.writeGrade();
    this.listen();
    this.resize();
    store.setState({
      act: {
        undo: () => this.step(this.doneList, this.undone, "before"), redo: () => this.step(this.undone, this.doneList, "after"),
        rotate: () => this.change("facing"), design: () => this.change("variant"), remove: () => this.removeSelected(), deselect: () => this.escape(), reset: () => this.reset(),
      },
    });
    this.raf = requestAnimationFrame(this.loop);
  }

  // --- objects ------------------------------------------------------------------------------------

  private pixelOf(a: number, b: number): { x: number; y: number } {
    return { x: Math.round(a - b), y: Math.round((a + b) / 2 - this.terrain.height(a, b)) };
  }
  /** The sprite an object shows now: way it sways, lamps on or off, snow or not. */
  private lookUp(p: Pick<Prop, "item" | "variant" | "facing">, frame: number, style: Style = {}): AtlasEntry {
    const d = def(p.item), winter = this.store.getState().season === "winter", lit = this.lit && d.lights.length > 0;
    const variant = p.variant % d.variants, facing = p.facing % d.facings;
    return this.atlas.get([p.item, variant, frame, facing, lit ? "lit" : "", winter ? "winter" : "", style.tint ?? "", style.sheer ? "sheer" : ""].join(":"),
      () => d.draw({ variant, frame, facing, lit, winter }), style);
  }
  /** Small things are one sprite sorted by their center. Buildings are cut into strips, each sorted by the wall it shows. */
  private dress(sprites: PixiSprite[], e: AtlasEntry, p: Pick<Prop, "item" | "a" | "b" | "facing">, x: number, y: number): void {
    const f = footprintOf(p.item, p.facing), base = (p.a + p.b) * TILE, left = x - e.ax, top = y - e.ay;
    const wide = Math.max(f.a1, f.b1, -f.a0, -f.b0) > 9, textures = wide ? this.atlas.slices(e) : [e.texture];
    while (sprites.length < textures.length) sprites.push(this.objects.addChild(new PixiSprite()));
    while (sprites.length > textures.length) sprites.pop()!.destroy();
    textures.forEach((t, i) => {
      const s = sprites[i];
      s.texture = t;
      s.position.set(left + i * SLICE, top);
      if (!wide) { s.zIndex = base; return; }
      const X = Math.max(f.a0 - f.b1, Math.min(f.a1 - f.b0, i * SLICE + SLICE / 2 - e.ax));
      s.zIndex = base + (X <= f.a1 - f.b1 ? X + 2 * f.b1 : 2 * f.a1 - X);
    });
  }
  private addProp(prop: Prop): Placed {
    const { x, y } = this.pixelOf(prop.a * TILE, prop.b * TILE), entry = this.lookUp(prop, 0), d = def(prop.item);
    const placed: Placed = { prop, sprites: [], shadow: null, entry, x, y, frame: 0, hop: HOP.length, shown: false };
    this.dress(placed.sprites, entry, prop, x, y);
    for (const s of placed.sprites) s.visible = false;
    if (d.shades) {
      const v = prop.variant % d.variants, f = prop.facing % d.facings, s = this.atlas.get(`shadow:${prop.item}:${v}:${f}`, () => drawShadow(prop.item, v, f)!, { shade: true });
      placed.shadow = this.shadows.addChild(new PixiSprite({ texture: s.texture, x: x - s.ax, y: y - s.ay, blendMode: "add", visible: false }));
    }
    this.placed.set(prop.id, placed);
    this.eachTile(prop, (k) => { let set = this.grid.get(k); if (!set) this.grid.set(k, (set = new Set())); set.add(prop.id); });
    this.viewKey = "";
    return placed;
  }
  private removeProp(id: number): void {
    const p = this.placed.get(id);
    if (!p) return;
    for (const s of p.sprites) s.destroy();
    p.shadow?.destroy();
    this.placed.delete(id);
    this.eachTile(p.prop, (k) => this.grid.get(k)?.delete(id));
    this.viewKey = "";
  }
  private redress(p: Placed): void {
    const tint = p.prop.id === this.hover ? 2 : p.prop.id === this.store.getState().selected?.id ? 3 : undefined;
    p.entry = this.lookUp(p.prop, p.frame, { tint });
    this.dress(p.sprites, p.entry, p.prop, p.x, p.y - (HOP[p.hop] ?? 0));
    for (const s of p.sprites) s.visible = p.shown;
  }

  /** Tiles an object touches. */
  private eachTile(p: Pick<Prop, "item" | "a" | "b" | "facing">, visit: (k: number) => void, margin = 0): void {
    const f = footprintOf(p.item, p.facing), n = this.world.size, m = margin * TILE;
    for (let j = Math.floor(p.b + (f.b0 - m) / TILE); j <= Math.floor(p.b + (f.b1 + m - 0.01) / TILE); j++)
      for (let i = Math.floor(p.a + (f.a0 - m) / TILE); i <= Math.floor(p.a + (f.a1 + m - 0.01) / TILE); i++) if (i >= 0 && j >= 0 && i < n && j < n) visit(j * n + i);
  }
  private isCovered(a: number, b: number): boolean {
    const n = this.world.size;
    for (const [da, db] of [[-3, -3], [3, 3], [-3, 3], [3, -3]]) {
      const ids = this.grid.get(Math.floor((b + db) / TILE) * n + Math.floor((a + da) / TILE));
      if (ids) for (const id of ids) {
        const { prop } = this.placed.get(id)!, f = footprintOf(prop.item, prop.facing), x = a - prop.a * TILE, y = b - prop.b * TILE;
        if (x > f.a0 - 3 && x < f.a1 + 4 && y > f.b0 - 3 && y < f.b1 + 4) return true;
      }
    }
    return false;
  }
  /** Can this stand here? Dry, level, not overlapping, and not hidden behind rising ground. */
  private fits(p: Pick<Prop, "item" | "a" | "b" | "facing">, ignore = -1): boolean {
    const f = footprintOf(p.item, p.facing), a = p.a * TILE, b = p.b * TILE, h = this.terrain.height(a, b);
    for (let y = f.b0; ; y = Math.min(y + 5, f.b1)) {
      for (let x = f.a0; ; x = Math.min(x + 5, f.a1)) {
        const m = this.terrain.mat(a + x, b + y);
        if (m === Mat.Water || m > Mat.Paddy || this.terrain.height(a + x, b + y) !== h) return false;
        if (x >= f.a1) break;
      }
      if (y >= f.b1) break;
    }
    for (let d = 2; d <= MAX_LEVEL * LEVEL; d += 4) if (this.terrain.height(a + f.a1 + d, b + f.b1 + d) - h > d) return false;
    let free = true;
    this.eachTile(p, (k) => {
      for (const id of this.grid.get(k) ?? []) {
        if (id === ignore) continue;
        const q = this.placed.get(id)!.prop, g = footprintOf(q.item, q.facing), da = (q.a - p.a) * TILE, db = (q.b - p.b) * TILE;
        if (da + g.a0 < f.a1 - 0.5 && da + g.a1 > f.a0 + 0.5 && db + g.b0 < f.b1 - 0.5 && db + g.b1 > f.b0 + 0.5) free = false;
      }
    });
    return free;
  }

  // --- changes ------------------------------------------------------------------------------------

  private write(e: Edit, side: "before" | "after"): void {
    this.editing = 30;
    if (e.kind === "prop") {
      const old = this.placed.get(e.id), next = e[side];
      if (old) this.removeProp(e.id);
      if (next) { this.world.props.set(e.id, next); this.addProp(next); } else this.world.props.delete(e.id);
      for (const p of [old?.prop, next]) if (p) { const { x, y } = this.pixelOf(p.a * TILE, p.b * TILE); this.chunks.comb(x, y); }
      const { selected, set } = this.store.getState();
      if (selected?.id === e.id && !next) set({ selected: null });
      return;
    }
    const n = this.world.size, i = e.k % n, j = Math.floor(e.k / n), was = tileOf(this.world, e.k), now = e[side], shore = !was.mat !== !now.mat || was.fresh !== now.fresh;
    setTile(this.world, e.k, now);
    this.terrain.touch(i, j, shore);
    this.chunks.tell(e.k, now.mat, now.level, now.fresh, shore);
    const r = shore ? 7 : 2, X = (i - j) * TILE, Y = ((i + j + 1) / 2) * TILE;
    this.chunks.invalidate(X - (r + 1) * 2 * TILE, Y - (r + 1) * TILE - MAX_LEVEL * LEVEL, X + (r + 1) * 2 * TILE, Y + (r + 2) * TILE);
  }
  /** Do something now and remember it as part of the running stroke, or as its own command. */
  private perform(e: Edit): void {
    this.write(e, "after");
    if (this.stroke) this.stroke.push(e); else this.commit([e]);
  }
  private commit(edits: Edit[]): void {
    if (!edits.length) return;
    this.doneList.push(edits);
    this.undone.length = 0;
    this.changed();
  }
  private endStroke(): void {
    const s = this.stroke;
    this.stroke = null;
    if (s) this.commit(s);
  }
  private step(from: Edit[][], to: Edit[][], side: "before" | "after"): void {
    this.endStroke();
    const edits = from.pop();
    if (!edits) return;
    this.clearGhost();
    for (const e of side === "before" ? [...edits].reverse() : edits) this.write(e, side);
    to.push(edits);
    this.sound.play("undo");
    this.changed();
  }
  private changed(): void {
    this.store.setState({ canUndo: this.doneList.length > 0, canRedo: this.undone.length > 0 });
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => save(this.seed, this.world), 500);
  }
  private reset(): void {
    this.escape();
    const edits = difference(this.world, this.seed);
    for (const e of edits) this.write(e, "after");
    this.commit(edits);
  }

  private place(prop: Omit<Prop, "id">): void {
    const p: Prop = { ...prop, id: this.nextId++ };
    this.perform({ kind: "prop", id: p.id, before: null, after: p });
    this.celebrate(p);
  }
  private celebrate(p: Prop): void {
    this.placed.get(p.id)!.hop = 0;
    const { x, y } = this.pixelOf(p.a * TILE, p.b * TILE), f = footprintOf(p.item, p.facing), half = Math.min(40, (f.a1 - f.b0) * 0.9 + 4);
    let n = 0;
    for (const d of this.puffs) if (d.age > 3 && n < 7) { const side = n / 6 * 2 - 1; Object.assign(d, { x: x + side * half, y: y + 2 + (1 - Math.abs(side)) * half * 0.45, vx: side * 1.6, age: 0 }); n++; }
    this.sound.play("place");
  }
  private erase(id: number): void {
    const prop = this.world.props.get(id);
    if (!prop) return;
    if (this.hover === id) this.hover = -1;
    this.perform({ kind: "prop", id, before: prop, after: null });
    this.sound.play("erase");
  }
  private removeSelected(): void {
    const { selected } = this.store.getState();
    if (selected) this.erase(selected.id);
  }
  /** R and V: change what is about to be placed, or the selected object. */
  private change(what: "facing" | "variant"): void {
    const { tool, selected, set } = this.store.getState();
    const next = <T extends { item: ItemId; facing: number; variant: number }>(p: T): T => ({ ...p, [what]: (p[what] + 1) % def(p.item)[what === "facing" ? "facings" : "variants"] });
    if (tool.kind === "item") { set({ tool: next(tool) }); this.sound.play("pick"); return; }
    const before = selected && this.world.props.get(selected.id);
    if (!before) return;
    const after = next(before);
    if (after[what] === before[what]) return;
    if (!this.fits(after, before.id)) { this.sound.play("blocked"); return; }
    this.perform({ kind: "prop", id: before.id, before, after });
    this.redress(this.placed.get(before.id)!);
    this.markSelection();
    this.sound.play("pick");
  }
  private escape(): void {
    this.cancelMove();
    this.clearGhost();
    this.store.setState({ tool: { kind: "look" }, selected: null });
  }

  /** Paint the tiles under the brush. Returns false if every one of them was blocked. */
  private paint(at: Spot, visited: Set<number>, startLevel: number): boolean {
    const { tool } = this.store.getState();
    if (tool.kind !== "ground") return false;
    let ok = false;
    const tiles = this.brushTiles(at, tool.size), n = this.world.size;
    // A single raised or flooded tile is smaller than the smoothing can show, so shaping is all or nothing.
    if (SHAPING.has(tool.brush) && !tiles.every(([i, j]) => visited.has(j * n + i) || this.brushed(i, j, tool.brush, startLevel))) return false;
    for (const [i, j] of tiles) {
      const k = j * this.world.size + i;
      if (visited.has(k)) { ok = true; continue; }
      const after = this.brushed(i, j, tool.brush, startLevel);
      if (!after) continue;
      visited.add(k);
      ok = true;
      const before = tileOf(this.world, k);
      if (before.mat === after.mat && before.level === after.level) continue;
      this.perform({ kind: "tile", k, before, after });
      this.sound.play("paint");
    }
    return ok;
  }
  private brushTiles(at: Spot, size: number): [number, number][] {
    const o = (size - 1) / 2, i0 = Math.round(at.a / TILE - 0.5 - o), j0 = Math.round(at.b / TILE - 0.5 - o);
    return Array.from({ length: size * size }, (_, k) => [i0 + (k % size), j0 + Math.floor(k / size)]);
  }
  /** The tile after brushing, or null where that is not allowed: under objects, on stairs, at the rim of the map. */
  private brushed(i: number, j: number, brush: Brush, startLevel: number): Tile | null {
    const n = this.world.size, k = j * n + i;
    if (i < 3 || j < 3 || i >= n - 3 || j >= n - 3) return null;
    const t = tileOf(this.world, k), shapes = brush === "raise" || brush === "lower" || brush === "flatten" || brush === "water" || !t.mat, rim = shapes ? 7 : 0;
    // Smoothing moves an edge less than half a tile, so only objects closer than that are in the way.
    if (shapes || brush === "paddy") for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) for (const id of this.grid.get(k + q * n + p) ?? []) {
      const o = this.placed.get(id)!.prop, f = footprintOf(o.item, o.facing), a = o.a * TILE, b = o.b * TILE;
      if (a + f.a1 > i * TILE - rim && a + f.a0 < (i + 1) * TILE + rim && b + f.b1 > j * TILE - rim && b + f.b0 < (j + 1) * TILE + rim) return null;
    }
    if (this.world.stairs.some((s) => Math.abs(i + 0.5 - s.a) < s.width / 2 + 1.6 && j + 0.5 > s.b - 1.6 && j + 0.5 < s.b + 2.6)) return null;
    if (brush === "water") {
      let sea = false;
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = k + q * n + p; if (!this.world.mat[m] && !this.world.fresh[m]) sea = true; }
      return { mat: Mat.Water, level: 0, fresh: sea ? 0 : 1 };
    }
    if (shapes && t.mat) {
      const level = brush === "flatten" ? startLevel : t.level + (brush === "raise" ? 1 : brush === "lower" ? -1 : 0);
      return level < 0 || level > MAX_LEVEL ? null : { ...t, level };
    }
    if (!t.mat && (brush === "raise" || brush === "lower" || brush === "flatten")) return null;
    const mat = { path: Mat.Path, plaza: Mat.Plaza, grass: Mat.Grass, sand: Mat.Sand, paddy: Mat.Paddy, raise: 0, lower: 0, flatten: 0, water: 0 }[brush];
    return { mat, level: t.level, fresh: 0 };
  }

  // --- ghost, selection, picking --------------------------------------------------------------------

  private showGhost(p: Pick<Prop, "item" | "a" | "b" | "facing" | "variant">, ok: boolean): void {
    const tint = ok ? 1 : 2, e = this.lookUp(p, 0, { tint, sheer: true }), { x, y } = this.pixelOf(p.a * TILE, p.b * TILE);
    this.ghost ??= { sprites: [], mark: this.marks.addChild(new PixiSprite()), key: "" };
    this.dress(this.ghost.sprites, e, p, x, y);
    this.mark(footprintOf(p.item, p.facing), x, y, tint);
  }
  private showBrush(at: Spot, size: number, ok: boolean): void {
    const [[i, j]] = this.brushTiles(at, size), h = this.terrain.height(at.a, at.b);
    this.ghost ??= { sprites: [], mark: this.marks.addChild(new PixiSprite()), key: "" };
    for (const s of this.ghost.sprites.splice(0)) s.destroy();
    this.mark({ a0: 0, b0: 0, a1: size * TILE, b1: size * TILE }, (i - j) * TILE, ((i + j) / 2) * TILE - h, ok ? 1 : 2);
  }
  private mark(f: Footprint, x: number, y: number, tint: number): void {
    const e = this.atlas.get(`frame:${Object.values(f).join()}:${tint}`, () => frameSprite(f), { tint });
    this.ghost!.mark.texture = e.texture;
    this.ghost!.mark.position.set(x - e.ax, y - e.ay);
  }
  private clearGhost(): void {
    if (!this.ghost) return;
    for (const s of this.ghost.sprites) s.destroy();
    this.ghost.mark.destroy();
    this.ghost = null;
  }
  private markSelection(): void {
    const { selected } = this.store.getState(), p = selected && this.placed.get(selected.id);
    this.clearGhost();
    if (!p) return;
    this.ghost = { sprites: [], mark: this.marks.addChild(new PixiSprite()), key: "" };
    this.mark(footprintOf(p.prop.item, p.prop.facing), p.x, p.y, 3);
  }
  private setHover(id: number): void {
    if (id === this.hover) return;
    const old = this.placed.get(this.hover);
    this.hover = id;
    if (old) this.redress(old);
    const now = this.placed.get(id);
    if (now) this.redress(now);
  }

  /** World pixel under a pointer. */
  private worldAt(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.host.getBoundingClientRect(), k = devicePixelRatio / this.scale;
    return { x: this.cam.x + (e.clientX - r.left - r.width / 2) * k, y: this.cam.y + (e.clientY - r.top - r.height / 2) * k };
  }
  /** Topmost object whose drawing covers a world pixel; `slack` forgives fingers. */
  private objectAt(x: number, y: number, slack: number): number {
    const order = [...this.seen].sort((p, q) => q.prop.a + q.prop.b - p.prop.a - p.prop.b);
    const tries = slack ? [[0, 0], [slack, 0], [-slack, 0], [0, slack], [0, -slack]] : [[0, 0]];
    for (const [dx, dy] of tries) for (const p of order) if (p.entry.bmp.get(Math.floor(x + dx) - p.x + p.entry.ax, Math.floor(y + dy) - p.y + p.entry.ay)) return p.prop.id;
    return -1;
  }
  private snapped(at: Spot, item: ItemId): Spot {
    const s = def(item).scatter ? 4 : 2; // steps per tile
    return { a: Math.round((at.a / TILE) * s) / s, b: Math.round((at.b / TILE) * s) / s };
  }

  /** Follow the pointer with whatever the current tool shows. */
  private track(e: { clientX: number; clientY: number; pointerType: string }): void {
    const { tool } = this.store.getState(), { x, y } = this.worldAt(e), at = this.terrain.pick(x, y);
    this.ghostAt = at;
    if (this.moving) {
      const p = { ...this.moving.prop, ...this.snapped({ a: at.a + this.moving.from.a, b: at.b + this.moving.from.b }, this.moving.prop.item) };
      this.showGhost(p, this.fits(p, p.id));
    } else if (tool.kind === "item") {
      const p = { ...tool, ...this.snapped(at, tool.item) };
      this.showGhost(p, this.fits(p));
    } else if (tool.kind === "ground") {
      const tiles = this.brushTiles(at, tool.size), test = SHAPING.has(tool.brush) ? tiles.every.bind(tiles) : tiles.some.bind(tiles);
      const ok = test(([i, j]) => this.brushed(i, j, tool.brush, tileOf(this.world, j * this.world.size + i).level));
      this.showBrush(at, tool.size, ok);
    } else if (tool.kind === "erase" && e.pointerType === "mouse") this.setHover(this.objectAt(x, y, 0));
  }
  private cancelMove(): void {
    const m = this.moving;
    this.moving = null;
    if (m) { const p = this.placed.get(m.prop.id); if (p) this.veil(p, false); this.markSelection(); }
  }
  private veil(p: Placed, hide: boolean): void {
    for (const s of p.sprites) s.renderable = !hide;
    if (p.shadow) p.shadow.renderable = !hide;
  }

  /** What a one-pointer press does with the current tool. Null means: pan the camera. */
  private gesture(e: PointerEvent): { move(e: PointerEvent): void; end(e: PointerEvent): void; cancel(): void } | null {
    const { tool, selected } = this.store.getState(), slack = e.pointerType === "mouse" ? 0 : 5;
    if (tool.kind === "look") {
      const { x, y } = this.worldAt(e), p = selected && this.placed.get(selected.id);
      if (!p || this.objectAt(x, y, slack) !== p.prop.id) return null;
      const at = this.terrain.pick(x, y), origin = { a: p.prop.a * TILE - at.a, b: p.prop.b * TILE - at.b };
      let begun = false;
      return {
        move: (m) => {
          if (!begun) { begun = true; this.moving = { prop: p.prop, from: origin }; this.veil(p, true); }
          this.track(m);
        },
        end: (m) => {
          if (!begun || !this.moving) return;
          const w = this.worldAt(m), g = this.terrain.pick(w.x, w.y), before = p.prop, after = { ...before, ...this.snapped({ a: g.a + origin.a, b: g.b + origin.b }, before.item) };
          this.moving = null;
          if ((after.a !== before.a || after.b !== before.b) && this.fits(after, before.id)) {
            this.perform({ kind: "prop", id: before.id, before, after });
            this.celebrate(after);
          } else { this.veil(p, false); if (after.a !== before.a || after.b !== before.b) this.sound.play("blocked"); }
          const now = this.placed.get(before.id);
          if (now) this.redress(now);
          this.markSelection();
        },
        cancel: () => this.cancelMove(),
      };
    }
    if (tool.kind === "item") {
      const spread = def(tool.item).scatter, recent: Spot[] = [];
      const drop = (m: PointerEvent, first: boolean) => {
        const { x, y } = this.worldAt(m), g = this.terrain.pick(x, y), at = this.snapped(g, tool.item);
        if (!first && recent.some((q) => Math.hypot(q.a - at.a, q.b - at.b) * TILE < spread! * 0.9)) return;
        const variant = first ? tool.variant : Math.floor(Math.random() * def(tool.item).variants), p = { item: tool.item, facing: tool.facing, variant, ...at };
        if (this.fits(p)) { recent.push(at); this.place(p); } else if (first) this.sound.play("blocked");
      };
      this.stroke = [];
      if (spread) drop(e, true);
      return {
        move: (m) => { this.track(m); if (spread) drop(m, false); },
        end: (m) => { if (!spread) drop(m, true); this.endStroke(); if (m.pointerType === "mouse") this.track(m); else this.clearGhost(); },
        cancel: () => { this.rollBack(); this.clearGhost(); },
      };
    }
    this.stroke = [];
    if (tool.kind === "erase") {
      const rub = (m: PointerEvent) => { const { x, y } = this.worldAt(m), id = this.objectAt(x, y, slack); if (id >= 0) this.erase(id); };
      rub(e);
      return { move: rub, end: () => this.endStroke(), cancel: () => this.rollBack() };
    }
    const visited = new Set<number>(), from = this.worldAt(e), first = this.terrain.pick(from.x, from.y), level = Math.round(first.h / LEVEL);
    // Raising moves the ground under the pointer, so a stroke keeps reading positions at its starting height.
    const plane = (m: PointerEvent): Spot => { const { x, y } = this.worldAt(m), z = first.h; return { a: y + z + x / 2, b: y + z - x / 2 }; };
    let last = plane(e);
    if (!this.paint(last, visited, level)) this.sound.play("blocked");
    this.track(e);
    return {
      move: (m) => {
        const now = plane(m), steps = Math.max(1, Math.ceil(Math.hypot(now.a - last.a, now.b - last.b) / (TILE / 2)));
        for (let i = 1; i <= steps; i++) this.paint({ a: last.a + ((now.a - last.a) * i) / steps, b: last.b + ((now.b - last.b) * i) / steps }, visited, level);
        last = now;
        this.track(m);
      },
      end: (m) => { this.endStroke(); if (m.pointerType !== "mouse") this.clearGhost(); },
      cancel: () => { this.rollBack(); this.clearGhost(); },
    };
  }
  private rollBack(): void {
    const s = this.stroke;
    this.stroke = null;
    if (s) for (const e of s.reverse()) this.write(e, "before");
  }
  private tap(e: PointerEvent): void {
    const { x, y } = this.worldAt(e), id = this.objectAt(x, y, e.pointerType === "mouse" ? 0 : 5), p = this.placed.get(id);
    this.store.setState({ selected: p ? { id, item: p.prop.item } : null });
    if (p) this.sound.play("pick");
  }

  // --- camera and input -------------------------------------------------------------------------------

  /** Device pixels per art pixel. Always an integer, also on fractional-DPR screens. */
  private get scale(): number { return Math.max(1, Math.round(this.zoom * devicePixelRatio)); }

  private resize = (): void => {
    const w = Math.max(1, Math.round(this.host.clientWidth * devicePixelRatio)), h = Math.max(1, Math.round(this.host.clientHeight * devicePixelRatio));
    this.renderer.resize(w, h);
    const s = this.scale, tw = Math.ceil(w / s) + 2, th = Math.ceil(h / s) + 2;
    for (const t of [this.shoreMap, this.target, this.output]) t.resize(tw, th);
    setQuad(this.waterQuad, tw, th);
    setQuad(this.gradeQuad, tw, th);
    this.blit.scale.set(s);
    this.viewKey = "";
  };

  private zoomTo(z: number, cx = this.host.clientWidth / 2, cy = this.host.clientHeight / 2): void {
    const before = this.scale, k = devicePixelRatio;
    const ox = (cx - this.host.clientWidth / 2) * k, oy = (cy - this.host.clientHeight / 2) * k;
    this.zoom = z;
    // Keep the art pixel under the cursor where it is.
    this.cam.x += ox / before - ox / this.scale;
    this.cam.y += oy / before - oy / this.scale;
    this.resize();
  }

  private listen(): void {
    const { signal } = this.abort, el = this.renderer.canvas as HTMLCanvasElement, store = this.store;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0, wheel = 0, anchor: [number, number] | undefined;
    let press: { e: PointerEvent; moved: boolean; timer: number; g: ReturnType<Engine["gesture"]> | undefined } | null = null;
    const spread = () => { const [p, q] = [...pointers.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
    const cursor = () => { const t = store.getState().tool.kind; el.style.cursor = this.panning ? "grabbing" : t === "look" ? "grab" : "crosshair"; };
    const begin = () => { if (press && press.g === undefined) { press.g = this.gesture(press.e); this.panning = !press.g; cursor(); } };

    el.addEventListener("pointerdown", (e) => {
      this.sound.wake();
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events have no active pointer */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.velocity = { x: 0, y: 0 };
      if (pointers.size === 2) {
        // A second finger always means pan and pinch: take back what the first one started.
        clearTimeout(press?.timer);
        press?.g?.cancel();
        press = null;
        this.panning = true;
        pinch = spread();
        return;
      }
      if (pointers.size > 2) return;
      press = { e, moved: false, timer: 0, g: undefined };
      if (e.button !== 0 || this.keys.has(" ")) { press.g = null; press.moved = true; this.panning = true; cursor(); }
      else if (e.pointerType === "mouse") begin();
      // Fingers wait a moment, in case a second one follows.
      else press.timer = window.setTimeout(begin, 110);
    }, { signal });
    el.addEventListener("pointermove", (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) { if (e.pointerType === "mouse") this.track(e); return; }
      const far = press && Math.hypot(e.clientX - press.e.clientX, e.clientY - press.e.clientY) > (e.pointerType === "mouse" ? 4 : 8);
      if (press && far && !press.moved) { press.moved = true; begin(); }
      if (press?.g && press.moved) { p.x = e.clientX; p.y = e.clientY; press.g.move(e); return; }
      if (!this.panning || (press && !press.moved)) return;
      const k = devicePixelRatio / this.scale / pointers.size, dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY;
      this.cam.x -= dx; this.cam.y -= dy;
      const cap = (v: number) => Math.max(-420, Math.min(420, v));
      this.velocity = { x: cap(this.velocity.x * 0.6 - dx * 20), y: cap(this.velocity.y * 0.6 - dy * 20) };
      if (pointers.size !== 2) return;
      const ratio = spread() / pinch;
      if (ratio < 1.3 && ratio > 0.77) return;
      const [a, b] = [...pointers.values()], r = this.host.getBoundingClientRect();
      anchor = [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top];
      pinch = spread();
      store.getState().setZoom(this.zoom + (ratio > 1 ? 1 : -1));
      anchor = undefined;
    }, { signal });
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      clearTimeout(press?.timer);
      if (press) {
        begin();
        if (press.g) { if (e.type === "pointerup") press.g.end(e); else press.g.cancel(); }
        if (!press.moved && e.type === "pointerup" && store.getState().tool.kind === "look") this.tap(e);
        press = null;
      }
      if (pointers.size === 0) this.panning = false;
      cursor();
    };
    for (const type of ["pointerup", "pointercancel"] as const) el.addEventListener(type, up, { signal });
    el.addEventListener("pointerleave", () => { if (!pointers.size) { this.setHover(-1); if (store.getState().tool.kind !== "look") this.clearGhost(); } }, { signal });
    el.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      wheel += e.deltaY * (e.deltaMode ? 30 : 1);
      if (Math.abs(wheel) < 60) return;
      const r = this.host.getBoundingClientRect();
      anchor = [e.clientX - r.left, e.clientY - r.top];
      store.getState().setZoom(this.zoom - Math.sign(wheel));
      anchor = undefined;
      wheel = 0;
    }, { signal, passive: false });
    addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase(), act = store.getState().act, onControl = e.target instanceof HTMLElement && e.target.matches("input, select, button");
      if ((e.metaKey || e.ctrlKey) && key === "z") { e.preventDefault(); if (e.shiftKey) act?.redo(); else act?.undo(); return; }
      if ((e.metaKey || e.ctrlKey) && key === "y") { e.preventDefault(); act?.redo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (key === "r") act?.rotate();
      else if (key === "v") act?.design();
      else if (key === "escape") act?.deselect();
      else if (key === "delete" || key === "backspace") act?.remove();
      if (e.target instanceof HTMLInputElement || (onControl && key === " ")) return;
      this.keys.add(key);
    }, { signal });
    addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()), { signal });
    addEventListener("blur", () => this.keys.clear(), { signal });
    // Leaving the page must not lose the last half second of edits.
    addEventListener("pagehide", () => { if (this.doneList.length || this.undone.length) save(this.seed, this.world); }, { signal });

    const watch = new ResizeObserver(this.resize);
    watch.observe(this.host);
    this.cleanups.push(() => watch.disconnect(), store.subscribe((s, prev) => {
      if (s.zoom !== prev.zoom) this.zoomTo(s.zoom, ...(anchor ?? []));
      if (s.season !== prev.season) { this.writeGrade(); this.dressAll(); }
      if (s.sound !== prev.sound) { this.sound.set(s.sound); rememberSound(s.sound); }
      if (s.tool !== prev.tool) {
        this.setHover(-1);
        this.clearGhost();
        if (s.tool.kind !== "look" && s.selected) s.set({ selected: null });
        cursor();
        // Refresh the ghost in place after R or V.
        if (s.tool.kind === "item" && prev.tool.kind === "item" && prev.tool.item === s.tool.item && this.ghostAt) {
          const p = { ...s.tool, ...this.snapped(this.ghostAt, s.tool.item) };
          if (!matchMedia("(pointer: coarse)").matches) this.showGhost(p, this.fits(p));
        }
      }
      if (s.selected?.id !== prev.selected?.id) {
        for (const id of [prev.selected?.id, s.selected?.id]) { const p = id === undefined ? null : this.placed.get(id); if (p) this.redress(p); }
        this.markSelection();
      }
    }));
    cursor();
  }

  private moveCamera(dt: number): void {
    const has = (...k: string[]) => (k.some((x) => this.keys.has(x)) ? 1 : 0);
    const kx = has("d", "arrowright") - has("a", "arrowleft"), ky = has("s", "arrowdown") - has("w", "arrowup");
    if (kx || ky) this.velocity = { x: kx * 190, y: ky * 190 };
    if (!this.panning) {
      this.cam.x += this.velocity.x * dt;
      this.cam.y += this.velocity.y * dt;
      const drag = this.still.matches ? 0 : Math.exp(-dt * 6);
      this.velocity.x *= drag; this.velocity.y *= drag;
    }
    const half = this.world.size * TILE;
    this.cam.x = Math.max(-half * 0.88, Math.min(half * 0.88, this.cam.x));
    this.cam.y = Math.max(half * 0.08, Math.min(half * 0.96, this.cam.y));
  }

  // --- living things ----------------------------------------------------------------------------------

  /** Gust fronts roll along +a. Everything that sways reads this one field, so motion travels. */
  private wind = (a: number, b: number): number => {
    if (this.still.matches) return 0.2; // reduced motion: no gusts
    const t = this.clock;
    const front = noise((a + b * 0.35) / 52 - t * 0.62, (b - a * 0.2) / 95 + t * 0.05, 7);
    return this.store.getState().wind * (0.2 + 1.5 * Math.max(0, front - 0.42) * 1.7 + 0.16 * Math.sin(t * 2.1 + (a + b) / 19));
  };

  private addBits(): void {
    this.bits = new ParticleContainer({ dynamicProperties: { position: true, vertex: false, uvs: true, rotation: false, color: false }, texture: this.petalFrames[0] });
    const bit = () => { const p = new Particle({ texture: this.petalFrames[0], x: -99999, y: 0 }); this.bits.addParticle(p); return p; };
    for (let i = 0; i < PETALS; i++) this.petals.push({ p: bit(), z: 0, a: 0, b: 0, spin: i, rest: Math.random() * 9 });
    for (let i = 0; i < PUFFS; i++) this.puffs.push({ p: bit(), x: 0, y: 0, vx: 0, age: 9 });
  }
  private stepBits(dt: number): void {
    const { season } = this.store.getState(), falling = !this.still.matches && (season === "spring" || season === "autumn");
    const trees = falling ? this.seen.filter((p) => p.prop.item === "sakura") : [];
    for (const p of this.petals) {
      if (p.z > 0) {
        const gust = this.wind(p.a, p.b);
        p.a += (3 + gust * 13) * dt;
        p.b += (-1 + Math.sin(this.clock * 1.7 + p.spin) * 6) * dt;
        p.z -= (11 + Math.sin(this.clock * 2.6 + p.spin * 2) * 4) * dt;
        p.spin += dt * (4 + gust * 5);
        const ground = this.terrain.height(p.a, p.b), z = Math.max(p.z, ground);
        if (p.z <= ground) { p.z = 0; p.rest = 3 + Math.random() * 9; }
        p.p.x = Math.round(p.a - p.b) - 2;
        p.p.y = Math.round((p.a + p.b) / 2 - z) - 2;
        p.p.texture = this.petalFrames[Math.floor(p.spin) & 3];
      } else if ((p.rest -= dt) <= 0) {
        p.p.x = -99999;
        if (!trees.length) { p.rest = 1; continue; }
        const t = trees[Math.floor(Math.random() * trees.length)].prop, r = Math.random() * 6.28, q = Math.sqrt(Math.random()) * 30;
        p.a = t.a * TILE + Math.cos(r) * q; p.b = t.b * TILE + Math.sin(r) * q;
        p.z = this.terrain.height(t.a * TILE, t.b * TILE) + 36 + Math.random() * 26;
      }
    }
    for (const d of this.puffs) {
      if (d.age > 4) continue;
      const f = Math.floor(d.age);
      d.p.x = f > 3 ? -99999 : Math.round(d.x) - 4;
      d.p.y = Math.round(d.y - d.age) - 4;
      d.p.texture = this.puffFrames[Math.min(3, f)];
      d.x += d.vx;
      d.age += 0.7;
    }
  }

  private animate(): void {
    this.frame++;
    if (this.frame % 2 === 0) this.chunks.sway(this.wind);
    for (const p of this.seen) {
      let fresh = false;
      if (p.hop < HOP.length) { p.hop++; fresh = true; }
      const { frames } = def(p.prop.item);
      if (frames > 1 && (this.frame + p.prop.id) % 3 === 0) {
        const goal = Math.max(0, Math.min(frames - 1, Math.round(this.wind(p.prop.a * TILE, p.prop.b * TILE) * 2.6)));
        if (goal !== p.frame) { p.frame += Math.sign(goal - p.frame); fresh = true; }
      }
      if (fresh) this.redress(p);
    }
    this.stepBits(TICK);
    this.bits.update();
  }

  // --- light --------------------------------------------------------------------------------------------

  private dressAll(): void {
    for (const p of this.seen) this.redress(p);
    // Everything off screen changes when it comes into view.
    this.viewKey = "";
    for (const p of this.placed.values()) p.shown &&= this.seen.includes(p);
  }
  /** Recolor for the hour. Lamps and windows switch when the glow starts. */
  private writeGrade(): void {
    const { hour, season } = this.store.getState();
    writePalette(this.paletteBytes, this.grade, season);
    this.paletteSource.update();
    this.gradeMesh.shader!.resources.grade.uniforms.uGlow = this.grade.glow;
    this.hourWritten = hour;
    const lit = this.grade.glow > 0.3;
    if (lit !== this.lit) { this.lit = lit; this.dressAll(); }
  }
  private passTime(dt: number): void {
    const { hour, passing, set } = this.store.getState();
    if (passing) set({ hour: (hour + (dt * 24) / DAY_SECONDS) % 24 });
    const goal = gradeAt(this.store.getState().hour), far = Math.max(...goal.light.map((v, i) => Math.abs(v - this.grade.light[i])), Math.abs(goal.glow - this.grade.glow));
    if (this.hourWritten === this.store.getState().hour && far < 1e-3) return;
    // Ease toward the target so presets and the slider never snap.
    this.grade = far < 0.004 ? goal : mixGrade(this.grade, goal, 1 - Math.exp(-dt * 3.5));
    this.writeGrade();
  }

  // --- frame ----------------------------------------------------------------------------------------------

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    this.moveCamera(dt);
    this.passTime(dt);
    this.clock += dt;
    if (this.store.getState().ready) while (this.frame * TICK < this.clock) this.animate();
    else this.frame = Math.floor(this.clock / TICK);
    this.draw();
  };

  /** Show only what is on screen, and light the nearest lamps. */
  private cull(ix: number, iy: number, w: number, h: number): void {
    const key = `${ix >> 3},${iy >> 3},${w},${h}`;
    if (key === this.viewKey) return;
    this.viewKey = key;
    const seen: Placed[] = [], lamps: [number, number[]][] = [], cx = ix + w / 2, cy = iy + h / 2;
    for (const p of this.placed.values()) {
      const near = p.x > ix - 160 && p.x < ix + w + 90 && p.y > iy - 90 && p.y < iy + h + 130;
      if (near) {
        seen.push(p);
        for (const l of lampsOf(p.prop.item, p.prop.facing)) { const x = p.x + l.a - l.b, y = p.y + (l.a + l.b) / 2 - l.z; lamps.push([Math.hypot(x - cx, y - cy), [x, y, l.r, 1]]); }
      }
      if (near === p.shown) continue;
      p.shown = near;
      if (near) this.redress(p); else for (const s of p.sprites) s.visible = false;
      if (p.shadow) p.shadow.visible = near;
    }
    this.seen = seen;
    const lights = this.gradeMesh.shader!.resources.grade.uniforms.uLights as Float32Array;
    lights.fill(0);
    lamps.sort((p, q) => p[0] - q[0]).slice(0, MAX_LAMPS).forEach(([, l], i) => lights.set(l, i * 4));
  }

  private draw(): void {
    const s = this.scale, { width, height } = this.renderer;
    const left = this.cam.x - width / s / 2, top = this.cam.y - height / s / 2, ix = Math.floor(left), iy = Math.floor(top), w = this.target.width, h = this.target.height;
    const { ready, clouds } = this.store.getState(), drawn = this.chunks.update(ix, iy, w, h, ready ? (this.editing > 0 ? BUDGET.edit : BUDGET.idle) : BUDGET.load, !ready);
    if (this.editing > 0) this.editing--;
    if (ready || drawn === 1) this.cull(ix, iy, w, h);
    if (!ready && drawn === 1) {
      this.renderer.canvas.style.opacity = "1";
      this.store.setState({ ready: true });
      if (process.env.NODE_ENV === "development") console.info(`island ready after ${Math.round(performance.now())} ms (${this.renderer.name})`);
    }
    if (!ready && drawn < 1) return; // still behind the loading screen
    this.view.position.set(-ix, -iy);
    this.chunks.shore.position.set(-ix, -iy);
    const water = this.waterMesh.shader!.resources.water.uniforms, grade = this.gradeMesh.shader!.resources.grade.uniforms;
    water.uOrigin.set([ix, iy]);
    water.uFrame = this.frame >> 1;
    grade.uOrigin.set([ix, iy]);
    grade.uCloud.set([-Math.floor(this.clock * 9) + 4096 * 2, -Math.floor(this.clock * 3) + 4096]);
    grade.uCover = clouds;
    this.atlas.flush();
    this.renderer.render({ container: this.shoreScene, target: this.shoreMap, clear: true, clearColor: [1, 0, 0, 1] });
    this.renderer.render({ container: this.scene, target: this.target, clear: true, clearColor: [0, 0, 0, 1] });
    this.renderer.render({ container: this.gradeMesh, target: this.output, clear: true });
    this.blit.position.set(-Math.round((left - ix) * s), -Math.round((top - iy) * s));
    this.renderer.render({ container: this.screen, clear: true });
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.saveTimer);
    if (this.doneList.length || this.undone.length) save(this.seed, this.world);
    this.abort.abort();
    this.cleanups.forEach((f) => f());
    this.sound.destroy();
    this.renderer.canvas.remove();
    this.chunks.destroy();
    this.scene.destroy({ children: true });
    this.shoreScene.destroy({ children: true });
    this.gradeMesh.destroy();
    this.screen.destroy({ children: true });
    for (const t of [this.shoreMap, this.target, this.output]) t.destroy(true);
    this.paletteSource.destroy();
    this.atlas.destroy();
    this.renderer.destroy();
    this.store.setState({ ready: false, act: null, selected: null, tool: { kind: "look" }, canUndo: false, canRedo: false });
  }
}
