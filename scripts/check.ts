// npm run check: the rules that would silently break the look or lose somebody's island.
import assert from "node:assert/strict";
import type { Bitmap } from "../src/art/bitmap";
import { TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../src/art/grass";
import { PALETTE_SIZE, R, step } from "../src/art/palette";
import { def, drawShadow, ITEMS, footprintOf } from "../src/art/registry";
import { CHUNK, distance, Terrain, type ChunkBake } from "../src/art/terrain";
import { JETTY_WIDE, jettyAway, lokaSolids } from "../src/art/works";
import { CELLS, choose, freshBoard, settled, sow, type Board, type Side } from "../src/engine/dakon";
import { about } from "../src/engine/herd";
import { duty, pace, postBy, shiftRate } from "../src/engine/daily";
import { cue, fasting, fourAim, fourAnswers, fourScene, fourTurn, fourWhere, freshFour, goodFour, type FourScene } from "../src/engine/four";
import { answers, ashOn, ashScene, both, freshAsh, goodAsh, landing, LOADS, mayBegin, SIXTH, souls, turn, whereIs, type Ash, type AshScene } from "../src/engine/ash";
import { goals, mayGrow } from "../src/engine/village";
import { difference, load, save, setTile } from "../src/engine/edits";
import { gradeAt, PALETTE_ROWS, writePalette } from "../src/engine/grade";
import { BAR, bar, scaleOf } from "../src/engine/music";
import { readdirSync, readFileSync } from "node:fs";
import { ID } from "../src/id";
import { NEWS, VERSION } from "../src/news";
import { gaps } from "../src/engine/script";
import { missing, setLang, t as tr, words } from "../src/lang";
import { change, crisis, decide, freshRule, METERS, NODE_IDS, NODES, relieve, rulePages, ruleSeason, support, verdict, type Rule } from "../src/engine/rule";
import { aim, freshTale, goal, isHere, lightReady, REASON_IDS, REASONS, scene, type Page, talkScene } from "../src/engine/tale";
import { REEL, seasonOf } from "../src/engine/reel";
import { relocate, stage, type Shot } from "../src/engine/stage";
import type { SceneId } from "../src/engine/tale";
import { dawn, delivered, family, freshBonds, FRIEND, goodBonds, helper, perks, SWORN, trustOf } from "../src/engine/bonds";
import { barren, begin, BOONS, DANGERS, goodFate, luck, signs, spell, strikes, struck, unread, type BoonId, type DangerId } from "../src/engine/fate";
import { flow, freshWater, goodWater, tide } from "../src/engine/water";
import { cook, COOKS, day, freshLife, goodLife, hitch, jarPrice, JARS, kept, LIFE_SCENES, lifeCue, lifeTurn, living, needs as uses, outlook, recipe, type LifeNews } from "../src/engine/living";
import { FISH_IDS } from "../src/art/fish";
import { goodYears, leads, yearAnswers, yearCue, yearOf, YEARS, yearSeason, yearTurn, yearAim } from "../src/engine/years";
import { BUY, goodLedger, origins, settle, SHARED } from "../src/engine/stock";
import { ITEMS_AT, levelFor, needs, STEPS, TOP, total } from "../src/engine/level";
import { advance, depart, freight, goodTrade, ISLES, LOADING, payFor, refusal, sailing, stockNow, type Isle } from "../src/engine/trade";
import { Walker } from "../src/engine/walker";
import { beds, build, costOf, FEAST, FEAST_STEPS, freshCrew, GROWN, guiseOf, SPROUT, goodCrew, CROWD, idle, JOB_IDS, mayHire, RICH, isDone, priceOf, skillOf, workday, WORK_IDS, WORKS, type Crew, type Site } from "../src/engine/crew";
import { accept, bite, finish, freshStory, KEEPERS, loadStory, PERSON_IDS, progress, requestOf, sale, type Story } from "../src/engine/story";
import { BARNS, firstWorld, onTerraces, VOLCANO, isWarm, JETTY, ARUNIKA, Mat, PALACE, PLACES, onMountain, PEAK, RACE, seededWorld, SIZE, START, isHouse, OPEN, hillAt, HILLTOP } from "../src/engine/world";

const DIGEST = 2091088742;
const inPalette = (b: Bitmap) => b.px.every((c) => c < PALETTE_SIZE);
const uncut = (name: string, b: Bitmap) => {
  for (let x = 0; x < b.w; x++) assert(!b.get(x, 0) && !b.get(x, b.h - 1), `${name} is cut off vertically`);
  for (let y = 0; y < b.h; y++) assert(!b.get(0, y) && !b.get(b.w - 1, y), `${name} is cut off sideways`);
};
for (const id of ITEMS)
  for (let variant = 0; variant < def(id).variants; variant++) for (let facing = 0; facing < def(id).facings; facing++) {
    for (let frame = 0; frame < def(id).frames; frame++) for (const winter of [false, true]) {
      const { bmp } = def(id).draw({ variant, frame, facing, winter, lit: winter });
      assert(Number.isInteger(bmp.w) && Number.isInteger(bmp.h), `${id} has a fractional size`);
      assert(inPalette(bmp)); uncut(`${id} ${variant}:${facing}:${frame}`, bmp);
    }
    const s = drawShadow(id, variant, facing);
    if (s) { assert(s.bmp.px.some(Boolean), `${id} has an empty shadow`); uncut(`${id} shadow`, s.bmp); }
  }
for (let v = 0; v < TUFT_VARIANTS; v++) for (let f = 0; f < TUFT_FRAMES; f++) uncut(`tuft ${v}:${f}`, tuftSprite(v, f).bmp);
for (const ramp of Object.values(R)) for (const c of ramp) assert(step(c, -9) > 0);
assert(PALETTE_SIZE - 1 >= 64 && PALETTE_SIZE - 1 <= 80, `palette has ${PALETTE_SIZE - 1} colors`);

// Distance transform against brute force.
const set = new Uint8Array(20 * 14); set[3] = set[150] = set[279] = 1;
distance(set, 20, 14).forEach((d, i) => {
  const want = Math.min(...[3, 150, 279].map((j) => Math.hypot((i % 20) - (j % 20), Math.floor(i / 20) - Math.floor(j / 20))));
  assert(Math.abs(d - want) < 1e-3);
});

// Terrain: neighbouring pieces must agree, and an edit must not depend on what was cached before it.
const bake = (t: Terrain, cx: number, cy: number): ChunkBake => { const g = t.bake(cx, cy); for (;;) { const r = g.next(); if (r.done) return r.value; } };
const w = seededWorld(), t = new Terrain(w), cx = Math.floor((START.a - START.b) * 16 / CHUNK), cy = Math.floor((START.a + START.b) * 8 / CHUNK);
const here = bake(t, cx, cy);
assert(here.ground.some(Boolean));
for (let i = 0; i < here.ground.length; i += 4) assert(here.ground[i] < PALETTE_SIZE && (here.ground[i + 3] === 0) === (here.ground[i] === 0));
const k = Math.floor(START.b + 5) * w.size + Math.floor(START.a + 4), other = seededWorld();
setTile(w, k, { mat: Mat.Water, level: 0, fresh: 1 }); setTile(other, k, { mat: Mat.Water, level: 0, fresh: 1 });
t.touch(k % w.size, Math.floor(k / w.size), true);
assert.deepEqual(bake(t, cx, cy).ground, bake(new Terrain(other), cx, cy).ground, "edited terrain equals freshly built terrain");

// Saving: only differences, a round trip gives the same island, damage is refused.
const store = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (q: string) => store.get(q) ?? null, setItem: (q: string, v: string) => store.set(q, v) } });
const seed = seededWorld(), [first] = w.props.keys();
w.props.delete(first);
w.props.set(99999, { id: 99999, item: "torii", a: 40, b: 40, variant: 0, facing: 1 });
save(seed, w);
const back = seededWorld();
assert.equal(load(back), "loaded");
assert.equal(difference(back, w).length, 0, "a reload changes nothing");
assert(store.get("pixel-island")!.length < 400, "a save holds only differences");
store.set("pixel-island", store.get("pixel-island")!.replace("torii", "tank"));
assert.equal(load(seededWorld()), "damaged");

// Saves name seeded objects by number, so the first island's list may never change. Later additions start at a million.
const digest = [...firstWorld().props.values()].reduce((h, p) => (Math.imul(h, 31) + p.id * 7 + p.item.length * 13 + Math.round(p.a * 4) * 101 + Math.round(p.b * 4)) | 0, 7);
assert.equal(digest, DIGEST, "seeded object numbers changed: old saves would break");

// The mountain: a river that only runs downhill, from the spring to the sea, and an old save keeps everything it had.
{
  const m = seededWorld(), n = m.size, at = (a: number, b: number) => b * n + a, seen = new Set([at(66, 17)]);
  assert(!m.mat[at(66, 17)] && m.level[at(66, 17)] === PEAK - 1, "the spring is near the top");
  for (const q of seen) for (const d of [1, -1, n, -n]) if (!m.mat[q + d] && m.level[q + d] <= m.level[q]) seen.add(q + d);
  assert([...seen].some((q) => !m.fresh[q]), "the river reaches the sea");
  store.set("pixel-island", JSON.stringify({ version: 1, size: SIZE, tiles: [[20 * SIZE + 62, 1, 0, 0]], props: [{ id: 1000005, item: "maple", a: 62, b: 20, variant: 0, facing: 0 }, ...[66, 60, 70].map((a, i) => ({ id: 1000006 + i, item: "farmhouse", a, b: 30, variant: 0, facing: 0 }))] }));
  const old = seededWorld(), level = old.level[at(62, 20)];
  assert.equal(load(old), "older");
  assert.equal(old.level[at(62, 20)], level); for (let id = 1000005; id < 1000009; id++) assert(old.props.has(id) && !onMountain(old.props.get(id)!.a, old.props.get(id)!.b), `item ${id} was moved off the mountain`);
}

// The village economy: requests can be met, hand-ins cost exactly what was asked, sales keep what is promised.
let st = freshStory();
for (const id of PERSON_IDS) for (let stage = 0; stage < 12; stage++) {
  const r = requestOf(id, stage);
  assert(r.coins > 0 && r.need.n > 0);
  if (r.need.kind === "near") assert(!def(r.need.item).price, "nobody asks for something that must be bought");
}
st = accept({ ...st, rice: 9, fish: { ...st.fish, aji: 3 }, people: { ...st.people, haru: { stage: 1, taken: false, mark: 0 } } }, "haru");
assert.deepEqual(progress(st, "haru", () => 0), { have: 2, need: 2 });
const sold = sale(st);
assert.equal(sold.story.fish.aji, 2, "two are promised to Haru"); assert.equal(sold.earned, 5 + 18); assert.equal(sale(sold.story).count, 0);
const paid = finish(sold.story, "haru");
assert.equal(paid.fish.aji, 0); assert.equal(paid.coins, 23 + 24); assert.equal(paid.people.haru.stage, 2);
for (const sea of [true, false]) for (const hour of [3, 12, 22]) for (const rain of [true, false]) for (let r = 0; r <= 1; r += 0.05) assert(bite(sea, hour, rain, r));
const catchable = new Set([true, false].flatMap((sea) => [3, 12].flatMap((h) => Array.from({ length: 60 }, (_, i) => bite(sea, h, true, i / 60)))));
assert.equal(catchable.size, FISH_IDS.length, "every fish can be caught");

// The main story: every scene has words, each answer has reachable aims, and the tale only moves forward.
for (const reason of REASON_IDS) {
  const t = { ...freshTale(), step: 4 as const, reason, lights: [...KEEPERS], chapter: 8 };
  for (const id of ["letter", "welcome", "cold", "dim", "question", "lit", "postcard", "sit", ...KEEPERS.map((p) => `light:${p}` as const), "view", "boat", "nami", "recipe", "chart", "isamu", "notebook", "relit", "reunion", "chat", "rank:1", "rank:2"] as const) for (const word of ["honest", "gentle", "patient"] as const) for (const lang of ["en", "id"] as const) { setLang(lang); for (const p of scene(id, { ...st, tale: { ...t, word } })) assert(p.text.length > 10 && p.text.length < 270, `${lang} ${id} ${p.text}`); }
  for (let tier = 0; tier < 3; tier++) assert.equal(aim({ ...st, tale: { ...t, tier, base: 5 } }, 5)!.need, REASONS[reason].goals[tier]);
  assert.equal(aim({ ...st, tale: { ...t, tier: 3 } }, 0), null);
}
setLang("en");
assert(!lightReady(st, "haru"), "no lights before Yuki explains them");
assert(lightReady({ ...paid, tale: { ...freshTale(), step: 2 } }, "haru"));

// A story saved before the boat, the new people and the second part goes on with everything it had.
{
  const { boat: _b, pier: _p, ...older } = { ...paid, coins: 77, tale: { step: 4, lights: [...KEEPERS], reason: "care", base: 1, tier: 1, caught: 2, reaped: 3 }, people: Object.fromEntries(KEEPERS.map((id) => [id, paid.people[id]])) };
  store.set("pixel-island-story", JSON.stringify(older));
  const now = loadStory();
  assert.equal(now.coins, 77); assert.equal(now.tale.chapter, 1); assert.equal(now.boat, false); assert.deepEqual(now.people.nami, { stage: 0, taken: false, mark: 0 });
}
// Every pier can be reached by water and by land.
{
  const m = seededWorld(), n = m.size;
  assert.equal(m.piers.length, PLACES.length);
  for (const p of PLACES) assert(ID[p.name], `${p.name} has no Indonesian name`);
  // The hills of the south are terraces: the mountain has stairs from the foot to the top, and nothing hangs over an edge.
  const up = (a: number, b: number) => m.level[Math.floor(b) * n + Math.floor(a)], south = m.stairs.filter((s) => s.a > 126);
  assert(up(VOLCANO.a, VOLCANO.b) === 2 && south.length > 5);
  // The hill of Arunika can be walked up from the plain: never steeper than a step of the walker allows.
  { const { a, b, h } = HILLTOP; assert(hillAt(a * 16, b * 16) > h - 4 && !up(a, b)); for (let t = 0; t < 72; t += 8) assert(Math.abs(hillAt(a * 16 + t * 0.7, b * 16 + t * 0.7) - hillAt(a * 16 + (t + 8) * 0.7, b * 16 + (t + 8) * 0.7)) <= 10); }
  for (const s of south) { const far = s.steps / 4 + 0.35; assert.equal(s.turn ? up(s.a - 1, s.b) : up(s.a, s.b - 1), s.steps / 5); assert.equal(s.turn ? up(s.a + far, s.b) : up(s.a, s.b + far), 0); }
  for (const p of m.props.values()) if (onTerraces(p.a, p.b) && p.item !== "jukung") assert([-n, n, -1, 1].every((q) => m.level[Math.floor(p.b) * n + Math.floor(p.a) + q] === up(p.a, p.b)), `${p.item} at ${p.a},${p.b} hangs over an edge`);
  // Baramaya: one piece of land from the pier to the barns, with its bays open to the sea.
  {
    const flood = (k0: number, land: boolean) => { const seen = new Set([k0]); for (const q of seen) for (const d of [1, -1, n, -n]) if (q + d >= 0 && q + d < n * n && !!m.mat[q + d] === land) seen.add(q + d); return seen; };
    const tile = (a: number, b: number) => Math.floor(b) * n + Math.floor(a), port = m.piers[4], land = flood(tile(port.a, port.b - 4), true), sea = flood(tile(port.boat.a, port.boat.b), false);
    for (const p of [PALACE, BARNS, { a: RACE.a1, b: RACE.b }, VOLCANO]) assert(land.has(tile(p.a, p.b)), "all of Baramaya can be walked");
    for (const p of m.props.values()) if (p.item === "jukung") assert(sea.has(tile(p.a, p.b)), "Saleh Bay and Bima Bay are open");
  }
  for (const p of m.props.values()) assert((p.id < 4e6 || (p.id >= 8e6 && p.id < 11e6) || p.id >= 12e6) === !(isWarm(p.a, p.b) || p.item === "jetty"), `${p.item} ${p.id}`);
  assert.equal(lokaSolids(false).length, 99 + 2 + 6 + 1 + 2 + 5, "the palace stands on 99 posts");
  for (let a = RACE.a0; a < RACE.a1; a++) for (const b of [RACE.b - 1, RACE.b, RACE.b + 1]) assert.equal(m.mat[Math.floor(b) * n + Math.floor(a)], Mat.Mud, "the race field is whole");
  assert(jettyAway(JETTY[2][0], JETTY[2][1]) < 1 && jettyAway(0, 100) > JETTY_WIDE);
  for (const q of m.piers) assert(!m.mat[Math.floor(q.boat.b) * n + Math.floor(q.boat.a)] && !m.fresh[Math.floor(q.boat.b) * n + Math.floor(q.boat.a)]);
}

// People keep to a path that leads where they are going, go straight if none does, and still arrive if the way along it is too long to look for.
{
  const road = (i: number, j: number) => i === 2 || j === 40 || i === 60, ground = { cells: 100, at: () => 0, blocked: () => false, plan: (i: number, j: number) => (i < 1 || j < 1 || i > 98 || j > 98 ? null : 0), road };
  const go = (i: number, j: number, reach?: number) => { const w = new Walker(ground, 2.5 * 8, 2.5 * 8); w.goTo((i + 0.5) * 8, (j + 0.5) * 8, reach, true); const cells = w.way.map((q) => [Math.floor(q.a / 8), Math.floor(q.b / 8)]); assert.deepEqual(cells.at(-1), [i, j]); return cells.filter(([p, q]) => road(p, q)).length / cells.length; };
  assert(go(58, 8) > 0.9, "along the path"); assert(go(30, 20) < 0.2, "no path there: across country"); assert(go(58, 8, 800) < 0.2, "too far: across country");
}
// The western hill can be climbed: no building stands at the foot of its southern stairs.
{ const w = seededWorld(), s = w.stairs.find((q) => q.a === 38.5 && q.b === 73.9)!; assert(s); for (const p of w.props.values()) assert(Math.hypot(p.a - s.a, p.b - s.b - 2) > 1.4 || p.item === "flowers", `${p.item} on the stairs`); }
// Levels: steps grow, everything opens somewhere, nothing a neighbour asks for is locked, and nobody loses what they had.
{
  for (let i = 2; i < STEPS.length; i++) assert(STEPS[i] - STEPS[i - 1] > STEPS[i - 1] - STEPS[i - 2]);
  for (let n = 2; n <= TOP; n++) assert(Object.values(ITEMS_AT).includes(n), `level ${n} opens something`);
  const s = freshStory(), at = (level: number): Site => ({ up: [], open: null, season: "spring", rooms: 8, level }), c = { ...s.crew, tools: { ...s.crew.tools, mason: 1, fisher: 1 } };
  // The boat can be bought before the notebook asks for one. An old save that waited for it goes on.
  { const old = freshStory(); store.set("pixel-island-story", JSON.stringify({ ...old, boat: true, tale: { ...old.tale, step: 4, reason: "care", chapter: 2 } })); assert.equal(loadStory().tale.chapter, 3); store.delete("pixel-island-story"); }
  assert.deepEqual([yearOf(s), yearOf({ ...s, rule: { ...s.rule, node: null, end: "again" } }), yearOf({ ...s, ash: { ...s.ash, at: "done" } })], [1, 2, 3]);
  // The seasons wait for the story: from one scene to the next they never go back.
  { const S = ["spring", "summer", "autumn", "winter"]; let last = 0; for (const node of NODE_IDS.slice(1)) { const k = S.indexOf(ruleSeason({ ...s.rule, on: true, node }) ?? "winter"); assert(k >= last, node); last = k; } assert.equal(ruleSeason(s.rule), null); }
  { const all = YEARS.map((at) => yearSeason({ rule: s.rule, years: { ...s.years, at } })); assert(all.includes("summer") && all.includes("autumn") && all.at(-1) === null && all[YEARS.indexOf("hand")] === null, "a new spring can come"); }
  const later = (o: Partial<Story>) => total({ ...s, ...o });
  assert.equal(later({ rule: { ...s.rule, node: null, end: "lost" } }), 60); assert.equal(later({ ash: { ...s.ash, at: "done" } }), 60); assert.equal(later({ four: { ...s.four, at: "done" } }), 60); assert.equal(later({ years: { ...s.years, at: "end" } }), 60);
  { let last = 0; for (const node of NODE_IDS) { const n = later({ rule: { ...s.rule, node } }); assert(n >= last && n <= 60); last = n; } assert(last > 0); }
  assert.equal(levelFor(total(s)), 1); assert(mayHire("fisher", c, 100, at(1)) && !mayHire("mason", c, 100, at(3)) && mayHire("mason", c, 100, at(4)));
  for (const id of PERSON_IDS) for (let k = 0; k < 6; k++) { const { need } = requestOf(id, k); if (need.kind === "near") assert.equal(ITEMS_AT[need.item], undefined, need.item); }
  assert.equal(needs(s, "stall"), 5); assert.equal(needs({ ...s, owned: ["stall"] }, "stall"), 0); assert.equal(needs({ ...s, crew: { ...s.crew, works: { lodge: 3 } } }, "lodge"), 0); assert.equal(needs(s, "bench"), 0);
  // The same rule decides who rests and who is seen resting.
  const full = { ...s.crew, food: 40, wood: 40, stone: 10, forest: 100 }; assert.deepEqual(JOB_IDS.filter((j) => idle(j, full, at(8))), ["fisher", "farmer", "woodcutter", "planter", "hunter", "builder"]);
  // Everybody is at home at night, on every island.
  assert.equal(duty("resident", 23, 1), "home"); assert.equal(duty("resident", 9, 1), "post");
}
// Goods for the other islands: one sailor, one island at a time; the clock does the rest, also while nobody looks.
{
  const base = freshStory(), at = 1e12, s0: Story = { ...base, coins: 100, crew: { ...base.crew, food: 60, wood: 60, hands: { ...base.crew.hands, sailor: 1 }, tools: { ...base.crew.tools, sailor: 1 } } }, go = (s: Story, to: Isle, now: number) => depart(s, to, "food", 30, "clear", false, now);
  assert(refusal(base, 1, "food", 10, at)); assert.equal(refusal(s0, 1, "food", 30, at), null); assert(refusal(s0, 2, "food", 10, at), "mist"); assert(refusal(s0, 1, "stone", 30, at), "store");
  const s1 = go(s0, 1, at), trip = s1.trade.trips[0], all = (2 * LOADING + trip.out + trip.back) * 1000;
  assert.equal(s1.coins, 100 - freight(1, 30)); assert.equal(s1.crew.food, 30);
  assert(refusal(s1, 3, "food", 10, at + 1000), "the only sailor is at sea"); const two = { ...s1, crew: { ...s1.crew, hands: { ...s1.crew.hands, sailor: 2 }, tools: { ...s1.crew.tools, sailor: 2 } } };
  assert.equal(refusal(two, 3, "food", 10, at + 1000), null); assert.notEqual(go(two, 3, at + 1000).trade.trips[1].berth, trip.berth);
  assert.equal(advance(s1.trade, at + 1000).news.length, 0);
  const half = advance(s1.trade, at + (2 * LOADING + trip.out) * 1000 + 1); assert.deepEqual([half.coins, half.news[0].what, half.trade.trips.length], [0, "there", 1]); assert(half.trade.stock[1].food > 29);
  const end = advance(s1.trade, at + all * 50); assert.deepEqual([end.coins, end.news.length, end.trade.trips.length, end.trade.sent], [payFor("food", 30), 2, 0, 1]); assert.equal(stockNow(end.trade, at + all * 50)[1].food, 0, "used up in the end");
  assert(goodTrade(JSON.parse(JSON.stringify(s1.trade)))); assert(!goodTrade({ ...s1.trade, trips: [{ ...trip, to: 9 as Isle }] }));
  let far = 0;
  for (const i of ISLES) {
    const v = sailing(i, 30, "clear", 0, false); assert(v.out > far && v.back < v.out, "farther takes longer, and an empty boat is faster"); far = v.out;
    assert(sailing(i, 30, "rain", 0, false).out > v.out && sailing(i, 30, "windy", 0, false).out < v.out && sailing(i, 10, "clear", 0, false).out < v.out);
    // Bought goods never earn; a full boat of the island's own always brings more than the market at home.
    for (const g of SHARED) { assert(payFor(g, 30) - freight(i, 30) < BUY[g] * 3); assert(payFor(g, 30) - freight(i, 30) > priceOf(g, { up: [], open: null, season: "spring", rooms: 0 }) * 3); }
  }
}
// A crew can feed itself, raise all public works and leave the forest standing; without food, pay or trees it rests and never goes below zero.
{
  const run = (hands: Partial<Crew["hands"]>, coins: number, days: number, extra = 0) => {
    let c: Crew = { ...freshCrew(), hands: { ...freshCrew().hands, ...hands }, tools: { ...freshCrew().tools, ...hands } }, purse = coins, low = 100;
    const ends: string[] = [];
    for (let d = 1; d <= days; d++) {
      const up = WORK_IDS.filter((w) => isDone(c, w)), site: Site = { up, open: WORK_IDS.find((w) => !up.includes(w)) ?? null, season: (["spring", "summer", "autumn", "winter"] as const)[Math.floor(d / 8) % 4], rooms: 4 };
      if (c.food > FEAST + 4) { const r = build(c, site.open, FEAST_STEPS); if (r.steps) c = { ...r.crew, food: r.crew.food - FEAST }; }
      const r = workday(c, purse, site), was = up.length;
      c = r.crew; purse = r.coins + extra;
      // Sell what is over, as a player would.
      for (const g of ["wood", "stone"] as const) if (c[g] > 30) { c = { ...c, [g]: c[g] - 10 }; purse += priceOf(g, site); }
      low = Math.min(low, c.forest);
      assert(goodCrew(c) && purse >= 0 && c.forest >= 0, JSON.stringify(c));
      if (WORK_IDS.filter((w) => isDone(c, w)).length > was) ends.push(`${d}`);
    }
    return { c, purse, low, ends };
  };
  const good = run({ fisher: 1, woodcutter: 1, mason: 1, builder: 1 }, 60, 120, 5), greedy = run({ fisher: 1, woodcutter: 3 }, 400, 120), poor = run({ builder: 4 }, 0, 20), mixed = run({ fisher: 1, woodcutter: 2, planter: 1 }, 200, 120, 2);
  console.log("crew: works done on days", good.ends.join(" "), "coins", good.purse, "forest", Math.round(good.low), "| greedy forest", Math.round(greedy.low), "| with planter", Math.round(mixed.low));
  assert(good.c.skill.fisher > 100 && skillOf(good.c.skill.fisher) === 3 && poor.c.skill.builder === 0, "only days that were worked count");
  // No tool, no work; and a tool that cannot be mended is gone, while a stocked store keeps it going.
  const site: Site = { up: [], open: null, season: "spring", rooms: 40 }, cut = (tools: number, wood: number, days: number) => { let c: Crew = { ...freshCrew(), food: 40, hands: { ...freshCrew().hands, woodcutter: 2 }, tools: { ...freshCrew().tools, woodcutter: tools } }; const notes = new Set<string>(); for (let d = 0; d < days; d++) { const r = workday({ ...c, food: 40, wood, stone: wood }, 999, site); c = r.crew; r.notes.forEach((n) => notes.add(n)); } return { c, notes }; };
  assert(cut(0, 9, 3).c.skill.woodcutter === 0 && cut(0, 9, 3).notes.has("tools") && cut(1, 9, 3).c.skill.woodcutter === 3 && cut(2, 9, 60).c.tools.woodcutter === 2);
  // A felled tree is a stump, then a sapling, then a tree, and is forgotten by the save.
  assert.deepEqual([0, SPROUT, GROWN - 1, GROWN].map((d) => guiseOf({ cut: { 7: 5 }, day: 5 + d }, 7, "cedar")), ["stump", "sapling", "sapling", null]);
  assert.equal(guiseOf({ cut: { 7: 5 }, day: 5 }, 7, "rocks"), "rubble"); assert.equal(guiseOf({ cut: {}, day: 0 }, 7, "cedar"), null);
  assert.deepEqual(workday({ ...freshCrew(), day: 20, cut: { 1: 20, 2: 20 - GROWN + 1 } }, 0, site).crew.cut, { 1: 20 });
  // Everything that can be built fits into the small store, and only works of the player's hands cost something.
  for (const i of ITEMS) { const [w, s] = costOf(i), { category, work } = def(i); assert(w <= 40 && s <= 40 && (category === "Nature" ? i === "rocks" || !(w + s) : work || category === "Story" || i === "buffalo" || i === "inn" || i === "clinic" || w + s > 0), i); }
  assert.equal(good.ends.length, WORK_IDS.length); assert(greedy.low < 12 && mixed.low > 40); assert.equal(poor.purse, 0);
}

// The hamlet grows once it has earned it, step by step, and every rank makes room for four more.
{
  const s = freshStory(), site = (n: number): Site => ({ up: WORK_IDS.slice(0, n), open: null, season: "spring", rooms: 40 }), helped = (n: number) => ({ ...s, people: { ...s.people, yuki: { ...s.people.yuki, stage: n } } });
  assert(!mayGrow(goals(helped(7), site(2))) && !mayGrow(goals(helped(8), site(1))) && mayGrow(goals(helped(8), site(2))) && !mayGrow(goals({ ...helped(8), rule: { ...s.rule, food: 0, purse: 0 } }, site(2))));
  { const c = { ...freshCrew(), hands: { ...freshCrew().hands, fisher: 100 } }, closed: Site = { up: [], open: null, season: "spring", rooms: 4 };
    assert(!mayHire("fisher", c, RICH, closed) && mayHire("fisher", c, RICH, { ...closed, free: true }) && !mayHire("fisher", { ...c, hands: { ...c.hands, fisher: CROWD } }, RICH, { ...closed, free: true }));
    assert(goodCrew({ ...c, day: 2, cut: { 421: -2 } }), "a planter in the first days does not spoil the save");
    assert(goodCrew({ ...c, hands: { ...c.hands, fisher: CROWD } }) && !goodCrew({ ...c, hands: { ...c.hands, fisher: CROWD + 1 } })); }
  const village = { ...helped(24), crew: { ...s.crew, rank: 1 as const } };
  assert(!mayGrow(goals(village, site(5))) && mayGrow(goals({ ...village, rule: { ...s.rule, joy: 70 } }, site(5))));
  assert.equal(goals({ ...s, crew: { ...s.crew, rank: 2 } }, site(6)), null);
  assert.deepEqual([0, 1, 2].map((rank) => beds(site(2), { ...s.crew, rank: rank as 0 | 1 | 2 })), [8, 16, 24]); assert.equal(beds({ ...site(2), rooms: 6 }, s.crew), 6);
  // A story from before all this: nobody is lost, and what was built still counts.
  const { rank: _r, skill: _s, tools: _t, wear: _w, kit: _i, day: _y, cut: _c, ...crew } = { ...s.crew, hands: { ...s.crew.hands, fisher: 3 } }, { laila: _l, daeng: _d, ...people } = s.people, { dakon: _k, ...did } = s.did;
  store.set("pixel-island-story", JSON.stringify({ ...s, coins: 41, crew, people, did }));
  const now = loadStory();
  assert(now.coins === 41 && now.crew.hands.fisher === 3 && now.crew.tools.fisher === 3 && now.crew.rank === 0 && now.crew.skill.fisher === 0 && now.did.dakon === 0 && !isHere(now, "laila") && isHere({ ...now, crew: { ...now.crew, rank: 1 } }, "laila") && !isHere({ ...now, crew: { ...now.crew, rank: 1 } }, "daeng"));
}

// Things a player puts close together all come back.
{
  const w = seededWorld(), first = Math.max(...w.props.keys()) + 1;
  for (let i = 0; i < 3; i++) w.props.set(first + i, { id: first + i, item: "bench", a: 56.5 + i, b: 95, variant: 0, facing: 0 });
  save(seededWorld(), w);
  const back = seededWorld(); assert.equal(load(back), "loaded"); assert(back.props.size === w.props.size && [0, 1, 2].every((i) => back.props.has(first + i)), "placed things vanish on reload");
  // So does a building of the island that they moved, whatever they put beside it.
  const inn = [...w.props.values()].find((p) => p.item === "warung")!; w.props.set(inn.id, { ...inn, a: 52, b: 89.5 }); w.props.set(first + 3, { id: first + 3, item: "flowers", a: 54.25, b: 88.25, variant: 0, facing: 0 });
  save(seededWorld(), w);
  const again = seededWorld(); load(again); assert.equal(again.props.get(inn.id)?.a, 52, "a moved building vanishes on reload");
}

// The hours of the day: nobody works at night, a whole day brings in what it always did, and children sleep.
{
  let real = 0, worked = 0;
  for (let h = 0; h < 24; h += 0.05) { const dt = 1 / pace(h); real += dt; worked += dt * shiftRate(h, true); for (let k = 0; k < 9; k++) { if (h < 5.9 || h > 19) assert(duty("hand", h, k) === "home" && duty("kid", h, k) === "home", `up at ${h}`); assert(duty("resident", h, k) !== "work"); } }
  assert(Math.abs(worked / real - 1) < 0.01, "the clock must not change what a day earns"); assert(shiftRate(23, false) === 0 && shiftRate(12, true) === 0 && shiftRate(10, false) === 1);
  const seen = new Set([0, 1, 2].flatMap((k) => Array.from({ length: 96 }, (_, i) => duty("hand", i / 4, k)))); for (const d of ["work", "eat", "shop", "pray", "play", "home"] as const) assert(seen.has(d), d);
  // One hunter can go on forever, five empty the woods and then rest; a save from before hunting loads.
  const hunt = (n: number) => { let c: Crew = { ...freshCrew(), hands: { ...freshCrew().hands, hunter: n }, tools: { ...freshCrew().tools, hunter: n } }, low = 100; const notes = new Set<string>(); for (let d = 0; d < 200; d++) { const r = workday({ ...c, food: 5 }, 999, { up: [], open: null, season: "spring", rooms: 40 }); c = r.crew; low = Math.min(low, c.game); r.notes.forEach((q) => notes.add(q)); } return { low, scarce: notes.has("scarce") }; };
  assert(hunt(1).low > 60 && !hunt(1).scarce); assert(hunt(5).low < 20 && hunt(5).scarce); assert(about(80, 13) === 13 && about(15, 13) < 4 && about(0, 13) === 1);
  const s = freshStory(), { hunter: _h, ...hands } = { ...s.crew.hands, fisher: 2 }, { hunter: _j, ...skill } = s.crew.skill, { game: _g, ...crew } = { ...s.crew, hands, skill }; store.set("pixel-island-story", JSON.stringify({ ...s, coins: 55, crew })); const now = loadStory(); assert(now.coins === 55 && now.crew.hands.hunter === 0 && now.crew.hands.fisher === 2 && now.crew.game === 80);
  const w = seededWorld(); for (const item of ["warung", "playground", "shrine", "musala"]) assert([...w.props.values()].some((p) => p.item === item)); assert([...w.props.values()].filter((p) => p.item === "lapak").length === 2);
}

// One version number everywhere, newest first, and short news in both languages.
{
  const log = [...readFileSync("CHANGELOG.md", "utf8").matchAll(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d\d-\d\d)$/gm)].map(([, v, d]) => `${v} ${d}`), rank = (v: string) => v.split(".").reduce((n, x) => n * 1000 + Number(x), 0);
  assert.equal((JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version, VERSION, "package.json and src/news.ts name different versions");
  assert.deepEqual(NEWS.map((n) => `${n.v} ${n.date}`), log.slice(0, NEWS.length), "CHANGELOG.md and src/news.ts disagree");
  assert(log.every((x, i) => !i || rank(x.split(" ")[0]) < rank(log[i - 1].split(" ")[0])) && NEWS.every((n) => n.lines.length > 0 && n.lines.length < 6 && n.lines.every((l) => l.length < 140 && ID[l].length < 140)));
}

// Four seasons: from the first cloud to the feast, with every answer; both languages fit the card.
{
  const base: Story = { ...freshStory(), boat: true, ash: { ...freshAsh(), at: "done", back: true }, tale: { ...freshStory().tale, step: 4, reason: "care", chapter: 8 } }, seen = new Set<string>();
  let words = 0, ends = 0; const said = new Set<string>();
  const show = (s: Story, id: FourScene) => { let out: Page[] = []; for (const lang of ["en", "id"] as const) { setLang(lang); out = scene(id, s); for (const q of out) { assert(q.text.length > 2 && q.text.length < 300, `${lang} ${id} ${q.text.length}: ${q.text}`); assert(!/[{}]|undefined/.test(q.text), q.text); q.choices?.forEach((c) => assert(c.text.length < 95, c.text)); if (lang === "id" && !said.has(q.text)) { said.add(q.text); words += q.text.split(" ").length; } } } assert(out.slice(0, -1).every((q) => !q.choices)); seen.add(id); return out; };
  for (let k = 0; k < 3; k++) for (const [udin, night, stage] of [["carry", "help", 0], ["cart", undefined, 3]] as const) {
    let s: Story = { ...base, ash: { ...base.ash, picks: { udin } }, rule: { ...base.rule, picks: night ? { night } : {} }, people: { ...base.people, mika: { ...base.people.mika, stage } } }, n = 0;
    while (s.four.at !== "done") {
      assert(n++ < 30 && goodFour(s.four)); const c = cue(s)!; assert(c, s.four.at);
      if ("talk" in c.by) { assert.equal(talkScene(s, c.by.talk), `four:${c.scene}`); assert(isHere(s, c.by.talk)); }
      assert(fourAim(s) && goal(s).length > 8 && !/[{}]/.test(goal(s)), `no aim at ${s.four.at}`);
      const choices = show(s, `four:${c.scene}`).at(-1)!.choices; if (choices) assert(choices.length === 3 && fourTurn(s.four, `four:${c.scene}`) === s.four);
      s = { ...s, four: fourTurn(s.four, `four:${c.scene}`, choices?.[k].id) };
    }
    setLang("id"); assert.equal(fourAnswers(s).length, 7); show(s, "four:eid"); ends++;
  }
  assert(fourScene(freshStory(), "naya") === null && !isHere(freshStory(), "naya") && !isHere(base, "naya"));
  const at = { a: 40, b: 60 }, spots = PERSON_IDS.map((p) => fourWhere({ four: { at: "eid", picks: {} } }, p, at)!); assert(spots.every(Boolean) && spots.every((p, i) => spots.every((q, j) => i === j || Math.hypot(p.a - q.a, p.b - q.b) > 0.8)), "two people on one spot");
  assert(fasting({ at: "table", picks: {} }) && !fasting({ at: "eid", picks: {} }) && !fasting({ at: "hilal", picks: {} }));
  for (let h = 5; h < 17.9; h += 0.25) for (let k = 0; k < 6; k++) assert(duty("hand", h, k, true) !== "eat" && duty("resident", h, k, true) !== "eat", "eats by day"); assert(duty("hand", 18.2, 1, true) === "eat" && duty("hand", 19.2, 1, true) === "pray");
  const { four: _f, ...old } = { ...base, coins: 66 }, { hold: _h, ...crew } = old.crew, { hamid: _p, naya: _n, ...people } = old.people; store.set("pixel-island-story", JSON.stringify({ ...old, crew, people })); const now = loadStory(); assert(now.coins === 66 && now.four.at === "quiet" && now.crew.hold === 15 && now.people.hamid.stage === 0);
  console.log(`four seasons: ${ends} ways to the end, ${seen.size} scenes, ${words} Indonesian words`); setLang("en");
}

// The ash year: every path from the first signal to the last letter, for every kind of ending of the year before; texts fit the card and exist in both languages.
{
  const land = seededWorld(), base = freshStory(), used = new Set<string>(), said = new Set<string>();
  let paths = 0, words = 0;
  const show = (s: Story, id: AshScene) => {
    used.add(id);
    let out: Page[] = [];
    for (const lang of ["en", "id"] as const) { setLang(lang); out = scene(id, s); for (const q of out) { assert(q.text.length > 2 && q.text.length < 300, `${lang} ${id} ${q.text.length}: ${q.text}`); assert(!/[{}]|undefined/.test(q.text), q.text); q.choices?.forEach((c) => assert(c.text.length < 95, c.text)); if (lang === "id" && !said.has(q.text)) { said.add(q.text); words += q.text.split(" ").length; } } }
    assert(out.slice(0, -1).every((q) => !q.choices));
    return out;
  };
  /** Whoever carries the story on in this step, or the scene that comes by itself. */
  const next = (s: Story): AshScene => {
    const { ash } = s, own: Partial<Record<Ash["at"], AshScene>> = { calm: "ash:signal", hill: "ash:smoke", return: "ash:noon", load: "ash:board", cross: "ash:shore", letter: "ash:after" };
    if (ash.at === "feed") return !ash.picks.winter ? "ash:winter" : ashScene({ ...s, ash: { ...ash, picks: { ...ash.picks, pot: "full" } } }, "nami")!;
    if (ash.at === "spring") return ash.picks.thaw ? "ash:said" : "ash:thaw";
    if (landing(s)) return "ash:riku";
    if (ash.at === "raise" && ash.picks.gather) return ash.picks.raised ? "ash:night" : "ash:raised";
    return own[ash.at] ?? PERSON_IDS.map((p) => ashScene(s, p)).find((q): q is AshScene => !!q && q.startsWith("ash:"))!;
  };
  const walk = (s: Story, depth = 0): void => {
    assert(depth < 40 && goodAsh(s.ash));
    if (s.ash.at === "done" && !next(s)) { paths++; assert(s.ash.back && s.ash.asked.length === 4); return; }
    assert(ashOn(s) === (s.ash.at !== "calm" && s.ash.at !== "done") && (!ashOn(s) || goal(s).length > 5));
    if (s.ash.at === "raise") for (const p of PERSON_IDS) assert(p === "yuki" || p === "naya" || whereIs(s, p), `${p} is not at the raising`);
    for (const p of PERSON_IDS) { const at = whereIs(s, p); if (at) assert(at.a > 0 && at.b > 0 && at.a < land.size && at.b < land.size, `${p} at ${s.ash.at}`); }
    const id = next(s), pages = show(s, id), picks = pages.at(-1)!.choices;
    // Later scenes only look back at single answers, so one branch each is walked to the end, and the first one of every other.
    for (const c of picks ?? [undefined]) {
      if (c && picks!.indexOf(c) !== paths % picks!.length && depth > 22) continue;
      const ash = turn(s.ash, id, c?.id); if (c) assert.equal(turn(s.ash, id), s.ash, `${id} waits for an answer`);
      walk({ ...s, ash }, depth + 1);
      if (depth > 12) break;
    }
  };
  for (const [end, boats] of [["again", "all"], ["lost", "limit"], ["council", "refuse"], ["rich", undefined]] as const) walk({ ...base, boat: true, tale: { ...base.tale, step: 4, reason: "care", chapter: 8 }, rule: { ...base.rule, on: true, node: null, end, picks: boats ? { boats } : {} } });
  // Every answer at every question, and what is said about it afterwards.
  for (const book of ["all", "old", "ask"]) for (const noon of ["half", "all", "spare"]) for (const udin of ["cart", "carry", "loose"]) for (const kin of ["with", "trough", "last"]) { const s = { ...base, ash: { ...base.ash, at: "done" as const, picks: { book, noon, udin, kin, winter: ({ cart: "same", carry: "small", loose: "work" } as Record<string, string>)[udin], thaw: ({ half: "i", all: "they", spare: "who" } as Record<string, string>)[noon], raised: ({ all: "nothing", old: "tomorrow", ask: "room" } as Record<string, string>)[book] } } }; for (const b of ["noon", "board", "count", "kin", "exodus", "song", "said", "seed", "gather", "raised", "night"] as const) show(s, `ash:${b}`); setLang("id"); assert.equal(answers(s).length, 7); }
  for (const h of ["salim", "rahman", "siti", "udin"] as const) { show(base, `hello:${h}`); assert.equal(ashScene(base, h), `hello:${h}`); assert.equal(ashScene({ ...base, ash: turn(base.ash, `hello:${h}`) }, h), null); }
  assert(!mayBegin(base) && mayBegin({ ...base, boat: true, tale: { ...base.tale, chapter: 8 }, rule: { ...base.rule, end: "again" } }));
  assert(Math.max(...Object.values(LOADS)) <= 40, "the store must be able to hold what is asked");
  const { ash: _a, ...old } = { ...base, coins: 77 }; store.set("pixel-island-story", JSON.stringify(old)); assert(loadStory().coins === 77 && loadStory().ash.at === "calm");
  store.set("pixel-island-story", JSON.stringify({ ...base, ash: { ...base.ash, at: "raise", up: 3, asked: ["mika"] } })); assert.equal(loadStory().ash.up, 3);
  assert([...seededWorld().props.values()].every((q) => Math.hypot(q.a - SIXTH.a, q.b - SIXTH.b) > 1.4), "the sixth place is empty");
  assert.deepEqual([...missing], []);
  console.log(`ash year: ${paths} paths, ${used.size} scenes, ${words} Indonesian words`);
  setLang("en");
}

// Congklak: no shell is ever lost, every game ends, runs follow the rules, and Jiro gets better.
{
  let seed = 5;
  const random = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff, sum = (b: Board) => b.reduce((n, c) => n + c, 0);
  const one = (...at: [number, number][]): Board => Array.from({ length: CELLS }, (_, c) => at.find(([k]) => k === c)?.[1] ?? 0);
  assert.deepEqual(sow(one([5, 2]), 0, 5), { board: one([6, 1], [7, 1]), again: true, steps: sow(one([5, 2]), 0, 5).steps });
  assert.deepEqual(sow(one([0, 1], [13, 4]), 0, 0).board, one([7, 5]), "an empty field of one's own takes what lies across");
  assert.deepEqual(sow(one([4, 1], [5, 2]), 0, 4).board, one([6, 1], [7, 1], [8, 1]), "a field with shells is picked up and sown on");
  assert.equal(sow(one([6, 9], [15, 3]), 0, 6).board[15], 3, "nobody sows into the other barn");
  assert.deepEqual(settled(one([7, 40], [9, 3], [15, 55]), 0), one([7, 40], [15, 58]));
  const won = (skill: number, against: number): number => {
    let wins = 0;
    for (let g = 0; g < 120; g++) for (let b = freshBoard(), turn: Side = g % 2 ? 1 : 0, moves = 0; ; moves++) {
      const over = settled(b, turn);
      if (over) { assert.equal(sum(over), 98); if (over[7] < over[15]) wins++; break; }
      const r = sow(b, turn, choose(b, turn, turn ? skill : against, random));
      assert(sum(r.board) === 98 && r.steps.every((s, i) => i === 0 || sum(s.board) + s.hand === 98) && moves < 400);
      b = r.board; if (!r.again) turn = turn ? 0 : 1;
    }
    return wins / 120;
  };
  const ladder = [won(0, 1), won(1, 1), won(2, 1)];
  console.log("congklak: Jiro beats a careful player", ladder.map((v) => `${Math.round(v * 100)}%`).join(" "));
  assert(ladder[0] < 0.25 && ladder[1] > ladder[0] && ladder[2] > ladder[1]);
  for (const [, text] of readFileSync("src/ui/Dakon.tsx", "utf8").matchAll(/"([A-Z][^"]{7,})"/g)) assert(text in ID, `congklak: ${text}`);
}

// Leading the island: play every combination of answers. All four endings can happen, nothing leaves 0..100, every page fits its card.
{
  setLang("id");
  const ends: Record<string, number> = {}, seen = new Set<string>();
  let games = 0;
  const play = (r: Rule, skip: number): void => {
    for (let m = crisis(r); m; m = crisis(r)) r = relieve({ ...freshStory(), rule: r }, m).rule;
    if (!r.node) { ends[r.end!] = (ends[r.end!] ?? 0) + 1; games++; return; }
    const node = r.node, key = `${node}${JSON.stringify(r.picks)}`;
    if (!seen.has(node) || skip % 97 === 0) { seen.add(node); void key; for (const lang of ["en", "id"] as const) { setLang(lang); for (const p of rulePages(`rule:${node}`, { ...freshStory(), rule: r })) assert(tr(p.text).length < 290, `${lang} ${node}: ${tr(p.text).length}`); } }
    for (const c of NODES[node].choices?.(r) ?? [undefined]) { const n = decide(r, node, c?.id); assert(METERS.every((m) => n[m] >= 0 && n[m] <= 100)); play(n, ++steps); }
  };
  let steps = 0;
  // Seven matters with three to four answers each are too many to finish by hand but quick for a machine: the last two are cut to keep it short.
  const all = NODES.rival.choices!, few: typeof all = (r) => all(r).filter((c) => c.id !== "beach" && c.id !== "flood");
  NODES.rival.choices = few; play(freshRule(), 0); NODES.rival.choices = all;
  assert.deepEqual(Object.keys(ends).sort(), ["again", "council", "lost", "rich"], JSON.stringify(ends));
  console.log(`leadership: ${games} games`, ends);
  // Every page of every branch, in both languages.
  for (const boats of ["all", "limit", "refuse"]) for (const night of ["law", "quiet", "change"]) for (const theft of ["search", "watch", "open"]) for (const list of ["young", "lots", "self"]) for (const storm of ["house", "dam", "sea"]) {
    const r = { ...freshRule(), picks: { boats, night, theft, list, storm } };
    for (const n of Object.keys(NODES) as (keyof typeof NODES)[]) for (const p of rulePages(`rule:${n}`, { ...freshStory(), rule: r })) { tr(p.text); p.choices?.forEach((c) => tr(c.text)); }
  }
  // When the council runs out, whoever has enough is asked, and what they give is gone from there. Whoever has nothing is not asked.
  for (const m of METERS) for (const rich of [true, false]) {
    const s = { ...freshStory(), coins: rich ? 60 : 9, rule: { ...freshRule(), on: true, [m]: 0 } }; s.crew = { ...s.crew, food: rich ? 12 : 9 };
    const page = rulePages(`low:${m}`, s), asked = !!page[0].choices, own = relieve(s, m, "give"), lent = relieve(s, m, "lend");
    assert(page.length === 1 && asked === (rich && (m === "food" || m === "purse"))); assert(own.rule[m] > 0 && own.rule.low.includes(m) && lent.coins === s.coins && lent.crew.food === s.crew.food);
    assert.equal(own.coins, asked && m === "purse" ? 10 : s.coins); assert.equal(own.crew.food, asked && m === "food" ? 2 : s.crew.food); if (asked) assert(own.rule[m] > lent.rule[m] && own.rule.joy > lent.rule.joy);
    for (const lang of ["en", "id"] as const) { setLang(lang); for (const p of page) { assert(tr(p.text).length < 290); p.choices?.forEach((c) => tr(c.text)); } }
  }
  let mine = freshRule();
  const answers: Record<string, string> = { budget: "granary", tax: "nature", share: "limit", inn: "terms", storm: "house", loan: "doors", boats: "limit", list: "self", theft: "watch", night: "change", rival: "beach", whom: "back" };
  while (mine.node) mine = decide(mine, mine.node, answers[mine.node]);
  assert.equal(verdict(mine), "again"); assert(support(mine) > 50 && change(mine, { joy: -200 }).joy === 0);
}
// Every page of every scene has a picture, whatever was answered; people in it stand where people can stand.
{
  const world = seededWorld(), base = freshStory(), dry = (a: number, b: number) => world.mat[Math.floor(b) * world.size + Math.floor(a)] !== 0 || world.piers.some((p) => Math.abs(a - p.a) < (p.turn ? 3.1 : 1) && Math.abs(b - p.b) < (p.turn ? 1 : 3.1));
  const tales = ["letter", "welcome", "light:haru", "light:jiro", "light:yuki", "light:mika", "cold", "dim", "question", "lit", "postcard", "sit", "rank:1", "rank:2", "view", "boat", "nami", "recipe", "chart", "isamu", "notebook", "relit", "reunion", "chat"];
  const ashes = ["signal", "salim", "smoke", "book", "stones", "noon", "board", "isamu", "shore", "count", "udin", "kin", "exodus", "winter", "song", "thaw", "said", "seed", "wax", "goro", "rope", "bamboo", "riku", "gather", "raised", "night", "after", "stay", "home"];
  const fours = ["cloud", "naya", "ask", "night", "after", "rows", "deer", "law", "edge", "rice", "groom", "aunt", "yes", "dish", "wed", "moon", "hilal", "fast", "iftar", "takbir", "eid"];
  const ids = [...tales, ...Object.keys(NODES).map((n) => `rule:${n}`), ...METERS.map((m) => `low:${m}`), ...ashes.map((a) => `ash:${a}`), "hello:salim", "hello:rahman", "hello:siti", "hello:udin", ...fours.map((f) => `four:${f}`), ...YEARS.slice(0, -1).map((y) => `year:${y}`), ...LIFE_SCENES.map((l) => `life:${l}`)] as SceneId[];
  const known = new Set(ids), pictures = new Set<string>(); let pages = 0;
  for (const { moments } of REEL) for (const m of moments) assert(known.has(m.id), `reel: ${m.id}`);
  assert.deepEqual([seasonOf("ash:winter"), seasonOf("ash:gather"), seasonOf("rule:night"), seasonOf("rule:whom"), seasonOf("four:wed"), seasonOf("year:dry"), seasonOf("letter")], ["winter", "spring", "autumn", "winter", "autumn", "summer", null]);
  const some = (list: string[], i: number) => list[i % list.length];
  for (let i = 0; i < 60; i++) {
    const s: Story = { ...base, crew: { ...base.crew, rank: (i % 3) as 0 }, tale: { ...base.tale, reason: some(["beauty", "craft", "care", "living"], i) as "care", word: some(["honest", "gentle", "patient"], i) as "honest" },
      rule: { ...base.rule, on: true, end: some(["again", "lost", "rich", "council"], i) as "again", food: (i * 37) % 100, joy: (i * 53) % 100, purse: (i * 71) % 100, nature: (i * 29) % 100, picks: { storm: some(["house", "dam", "sea"], i), boats: some(["all", "limit", "refuse"], i + (i / 3 | 0)), night: some(["law", "quiet", "change"], i + (i / 9 | 0)), loan: some(["borrow", "refuse", "doors", "none"], i + (i / 4 | 0)), rival: some(["beach", "flood"], i + (i / 3 | 0)), theft: some(["search", "watch", "open"], i), list: some(["young", "lots", "self"], i), whom: some(["here", "council", "back"], i + (i / 5 | 0)) } },
      ash: { ...base.ash, picks: { book: some(["all", "old", "ask"], i), noon: some(["half", "all", "spare"], i), udin: some(["cart", "carry", "loose"], i + (i / 3 | 0)), kin: some(["with", "trough", "last"], i), winter: some(["same", "small", "work"], i) } } as Story["ash"],
      years: { ...base.years, more: i, picks: { told: some(["self", "me", "wait"], i), beach: some(["back", "share", "keep"], i + (i / 3 | 0)), water: some(["rice", "wells", "turns"], i), jars: some(["half", "them", "stay"], i + (i / 3 | 0)), next: some(["haru", "naya", "third", "none"], i), line: some(["eat", "open", "bench"], i) } },
      bonds: { ...base.bonds, trust: { 1: i % 4 === 0 ? 90 : 0, 2: i % 4 === 1 ? 90 : 0, 3: i % 4 === 2 ? 90 : 0, 4: i % 4 === 3 ? 90 : 0 } },
      fate: { ...base.fate, year: 1, bad: (Object.keys(DANGERS) as DangerId[])[i % 6], good: (Object.keys(BOONS) as BoonId[])[i % 6], ready: i % 4 > 1 },
      life: { ...base.life, worst: [0, 3, 9][i % 3], picks: { hearth: ["homes", "hall"][i % 2], sea: ["go", "with", "stay", undefined][i % 4] } },
      four: { ...base.four, picks: { teacher: some(["isamu", "udin", "ren"], i), dark: some(["truth", "me", "lamp"], i), law: some(["ban", "born", "share"], i), way: some(["drums", "tea", "both"], i), home: some(["half", "bring", "them"], i), zakat: some(["mountain", "pier", "proud"], i), sorry: some(["sayo", "no", "yuki"], i) } } as Story["four"] };
    for (const id of ids) for (const lang of ["en", "id"] as const) { setLang(lang); const list = scene(id, s); list.forEach((q, k) => {
      assert(q.text.length > 1 && q.text.length < 300 && !/[{}]|undefined/.test(q.text), `${lang} ${id} ${k} ${q.text.length}: ${q.text}`);
      const shot = stage(id, k, s, list); pages++;
      assert(shot, `no picture: ${id} page ${k}`);
      pictures.add(`${id}:${JSON.stringify(shot)}`);
      for (const [who, a, b, act] of shot.cast ?? []) assert(act?.z || (act?.sit ?? 0) >= 5 || [0, 0.7, -0.7, 1.4, -1.4].some((d) => [0, 0.7, -0.7, 1.4, -1.4].some((e) => dry(a + d, b + e))), `${id} page ${k}: ${who} stands in the sea at ${a}, ${b}`);
      for (const [item] of shot.props ?? []) assert(ITEMS.includes(item));
      // Boats float, at both ends of their way. At a pier or a beach one side may touch.
      for (const v of shot.boats ?? []) for (const [a, b] of [[v.a, v.b], ...(v.to ? [v.to] : [])]) { const land = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([p, q]) => world.mat[Math.floor(b + q) * world.size + Math.floor(a + p)] !== 0); assert(!land[0] && land.filter(Boolean).length < 3, `${id} page ${k}: a boat on land at ${a}, ${b}`); }
    }); }
  }
  // Consequences told before a scene show themselves, not the scene.
  for (const [node, n] of Object.entries(NODES)) for (const c of n.choices?.({ ...freshRule(), picks: {} }) ?? []) if (c.later) {
    const s = { ...base, rule: { ...freshRule(), later: [c.later] } }, id = `rule:${c.later.at}` as SceneId, list = scene(id, s);
    assert.notDeepEqual(stage(id, 0, s, list), stage(id, 1, s, list), `echo of ${node}:${c.id}`);
  }
  console.log(`stage: ${ids.length} scenes, ${pictures.size} pictures, ${pages} pages looked at`);
}
// The years after: every way to the end, each scene once, and the calendar never goes back.
{
  let ways = 0;
  const words2 = new Set<string>();
  for (const end of ["again", "lost", "rich", "council"] as const) for (const inn of ["yes", "no", "terms"]) for (const boats of ["all", "refuse"]) for (let k = 0; k < 4; k++) {
    let s: Story = { ...freshStory(), rule: { ...freshRule(), on: true, node: null, end, picks: { inn, boats } }, four: { ...freshFour(), at: "done" }, ash: { ...freshAsh(), at: "done", back: true }, tale: { ...freshTale(), step: 4, reason: "care", chapter: 8 } }, year = 0;
    const told = new Set<string>();
    for (let c = yearCue(s); c; c = yearCue(s)) {
      const id = `year:${c.scene}` as const; assert(!told.has(id), `${id} is told twice`); told.add(id);
      assert(yearOf(s) >= year); year = yearOf(s);
      if ("talk" in c.by) { assert.equal(talkScene(s, c.by.talk), id); assert(isHere(s, c.by.talk), `${c.by.talk} is not here for ${id}`); } if ("bring" in c.by) assert.equal(talkScene(s, c.by.to), id);
      { setLang("id"); assert(yearAim(s) && goal(s) && !missing.size, `no aim for ${id}`); }
      for (const lang of ["en", "id"] as const) { setLang(lang); const list = scene(id, s); list.forEach((q, i) => { assert(q.text.length > 1 && q.text.length < 300 && !/[{}]|undefined/.test(q.text) && (q.choices ?? []).every((o) => o.text.length < 95), `${lang} ${id} ${i} ${q.text.length}`); assert(stage(id, i, s, list), `no picture: ${id} ${i}`); if (lang === "id") words2.add(q.text); }); }
      const ch = scene(id, s).at(-1)!.choices; if (ch) assert.equal(yearTurn(s.years, id), s.years);
      s = { ...s, years: yearTurn(s.years, id, ch?.[k % ch.length].id) }; assert(goodYears(s.years));
    }
    assert(s.years.at === "end" && told.size === YEARS.length - 1 && yearOf(s) === 12 && leads(s) && yearAnswers(s).length === 6); ways++;
  }
  // Someone in a second year of leading has it behind them, and an old story goes on where it stood.
  const { years: _y, from: _f, ...old } = { ...freshStory(), coins: 9, rule: { ...freshRule(), on: true, node: "budget" as const, term: 2, picks: { tax: "all" } } }; store.set("pixel-island-story", JSON.stringify(old)); const now = loadStory(); assert(now.coins === 9 && now.rule.end === "again" && now.rule.node === null && now.years.at === "guests");
  console.log(`years after: ${ways} ways to the end, ${YEARS.length - 1} scenes, ${[...words2].join(" ").split(/\s+/).length} Indonesian words`);
}
// Numbers in words, and the people counted right for every island.
{
  setLang("id"); assert.deepEqual([41, 47, 52, 54, 104, 110, 111, 115, 117].map(words), ["empat puluh satu", "empat puluh tujuh", "lima puluh dua", "lima puluh empat", "seratus empat", "seratus sepuluh", "seratus sebelas", "seratus lima belas", "seratus tujuh belas"]);
  setLang("en"); assert.deepEqual([41, 52, 104, 117].map(words), ["forty-one", "fifty-two", "a hundred and four", "a hundred and seventeen"]);
  const s = freshStory(); assert.equal(souls(s), 41); assert.equal(both({ rule: { ...s.rule, picks: { boats: "all" } }, crew: { ...s.crew, rank: 2 } }), 117);
}
// The store knows where things came from, and nobody earns by buying and selling.
{
  let s = freshStory(); assert.deepEqual(origins(s, "wood"), [0, 6, 0]);
  s = settle({ ...s, crew: { ...s.crew, wood: 16 } }, 2); s = settle({ ...s, crew: { ...s.crew, wood: 24 } }, 0); assert.deepEqual(origins(s, "wood"), [8, 6, 10]);
  s = settle({ ...s, crew: { ...s.crew, wood: 12 } }, 1); assert.deepEqual(origins(s, "wood"), [4, 3, 5]); assert(goodLedger(s.from));
  for (const g of SHARED) assert(BUY[g] > priceOf(g, { up: ["market"], open: null, season: "spring", rooms: 0 }), g);
}
// No house of the first island stands on a road or in a field.
{
  const w = seededWorld();
  for (const p of w.props.values()) if (isHouse(p.item)) { const f = footprintOf(p.item, p.facing); for (let y = f.b0; y <= f.b1; y += 4) for (let x = f.a0; x <= f.a1; x += 4) assert(!OPEN.has(w.mat[Math.floor(p.b + y / 16) * w.size + Math.floor(p.a + x / 16)]), `${p.item} ${p.id} stands on a road`); }
}
// Keepers go with their building, also when it is turned; and the places written in the engine are the ones the island starts with.
{
  const props = [...seededWorld().props.values()], at = (item: string) => props.find((p) => p.item === item)!, shrine = at("shrine"), musala = at("musala"), engine = readFileSync("src/engine/engine.ts", "utf8");
  assert(engine.includes(`FIRST_SHRINE = { a: ${shrine.a}, b: ${shrine.b}, facing: ${shrine.facing} }`) && musala.facing === 1);
  const post = { a: musala.a + 3, b: musala.b + 1 };
  assert.deepEqual(postBy(post, musala, musala), post);
  assert.deepEqual(postBy(post, musala, { a: 60, b: 90, facing: 1 }), { a: 63, b: 91 });
  assert.deepEqual(postBy(post, musala, { a: 60, b: 90, facing: 0 }), { a: 61, b: 93 });
  // Pictures go along: unmoved they stay as they are, moved they keep their distance, turned twice they are back.
  const first = { a: 50, b: 40, facing: 0 }, shot: Shot = { at: [52, 44], cast: [["me", 51, 45, { dir: 1, to: [53, 45] }], ["yuki", 53, 43]], props: [["bench", 52, 46, 0, 0]], motes: [[52, 44, 3, 53, 45, 9]] }, turned = { a: 70, b: 80, facing: 1 };
  assert.deepEqual(relocate(shot, first, { ...first, a: 55 }).at, [57, 44]);
  const once = relocate(shot, first, turned); assert.deepEqual([once.at, once.cast![0], once.props![0]], [[74, 82], ["me", 75, 81, { dir: 1, to: [75, 83] }], ["bench", 76, 82, 0, 1]]);
  assert.deepEqual(JSON.parse(JSON.stringify(relocate(once, turned, first))), JSON.parse(JSON.stringify(relocate(shot, first, first))));
}
// Both languages are complete: whatever the game can say, and every text the interface asks for.
{
  setLang("id");
  for (const id of PERSON_IDS) for (let stage = 0; stage < 60; stage++) requestOf(id, stage);
  for (const id of ITEMS) tr(def(id).name);
  for (const dir of ["src/ui", "src/engine"]) for (const f of readdirSync(dir)) for (const [, text] of f === "ash.ts" || f === "four.ts" ? [] : readFileSync(`${dir}/${f}`, "utf8").matchAll(/\bt\((?:[^()"`]*\? )?"((?:[^"\\]|\\.)*)"/g)) if (!(JSON.parse(`"${text}"`) in ID)) missing.add(`${f}: ${text}`);
  // Texts that are put together while the game runs, which no search for their words finds.
  for (const press of ["Tap", "Click"]) for (const rest of ["", " or drag"]) for (const end of [" to place", ...(rest ? [" to take away"] : [])]) tr(`${press}${rest}${end}`);
  for (const s of ["Spring", "Summer", "Autumn", "Winter"]) tr(`${s} has come`);
  for (const text of Object.values(ID)) assert(!/(Harbor|Quiet) Isle/.test(text), text);
  assert.deepEqual([...missing], [], "texts without Indonesian");
  assert.deepEqual([...gaps], [], "answers a scene has no line for");
  setLang("en");
}

// Music: notes stay in the scale and in a singable range.
for (const hour of [12, 22]) for (const season of ["spring", "winter"] as const) for (let n = 0; n < 96; n++) for (const v of bar(n, { hour, season, rain: 0 })) {
  assert(scaleOf({ hour, season, rain: 0 }).includes((v.midi - 62 + 120) % 12) && v.midi >= 38 && v.midi < 96 && v.beat >= 0 && v.beat < BAR);
}

const bytes = new Uint8Array(PALETTE_SIZE * PALETTE_ROWS * 4);
for (let h = 0; h < 24; h += 0.25) writePalette(bytes, gradeAt(h), "spring");
console.log(`ok: ${PALETTE_SIZE - 1} colors, ${ITEMS.length} items, terrain seamless, saves round-trip`);

// Winters: whoever looks ahead gets everybody through, whoever does not loses people for a while, and nobody is lost for good.
{
  type Plan = { hands: Partial<Crew["hands"]>; cook: boolean; rank: 0 | 1; up: Site["up"] };
  const live = ({ hands, cook: cooks, rank, up }: Plan, spared = false) => {
    const all = { ...freshCrew().hands, ...hands };
    let s: Story = { ...freshStory(), coins: 500, rice: 20, rule: { ...freshRule(), on: true }, crew: { ...freshCrew(), rank, hands: all, tools: { ...all }, food: 20, wood: 15, stone: 10 }, life: { ...freshLife(), at: "done", spared, pages: ["nami", "salim"] } };
    const seen: LifeNews[][] = []; let worst = 0, gone = 0;
    for (let d = 0; d < 32 * 4; d++) {
      const season = (["spring", "summer", "autumn", "winter"] as const)[Math.floor(d / 8) % 4], site: Site = { up, open: null, season, rooms: 40, hard: season === "winter" };
      if (season === "autumn") s = { ...s, rice: s.rice + 5 };
      if (cooks && season !== "winter") for (const c of COOKS) if (!hitch(s, c, site, 1, false) && (c !== "dry" || s.crew.food > 24)) s = cook(s, c);
      const r = day(s, site); s = { ...r.s, coins: Math.max(r.s.coins, 100) }; seen.push(r.news); worst = Math.max(worst, s.life.ill); gone = Math.max(gone, s.life.gone);
      if (season === "spring" && s.life.gone) s = lifeTurn(s, "life:back");
      assert(goodLife(s.life) && s.crew.food >= 0 && s.crew.wood >= 0 && JARS.every((j) => s.life.jars[j] >= 0) && s.crew.hands.fisher === all.fisher);
      if (season === "summer") assert(s.life.ill === 0 && s.life.gone === 0, "still ill in summer");
    }
    return { s, worst, gone, hungry: seen.filter((n) => n.includes("hungry")).length, cold: seen.filter((n) => n.includes("cold")).length };
  };
  const wise = live({ hands: { fisher: 3, farmer: 2, woodcutter: 2, mason: 1 }, cook: true, rank: 0, up: ["granary"] }), poor = live({ hands: { fisher: 1, mason: 4, builder: 2 }, cook: false, rank: 0, up: [] }), town = live({ hands: { fisher: 4, farmer: 4, woodcutter: 3, mason: 1, planter: 2 }, cook: true, rank: 1, up: ["granary", "publicWell"] }), plain = live({ hands: { fisher: 3, farmer: 2, woodcutter: 2, mason: 1 }, cook: false, rank: 0, up: [] }), jars = live({ hands: { fisher: 3, farmer: 2, woodcutter: 2, mason: 1 }, cook: true, rank: 0, up: [] }), barn = live({ hands: { fisher: 3, farmer: 2, woodcutter: 2, mason: 1 }, cook: false, rank: 0, up: ["granary"] }), old = live({ hands: { mason: 2 }, cook: false, rank: 0, up: [] }, true);
  console.log("winters:", Object.entries({ wise, poor, town, plain, jars, barn, old }).map(([k, r]) => `${k} ill ${r.worst} gone ${r.gone} hungry ${r.hungry} cold ${r.cold} food ${Math.round(r.s.crew.food + kept(r.s.life))}`).join(" | "));
  assert(plain.hungry > 0 && jars.worst + barn.worst === 0 && wise.worst <= 2 && wise.gone === 0 && town.gone === 0 && poor.worst > 4 && poor.gone > 0);
  // The first winter of an old island only warns, and the outlook says what will happen.
  let warned: Story = { ...freshStory(), rule: { ...freshRule(), on: true }, life: { ...freshLife(), spared: true } }; const icy: Site = { up: [], open: null, season: "winter", rooms: 4, hard: true };
  const o = outlook(warned, icy); let fed = 0; for (let d = 0; d < spell(warned); d++) { const r = day(warned, icy); warned = r.s; if (!r.news.includes("hungry") && fed === d) fed++; } assert.deepEqual([fed, warned.life.ill, warned.life.gone, o.of], [o.food, 0, 0, 8]); assert.equal(uses(warned, "winter").food, 2); assert.equal(lifeCue({ ...warned, life: { ...warned.life, cold: 20, at: "done" } }, "winter"), null);
  // Before leading, and under the ash, nothing is asked.
  assert(!living(freshStory()) && day(freshStory(), icy).news.length === 0 && lifeCue(freshStory(), "winter") === null);
  // Cooking never makes money out of bought food.
  for (const book of [false, true]) { const l = { ...freshLife(), pages: ["nami", "salim", "siti", "isamu"] as const, book }, up = { ...icy, up: ["market" as const] }, dry = recipe("dry", { ...l, pages: [...l.pages] }); assert((dry.n * jarPrice("fish", up)) / 10 - 0 <= BUY.food + BUY.wood / 10 + 5, `dried fish ${book}`); }
  // The story: every step once, and a question that is not answered comes back.
  let t: Story = { ...freshStory(), rule: { ...freshRule(), on: true } }; const told: string[] = [];
  for (const [season, cold] of [["autumn", 0], ["winter", 1], ["winter", 4], ["spring", 0], ["winter", 1]] as const) { t = { ...t, life: { ...t.life, cold } }; for (let id = lifeCue(t, season); id; id = lifeCue(t, season)) { const ch = scene(id, t).at(-1)!.choices; if (ch) assert.equal(lifeTurn(t, id), t); t = lifeTurn(t, id, ch?.[0].id); told.push(id); assert(told.length < 9); if (id === "life:thaw") t = { ...t, life: { ...t.life, asked: false } }; } }
  assert.deepEqual(told, ["life:count", "life:first", "life:mid", "life:thaw", "life:again"]);
}

// The weir: held back in spring it feeds the fields in summer; held back for ever it runs over, unless Jiro has the crank.
{
  const built = (key: "mika" | "jiro" | "turns", to: "keep" | "rice" | "open"): Story => ({ ...freshStory(), rule: { ...freshRule(), on: true }, crew: { ...freshCrew(), food: 100, works: { weir: WORKS.weir.steps } }, water: { ...freshWater(), key, to } });
  const spend = (s: Story, season: Site["season"], days: number, rain = false) => { let floods = 0; for (let d = 0; d < days; d++) { const r = tide(s, { up: ["weir"], open: null, season, rooms: 4 }, rain, false); s = r.s; floods += +r.flood; assert(goodWater(s.water)); } return { s, floods }; };
  assert.equal(spend(built("mika", "keep"), "spring", 5).floods, 0); assert(spend(built("mika", "keep"), "spring", 9).floods === 1 && spend(built("jiro", "keep"), "spring", 40, true).floods === 0);
  const full = spend(built("mika", "keep"), "spring", 5).s, thirsty = { ...full, water: { ...full.water, to: "rice" as const } }; assert.equal(flow(thirsty, "summer", false), 1.5); assert.equal(flow(full, "summer", false), 0.65); assert.equal(flow(thirsty, "summer", true), 1); assert.equal(flow(full, "summer", true), 0.35);
  let days = 0; for (let s: Story = thirsty; flow(s, "summer", false) === 1.5; days++) s = spend(s, "summer", 1).s; assert(days >= 8, `water for ${days} days of summer`);
}

// Years after the story: signs every spring, never the same danger twice in a row, and being ready pays.
{
  let s: Story = { ...freshStory(), coins: 100, rule: { ...freshRule(), on: true, end: "again", node: null }, years: { ...freshStory().years, at: "end" }, life: { ...freshLife(), at: "done" }, water: { ...freshWater(), told: ["river"] } }; const bads = new Set<string>(), goods = new Set<string>(); let last = "";
  assert(!unread(s) && lifeCue(s, "spring") === null);
  for (let y = 1; y <= 60; y++) {
    s = { ...s, crew: { ...s.crew, food: 40, wood: 40, stone: y % 5 ? 40 : 0 }, life: { ...s.life, ill: 0 }, years: { ...s.years, more: y } }; assert.equal(lifeCue(s, "spring"), "life:omen");
    for (const lang of ["en", "id"] as const) { setLang(lang); for (const q of scene("life:omen", s)) assert(q.text.length < 300 && !/[{}]/.test(q.text) && (q.choices ?? []).every((c) => c.text.length < 95 && !/[{}]/.test(c.text))); }
    const ready = y % 2 > 0 && !!scene("life:omen", s).at(-1)!.choices; s = lifeTurn(s, "life:omen", ready ? "ready" : "risk"); const { bad, good } = s.fate; assert(goodFate(s.fate) && bad && good && bad !== last && s.fate.ready === ready && lifeCue(s, "spring") !== "life:omen" && s.crew.stone >= 0); last = bad; bads.add(bad); goods.add(good);
    const { season } = DANGERS[bad], before = s; assert(strikes(s, season)); const slow = Object.values(luck(s, season)).some((v) => v < 1); assert(!(ready && slow)); assert(ready || !("slow" in DANGERS[bad]) || slow); assert.equal(barren(s, "summer"), bad === "drought" && !ready); assert.equal(spell(s), bad === "long" ? 12 : 8);
    s = struck(s); assert(!strikes(s, season) && (ready ? s.crew.wood === before.crew.wood && s.life.ill === before.life.ill && s.fate.safe === before.fate.safe + 1 : true) && goodLife(s.life));
    for (const lang of ["en", "id"] as const) { setLang(lang); scene("life:strike", s); }
  }
  assert(bads.size === 6 && goods.size === 6); assert.deepEqual(signs(7), signs(7)); assert.deepEqual([...missing], [], "texts without Indonesian");
}

// The other islands: boats make friends, a request that is met counts most, friends come in the winter, and nobody is asked for what cannot be sent.
{
  let s: Story = { ...freshStory(), coins: 500, rule: { ...freshRule(), on: true }, crew: { ...freshCrew(), hands: { ...freshCrew().hands, sailor: 2 } }, bonds: { ...freshBonds(), told: ["bond"] }, life: { ...freshLife(), at: "done" }, water: { ...freshWater(), told: ["river"] } }, trips = 0, asked = 0; const by = new Set<number>();
  assert.equal(dawn({ ...s, bonds: freshBonds() }, 0).news, null); assert.equal(dawn({ ...s, crew: freshCrew() }, 0).news, null);
  for (let d = 1; d <= 400 && !family(s); d++) {
    s = { ...s, crew: { ...s.crew, day: d } }; const r = dawn(s, d * 60000); s = { ...s, bonds: r.b }; assert(goodBonds(s.bonds));
    if (r.news === "asks") { asked++; by.add(s.bonds.want!.to); assert(s.bonds.want!.to !== 2, "nobody sails to Quiet Isle without a chart"); }
    const w = s.bonds.want; if (w && d % 3 === 0) { const x = delivered(s.bonds, w.to, w.good, 30, false, d); s = { ...s, bonds: x.b }; trips++; assert(x.met); }
  }
  const kin = family(s)!; assert(kin && trustOf(s, kin) >= SWORN && trips > 4 && trips < 40, `family after ${trips} boats`);
  const cold: Story = { ...s, life: { ...s.life, asked: true, cold: 3, short: 2, ill: 6, winters: 1 } }; assert.equal(helper(cold), kin); assert.equal(lifeCue(cold, "winter"), "life:aid");
  const fed = lifeTurn(cold, "life:aid"); assert(fed.life.short === 0 && fed.crew.food + kept(fed.life) + fed.crew.wood > cold.crew.food + kept(cold.life) + cold.crew.wood && fed.bonds.aided.includes(kin) && helper(fed) !== kin);
  const said = lifeTurn(s, "life:sworn"); assert(said.bonds.told.includes(`sworn${kin}`) && family(said) !== kin); assert(FRIEND < SWORN);
  const all: Story = { ...s, bonds: { ...s.bonds, trust: { 1: 100, 2: 100, 3: 100, 4: 100 }, told: ["bond", "sworn1", "sworn2", "sworn3", "sworn4"] }, tale: { ...s.tale, chapter: 8 } }; assert.equal(lifeCue(all, "autumn"), "life:five"); assert.deepEqual(perks(all), { fisher: 1.2, farmer: 1.2 }); assert.equal(lifeCue(lifeTurn(all, "life:five"), "autumn"), null);
  // A request that is forgotten costs a little trust, and no more.
  let late: Story = { ...s, bonds: { ...s.bonds, want: { to: 1, good: "food", n: 20, got: 0, until: 3 } }, crew: { ...s.crew, day: 4 } }; const before = late.bonds.trust[1], m = dawn(late, 0); assert(m.news === "missed" && m.b.want === null && before - m.b.trust[1] <= 5);
  console.log(`islands: family after ${trips} boats, ${asked} requests from ${by.size} islands`); setLang("id"); for (const id of LIFE_SCENES) scene(`life:${id}`, all); assert.deepEqual([...missing], [], "texts without Indonesian");
}
