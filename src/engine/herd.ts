import type { Sprite as PixiSprite } from "pixi.js";
import { hash } from "../art/noise";
import { asleep } from "./daily";
import { WOODS } from "./four";
import { Walker, type Ground } from "./walker";
import { ARUNIKA, HARBOR, Mat, QUIET, RACE, type Prop } from "./world";

const TILE = 16;
type Spot = { a: number; b: number };
type Animal = {
  kind: "buffalo" | "deer" | "rabbit"; look: number; w: Walker; sprite: PixiSprite; shade: PixiSprite;
  /** Ground units; it stays around here. */
  home: Spot; range: number;
  mood: "graze" | "stand" | "walk" | "run"; left: number; heading: number;
  /** A buffalo's object on the map. Null: a wild animal. */
  prop: number | null;
  /** Lives on the first island, where hunters go. */
  hunted: boolean;
  here: boolean; chased: number;
};
type Around = {
  walker: Walker; hunters: Walker[]; hour: number;
  /** 0..100: how much wildlife there is left. */
  game: number;
  calm: boolean;
  /** The story: only one deer is left, and whether its fawn has been seen. */
  last: boolean; fawn: boolean;
  seen(a: number, b: number, margin: number): boolean; mat(a: number, b: number): number; caught(w: Walker): void;
};
/** How many wild animals of the first island are about, of `all`. */
export const about = (game: number, all: number): number => Math.max(1, Math.ceil(all * Math.min(1, game / 75)));
const PACE = { buffalo: { walk: 16, run: 74 }, deer: { walk: 20, run: 104 }, rabbit: { walk: 26, run: 86 } }, SHY = { buffalo: 0, deer: 74, rabbit: 44 };
/** kind, how many, the middle of where they live in tiles, how far around it, on the first island or not */
const WILD: [Animal["kind"], number, number, number, number, boolean][] = [
  ["deer", 3, WOODS.a, WOODS.b, 6, true], ["deer", 2, 73, 72, 7, true], ["rabbit", 3, 44, 79, 8, true], ["rabbit", 3, 72, 92, 9, true], ["rabbit", 2, 59, 53, 5, true],
  // The fawn of the last deer. It is only there once the player has seen it.
  ["deer", 1, WOODS.a + 1, WOODS.b + 1, 3, true],
  ["deer", 5, ARUNIKA.a + 3, ARUNIKA.b + 6, 9, false], ["rabbit", 3, QUIET.a, QUIET.b + 3, 7, false], ["rabbit", 3, HARBOR.a - 6, HARBOR.b + 3, 7, false], ["deer", 4, 225, 76, 9, false], ["rabbit", 3, 238, 60, 8, false],
];

/** The course on Baramaya and the run-up to it. Only the team goes there. */
const onCourse = (a: number, b: number, half = 2.6): boolean => Math.abs(b / TILE - RACE.b) < half && a / TILE > RACE.a0 - 4 && a / TILE < RACE.a1 + 4;
/** Its number in the list above. */
const FAWN = 13;

/** Buffalo, deer and rabbits. They only think while somebody can see them. */
export class Herd {
  readonly beasts: Animal[] = [];
  /** Seconds until a hunter needs the next one. */
  private pause = 0;
  /** The deer the story is about. */
  get lastDeer(): Walker { return this.beasts[0].w; }
  constructor(private readonly ground: Ground, private readonly make: () => { sprite: PixiSprite; shade: PixiSprite }) {
    let n = 0;
    for (const [kind, many, a, b, range, hunted] of WILD) for (let k = 0; k < many; k++, n++) {
      const t = hash(n, 1, 900) * 6.28, r = Math.sqrt(hash(n, 2, 900)) * range;
      this.add(kind, n === FAWN ? 2 : k % 2, { a: (a + Math.cos(t) * r) * TILE, b: (b + Math.sin(t) * r) * TILE }, range * TILE * 0.6, null, hunted);
    }
  }
  private add(kind: Animal["kind"], look: number, home: Spot, range: number, prop: number | null, hunted = false): void {
    this.beasts.push({ kind, look, w: new Walker(this.ground, home.a, home.b), ...this.make(), home, range, mood: "graze", left: Math.random() * 6, heading: 0, prop, hunted, here: true, chased: 0 });
  }
  /** Buffalo follow the objects the player owns: a new one walks off, one that was moved has a new home. */
  sync(props: Prop[]): void {
    const own = new Map(props.filter((p) => p.item === "buffalo").map((p) => [p.id, p]));
    for (const b of [...this.beasts]) if (b.prop !== null) {
      const p = own.get(b.prop);
      if (!p) { b.sprite.destroy(); b.shade.destroy(); this.beasts.splice(this.beasts.indexOf(b), 1); continue; }
      own.delete(p.id);
      b.look = p.variant % 2;
      if (Math.abs(b.home.a - p.a * TILE) + Math.abs(b.home.b - p.b * TILE) < 1) continue;
      b.home = { a: p.a * TILE, b: p.b * TILE };
      Object.assign(b.w, b.home); b.w.settle();
    }
    for (const p of own.values()) this.add("buffalo", p.variant % 2, { a: p.a * TILE, b: p.b * TILE }, 60, p.id);
  }
  /** The wild animal closest to a hunter. */
  prey(w: Walker): Spot | null {
    const q = this.beasts.filter((b) => b.hunted && b.here).sort((p, r) => Math.hypot(p.w.a - w.a, p.w.b - w.b) - Math.hypot(r.w.a - w.a, r.w.b - w.b))[0];
    return q ? { a: q.w.a, b: q.w.b } : null;
  }
  step(dt: number, e: Around): void {
    const young = this.beasts[FAWN], wild = this.beasts.filter((b) => b.hunted && b !== young), want = about(e.game, wild.length);
    // Nobody hunts the fawn, and nobody hunts while it is about the last one.
    young.here = e.fawn;
    if (e.last) for (const b of wild) if (b.kind === "deer") b.here = b === this.beasts[0];
    let now = wild.filter((b) => b.here).length;
    this.pause -= dt;
    // Each hunter follows one animal: the closest.
    const after = new Map<Animal, Walker>();
    if (!e.last) for (const h of e.hunters) { const b = wild.filter((q) => q.here).sort((p, q) => Math.hypot(p.w.a - h.a, p.w.b - h.b) - Math.hypot(q.w.a - h.a, q.w.b - h.b))[0]; if (b && Math.hypot(b.w.a - h.a, b.w.b - h.b) < 120) after.set(b, h); }
    for (const b of this.beasts) {
      const { w } = b, seen = e.seen(w.a, w.b, 60);
      // Fewer when they were hunted too much. Nobody sees one come or go.
      if (b.hunted && b !== young && !e.last && !seen) {
        if (b.here && now > want) { b.here = false; now--; }
        else if (!b.here && now < want && !e.seen(b.home.a, b.home.b, 60)) { b.here = true; now++; b.chased = 0; Object.assign(w, b.home); w.settle(); }
      }
      if (!b.here) continue;
      const hunter = after.get(b);
      if (hunter && this.pause <= 0) {
        // The hunter wins in the end, and the animal is simply gone.
        if ((b.chased += dt) > (b.kind === "deer" ? 11 : 7)) { if (seen) e.caught(w); b.here = false; b.chased = 0; now--; this.pause = 30; continue; }
      } else b.chased = Math.max(0, b.chased - dt);
      // Whoever stands there from before, or lives there, waits beside it.
      if (b.kind === "buffalo" && onCourse(w.a, w.b)) { const up = w.b < RACE.b * TILE ? -1 : 1; for (let k = 4; k < 9 && onCourse(w.a, w.b); k += 0.6) { const q = (RACE.b + up * k) * TILE; if (this.ground.at(w.a, q) !== null && e.mat(w.a, q) !== Mat.Water && !this.ground.blocked(w.a, q, 6)) { w.b = q; w.settle(); } } if (!onCourse(w.a, w.b)) b.home = { ...b.home, b: w.b }; }
      if (seen) this.live(b, dt, e, hunter);
    }
  }
  private live(b: Animal, dt: number, e: Around, hunter?: Walker): void {
    const { w } = b, away = (s: Spot, r: number) => Math.hypot(s.a - w.a, s.b - w.b) < r, scare = SHY[b.kind] && away(e.walker, SHY[b.kind]) ? e.walker : hunter && away(hunter, SHY[b.kind] + 10) ? hunter : null;
    if (scare && b.mood !== "run") { b.mood = "run"; b.left = 1.4 + Math.random(); b.heading = Math.atan2(w.b - scare.b, w.a - scare.a) + (Math.random() - 0.5) * 0.9; }
    if ((b.left -= dt) <= 0) this.decide(b, e);
    const go = b.mood === "walk" || b.mood === "run";
    if (go) {
      const x = w.a + Math.cos(b.heading) * 14, y = w.b + Math.sin(b.heading) * 14, m = e.mat(x, y);
      // Not into the rice, nor into the water. A frightened one turns; a calm one stops to graze.
      if (m === Mat.Water || (b.kind === "buffalo" && onCourse(x, y, 3.8)) || (m === Mat.Paddy && (b.mood === "walk" || b.kind === "buffalo") && e.mat(w.a, w.b) !== Mat.Paddy) || this.ground.at(x, y) === null) { if (b.mood === "run") b.heading += 1.3; else { b.mood = "graze"; b.left = 2 + Math.random() * 3; } }
    }
    w.pace = PACE[b.kind][b.mood === "run" ? "run" : "walk"];
    w.update(dt, go ? { a: Math.cos(b.heading), b: Math.sin(b.heading) } : null);
    if (go && !w.moving) { b.heading += 1.9; b.left -= 0.4; }
  }
  private decide(b: Animal, e: Around): void {
    const { w } = b, far = Math.hypot(b.home.a - w.a, b.home.b - w.b), r = Math.random(), night = asleep(e.hour) || !e.calm;
    b.heading = far > b.range ? Math.atan2(b.home.b - w.b, b.home.a - w.a) + (Math.random() - 0.5) : Math.random() * 6.28;
    if (night) { b.mood = r < 0.85 ? "stand" : "graze"; b.left = 6 + Math.random() * 6; }
    else if (b.kind === "buffalo" && r < 0.12) {
      // One starts to run, and those close by run along.
      for (const q of this.beasts) if (q.kind === "buffalo" && Math.hypot(q.w.a - w.a, q.w.b - w.b) < 90) { q.mood = "run"; q.left = 1.6 + Math.random(); q.heading = b.heading + (Math.random() - 0.5) * 0.5; }
    } else if (r < 0.5) { b.mood = "walk"; b.left = b.kind === "rabbit" ? 0.5 + Math.random() * 0.8 : 1.5 + Math.random() * 2.5; }
    else if (r < 0.62) { b.mood = "stand"; b.left = 1 + Math.random() * 2; }
    else { b.mood = "graze"; b.left = 3 + Math.random() * 6; }
  }
}
