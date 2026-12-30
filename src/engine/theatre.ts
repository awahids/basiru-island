import { Container, Sprite as PixiSprite } from "pixi.js";
import { buffaloSprite, DIRECTIONS } from "../art/critters";
import { beastSprite, GRAZE } from "../art/daily";
import { TILE } from "../art/iso";
import { moonSprite, moteSprite, SKY, skySprite, sproutSprite, WALL, wallSprite } from "../art/props";
import { def, type ItemId } from "../art/registry";
import { boatSprite } from "../art/works";
import type { Atlas, AtlasEntry } from "./atlas";
import type { Life } from "./life";
import { PEOPLE } from "./story";
import type { Act, Boat, Shot, Who } from "./stage";
import type { Prop, World } from "./world";

type Spot = { a: number; b: number };
type Body = { sprite: PixiSprite; shade: PixiSprite };
/** Somebody on the stage. Ground units. */
type Player = { who: Who; key: string; a: number; b: number; h: number; dir: number; frame: number; gone: number; goal: Spot | null; pace: number; act: Act; body: Body; thing: PixiSprite | null; boat: Vessel | null; /** On still water or in a boat there is no ground to stand on. */ afloat: boolean };
type Vessel = { spec: Boat; a: number; b: number; dir: number; goal: Spot | null; sprite: PixiSprite; wake: number; low: number };
type Host = {
  world: World; atlas: Atlas; objects: Container; life: Life;
  height(a: number, b: number): number | null;
  /** The nearest spot where somebody can stand, on ground of this height if there is any. */
  free(a: number, b: number, level?: number): Spot;
  body(): Body;
  person(w: { a: number; b: number; h: number; dir: number; frame: number }, body: Body, who: number, sunk: number): void;
  add(p: Prop): void; remove(id: number): void;
  /** Depth of flood water at a spot. */
  depth(a: number, b: number): number;
  crop(e: AtlasEntry, name: string, rows: number): PixiSprite["texture"];
};
/** Ids of things on the stage. The story's own fixed things end at -4. */
const FIRST = -100;
const toward = (da: number, db: number): number => (Math.round((Math.atan2(db, da) / (Math.PI * 2)) * DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
const BEASTS: readonly Who[] = ["buffalo", "deer", "stag", "fawn"];
const LOOKS: Partial<Record<string, number>> = { stag: 1, fawn: 2 };

/** Plays what a scene tells: people who are only there for it, boats, things and small lights. Nothing of it is saved. */
export class Theatre {
  shot: Shot | null = null;
  private players: Player[] = [];
  private boats: Vessel[] = [];
  private readonly props = new Map<string, number>();
  private lights: { sprite: PixiSprite; m: number[]; t: number }[] = [];
  private green: PixiSprite[] = [];
  private moon: PixiSprite | null = null;
  private sky: PixiSprite[] = [];
  /** The billows of the wall, each with its place behind the front, and how far the front has come. */
  private wall: { sprite: PixiSprite; x: number; y: number }[] = [];
  private front = 0;
  private next = FIRST;
  private beat = 0;

  constructor(private readonly h: Host) {}

  /** People of the island step aside while others play them. */
  get full(): boolean { return !!this.shot; }

  /** Show another picture. Whoever was already there walks to the new place if it is near. */
  play(shot: Shot | null): void {
    if (shot === this.shot) return;
    const { h } = this, before = this.players, vessels = this.boats;
    this.shot = shot;
    // Things: keep what stays the same.
    const want = new Map<string, Prop>();
    for (const [item, a, b, variant = 0, facing = 0] of shot?.props ?? []) want.set(`${item}:${a.toFixed(2)}:${b.toFixed(2)}:${variant}:${facing}`, { id: 0, item, a, b, variant, facing });
    if (shot?.ribbons) for (const p of h.world.props.values()) if (["cedar", "pine"].includes(p.item) && Math.hypot(p.a - shot.at[0], p.b - shot.at[1]) < 14) want.set(`ribbon:${p.a}:${p.b}`, { id: 0, item: "ribbon", a: p.a + 0.06, b: p.b + 0.06, variant: 0, facing: 0 });
    for (const [key, id] of this.props) if (!want.has(key)) { h.remove(id); this.props.delete(key); }
    for (const [key, p] of want) if (!this.props.has(key)) { const id = this.next--; h.add({ ...p, id }); this.props.set(key, id); }
    // Boats sail on if the next picture has the same ones.
    this.boats = (shot?.boats ?? []).map((spec, i): Vessel => {
      const old = vessels[i];
      if (old && old.spec === spec) return old;
      const goal = spec.to ? { a: spec.to[0] * TILE, b: spec.to[1] * TILE } : null;
      return { spec, a: spec.a * TILE, b: spec.b * TILE, dir: spec.dir ?? (goal ? toward(goal.a - spec.a * TILE, goal.b - spec.b * TILE) : 2), goal, sprite: h.objects.addChild(new PixiSprite({ visible: false })), wake: 0, low: 0 };
    });
    for (const v of vessels) if (!this.boats.includes(v)) v.sprite.destroy();
    // People.
    const seen = new Map<string, number>(), left = new Map(before.map((p) => [p.key, p]));
    const name = (who: Who) => { const n = seen.get(String(who)) ?? 0; seen.set(String(who), n + 1); return `${who}:${n}`; };
    const enter = (who: Who, a: number, b: number, act: Act, boat: Vessel | null): Player => {
      const key = name(who), old = left.get(key), thing = act.hold ? this.make(act.hold, act.look ?? 0) : null, firm = !boat && !act.z && ((act.sit ?? 0) < 5 || h.height(a, b) !== null), at = firm ? h.free(a, b, shot?.level) : { a, b };
      left.delete(key);
      const goal = act.to ? (firm ? h.free(act.to[0] * TILE, act.to[1] * TILE, shot?.level) : { a: act.to[0] * TILE, b: act.to[1] * TILE }) : null, p: Player = { who, key, ...at, h: 0, dir: act.dir ?? 1, frame: 0, gone: 0, goal, pace: act.pace ?? 16, act, body: old?.body ?? h.body(), thing, boat, afloat: !firm && !act.z && !boat };
      old?.thing?.destroy();
      // An animal does not walk through what the player has built: then it already stands where it was going.
      if (goal && firm && BEASTS.includes(who)) for (let k = 1; k < 9; k++) { const x = at.a + ((goal.a - at.a) * k) / 9, y = at.b + ((goal.b - at.b) * k) / 9, q = h.free(x, y, shot?.level); if (Math.hypot(q.a - x, q.b - y) > 3) { Object.assign(p, goal, { goal: null }); break; } }
      if (old && !goal && !boat && !old.boat && !act.sit && !act.z) { const d = Math.hypot(old.a - at.a, old.b - at.b); if (d > 6 && d < 90) Object.assign(p, { a: old.a, b: old.b, goal: at, pace: 24, dir: old.dir }); }
      return p;
    };
    const next: Player[] = (shot?.cast ?? []).map(([who, a, b, act = {}]) => {
      const mid = shot!.at, da = mid[0] - a, db = mid[1] - b;
      return enter(who, a * TILE, b * TILE, { ...act, dir: act.dir ?? (Math.hypot(da, db) > 0.6 ? toward(da, db) : 1) }, null);
    });
    for (const v of this.boats) (v.spec.crew ?? []).forEach((who) => next.push(enter(who, v.a, v.b, { dir: v.dir }, v)));
    for (const p of left.values()) { p.body.sprite.destroy(); p.body.shade.destroy(); p.thing?.destroy(); }
    this.players = next;
    // Lights and smoke.
    for (const l of this.lights) l.sprite.destroy();
    this.lights = (shot?.motes ?? []).map((m, i) => ({ sprite: h.objects.addChild(new PixiSprite({ zIndex: 9e5 })), m: m.map((v, k) => (k % 3 === 2 ? v : v * TILE)), t: -i * 0.22 }));
    for (const s of this.green.splice(0)) s.destroy();
    // It gives its own light, so the ash does not swallow it.
    for (const [k, [a, b]] of (shot?.sprouts ?? []).entries()) if (h.height(a * TILE, b * TILE) !== null) { const e = h.atlas.get(`sprout:${k % 2}`, () => sproutSprite(k % 2), { tint: 4 }), x = a * TILE, y = b * TILE; this.green.push(h.objects.addChild(new PixiSprite({ texture: e.texture, x: Math.round(x - y) - e.ax, y: Math.round((x + y) / 2 - (h.height(x, y) ?? 0)) - e.ay, zIndex: x + y }))); }
    for (const w of this.wall.splice(0)) w.sprite.destroy();
    if (shot?.wall) {
      this.front = 0;
      // Close enough that nothing shows between them, and wide enough for the widest screen.
      for (let j = -12; j < 13; j++) for (let i = 0; i < 16; i++) { const k = Math.abs(i * 7 + j * 13) % 5; this.wall.push({ sprite: h.objects.addChild(new PixiSprite({ texture: h.atlas.get(`wall:${k}`, () => wallSprite(k)).texture, zIndex: 8e5 + ((i * 5 + j * 11) % 9) })), x: i * WALL.wide * 0.5 + ((j * 37) % 23) + Math.sin(j * 1.3) * 16, y: j * WALL.tall * 0.42 }); }
    }
    for (const q of this.sky.splice(0)) q.destroy();
    if (shot?.stars) {
      // Behind the first who looks up, and before everything that stands further back. Wide and high enough for the widest screen.
      const [first] = this.players, x = Math.round(first.a - first.b), y = Math.round((first.a + first.b) / 2 - (h.height(first.a, first.b) ?? 0)) - 6;
      for (let i = -9; i < 10; i++) for (let row = 0; row < 7; row++) { const kind = (i + 12) % SKY.kinds; this.sky.push(h.objects.addChild(new PixiSprite({ texture: h.atlas.get(`sky:${kind}:${row}`, () => skySprite(kind, row), { tint: 4, tight: false }).texture, zIndex: first.a + first.b - 14, x: x + i * SKY.wide, y: y - (row + 1) * SKY.tall }))); }
    }
    this.moon?.destroy(); this.moon = null;
    if (shot?.moon) { const [a, b, z] = shot.moon, e = h.atlas.get("moon", moonSprite, { tint: 4 }); this.moon = h.objects.addChild(new PixiSprite({ texture: e.texture, zIndex: 9e5, x: Math.round((a - b) * TILE) - e.ax, y: Math.round(((a + b) / 2) * TILE - z) - e.ay })); }
    this.step(0, true);
  }
  private make(item: ItemId, variant: number): PixiSprite { return this.h.objects.addChild(new PixiSprite({ texture: this.look(item, variant).texture })); }
  private look(item: ItemId, variant: number): AtlasEntry {
    return this.h.atlas.get(`held:${item}:${variant}`, () => def(item).draw({ variant, frame: 0, facing: 0, lit: item === "paperLantern", winter: false }));
  }

  /** Lamps that people and boats carry: x, y, radius, on. */
  lamps(): number[][] {
    const out: number[][] = [];
    for (const p of this.players) if (p.act.lamp) out.push([p.a - p.b, (p.a + p.b) / 2 - p.h - 9, 40, 1]);
    for (const v of this.boats) if (v.spec.lamp && v.low < 7) out.push([v.a - v.b, (v.a + v.b) / 2 - 16, 62, 1]);
    for (const l of this.lights) if (l.t > 0) out.push([l.sprite.x, l.sprite.y, 26, 1]);
    return out;
  }
  /** Where people are, so that trees in front of them can be seen through. */
  spots(): Spot[] { return this.players.map((p) => ({ a: p.a - p.h, b: p.b - p.h })); }

  /** Twelve times a second. */
  step(dt: number, still: boolean): void {
    if (!this.shot) return;
    this.beat++;
    const { h, beat } = this;
    for (const [i, v] of this.boats.entries()) {
      const { spec } = v, wave = still ? 0 : spec.dive ? Math.sin(beat * 0.17) * 9 : Math.round(Math.sin(beat * 0.14 + i * 2));
      v.low = spec.dive ? Math.max(0, wave + 2) : 0;
      if (v.goal) {
        const da = v.goal.a - v.a, db = v.goal.b - v.b, d = Math.hypot(da, db), go = Math.min(d, (spec.pace ?? 14) * dt);
        if (d < 1) v.goal = null; else { v.a += (da / d) * go; v.b += (db / d) * go; }
        if ((v.wake -= dt) <= 0) { v.wake = 0.34; h.life.splash(v.a - v.b - (da - db) / (d || 1) * 24, (v.a + v.b) / 2 - ((da + db) / 2 / (d || 1)) * 24); }
      } else if (spec.dive && beat % 5 === 0) h.life.splash(v.a - v.b + Math.sin(beat) * 20, (v.a + v.b) / 2 + 4);
      const turn = spec.small ? v.dir % 4 < 2 && v.dir % 2 === 0 ? v.dir / 2 : Math.abs(Math.cos((v.dir * Math.PI) / 4)) > 0.7 ? 0 : 1 : 0;
      const e = spec.small ? h.atlas.get(`jukung:${turn}`, () => def("jukung").draw({ variant: 1, frame: 0, facing: turn, lit: false, winter: false })) : h.atlas.get(spec.load ? `cargo:${v.dir}:food` : `boat:${v.dir}`, () => boatSprite(v.dir, DIRECTIONS, spec.load ? "food" : undefined));
      v.sprite.texture = v.low ? h.crop(e, `boat:${v.dir}`, Math.round(v.low * 1.6)) : e.texture;
      v.sprite.position.set(Math.round(v.a - v.b) - e.ax, Math.round((v.a + v.b) / 2) + Math.round(wave) - e.ay);
      v.sprite.zIndex = v.a + v.b;
      v.sprite.visible = true;
    }
    for (const [i, p] of this.players.entries()) this.move(p, i, dt);
    for (const l of this.lights) {
      l.t += dt * 0.42;
      const t = Math.max(0, Math.min(1, l.t)), u = t * t * (3 - 2 * t), [a0, b0, z0, a1, b1, z1] = l.m, a = a0 + (a1 - a0) * u, b = b0 + (b1 - b0) * u, z = z0 + (z1 - z0) * u + Math.sin(u * Math.PI) * 10 + (still ? 0 : Math.sin(beat * 0.2 + z1) * 1.6);
      const f = (beat >> 1) % 6 === 5 ? 1 : 0, e = h.atlas.get(`mote:${f}`, () => moteSprite(f), { tint: 4 });
      l.sprite.texture = e.texture;
      l.sprite.position.set(Math.round(a - b) - e.ax, Math.round((a + b) / 2 - (h.height(a, b) ?? 0) - z) - e.ay);
      l.sprite.visible = l.t > 0;
    }
    if (this.wall.length) {
      // It comes in from the right and stops just before the one who watches it.
      this.front = still ? 1 : Math.min(1, this.front + dt / 7);
      const [a, b] = this.shot.at, X = (a - b) * TILE, Y = ((a + b) / 2) * TILE, ease = 1 - (1 - this.front) ** 2;
      for (const [k, w] of this.wall.entries()) w.sprite.position.set(Math.round(X + 390 - 260 * ease + w.x + (still ? 0 : Math.sin(beat * 0.07 + k) * 3)) - WALL.wide / 2, Math.round(Y + w.y + (still ? 0 : Math.cos(beat * 0.06 + k * 2) * 2)) - WALL.tall / 2);
    }
  }
  private move(p: Player, i: number, dt: number): void {
    const { h } = this, { act } = p;
    if (p.boat) {
      // Along the keel, in front of and behind the sail.
      const n = p.boat.spec.crew!.length, mine = this.players.filter((q) => q.boat === p.boat).indexOf(p), t = (p.boat.dir / DIRECTIONS) * Math.PI * 2, seat = n === 1 ? /* At the helm; before the sail only where it would hide them. */ (Math.cos(t) + Math.sin(t) > 1.2 ? 14 : Math.cos(t) + Math.sin(t) > 0.3 ? -15 : -10) : 17 - (34 * mine) / Math.max(1, n - 1), side = n > 3 ? (mine % 2 ? 3 : -3) : 0;
      p.a = p.boat.a + Math.cos(t) * seat - Math.sin(t) * side; p.b = p.boat.b + Math.sin(t) * seat + Math.cos(t) * side; p.h = 3 - p.boat.low; p.dir = p.boat.goal ? p.boat.dir : p.dir;
      // The stern stays out of the water longest.
      h.person(p, p.body, this.outfit(p.who), 5 + (seat === -15 ? 0 : p.boat.low * 1.5));
      p.body.sprite.zIndex = p.boat.a + p.boat.b + 0.5 + mine * 0.1; p.body.shade.visible = false;
      return;
    }
    if (p.goal && dt) {
      const da = p.goal.a - p.a, db = p.goal.b - p.b, d = Math.hypot(da, db), go = Math.min(d, p.pace * dt);
      if (d < 0.8) { p.goal = null; if (act.dir !== undefined) p.dir = act.to ? p.dir : act.dir; } else { p.a += (da / d) * go; p.b += (db / d) * go; p.gone += go; p.dir = toward(da, db); }
    }
    p.frame = p.goal ? 1 + (Math.floor((p.gone / 11) * 2) % 4) : 0;
    const floor = p.afloat ? 0 : h.height(p.a, p.b) ?? p.h - (act.z ?? 0), wet = act.z ? 0 : h.depth(p.a, p.b);
    p.h = floor + (act.z ?? 0);
    const beast = BEASTS.includes(p.who);
    if (beast) {
      const kind = p.who as string, graze = !p.goal && (this.beat + i * 40) % 90 > 50, f = p.goal ? 1 + (Math.floor(p.gone / 5) % 4) : graze ? GRAZE : 0, look = (i % 2) + (act.look ? 2 : 0);
      const e = kind === "buffalo" ? h.atlas.get(`beast:buffalo:${p.dir}:${f}:${look}`, () => buffaloSprite(p.dir, f, look)) : h.atlas.get(`beast:deer:${p.dir}:${f}:${LOOKS[kind] ?? 0}`, () => beastSprite("deer", p.dir, f, LOOKS[kind] ?? 0));
      p.body.sprite.texture = e.texture;
      p.body.sprite.position.set(Math.round(p.a - p.b) - e.ax, Math.round((p.a + p.b) / 2 - p.h) - e.ay);
      p.body.sprite.zIndex = p.a + p.b;
      p.body.shade.position.set(Math.round(p.a - p.b), Math.round((p.a + p.b) / 2 - p.h)); p.body.shade.visible = true;
    } else {
      h.person(p, p.body, this.outfit(p.who), (act.sit ?? 0) + wet);
      if (act.sit || wet) p.body.sprite.y += Math.round(((act.sit ?? 0) + wet) * (wet ? 0.75 : 0.8));
      p.body.sprite.zIndex = p.a + p.b + (act.z ? 3 : 0);
      if (act.z || p.afloat) p.body.shade.visible = false;
    }
    if (p.thing) {
      const e = this.look(act.hold!, act.look ?? 0), over = act.hold === "umbrella" ? 6 : act.hold === "paperLantern" ? -4 : act.hold === "wreck" ? 14 : 17, side = act.hold === "paperLantern" || act.hold === "book" ? 5 : 0;
      p.thing.position.set(Math.round(p.a - p.b) - e.ax + side, Math.round((p.a + p.b) / 2 - p.h) - (act.hold === "book" ? 1 : over) - e.ay);
      p.thing.zIndex = p.a + p.b + 1;
    }
  }
  private outfit(who: Who): number { return who === "me" ? 0 : typeof who === "number" ? who : PEOPLE[who as keyof typeof PEOPLE].who; }
  destroy(): void { this.play(null); }
}
