import {
  autoDetectRenderer, Container, Mesh, MeshGeometry, Particle, ParticleContainer, RenderTexture, Shader, Sprite as PixiSprite,
  Texture, type Renderer,
} from "pixi.js";
import { petalSprite, TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../art/grass";
import { TILE } from "../art/iso";
import { fbm, hash, noise } from "../art/noise";
import { PALETTE_SIZE, R } from "../art/palette";
import { def, drawShadow, type ItemId } from "../art/registry";
import { bakeTerrain, Kind, type TerrainBake } from "../art/terrain";
import type { Store } from "../store";
import { Atlas, indexBytes, source } from "./atlas";
import { gradeAt, mixGrade, PALETTE_ROWS, writePalette, type Grade } from "./grade";
import { GRADE, WATER } from "./shaders";
import { sliceWorld } from "./world";

const TICK = 1 / 12; // animation clock: every sprite and water frame changes on this beat
const PETALS = 70;
const MAX_LAMPS = 16;
/** Real seconds for one island day while time passes. */
const DAY_SECONDS = 240;

type Tuft = { p: Particle; a: number; b: number; variant: number; frame: number };
type Placed = { sprite: PixiSprite; item: ItemId; variant: number; frame: number; a: number; b: number };
type Petal = { p: Particle; x: number; y: number; z: number; a: number; b: number; spin: number; rest: number };

/** Tileable noise lookups. r: slow noise, g: glint phase, b: caustic noise, a: clouds. */
function patternBytes(): Uint8Array {
  const S = 256, out = new Uint8Array(S * S * 4).fill(255);
  // Blend across the wrap so the texture tiles.
  const tile = (x: number, y: number, sx: number, sy: number, seed: number) => {
    const u = x / S, v = y / S, f = (p: number, q: number) => {
      // Warped, because plain value noise shows its square lattice in large flat shapes.
      const a = p + (noise(p / sx * 1.7, q / sy * 1.7, seed + 5) - 0.5) * sx * 0.9, b = q + (noise(p / sx * 1.7, q / sy * 1.7, seed + 6) - 0.5) * sy * 0.9;
      const u = a / sx, v = b / sy;
      return (fbm(u * 0.86 + v * 0.5, v * 0.86 - u * 0.5, seed) + fbm(u * 0.6 - v * 0.8, v * 0.6 + u * 0.8, seed + 40)) / 2;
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

const quad = () => new MeshGeometry({
  positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
});
const setQuad = (g: MeshGeometry, w: number, h: number) => { g.positions = new Float32Array([0, 0, w, 0, w, h, 0, h]); };

export class Engine {
  private readonly abort = new AbortController();
  private readonly cleanups: (() => void)[] = [];
  private raf = 0;
  private last = 0;
  private clock = 0;
  private frame = 0;

  private readonly scene = new Container();
  private readonly world = new Container();
  private readonly shadows = new Container();
  private readonly objects = new Container({ sortableChildren: true });
  private readonly screen = new Container();
  private readonly target = RenderTexture.create({ width: 16, height: 16, scaleMode: "nearest", antialias: false });
  private readonly output = RenderTexture.create({ width: 16, height: 16, scaleMode: "nearest", antialias: false, dynamic: true });
  private readonly blit = new PixiSprite({ texture: this.output, roundPixels: true });

  private readonly waterQuad = quad();
  private readonly gradeQuad = quad();
  private readonly waterMesh: Mesh<MeshGeometry, Shader>;
  private readonly gradeMesh: Mesh<MeshGeometry, Shader>;
  private readonly paletteBytes = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4);
  private readonly paletteSource = source(this.paletteBytes, PALETTE_SIZE, PALETTE_ROWS);

  private readonly terrain: TerrainBake;
  private readonly atlas = new Atlas();
  private readonly tuftFrames: Texture[][];
  private readonly petalFrames: Texture[];
  private readonly tufts: Tuft[] = [];
  private readonly petals: Petal[] = [];
  private tuftLayer!: ParticleContainer;
  private petalLayer!: ParticleContainer;
  private readonly placed: Placed[] = [];
  private lit = false;

  /** Camera center in art pixels; fractional. Only the final blit ever sees the fraction. */
  private cam = { x: -4, y: 164 };
  private velocity = { x: 0, y: 0 };
  private dragging = false;
  private keys = new Set<string>();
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
    const t0 = performance.now(), world = sliceWorld(), state = store.getState();
    this.zoom = state.zoom;
    this.grade = gradeAt(state.hour);
    this.lit = this.grade.glow > 0.3;

    // --- art -------------------------------------------------------------
    // Particles first: they must share one atlas page.
    this.tuftFrames = Array.from({ length: TUFT_VARIANTS }, (_, v) =>
      Array.from({ length: TUFT_FRAMES }, (_, f) => this.atlas.get(`tuft:${v}:${f}`, () => tuftSprite(v, f)).texture));
    this.petalFrames = Array.from({ length: 4 }, (_, f) => this.atlas.get(`petal:${f}`, () => petalSprite(f)).texture);

    const t = (this.terrain = bakeTerrain(world));
    const groundBytes = indexBytes(t.bmp);
    t.shade.forEach((v, i) => { if (v) groundBytes[i * 4 + 1] = 64; });
    const ground = new Texture({ source: source(groundBytes, t.bmp.w, t.bmp.h) });
    const shoreBytes = new Uint8Array(t.shore.length * 4).fill(255);
    t.shore.forEach((d, i) => (shoreBytes[i * 4] = d));
    const shore = source(shoreBytes, t.bmp.w, t.bmp.h), pattern = source(patternBytes(), 256, 256);
    this.cleanups.push(() => { ground.destroy(true); shore.destroy(); pattern.destroy(); });

    // --- scene -----------------------------------------------------------
    this.waterMesh = new Mesh({
      geometry: this.waterQuad,
      shader: Shader.from({
        ...WATER,
        resources: {
          water: {
            uOrigin: { value: new Float32Array(2), type: "vec2<f32>" }, uShoreOrigin: { value: new Float32Array([t.x0, t.y0]), type: "vec2<f32>" },
            uFrame: { value: 0, type: "f32" }, uWaterIndex: { value: R.water[0], type: "f32" }, uFoamIndex: { value: R.plaster[4], type: "f32" },
          },
          uShore: shore, uPattern: pattern,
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
    const land = new PixiSprite({ texture: ground, x: t.x0, y: t.y0 });
    this.world.addChild(land);
    this.plantGrass(world.props.map((p) => ({ ...p, a: p.a * TILE, b: p.b * TILE })));
    this.world.addChild(this.shadows, this.objects);
    for (const p of world.props) this.addProp(p.item, p.a * TILE, p.b * TILE, p.variant);
    this.placeLamps();
    this.addPetals();
    this.scene.addChild(this.waterMesh, this.world);
    this.screen.addChild(this.blit);

    // --- wiring ----------------------------------------------------------
    host.appendChild(renderer.canvas);
    renderer.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none;cursor:grab";
    this.applySeason();
    this.writeGrade();
    this.listen();
    this.resize();
    for (let i = 0; i < 400; i++) this.stepPetals(TICK); // start with petals already in the air and on the ground
    this.raf = requestAnimationFrame(this.loop);
    store.setState({ ready: true });
    if (process.env.NODE_ENV === "development") console.info(`island ready in ${Math.round(performance.now() - t0)} ms (${renderer.name})`);
  }

  // --- building the scene -------------------------------------------------

  private pixelOf(a: number, b: number): { x: number; y: number } {
    return { x: Math.round(a - b), y: Math.round((a + b) / 2 - this.terrain.height(a, b)) };
  }

  /** The sprite an object shows now: way it sways, lamps on or off, snow or not. */
  private lookUp(p: Pick<Placed, "item" | "variant" | "frame">) {
    const d = def(p.item), winter = this.store.getState().season === "winter", lit = this.lit && d.lights.length > 0;
    return this.atlas.get(`${p.item}:${p.variant}:${p.frame}:${lit ? "lit" : ""}:${winter ? "winter" : ""}`, () => d.draw({ variant: p.variant, frame: p.frame, lit, winter }));
  }
  private redress(): void {
    for (const p of this.placed) p.sprite.texture = this.lookUp(p).texture;
  }

  private addProp(item: ItemId, a: number, b: number, variant: number): void {
    const e = this.lookUp({ item, variant, frame: 0 }), { x, y } = this.pixelOf(a, b), { footprint } = def(item);
    const sprite = new PixiSprite({ texture: e.texture, x: x - e.ax, y: y - e.ay });
    // Sort by the footprint's front corner in tile space.
    sprite.zIndex = a + footprint.a1 + b + footprint.b1;
    this.objects.addChild(sprite);
    this.placed.push({ sprite, item, variant, frame: 0, a, b });
    if (!def(item).shades) return;
    const s = this.atlas.get(`shadow:${item}:${variant}`, () => drawShadow(item, variant)!, true);
    this.shadows.addChild(new PixiSprite({ texture: s.texture, x: x - s.ax, y: y - s.ay, blendMode: "add" }));
  }

  private placeLamps(): void {
    const lights = this.gradeMesh.shader!.resources.grade.uniforms.uLights as Float32Array;
    this.placed.flatMap((p) => def(p.item).lights.map((l) => {
      const { x, y } = this.pixelOf(p.a, p.b);
      return [x + l.a - l.b, y + (l.a + l.b) / 2 - l.z, l.r, 1];
    })).slice(0, MAX_LAMPS).forEach((l, i) => lights.set(l, i * 4));
  }

  private plantGrass(props: { item: ItemId; a: number; b: number }[]): void {
    /** Keep tufts out from under props. */
    const covered = (a: number, b: number) => props.some((p) => {
      const f = def(p.item).footprint;
      return a > p.a + f.a0 - 2 && a < p.a + f.a1 + 4 && b > p.b + f.b0 - 2 && b < p.b + f.b1 + 4;
    });
    const t = this.terrain, w = t.bmp.w;
    // ponytail: tufts live in one flat layer under the props; planting keeps them clear of footprints. Later phases sort them per chunk.
    this.tuftLayer = new ParticleContainer({ dynamicProperties: { position: false, vertex: false, uvs: true, rotation: false, color: false }, texture: this.tuftFrames[0][0] });
    const spots: Tuft[] = [];
    for (let gy = 0; gy < t.bmp.h / 5; gy++)
      for (let gx = 0; gx < w / 8; gx++) {
        const px = gx * 8 + Math.floor(hash(gx, gy, 101) * 7), py = gy * 5 + Math.floor(hash(gx, gy, 102) * 4), i = py * w + px;
        if (t.kind[i] !== Kind.Grass || t.kind[i + 3] !== Kind.Grass || t.kind[i - 3] !== Kind.Grass) continue;
        const a = t.groundA[i], b = t.groundB[i];
        // Meadows: tufts gather in patches and thin out between them.
        if (hash(gx, gy, 103) > (fbm(a / 30, b / 30, 104) - 0.44) * 2.6) continue;
        if (py > 14 && [3, 6, 9].some((d) => t.kind[i - d * w] === Kind.Cliff)) continue;
        if (covered(a, b)) continue;
        const flower = noise(a / 20, b / 20, 105) > 0.66 && hash(gx, gy, 106) > 0.5;
        const variant = flower ? 5 : Math.floor(hash(gx, gy, 107) * 5);
        spots.push({ p: new Particle({ texture: this.tuftFrames[variant][1], x: px + t.x0 - 10, y: py + t.y0 - 10 }), a, b, variant, frame: 1 });
      }
    for (const s of spots) { this.tufts.push(s); this.tuftLayer.addParticle(s.p); }
    this.world.addChild(this.tuftLayer);
  }

  private addPetals(): void {
    this.petalLayer = new ParticleContainer({ dynamicProperties: { position: true, vertex: false, uvs: true, rotation: false, color: false }, texture: this.petalFrames[0] });
    for (let i = 0; i < PETALS; i++) {
      const p = new Particle({ texture: this.petalFrames[0], x: -9999, y: -9999 });
      this.petalLayer.addParticle(p);
      this.petals.push({ p, x: 0, y: 0, z: -1, a: 0, b: 0, spin: i, rest: Math.random() * 14 });
    }
    this.world.addChild(this.petalLayer);
  }

  // --- wind ---------------------------------------------------------------

  /** Gust fronts roll along +a. Everything that sways reads this one field, so motion travels. */
  private wind(a: number, b: number): number {
    if (this.still.matches) return 0.2; // reduced motion: no gusts
    const t = this.clock;
    const front = noise((a + b * 0.35) / 52 - t * 0.62, (b - a * 0.2) / 95 + t * 0.05, 7);
    return this.store.getState().wind * (0.2 + 1.5 * Math.max(0, front - 0.42) * 1.7 + 0.16 * Math.sin(t * 2.1 + (a + b) / 19));
  }

  private stepPetals(dt: number): void {
    const t = this.placed.find((p) => p.item === "sakura");
    if (!t) return;
    for (const p of this.petals) {
      if (p.z > 0) {
        const gust = this.wind(p.a, p.b);
        p.a += (3 + gust * 13) * dt;
        p.b += (-1 + Math.sin(this.clock * 1.7 + p.spin) * 6) * dt;
        p.z -= (11 + Math.sin(this.clock * 2.6 + p.spin * 2) * 4) * dt;
        p.spin += dt * (4 + gust * 5);
        const ground = this.terrain.height(p.a, p.b);
        if (p.z <= ground) { p.z = 0; p.rest = 4 + Math.random() * 12; p.y = ground; }
        this.placePetal(p, Math.max(p.z, ground), Math.floor(p.spin) & 3);
      } else if ((p.rest -= dt) <= 0) {
        const r = Math.random() * 6.28, q = Math.sqrt(Math.random()) * 30;
        p.a = t.a + Math.cos(r) * q; p.b = t.b + Math.sin(r) * q;
        p.z = this.terrain.height(t.a, t.b) + 36 + Math.random() * 26;
      }
    }
  }
  private placePetal(p: Petal, z: number, f: number): void {
    p.p.x = Math.round(p.a - p.b) - 2;
    p.p.y = Math.round((p.a + p.b) / 2 - z) - 2;
    p.p.texture = this.petalFrames[f];
  }

  private animate(): void {
    this.frame++;
    for (const t of this.tufts) {
      const f = Math.max(0, Math.min(TUFT_FRAMES - 1, Math.round(this.wind(t.a, t.b) * 2.6 + 0.5)));
      if (f !== t.frame) { t.frame = f; t.p.texture = this.tuftFrames[t.variant][f]; }
    }
    this.tuftLayer.update();
    if (this.frame % 3 === 0) {
      for (const p of this.placed) {
        const { frames } = def(p.item);
        if (frames < 2) continue;
        const goal = Math.max(0, Math.min(frames - 1, Math.round(this.wind(p.a, p.b) * 2.6)));
        if (goal === p.frame) continue;
        p.frame += Math.sign(goal - p.frame);
        p.sprite.texture = this.lookUp(p).texture;
      }
    }
    this.stepPetals(TICK);
    this.petalLayer.update();
  }

  // --- look ---------------------------------------------------------------

  private applySeason(): void {
    const { season } = this.store.getState();
    this.petalLayer.visible = !this.still.matches && (season === "spring" || season === "autumn");
    this.redress();
  }
  /** Recolor for the hour. Lamps and windows switch when the glow starts. */
  private writeGrade(): void {
    const { hour, season } = this.store.getState();
    writePalette(this.paletteBytes, this.grade, season);
    this.paletteSource.update();
    this.gradeMesh.shader!.resources.grade.uniforms.uGlow = this.grade.glow;
    this.hourWritten = hour;
    const lit = this.grade.glow > 0.3;
    if (lit !== this.lit) { this.lit = lit; this.redress(); }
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

  // --- camera and input ---------------------------------------------------

  /** Device pixels per art pixel. Always an integer, also on fractional-DPR screens. */
  private get scale(): number { return Math.max(1, Math.round(this.zoom * devicePixelRatio)); }

  private resize = (): void => {
    const w = Math.max(1, Math.round(this.host.clientWidth * devicePixelRatio)), h = Math.max(1, Math.round(this.host.clientHeight * devicePixelRatio));
    this.renderer.resize(w, h);
    const s = this.scale, tw = Math.ceil(w / s) + 2, th = Math.ceil(h / s) + 2;
    this.target.resize(tw, th);
    this.output.resize(tw, th);
    setQuad(this.waterQuad, tw, th);
    setQuad(this.gradeQuad, tw, th);
    this.blit.scale.set(s);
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
    const spread = () => { const [p, q] = [...pointers.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.dragging = true;
      this.velocity = { x: 0, y: 0 };
      el.style.cursor = "grabbing";
      if (pointers.size === 2) pinch = spread();
    }, { signal });
    el.addEventListener("pointermove", (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const k = devicePixelRatio / this.scale / pointers.size, dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY;
      this.cam.x -= dx; this.cam.y -= dy;
      this.velocity = { x: this.velocity.x * 0.6 - dx * 24, y: this.velocity.y * 0.6 - dy * 24 };
      if (pointers.size === 2) {
        const ratio = spread() / pinch;
        if (ratio > 1.3 || ratio < 0.77) {
          const [a, b] = [...pointers.values()], r = this.host.getBoundingClientRect();
          anchor = [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top];
          pinch = spread();
          store.getState().setZoom(this.zoom + (ratio > 1 ? 1 : -1));
          anchor = undefined;
        }
      }
    }, { signal });
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) { this.dragging = false; el.style.cursor = "grab"; }
    };
    for (const type of ["pointerup", "pointercancel"] as const) el.addEventListener(type, up, { signal });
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
    const typing = (e: Event) => e.target instanceof HTMLInputElement;
    addEventListener("keydown", (e) => { if (!typing(e) && !e.metaKey && !e.ctrlKey) this.keys.add(e.key.toLowerCase()); }, { signal });
    addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()), { signal });
    addEventListener("blur", () => this.keys.clear(), { signal });

    const watch = new ResizeObserver(this.resize);
    watch.observe(this.host);
    this.cleanups.push(() => watch.disconnect(), store.subscribe((s, prev) => {
      if (s.zoom !== prev.zoom) this.zoomTo(s.zoom, ...(anchor ?? []));
      if (s.season !== prev.season) { this.applySeason(); this.writeGrade(); }
    }));
  }

  private moveCamera(dt: number): void {
    const has = (...k: string[]) => (k.some((x) => this.keys.has(x)) ? 1 : 0);
    const kx = has("d", "arrowright") - has("a", "arrowleft"), ky = has("s", "arrowdown") - has("w", "arrowup");
    if (kx || ky) this.velocity = { x: kx * 170, y: ky * 170 };
    if (!this.dragging) {
      this.cam.x += this.velocity.x * dt;
      this.cam.y += this.velocity.y * dt;
      const drag = this.still.matches ? 0 : Math.exp(-dt * 6);
      this.velocity.x *= drag; this.velocity.y *= drag;
    }
    this.cam.x = Math.max(-300, Math.min(300, this.cam.x));
    this.cam.y = Math.max(20, Math.min(340, this.cam.y));
  }

  // --- frame ----------------------------------------------------------------

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    this.moveCamera(dt);
    this.passTime(dt);
    this.clock += dt;
    while (this.frame * TICK < this.clock) this.animate();
    this.draw();
  };

  private draw(): void {
    const s = this.scale, { width, height } = this.renderer;
    const left = this.cam.x - width / s / 2, top = this.cam.y - height / s / 2, ix = Math.floor(left), iy = Math.floor(top);
    this.world.position.set(-ix, -iy);
    const water = this.waterMesh.shader!.resources.water.uniforms, grade = this.gradeMesh.shader!.resources.grade.uniforms;
    water.uOrigin.set([ix, iy]);
    water.uFrame = this.frame >> 1;
    grade.uOrigin.set([ix, iy]);
    grade.uCloud.set([-Math.floor(this.clock * 9) + 4096 * 2, -Math.floor(this.clock * 3) + 4096]);
    grade.uCover = this.store.getState().clouds;
    this.atlas.flush();
    this.renderer.render({ container: this.scene, target: this.target, clear: true, clearColor: [0, 0, 0, 1] });
    this.renderer.render({ container: this.gradeMesh, target: this.output, clear: true });
    this.blit.position.set(-Math.round((left - ix) * s), -Math.round((top - iy) * s));
    this.renderer.render({ container: this.screen, clear: true });
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.cleanups.forEach((f) => f());
    this.renderer.canvas.remove();
    this.scene.destroy({ children: true });
    this.gradeMesh.destroy();
    this.screen.destroy({ children: true });
    this.target.destroy(true);
    this.output.destroy(true);
    this.paletteSource.destroy();
    this.atlas.destroy();
    this.renderer.destroy();
    this.store.setState({ ready: false });
  }
}
