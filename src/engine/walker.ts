import { DIRECTIONS, WALK_FRAMES } from "../art/critters";

/** What a walker needs to know about the island. Ground units throughout. */
export type Ground = {
  /** Height underfoot, or null where nobody can stand. */
  at(a: number, b: number): number | null;
  /** Objects in the way of a body of this radius. */
  blocked(a: number, b: number, r: number): boolean;
  /** Quick look for planning, by half-tile cell: height or null. */
  plan(i: number, j: number): number | null;
  /** Whether a cell that can be walked on is part of a path: paths, squares, bridges and stairs. */
  road?(i: number, j: number): boolean;
  cells: number;
};
const CELL = 8, BODY = 2.6, STEP = 5.5;
/** A step beside the path counts as this many on it, so people only leave it to get to and from it. A path this many cells from where they are going leads there. */
const OFF = 6, LEADS = 11;
/** Notes of the search that is running, one of each for every cell. They are kept, because dozens set out at once when a bell rings; `look` tells which search a note is from. */
let look = 0, high = new Float64Array(0), highIn = new Uint32Array(0), path = new Uint8Array(0), cost = high, costIn = highIn, came = new Int32Array(0), done = highIn;
function clean(cells: number): void {
  if (high.length < cells) { high = new Float64Array(cells); cost = new Float64Array(cells); highIn = new Uint32Array(cells); costIn = new Uint32Array(cells); done = new Uint32Array(cells); came = new Int32Array(cells); path = new Uint8Array(cells); look = 0; }
  look++;
}

/** A villager who walks where they are steered, or along a planned way. */
export class Walker {
  dir = 1;
  /** Units per second. */
  pace = 54;
  frame = 0;
  h = 0;
  moving = false;
  /** Grows with distance walked; the engine plays a step sound each time it passes a whole number. */
  steps = 0;
  way: { a: number; b: number }[] = [];
  private stuck = 0;

  constructor(public ground: Ground, public a: number, public b: number) { this.settle(); }

  /** Stand on the nearest free spot, for example after the ground under us changed. */
  settle(): void {
    for (let r = 0; r < 400; r += 4) for (let t = 0; t < 6.28; t += r ? Math.min(1.6, 5 / r) : 7) {
      const a = this.a + Math.cos(t) * r, b = this.b + Math.sin(t) * r, h = this.ground.at(a, b);
      if (h === null || this.ground.blocked(a, b, BODY)) continue;
      this.a = a; this.b = b; this.h = h;
      if (r) this.way = [];
      return;
    }
  }
  private step(da: number, db: number): boolean {
    const a = this.a + da, b = this.b + db, h = this.ground.at(a, b);
    if (h === null || Math.abs(h - this.h) > STEP) return false;
    // Already touching something (it was just placed here): let them walk out.
    if (this.ground.blocked(a, b, BODY) && !this.ground.blocked(this.a, this.b, BODY)) return false;
    this.a = a; this.b = b; this.h = h;
    return true;
  }

  /** `steer` is a ground direction from the keys, or null to follow the planned way. */
  update(dt: number, steer: { a: number; b: number } | null): void {
    let want = steer, left = this.pace * dt;
    if (steer) this.way = [];
    const from = { a: this.a, b: this.b };
    while (left > 0) {
      if (!steer) {
        const next = this.way[0];
        if (!next) { want = null; break; }
        const da = next.a - this.a, db = next.b - this.b, d = Math.hypot(da, db);
        if (d < 1.2) { this.way.shift(); continue; }
        want = { a: da / d, b: db / d };
      }
      const d = Math.min(1, left), { a, b } = want!;
      left -= d;
      // Slide along walls: try straight on, then each axis, then a slight turn either way.
      if (this.step(a * d, b * d)) continue;
      const turned = [0.6, -0.6, 1.2, -1.2].some((t) => this.step((a * Math.cos(t) - b * Math.sin(t)) * d, (a * Math.sin(t) + b * Math.cos(t)) * d));
      if (!turned) break;
    }
    const gone = Math.hypot(this.a - from.a, this.b - from.b);
    this.moving = gone > this.pace * dt * 0.2 && !!want;
    if (want) this.dir = ((Math.round((Math.atan2(want.b, want.a) / (Math.PI * 2)) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS;
    if (this.moving) {
      this.steps += gone / 11;
      this.frame = 1 + (Math.floor(this.steps * 2) % WALK_FRAMES);
      this.stuck = 0;
    } else {
      this.frame = 0;
      if (this.way.length && (this.stuck += dt) > 0.5) { this.way = []; this.stuck = 0; }
    }
  }

  /** Plan a way to a spot (A* over half-tile cells), or to the closest reachable place. With `keep` they stay on the paths, if one leads there; otherwise they go as they like. */
  goTo(a: number, b: number, reach = 26000, keep = false): boolean {
    const { ground } = this, n = ground.cells, key = (i: number, j: number) => j * n + i;
    clean(n * n);
    // Nobody can stand on NaN.
    const height = (i: number, j: number): number => {
      if (i < 0 || j < 0 || i >= n || j >= n) return NaN;
      const k = key(i, j);
      if (highIn[k] !== look) { highIn[k] = look; high[k] = ground.plan(i, j) ?? NaN; path[k] = 0; }
      return high[k];
    };
    const gi = Math.floor(a / CELL), gj = Math.floor(b / CELL), si = Math.floor(this.a / CELL), sj = Math.floor(this.b / CELL);
    const start = key(si, sj);
    height(si, sj); high[start] = this.h;
    const road = (i: number, j: number): boolean => {
      if (Number.isNaN(height(i, j))) return false;
      const k = key(i, j);
      return (path[k] ||= ground.road!(i, j) ? 1 : 2) === 1;
    };
    let paths = false;
    if (keep && ground.road) for (let q = -LEADS; q <= LEADS && !paths; q++) for (let p = -LEADS; p <= LEADS && !paths; p++) paths = p * p + q * q <= LEADS * LEADS && road(gi + p, gj + q);
    const far = (i: number, j: number) => Math.hypot(i - gi, j - gj);
    let count = 0;
    cost[start] = 0; costIn[start] = look; came[start] = -1;
    const heap: [number, number][] = [[far(si, sj), start]];
    const push = (e: [number, number]) => { let c = heap.push(e) - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => {
      const top = heap[0], end = heap.pop()!;
      if (heap.length) { heap[0] = end; for (let p = 0; ;) { let c = p * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; p = c; } }
      return top;
    };
    let best = start, bestFar = far(si, sj);
    while (heap.length && count < reach) {
      const [, k] = pop();
      if (done[k] === look) continue;
      done[k] = look; count++;
      const i = k % n, j = Math.floor(k / n), h = high[k], d = far(i, j);
      if (d < bestFar) { bestFar = d; best = k; }
      if (d < 0.5) break;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) {
        if (!di && !dj) continue;
        const x = i + di, y = j + dj, hh = height(x, y), m = key(x, y);
        if (!(Math.abs(hh - h) <= 10) || done[m] === look) continue;
        // No cutting corners.
        if (di && dj && !(Math.abs(height(x, j) - h) <= 10 && Math.abs(height(i, y) - h) <= 10)) continue;
        let g = cost[k] + (di && dj ? 1.42 : 1) * (paths && !road(x, y) ? OFF : 1);
        if (!(Math.abs(height(x + 1, y) - hh) <= 10)) g += 0.35;
        if (!(Math.abs(height(x - 1, y) - hh) <= 10)) g += 0.35;
        if (!(Math.abs(height(x, y + 1) - hh) <= 10)) g += 0.35;
        if (!(Math.abs(height(x, y - 1) - hh) <= 10)) g += 0.35;
        if (costIn[m] !== look || g < cost[m]) { costIn[m] = look; cost[m] = g; came[m] = k; push([g + far(x, y), m]); }
      }
    }
    // Too far to look for a way along the paths: then across country.
    if (paths && bestFar >= 0.5 && count >= reach) return this.goTo(a, b, reach);
    const way: { a: number; b: number }[] = [];
    for (let k = best; k !== start; k = came[k]) way.push({ a: ((k % n) + 0.5) * CELL, b: (Math.floor(k / n) + 0.5) * CELL });
    way.reverse();
    if (bestFar < 0.5 && way.length && this.ground.at(a, b) !== null && !this.ground.blocked(a, b, BODY)) way[way.length - 1] = { a, b };
    this.way = way;
    return way.length > 0;
  }
}
