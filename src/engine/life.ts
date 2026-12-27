import { Container, Particle, ParticleContainer, Sprite as PixiSprite, type Texture } from "pixi.js";
import { BIRD_FRAMES, birdSprite, butterflySprite, DIRECTIONS, dropSprite, fireflySprite, KOI_FRAMES, koiSprite, RIPPLE_FRAMES, rippleSprite, smokeSprite } from "../art/critters";
import { dotSprite } from "../art/fish";
import { petalSprite, puffSprite } from "../art/grass";
import { Bitmap } from "../art/bitmap";
import { hash } from "../art/noise";
import { def, type ItemId } from "../art/registry";
import type { Terrain } from "../art/terrain";
import type { Season } from "../art/palette";
import type { Atlas, AtlasEntry } from "./atlas";
import type { Climate } from "./weather";
import { Mat } from "./world";

const OFF = -99999;
const PETALS = 60, PUFFS = 24, SMOKE = 22, BUGS = 14, DROPS = 260, RINGS = 34;
/** Pixels of rod and fishing line. */
const ROD = 12, LINE = 46;
const KOI = 12, FLOCKS = 3, FLOCK = 4;

export type Seen = { item: ItemId; facing: number; a: number; b: number; x: number; y: number; entry: AtlasEntry };
export type Scene = {
  terrain: Terrain; atlas: Atlas; climate: Climate;
  objects: Container; shadows: Container;
  wind(a: number, b: number): number;
  /** Objects on screen. */
  seen(): Seen[];
  covered(a: number, b: number): boolean;
  /** On screen, in world pixels. */
  view: { x: number; y: number; w: number; h: number };
  /** People and pointers that birds keep away from, in world pixels. */
  scares(): { x: number; y: number; r: number }[];
};
type Point = { x: number; y: number };
type Koi = { sprite: PixiSprite; a: number; b: number; t: number; turn: number; speed: number; kind: number; age: number };
type Bird = { sprite: PixiSprite; shadow: PixiSprite; a: number; b: number; z: number; va: number; vb: number; vz: number; beat: number; perch: { a: number; b: number; z: number; top: number } | null; sitting: number; kind: number };
type Flock = { birds: Bird[]; state: "away" | "coming" | "resting" | "leaving"; clock: number; heading: number };

/** Everything that moves by itself. Runs on the 12 Hz animation beat, whole pixels only. */
export class Life {
  /** Under the ground layer, over the water. */
  readonly under = new Container();
  /** Over everything. */
  readonly bits: ParticleContainer;
  private readonly tex: Record<"petal" | "puff" | "smoke" | "drop" | "ripple" | "fly" | "dot", Texture[]>;
  private readonly wings: Texture[][];
  private readonly petals: { p: Particle; z: number; a: number; b: number; spin: number; rest: number }[] = [];
  private readonly puffs: { p: Particle; x: number; y: number; vx: number; age: number }[] = [];
  private readonly smoke: { p: Particle; x: number; y: number; age: number }[] = [];
  private readonly bugs: { p: Particle; x: number; y: number; tx: number; ty: number; kind: number; seed: number; on: boolean }[] = [];
  private readonly drops: { p: Particle; x: number; y: number; end: number; kind: number }[] = [];
  private readonly rings: { p: Particle; x: number; y: number; frame: number; last: number }[] = [];
  private readonly koi: Koi[] = [];
  private readonly flocks: Flock[];
  private readonly dots: Particle[] = [];
  /** Rod from hand to tip, then line to the float; world pixels. */
  tackle: { hand: Point; tip: Point; float: Point; slack: number } | null = null;
  private readonly lure = { a: 0, b: 0, time: 0 };
  private beat = 0;

  constructor(private readonly s: Scene) {
    const { atlas } = s, set = (name: string, n: number, draw: (i: number) => ReturnType<typeof petalSprite>, tint = 0) =>
      Array.from({ length: n }, (_, i) => atlas.get(`${name}:${i}`, () => draw(i), { tight: false, tint }).texture);
    this.tex = { petal: set("petal", 4, petalSprite), puff: set("puff", 4, puffSprite), smoke: set("smoke", 4, smokeSprite), drop: set("drop", 7, dropSprite), ripple: set("ripple", RIPPLE_FRAMES, rippleSprite), fly: set("firefly", 3, fireflySprite, 4), dot: set("dot", 2, dotSprite) };
    this.wings = [0, 1, 2, 3].map((k) => set(`wings${k}`, 3, (f) => butterflySprite(f, k)));
    this.bits = new ParticleContainer({ dynamicProperties: { position: true, vertex: true, uvs: true, rotation: false, color: false }, texture: this.tex.petal[0] });
    const bit = () => { const p = new Particle({ texture: this.tex.petal[0], x: OFF, y: 0 }); this.bits.addParticle(p); return p; };
    for (let i = 0; i < RINGS; i++) this.rings.push({ p: bit(), x: 0, y: 0, frame: 99, last: 0 });
    for (let i = 0; i < SMOKE; i++) this.smoke.push({ p: bit(), x: 0, y: 0, age: 99 });
    for (let i = 0; i < PETALS; i++) this.petals.push({ p: bit(), z: 0, a: 0, b: 0, spin: i, rest: Math.random() * 9 });
    for (let i = 0; i < PUFFS; i++) this.puffs.push({ p: bit(), x: 0, y: 0, vx: 0, age: 9 });
    for (let i = 0; i < BUGS; i++) this.bugs.push({ p: bit(), x: 0, y: 0, tx: 0, ty: 0, kind: i % 4, seed: Math.random() * 9, on: false });
    for (let i = 0; i < DROPS; i++) this.drops.push({ p: bit(), x: 0, y: 0, end: -1, kind: 0 });
    for (let i = 0; i < ROD + LINE; i++) this.dots.push(bit());
    const shade = atlas.get("birdshade", () => { const bmp = new Bitmap(6, 3); for (const [x, y] of [[1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [2, 2], [3, 2]]) bmp.set(x, y, 1); return { bmp, ax: 3, ay: 1 }; }, { shade: true, tight: false }).texture;
    this.flocks = Array.from({ length: FLOCKS }, (_, f): Flock => ({
      state: "away", clock: 2 + f * 9, heading: 0,
      birds: Array.from({ length: FLOCK }, (): Bird => ({
        sprite: s.objects.addChild(new PixiSprite({ visible: false })), shadow: s.shadows.addChild(new PixiSprite({ texture: shade, blendMode: "add", visible: false })),
        a: 0, b: 0, z: 0, va: 0, vb: 0, vz: 0, beat: Math.floor(Math.random() * 4), perch: null, sitting: 0, kind: f % 2,
      })),
    }));
  }

  // --- things other code can cause ------------------------------------------------------------------

  /** Dust around something landing at a world pixel. */
  dust(x: number, y: number, half: number): void {
    let n = 0;
    for (const d of this.puffs) if (d.age > 3 && n < 7) { const side = (n / 6) * 2 - 1; Object.assign(d, { x: x + side * half, y: y + 2 + (1 - Math.abs(side)) * half * 0.45, vx: side * 1.6, age: 0 }); n++; }
  }
  splash(x: number, y: number): void { this.ring(x, y, 3); this.ring(x, y, 0); }
  /** A burst of petals out of the air. */
  shower(a: number, b: number, h: number): void {
    let n = 0;
    for (const p of this.petals) if (p.z <= 0 && n++ < 34) { p.a = a + (Math.random() - 0.5) * 90; p.b = b + (Math.random() - 0.5) * 90; p.z = h + 44 + Math.random() * 40; }
  }
  /** Crumbs on the water: fish gather, and come out of the deep if none are near. */
  feed(a: number, b: number): void {
    Object.assign(this.lure, { a, b, time: 9 });
    this.ring(a - b, (a + b) / 2, 3);
    let near = this.koi.filter((k) => Math.hypot(k.a - a, k.b - b) < 90).length;
    for (let i = 0; near < 5 && i < 60; i++) {
      const t = Math.random() * 6.28, r = 14 + Math.random() * 46;
      if (this.isDeep(a + Math.cos(t) * r, b + Math.sin(t) * r)) { this.hatch(a + Math.cos(t) * r, b + Math.sin(t) * r); near++; }
    }
  }
  startle(x: number, y: number, r: number): void {
    for (const f of this.flocks) if (f.state === "resting" && f.birds.some((b) => Math.hypot(b.a - b.b - x, ((b.a + b.b) / 2 - b.z - y) * 1.4) < r)) this.leave(f);
  }

  // --- helpers ---------------------------------------------------------------------------------------

  private inView(x: number, y: number, m = 0): boolean {
    const v = this.s.view;
    return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m;
  }
  private put(p: Particle, t: Texture, x: number, y: number): void {
    p.texture = t;
    p.x = Math.round(x) - (t.width >> 1);
    p.y = Math.round(y) - (t.height >> 1);
  }
  private ring(x: number, y: number, first: number): void {
    const r = this.rings.find((q) => q.frame > q.last);
    if (r) Object.assign(r, { x, y, frame: first, last: first < 3 ? 2 : RIPPLE_FRAMES - 1 });
  }
  /** Fresh water with room around it for a fish. */
  private isDeep(a: number, b: number): boolean {
    const { terrain } = this.s;
    if (terrain.freshAt(a, b) === 0 || terrain.height(a, b)) return false;
    for (const [p, q] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) if (terrain.mat(a + p, b + q) !== Mat.Water) return false;
    return true;
  }

  // --- the beat ------------------------------------------------------------------------------------------

  step(dt: number, season: Season, night: number, calm: boolean): void {
    this.beat++;
    const { climate } = this.s;
    this.stepPetals(dt, season, calm);
    this.stepWeather(climate, calm);
    this.stepSmoke();
    this.stepKoi(dt, season);
    if (!calm) { this.stepBugs(season, night, climate); this.stepBirds(dt, night, climate); }
    for (const d of this.puffs) {
      if (d.age > 5) continue;
      const f = Math.floor(d.age);
      if (f > 3) d.p.x = OFF; else this.put(d.p, this.tex.puff[f], d.x, d.y - d.age);
      d.x += d.vx; d.age += 0.7;
    }
    for (const r of this.rings) {
      if (r.frame > r.last) { r.p.x = OFF; continue; }
      this.put(r.p, this.tex.ripple[Math.floor(r.frame)], r.x, r.y);
      r.frame += r.last < 3 ? 1 : 0.4;
    }
    this.drawTackle();
    this.bits.update();
  }
  private drawTackle(): void {
    const t = this.tackle;
    this.dots.forEach((p, i) => {
      if (!t) { p.x = OFF; return; }
      const rod = i < ROD, u = rod ? i / (ROD - 1) : (i - ROD) / (LINE - 1), from = rod ? t.hand : t.tip, to = rod ? t.tip : t.float;
      p.texture = this.tex.dot[rod ? 1 : 0];
      p.x = Math.round(from.x + (to.x - from.x) * u);
      p.y = Math.round(from.y + (to.y - from.y) * u + (rod ? -Math.sin(u * Math.PI) * 1.5 : Math.sin(u * Math.PI) * t.slack));
    });
  }

  private stepPetals(dt: number, season: Season, calm: boolean): void {
    const falling = !calm && (season === "spring" || season === "autumn"), trees = falling ? this.s.seen().filter((p) => p.item === "sakura") : [], { gale } = this.s.climate;
    for (const p of this.petals) {
      if (p.z > 0) {
        const gust = this.s.wind(p.a, p.b);
        p.a += (3 + gust * 13) * dt;
        p.b += (-1 + Math.sin(this.beat * 0.14 + p.spin) * 6) * dt;
        p.z -= (11 - gale * 5 + Math.sin(this.beat * 0.21 + p.spin * 2) * 4) * dt;
        p.spin += dt * (4 + gust * 5);
        const ground = this.s.terrain.height(p.a, p.b), z = Math.max(p.z, ground);
        if (p.z <= ground) { p.z = 0; p.rest = 3 + Math.random() * 9 * (1 - gale * 0.7); }
        this.put(p.p, this.tex.petal[Math.floor(p.spin) & 3], p.a - p.b, (p.a + p.b) / 2 - z);
      } else if ((p.rest -= dt) <= 0) {
        p.p.x = OFF;
        if (!trees.length) { p.rest = 1; continue; }
        const t = trees[Math.floor(Math.random() * trees.length)], r = Math.random() * 6.28, q = Math.sqrt(Math.random()) * 30;
        p.a = t.a + Math.cos(r) * q; p.b = t.b + Math.sin(r) * q;
        p.z = this.s.terrain.height(t.a, t.b) + 36 + Math.random() * 26;
      }
    }
  }

  /** Rain and snow share one pool. Each drop lives in the world, so panning passes through the weather. */
  private stepWeather({ rain, snow, gale, ash }: Climate, calm: boolean): void {
    const v = this.s.view, wet = rain > snow, share = Math.min(1, (v.w * v.h) / 260000), want = Math.floor(DROPS * Math.max(rain, snow * 0.8, ash) * share * (calm ? 0.25 : 1));
    this.drops.forEach((d, i) => {
      if (d.end < d.y || !this.inView(d.x, d.y, 50)) {
        if (d.end >= 0 && d.end < d.y && d.kind < 2 && this.inView(d.x, d.end) && i % 2 === 0) this.ring(d.x, d.end, 0);
        if (i >= want) { d.end = -1; d.y = 0; d.p.x = OFF; return; }
        d.kind = wet ? i % 3 ? 0 : 1 : ash > snow ? i % 3 ? 6 : 5 : i % 3 ? 3 : 2;
        d.x = v.x + Math.random() * (v.w + 60);
        d.end = v.y + Math.random() * (v.h + 20);
        d.y = d.end - (wet ? 20 + Math.random() * 160 : 10 + Math.random() * 130);
      }
      if (d.kind < 2) { d.y += 17; d.x -= 7 + gale * 4; }
      else { d.y += 1.6 + (i % 3) * 0.5; d.x += Math.sin(this.beat * 0.16 + i) * 0.9 + 0.3 + gale * 3; }
      this.put(d.p, this.tex.drop[d.kind], d.x, d.y);
    });
  }

  private stepSmoke(): void {
    const homes = this.beat % 5 === 0 ? this.s.seen().filter((p) => def(p.item).smoke) : [];
    for (const h of homes) {
      const s = this.smoke.find((q) => q.age > 26), at = def(h.item).smoke!, [a, b] = h.facing % 2 ? [at.b, at.a] : [at.a, at.b];
      if (s) Object.assign(s, { x: h.x + a - b, y: h.y + (a + b) / 2 - at.z, age: 0 });
    }
    for (const s of this.smoke) {
      if (s.age > 26) { s.p.x = OFF; continue; }
      const x = s.x, y = s.y;
      s.y -= 1.25; s.x += 0.25 + this.s.wind(y + x / 2, y - x / 2) * 1.3; s.age++;
      this.put(s.p, this.tex.smoke[Math.min(3, s.age >> 3)], s.x, s.y);
    }
  }

  private hatch(a: number, b: number): void {
    if (this.koi.length >= KOI) { const k = this.koi.shift()!; k.sprite.destroy(); }
    this.koi.push({ sprite: this.under.addChild(new PixiSprite()), a, b, t: Math.random() * 6.28, turn: 0, speed: 6, kind: Math.floor(Math.random() * 3), age: 0 });
  }
  /** Too little water for fish that can be seen. */
  dry = false;
  private stepKoi(dt: number, season: Season): void {
    if (this.dry) { for (const k of this.koi.splice(0)) k.sprite.destroy(); return; }
    const v = this.s.view;
    this.lure.time -= dt;
    for (let i = this.koi.length - 1; i >= 0; i--) if (!this.inView(this.koi[i].a - this.koi[i].b, (this.koi[i].a + this.koi[i].b) / 2, 130)) { this.koi[i].sprite.destroy(); this.koi.splice(i, 1); }
    // Look for more water a few guesses at a time.
    for (let i = 0; i < 3 && this.koi.length < (season === "winter" ? 4 : KOI - 3); i++) {
      const x = v.x + Math.random() * v.w, y = v.y + Math.random() * v.h, a = y + x / 2, b = y - x / 2;
      if (this.isDeep(a, b)) this.hatch(a, b);
    }
    this.koi.forEach((k, i) => {
      const hungry = this.lure.time > 0 && Math.hypot(this.lure.a - k.a, this.lure.b - k.b) < 130;
      if (hungry) {
        // Circle the crumbs closely instead of piling onto one pixel.
        const goal = Math.atan2(this.lure.b + Math.sin(i * 2.4 + this.beat * 0.12) * 7 - k.b, this.lure.a + Math.cos(i * 2.4 + this.beat * 0.12) * 7 - k.a), d = Math.atan2(Math.sin(goal - k.t), Math.cos(goal - k.t));
        k.turn = Math.max(-5, Math.min(5, d * 5));
        k.speed += (24 - k.speed) * 0.2;
        if (this.beat % 9 === i % 9 && Math.hypot(this.lure.a - k.a, this.lure.b - k.b) < 16) this.ring(k.a - k.b, (k.a + k.b) / 2, 3);
      } else {
        if (Math.random() < 0.09) k.turn = (Math.random() - 0.5) * 2.4;
        k.speed += ((Math.random() < 0.03 ? 22 : 8) - k.speed) * 0.08;
      }
      // Feel ahead and turn from the bank.
      const free = (t: number) => this.isDeep(k.a + Math.cos(t) * 12, k.b + Math.sin(t) * 12);
      if (!free(k.t)) k.turn = free(k.t + 0.9) ? 4.5 : free(k.t - 0.9) ? -4.5 : 6;
      k.t += k.turn * dt;
      const a = k.a + Math.cos(k.t) * k.speed * dt, b = k.b + Math.sin(k.t) * k.speed * dt;
      if (this.s.terrain.mat(a, b) === Mat.Water) { k.a = a; k.b = b; }
      k.age++;
      const dir = ((Math.round((Math.atan2((Math.cos(k.t) + Math.sin(k.t)) / 2 / 0.62, Math.cos(k.t) - Math.sin(k.t)) / (Math.PI * 2)) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
      const f = [0, 1, 2, 1][Math.floor(this.beat / (k.speed > 14 ? 1 : 2) + i) & 3] % KOI_FRAMES;
      // Rising from below: every other pixel first.
      const e = this.s.atlas.get(`koi:${dir}:${f}:${k.kind}:${k.age < 10}`, () => koiSprite(dir, f, k.kind), { sheer: k.age < 10 });
      k.sprite.texture = e.texture;
      k.sprite.position.set(Math.round(k.a - k.b) - e.ax, Math.round((k.a + k.b) / 2) - e.ay);
    });
  }

  /** Butterflies by day, fireflies by night. */
  private stepBugs(season: Season, night: number, { rain, snow, ash }: Climate): void {
    const dark = night > 0.7, wet = ash > 0.3 || rain > 0.3 || snow > 0.3, out = !wet && season !== "winter" && (dark ? season !== "autumn" : season !== "autumn" && night < 0.3);
    const v = this.s.view, flowers = out && !dark ? this.s.seen().filter((p) => p.item === "flowers" && this.inView(p.x, p.y)) : [];
    const count = !out ? 0 : dark ? BUGS : Math.min(7, flowers.length * 2);
    this.bugs.forEach((b, i) => {
      if (i >= count) { b.on = false; b.p.x = OFF; return; }
      if (!b.on || !this.inView(b.x, b.y, 60)) {
        const f = flowers[Math.floor(Math.random() * flowers.length)];
        b.x = dark ? v.x + Math.random() * v.w : f.x; b.y = dark ? v.y + Math.random() * v.h : f.y - 8;
        b.tx = b.x; b.ty = b.y; b.on = true;
      }
      if (Math.hypot(b.tx - b.x, b.ty - b.y) < 4) {
        const f = !dark && Math.random() < 0.5 ? flowers[Math.floor(Math.random() * flowers.length)] : null, reach = dark ? 26 : 44;
        b.tx = f && Math.hypot(f.x - b.x, f.y - b.y) < 170 ? f.x + (Math.random() - 0.5) * 16 : b.x + (Math.random() - 0.5) * reach * 2;
        b.ty = f && Math.hypot(f.x - b.x, f.y - b.y) < 170 ? f.y - 6 : b.y + (Math.random() - 0.5) * reach;
      }
      const d = Math.hypot(b.tx - b.x, b.ty - b.y) || 1, pace = dark ? 0.55 : 1.7;
      b.x += ((b.tx - b.x) / d) * pace; b.y += ((b.ty - b.y) / d) * pace;
      const t = this.beat + b.seed * 7;
      if (dark) {
        // Slow pulse: bright, dim, dark.
        const p = Math.floor(t * 0.5) % 12;
        if (p > 8) b.p.x = OFF; else this.put(b.p, this.tex.fly[p > 2 && p < 6 ? 0 : p > 0 && p < 8 ? 1 : 2], b.x, b.y);
      } else this.put(b.p, this.wings[b.kind][Math.floor(t) % 3], b.x, b.y + Math.sin(t * 0.8) * 2);
    });
  }

  // --- birds ----------------------------------------------------------------------------------------------

  /** Roof ridges, tree tops, or open grass near one spot on screen. */
  private perches(): Bird["perch"][] | null {
    const v = this.s.view, spots = this.s.seen().filter((p) => ["farmhouse", "kura", "shrine", "torii", "watermill"].includes(p.item) && this.inView(p.x, p.y - 30, -40));
    const roost = spots.length && Math.random() < 0.6 ? spots[Math.floor(Math.random() * spots.length)] : null;
    if (roost) {
      const { bmp, ax, ay } = roost.entry, h = this.s.terrain.height(roost.a, roost.b), out: Bird["perch"][] = [];
      for (let i = 0; i < FLOCK; i++) {
        const x = Math.floor(bmp.w * (0.34 + 0.32 * ((i + Math.random() * 0.7) / FLOCK)));
        let y = 0;
        while (y < bmp.h && !bmp.get(x, y)) y++;
        const X = roost.x - ax + x, Y = roost.y - ay + y + 1, s = roost.y + 6 + h;
        // Same screen spot, at the depth of the building's front.
        out.push({ a: s + X / 2 , b: s - X / 2, z: s - Y, top: 60 });
      }
      return out;
    }
    for (let tries = 0; tries < 12; tries++) {
      const p = this.s.terrain.pick(v.x + v.w * (0.15 + Math.random() * 0.7), v.y + v.h * (0.2 + Math.random() * 0.55)), out: Bird["perch"][] = [];
      for (let i = 0; i < 14 && out.length < FLOCK; i++) {
        const a = p.a + (Math.random() - 0.5) * 60, b = p.b + (Math.random() - 0.5) * 60, m = this.s.terrain.mat(a, b), h = this.s.terrain.height(a, b);
        if (m >= Mat.Sand && m !== Mat.Rock && m !== Mat.Snow && h === p.h && !this.s.covered(a, b) && out.every((q) => Math.hypot(q!.a - a, q!.b - b) > 9)) out.push({ a, b, z: h, top: 0 });
      }
      if (out.length === FLOCK) return out;
    }
    return null;
  }
  private leave(f: Flock): void {
    f.state = "leaving"; f.clock = 7; f.heading = Math.random() * 6.28;
    for (const b of f.birds) { b.perch = null; b.vz = 26 + Math.random() * 14; b.sitting = 0; }
  }
  private stepBirds(dt: number, night: number, { rain, snow, ash }: Climate): void {
    const v = this.s.view, home = ash > 0.3 || night > 0.6 || rain > 0.4 || snow > 0.5;
    for (const s of this.s.scares()) this.startle(s.x, s.y, s.r);
    for (const f of this.flocks) {
      f.clock -= dt;
      if (f.state === "away") {
        if (f.clock > 0 || home) continue;
        const spots = this.perches(), side = Math.random() < 0.5 ? -1 : 1, x = v.x + v.w / 2 + side * (v.w / 2 + 70), y = v.y + v.h * (0.1 + Math.random() * 0.6);
        if (!spots) { f.clock = 4; continue; }
        f.state = "coming"; f.clock = 25;
        f.birds.forEach((b, i) => { const z = 90; b.a = y + z + x / 2 + hash(i, 1) * 30; b.b = y + z - x / 2 + hash(i, 2) * 30; b.z = z; b.va = 0; b.vb = 0; b.vz = 0; b.perch = spots[i]; b.sitting = 0; b.sprite.visible = b.shadow.visible = true; });
      }
      if (f.state === "coming" && (f.birds.every((b) => b.sitting) || f.clock <= 0)) { f.state = "resting"; f.clock = 14 + Math.random() * 22; }
      if (f.state === "resting" && (f.clock <= 0 || home)) this.leave(f);
      if (f.state === "leaving" && f.birds.every((b) => !this.inView(b.a - b.b, (b.a + b.b) / 2 - b.z, 60))) {
        f.state = "away"; f.clock = 8 + Math.random() * 22;
        for (const b of f.birds) b.sprite.visible = b.shadow.visible = false;
        continue;
      }
      const ca = f.birds.reduce((t, b) => t + b.a, 0) / FLOCK, cb = f.birds.reduce((t, b) => t + b.b, 0) / FLOCK;
      f.birds.forEach((b, i) => {
        if (b.sitting) {
          b.sitting++;
          this.drawBird(b, b.sitting % 40 < 8 && (b.sitting >> 1) % 2 && !b.perch?.top ? 5 : 4, i % 2 === 0);
          // Small hops while feeding on the ground.
          if (b.perch && !b.perch.top && Math.random() < 0.012) { const a = b.a + (Math.random() - 0.5) * 12, q = b.b + (Math.random() - 0.5) * 12; if (this.s.terrain.height(a, q) === b.z && this.s.terrain.mat(a, q) !== Mat.Water && !this.s.covered(a, q)) { b.a = a; b.b = q; } }
          return;
        }
        let ga: number, gb: number;
        if (b.perch) { ga = b.perch.a - b.a; gb = b.perch.b - b.b; } else { ga = Math.cos(f.heading) * 100 + (ca - b.a) * 0.4; gb = Math.sin(f.heading) * 100 + (cb - b.b) * 0.4; }
        const d = Math.hypot(ga, gb) || 1, pace = b.perch ? Math.min(74, 14 + d * 0.9) : 82;
        // Keep a little room between neighbours, except on the final approach.
        if (!b.perch || d > 34) for (const o of f.birds) if (o !== b) { const q = Math.hypot(o.a - b.a, o.b - b.b); if (q < 14 && q > 0) { ga += ((b.a - o.a) / q) * 24; gb += ((b.b - o.b) / q) * 24; } }
        const g = Math.hypot(ga, gb) || 1;
        b.va += ((ga / g) * pace - b.va) * 0.18; b.vb += ((gb / g) * pace - b.vb) * 0.18;
        const want = b.perch ? b.perch.z + Math.min(80, d * 0.55) : 130;
        b.vz += (Math.max(-46, Math.min(46, (want - b.z) * 1.6)) - b.vz) * 0.25;
        b.a += b.va * dt; b.b += b.vb * dt; b.z += b.vz * dt;
        if (b.perch && d < 7) { b.a = b.perch.a; b.b = b.perch.b; b.z = b.perch.z; b.sitting = 1; }
        // Glide when sinking, beat when climbing.
        if (b.vz > -14 || this.beat % 14 < 6) b.beat++;
        this.drawBird(b, b.vz <= -14 && this.beat % 14 >= 6 ? 1 : [0, 1, 2, 3][b.beat & 3], b.va - b.vb < 0);
      });
    }
  }
  private drawBird(b: Bird, frame: number, flip: boolean): void {
    const e = this.s.atlas.get(`bird:${frame % BIRD_FRAMES}:${b.kind}:${flip}`, () => birdSprite(frame, b.kind, flip)), x = Math.round(b.a - b.b), y = Math.round((b.a + b.b) / 2 - b.z);
    b.sprite.texture = e.texture;
    b.sprite.position.set(x - e.ax, y - e.ay);
    b.sprite.zIndex = b.sitting ? b.a + b.b + (b.perch?.top ?? 0) : 1e6;
    const ground = this.s.terrain.height(b.a, b.b);
    b.shadow.visible = !b.perch?.top || !b.sitting;
    b.shadow.position.set(x - 3 + Math.round((b.z - ground) * 0.5), Math.round((b.a + b.b) / 2 - ground) - 1 + Math.round((b.z - ground) * 0.12));
  }
}
