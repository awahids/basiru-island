import {
  autoDetectRenderer, Container, Graphics, Mesh, MeshGeometry, Rectangle, RenderTexture, Shader, Sprite as PixiSprite, Texture, type Renderer,
} from "pixi.js";
import { Bitmap } from "../art/bitmap";
import { boltSprite, buffaloSprite, DIRECTIONS, HUNTER, KID, KIDS, SAILOR, SAMSU, targetSprite, villagerShades, villagerSprite } from "../art/critters";
import { FISH, FISH_IDS, fishSprite, floatSprite, markSprite, type Doing, type FishId } from "../art/fish";
import { TUFT_FRAMES, TUFT_VARIANTS, tuftSprite } from "../art/grass";
import { LEVEL, shadowSprite, TILE, type Sprite } from "../art/iso";
import { fbm, hash, noise } from "../art/noise";
import { PALETTE_SIZE, R, type Season } from "../art/palette";
import { def, drawShadow, footprintOf, ITEMS, lampsOf, solidsOf, type Footprint, type ItemId } from "../art/registry";
import { STONE, Terrain } from "../art/terrain";
import { teamSprite } from "../art/critters";
import { beastShades, beastSprite, GRAZE } from "../art/daily";
import { boatSprite, BRIDGE, bridgeDeck, JETTY_WIDE, jettyAway, PIER } from "../art/works";
import { keep, MIN_ZOOM, recall, rememberSound, type Brush, type Prompt, type Store, type Whereabouts } from "../store";
import { Atlas, SLICE, source, type AtlasEntry, type Style } from "./atlas";
import { Chunks } from "./chunks";
import { ashOn, ashScene, blind, busy, gloom, grey, HEARS, HEAVES, lame, landing, LIFTS, LOADS, mayBegin, NEAR, POT, SIXTH, smokes, STRAIGHT, turn, whereIs, type AshScene } from "./ash";
import { asleep, DAY_SECONDS, duty, EAVES, pace, PLACE, PLACE_AWAY, postBy, ROOFS, shiftRate, type Duty, type Stand } from "./daily";
import { PRESENT } from "./dakon";
import { cue, DISH, EATEN, eaten, fasting, fourMay, fourSpot, fourTurn, fourWhere, past, TABLE, type FourScene, FOUR_SEASON, fourSeason } from "./four";
import { Herd } from "./herd";
import { goals, mayGrow, RANKS } from "./village";
import { difference, load, save, setTile, tileOf, type Edit } from "./edits";
import { gradeAt, mixGrade, PALETTE_ROWS, writePalette, type Grade } from "./grade";
import { Flood } from "./flood";
import { Life } from "./life";
import { relocate, stage, traces, type Shot } from "./stage";
import { Theatre } from "./theatre";
import { GRADE, WATER } from "./shaders";
import { Sound } from "./sound";
import { accept, BOAT_PRICE, bite, KEEPERS, finish, loadStory, PEOPLE, PERSON_IDS, progress, freshStory, requestOf, sale, saveStory, type PersonId, type Story } from "./story";
import { t } from "../lang";
import { calm, change, CLINIC_AT, crisis, decide, freshRule, INN_AT, innOf, NODES, relieve, ruleSeason, type Meter, type NodeId, type Rule } from "./rule";
import { IN_ASH } from "../art/palette";
import { plumeSprite } from "../art/props";
import { seasonOf } from "./reel";
import { bitter, cook, day, hitch, jarPrice, lifeCue, lifeTurn, living, outlook, type Cook, type Jar, type LifeScene, type Sky } from "./living";
import { ASKS, dawn, delivered, family, PERK, perks, sworn, TERM } from "./bonds";
import { barren, booming, luck, spell } from "./fate";
import { flow, GATE_NAMES, type Gate } from "./water";
import { aim, deeds, GIFTS, REASONS, isHere, scene, SIDES, talkScene, type ReasonId, type SceneId, type Tale } from "./tale";
import { Walker, type Ground } from "./walker";
import { Climate } from "./weather";
import { AWAY, BLOWS, brimText, build, costOf, DAY, FEAST, FEAST_STEPS, FEE, FIRST_HOUSE, guiseOf, headcount, idle, IRON, isDone, isTimber, isWork, JOB_IDS, JOBS, KIT, mayHire, priceOf, RICH, room, ROOMS, SEEN, skillOf, SPROUT, stageOf, TOOLS, WORKS, workday, YIELD, type Crew, type Guise, type JobId, type KitId, type Note, type Site, type WorkId } from "./crew";
import { drought, LOW, SETTING, WATERED, YEAR_GAIN, yearCue, yearsMay, yearTurn, type Goods, type YearBeat, type YearScene, yearSeason } from "./years";
import { free } from "../cloud";
import { ITEMS_AT, JOBS_AT, levelFor, needs, total } from "./level";
import { advance, depart, freight, refusal, sailing, whereIs as legOf, type Isle } from "./trade";
import { BUY, settle, type Origin, type Shared } from "./stock";
import { BERTHS, FALLS, HARBOR, hillAt, isHouse, Mat, MUSALA_AT, OPEN, SECOND, VOLCANO, MAX_LEVEL, PEAK, PLACES, PORT_AT, PORT_PIER, QUIET, RACE, seededWorld, WAKE, type Prop, type Tile, type World } from "./world";

/** The old lantern is not part of the island's saved objects: it cannot be moved or removed. */
/** Those who live on the first island and share its hours. */
const LOCALS: readonly PersonId[] = ["yuki", "jiro", "haru", "mika", "kenji", "aoi", "laila", "daeng", "sayo", "hamid", "naya"];
/** Below this: things on the stage, see theatre.ts. */
const FIRST_PROP = -99;
const HEART = -2, SECOND_HEART = -3, SIXTH_BARN = -4;
const TICK = 1 / 12; // animation clock: every sprite and water frame changes on this beat
const MAX_LAMPS = 48;
/** Real seconds for one island day while time passes. */
/** Real seconds one season lasts when they change by themselves. */
const SEASON_SECONDS = 480;
/** How things look that happened long ago. */
const faded = (g: Grade): Grade => ({ ...g, saturation: g.saturation * 0.42, light: g.light.map((v, i) => v * [1.06, 0.99, 0.86][i]), shadow: g.shadow.map((v, i) => v * [1.12, 1, 0.9][i]), lift: g.lift.map((v, i) => v + [0.05, 0.035, 0.01][i]) });
const NEXT: Record<Season, Season> = { spring: "summer", summer: "autumn", autumn: "winter", winter: "spring" };
/** Whole-pixel hop of a freshly placed object, one step per beat. */
const HOP = [6, 3, 0, 1, 0];
/** Milliseconds per frame for drawing new ground: while loading, while painting, otherwise. */
const BUDGET = { load: 60, edit: 18, idle: 7 };

/** Brushes that change the shape of the land. They need at least 2x2 tiles. */
const SHAPING = new Set<Brush>(["raise", "lower", "flatten", "water"]);

/** `near`: the part in front of a walker, for objects drawn in two layers. `thin`: see-through because the villager is behind it. */
type Placed = { prop: Prop; /** What is drawn instead while it grows back. */ as: Guise | null; sprites: PixiSprite[]; near: PixiSprite[]; thin: boolean; shadow: PixiSprite | null; entry: AtlasEntry; x: number; y: number; frame: number; hop: number; shown: boolean; /** Out of the picture while a scene is played behind it. */ away?: boolean; /** The design it was drawn with. */ design: number };
type Spot = { a: number; b: number };
/** Somebody without a name: a hired hand or a child. */
type Folk = { k: number; w: Walker; body: Body; mark: PixiSprite; duty: Duty; at: Spot | null; busy: number; /** How often they stopped halfway. */ lost: number; rest: number; tired: number };
/** The shrine as it stands at first, and the old lantern beside it. */
const FIRST_SHRINE = { a: 50, b: 45.5, facing: 0 }, FIRST_LANTERN = { a: 48.5, b: 50.5 };
/** How near a home things must stand to count for a favour, in tiles. */
const AROUND = 10;
/** How near a building must be, in tiles, for a place to belong to it. */
const BESIDE = 5.05;
const shifted = (p: Stand, q: Stand) => p.a !== q.a || p.b !== q.b || (p.facing + q.facing) % 2 !== 0;
/** The middle of the village on the first island. */
const HUB = { a: 53, b: 82 };
/** As fast as anybody walks when it is far. */
const HURRY = 95, STROLL = 22, SOON = 9, /** Milliseconds a frame may spend on looking for ways. Whoever is left over sets out in the next one. */ THINK = 5;
/** The order in which the clothes of the hired hands are drawn. */
const GOODS_NAMES: Record<Shared, string> = { wood: "Wood", stone: "Stone", food: "Food" };
const CREW_LOOKS: readonly JobId[] = ["fisher", "farmer", "woodcutter", "mason", "planter", "builder"];
type Body = { sprite: PixiSprite; shade: PixiSprite };
type Person = { id: PersonId; w: Walker; body: Body; mark: PixiSprite; rest: number; /** Seconds they have stood with the player. */ met: number; /** In their house, where nobody sees them. */ inside: boolean; /** Where they wait for the rain to end. */ dry: Spot | null; /** What they do now, and what they should do at this hour. */ day: Duty; due: Duty };
type Fishing = { at: Spot; sea: boolean; phase: "wait" | "bite"; left: number; nibble: number };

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
  private readonly life: Life;
  private readonly flood: Flood;
  private readonly theatre: Theatre;
  /** The picture that comes next, and the seconds until the view is dark enough to change to it. */
  private cut: { shot: Shot; in: number } | null = null;
  /** What the view was like before the scene: null while nobody tells anything. */
  private before: { follow: { x: number; y: number } | null; x: number; y: number } | null = null;
  private trace = "";
  private readonly climate = new Climate();
  private readonly drift = { x: 0, y: 0 };
  private readonly viewRect = { x: 0, y: 0, w: 0, h: 0 };
  private pointer: { x: number; y: number; at: number } | null = null;

  // The villager.
  private readonly ground: Ground;
  private readonly walker: Walker;
  private readonly body: Body;
  private readonly people: Person[] = [];
  private fishing: Fishing | null = null;
  /** Hired hands out on the island: where each one works, and for how much longer. */
  private readonly hands: (Folk & { job: JobId })[] = [];
  private readonly kids: Folk[] = [];
  /** Where people eat, shop, pray, learn, play and sleep, as things stand now. */
  private places: Partial<Record<Duty, Prop>> = {};
  private stands = new Map<number, Prop | null>();
  private lanternBy = "";
  private herd!: Herd;
  private shift = 0;
  private notes = "";
  /** What was missing yesterday. */ private hard: string | null = null;
  /** The buffalo team on Baramaya: where it is, which way it goes, and the race, if the player rides. */
  /** The ash year: seconds to the next scene that comes by itself, to the next beat of the trough, and to the next pull at the barn. */
  private ashWait = 30; private fourWait = 0; /** Until when the guests of the wedding and the feast stay on. */ private party = 0; private fourAt = ""; private watched = 0; private beat = 0; private rest = 0; private wasGrey = false;
  /** What lies on the ground now, and the season a scene that is watched again plays in. */
  private cover: "ash" | "dry" | null = null; private replayed: Season | null = null;
  private get season(): Season { return this.replayed ?? this.store.getState().season; }
  /** Open water from the boat to Baramaya: sound does not go through islands, so nobody is steered onto one. */
  private water: Spot[] = [];
  private readonly team = { a: RACE.a0 * TILE, b: RACE.b * TILE, way: 1, run: 0, race: null as { v: number; side: number; seed: number; t: number; wake: number } | null };
  private readonly floatView = new PixiSprite({ visible: false });
  /** The "!" over the villager's head. */
  private readonly alarm = new PixiSprite({ visible: false, zIndex: 9e5 });
  /** A fish on its way from the water into the bag. */
  private leap: { sprite: PixiSprite; from: { x: number; y: number }; t: number } | null = null;
  private toastTimer = 0;
  // The boat: at sea the villager's own walker moves it, over water instead of land.
  private readonly oxen = new PixiSprite({ visible: false });
  private sailing = false;
  private readonly sea: Ground;
  private readonly hull = new PixiSprite({ visible: false });
  /** Cargo boats with their sailors, those at sea first, and the ways they take from the harbour, by island. */
  private readonly fleet: { hull: PixiSprite; man: PixiSprite }[] = [];
  private readonly lanes: Partial<Record<Isle, { a: number; b: number; far: number }[]>> = {};
  private tide = 0;
  /** Jobs with nothing to do, looked up once a second. */
  private resting = new Set<JobId>();
  private look1 = 0;
  private wake = 0;
  // Sky and sounds.
  private seasonAge = 0;
  /** Seconds until the council's next matter. */
  private ruleWait = 6;
  private flash = 0;
  private readonly bolt = new PixiSprite({ visible: false, zIndex: 9e5 });
  private boltLeft = 0;
  private hear = { surf: 0, stream: 0 };
  private keepAt = 0;
  /** Frames and seconds measured for the light mode. */
  private readonly device = { w: 1, h: 1 };
  private readonly pace = { frames: 0, time: -4, bad: 0 };
  private readonly flag = new PixiSprite({ visible: false });
  private readonly cuts = new Map<string, Texture>();
  /** Camera offset from the villager while following; null once the player drags the view away. */
  private follow: { x: number; y: number } | null = null;
  private feedSpot: Spot | null = null;
  private readonly sound: Sound;

  // World state. `seed` never changes; saves hold only the difference.
  private readonly seed = seededWorld();
  /** The buildings people and scenes belong to, as they stand at first, and where each is now: itself, another of its kind that the player put up instead, or gone. */
  private readonly anchors: Prop[] = [{ id: -10, item: "inn" as ItemId, variant: 0, ...INN_AT }, { id: -11, item: "clinic" as ItemId, variant: 0, ...CLINIC_AT }, /** The scenes were set when the eating house stood a step further up. */ ...[...this.seed.props.values()].map((p) => (p.item === "warung" ? { ...p, a: 58, b: 67.6 } : p))].filter((p) => def(p.item).category === "Houses" && !["torii", "lapak", "playground"].includes(p.item) && !(p.item === "beachHut" && p.a > 200));
  private readonly world: World;
  private readonly terrain: Terrain;
  private readonly chunks: Chunks;
  private readonly placed = new Map<number, Placed>();
  /** Objects by tile, for overlap tests. */
  private readonly grid = new Map<number, Set<number>>();
  /** Goes up whenever something is put down, taken away or dug, so that what was learnt about the ground is learnt again. */
  private touched = 0;
  private seen: Placed[] = [];
  private viewKey = "";
  private lit = false; /** Every lamp is out, for a picture of the story. */ private dark = false; /** How far the rivers have drawn back, in ground units. */ private low = 0;
  private nextId = 0;
  /** The tree or rock being worked, and what was picked clean by hand today. */
  private cutting: { id: number; left: number; wait: number; a: number; b: number } | null = null; private gathered = new Set<number>();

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
  private cam = { x: (WAKE.a - WAKE.b) * TILE, y: ((WAKE.a + WAKE.b) / 2) * TILE - LEVEL * 2 };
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
    this.sound = new Sound(state.sound, state.music);
    this.world = cloneWorld(this.seed);
    const saved = load(this.world);
    if (saved === "damaged") state.set({ notice: t("Your saved island could not be read, so this is a fresh one.") });
    if (state.season !== "autumn") this.world.mat.forEach((m, k) => { if (m === Mat.Paddy) this.world.fresh[k] = 0; });
    this.nextId = Math.max(0, ...this.world.props.keys()) + 1;
    this.terrain = new Terrain(this.world);

    // Particles first: they must share one atlas page.
    const tufts = Array.from({ length: TUFT_VARIANTS }, (_, v) => Array.from({ length: TUFT_FRAMES }, (_, f) => this.atlas.get(`tuft:${v}:${f}`, () => tuftSprite(v, f), { tight: false }).texture));
    this.chunks = new Chunks(this.terrain, tufts, (a, b) => this.isCovered(a, b));

    const pattern = source(patternBytes(), 256, 256);
    this.cleanups.push(() => pattern.destroy());
    this.waterMesh = new Mesh({
      geometry: this.waterQuad,
      shader: Shader.from({
        ...WATER,
        resources: {
          water: { uOrigin: { value: new Float32Array(2), type: "vec2<f32>" }, uFrame: { value: 0, type: "f32" }, uWaterIndex: { value: R.water[0], type: "f32" }, uFoamIndex: { value: R.plaster[4], type: "f32" }, uLow: { value: 0, type: "f32" }, uBed: { value: R.earth[2], type: "f32" }, uCrack: { value: R.earth[1], type: "f32" } },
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
    this.life = new Life({
      terrain: this.terrain, atlas: this.atlas, climate: this.climate, objects: this.objects, shadows: this.shadows, wind: this.wind, view: this.viewRect,
      seen: () => this.seen.map((p) => ({ item: p.prop.item, facing: p.prop.facing, a: p.prop.a * TILE, b: p.prop.b * TILE, x: p.x, y: p.y, entry: p.entry })),
      covered: (a, b) => this.isCovered(a, b),
      scares: () => {
        const w = this.walker, out = w.moving ? [{ x: w.a - w.b, y: (w.a + w.b) / 2 - w.h, r: 46 }] : [];
        if (this.pointer && performance.now() - this.pointer.at < 400) out.push({ x: this.pointer.x, y: this.pointer.y, r: 22 });
        return out;
      },
    });
    this.flood = new Flood(this.terrain);
    this.view.addChild(this.life.under, this.chunks.ground, this.chunks.tufts, this.flood.sprite, this.shadows, this.marks, this.objects, this.life.bits);
    this.scene.addChild(this.waterMesh, this.view);
    this.shoreScene.addChild(this.chunks.shore);
    this.screen.addChild(this.blit);
    for (const p of this.world.props.values()) this.addProp(p);
    this.ground = this.makeGround();
    this.sea = this.makeSea();
    const wanderer = new Walker(this.ground, WAKE.a * TILE, WAKE.b * TILE);
    this.theatre = new Theatre({
      world: this.world, atlas: this.atlas, objects: this.objects, life: this.life,
      height: (a, b) => this.ground.at(a, b), depth: (a, b) => this.flood.depth(a, b),
      free: (a, b, level) => { if (level !== undefined) return this.freeOn(a, b, level); Object.assign(wanderer, { a, b }); wanderer.settle(); return { a: wanderer.a, b: wanderer.b }; },
      body: () => this.makeBody(), person: (w, body, who, sunk) => this.drawPerson(w, body, who, sunk), crop: (e, name, rows) => this.cropped(e, name, rows),
      // The barn of the story steps aside for the one in the picture.
      add: (p) => { if (p.item === "sixthBarn" && p.a === SIXTH.a) this.removeProp(SIXTH_BARN); this.addProp(p); },
      remove: (id) => { const p = this.placed.get(id)?.prop; this.removeProp(id); if (p?.item === "sixthBarn" && p.a === SIXTH.a) this.standBarn(); },
    });
    const { spot, age } = recall(), limit = this.world.size * TILE - 16;
    this.seasonAge = age;
    this.walker = new Walker(this.ground, WAKE.a * TILE, WAKE.b * TILE);
    if (spot && Math.min(spot.a, spot.b) > 16 && Math.max(spot.a, spot.b) < limit) Object.assign(this.walker, spot);
    this.body = this.makeBody();
    for (const id of PERSON_IDS) {
      const { home } = PEOPLE[id], w = new Walker(this.ground, home.a * TILE, home.b * TILE);
      w.pace = STROLL;
      this.people.push({ id, w, body: this.makeBody(), mark: this.objects.addChild(new PixiSprite({ visible: false })), rest: Math.random() * 5, met: 0, inside: false, dry: null, day: "post", due: "post" });
    }
    store.setState({ story: loadStory(), dialog: null, toast: null, prompts: [], scene: null });
    this.findPlaces();
    for (const id of PERSON_IDS) this.bringHome(id);
    this.herd = new Herd(this.ground, () => { const { sprite, shade } = this.makeBody(); return { sprite, shade }; });
    this.herd.sync([...this.world.props.values()]);
    if (free()) this.tell(this.story);
    this.catchUp();
    this.showWorks(true);
    this.showCuts();
    this.tendInn(true);
    if (saved === "older") this.tidy();
    this.clearRoads();
    this.findPlaces();
    this.standLantern();
    // Where an island was in an older version there may be sea now: wait at the boat instead.
    if (this.ground.at(this.walker.a, this.walker.b) === null) { const { tip } = this.world.piers[this.story.pier]; Object.assign(this.walker, { a: tip.a * TILE, b: tip.b * TILE }); }
    this.checkFooting();
    this.cam = { x: this.walker.a - this.walker.b, y: (this.walker.a + this.walker.b) / 2 - this.walker.h - 14 };
    this.marks.addChild(this.floatView);
    this.objects.addChild(this.alarm, this.hull, this.oxen, this.bolt);
    this.marks.addChild(this.flag);

    host.appendChild(renderer.canvas);
    renderer.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none;user-select:none;-webkit-user-select:none;opacity:0";
    this.writeGrade();
    this.listen();
    this.resize();
    store.setState({
      act: {
        undo: () => this.step(this.doneList, this.undone, "before"), redo: () => this.step(this.undone, this.doneList, "after"),
        rotate: () => this.change("facing"), design: () => this.change("variant"), remove: () => this.removeSelected(), deselect: () => this.escape(), reset: () => this.reset(), interact: (which = 0) => this.interact(which), find: () => this.find(),
        ship: (to, good, n) => this.ship(to, good, n), voyage: (to, n) => this.voyage(to, n),
        progress: (id) => progress(this.story, id, this.nearHome), wishes: (item) => this.wishes(item), cook: (what) => this.cook(what), vend: (jar) => this.vend(jar), larder: (fish) => this.larder(fish), hitch: (what) => this.hitch(what), outlook: () => this.outlook(), sky: () => this.sky(), gate: (to) => this.gate(to),
        next: (choice) => this.next(choice), skip: () => this.endScene(), read: (id) => this.show(id, true), replay: (id, as) => { this.walker.way = []; this.endFishing(); this.store.setState({ scene: { id, page: 0, again: true, as }, dialog: null, prompts: [], selected: null }); this.sound.play("talk"); }, placed: () => this.additions(), rate: () => this.rate(), look: (at) => this.look(at), seek: (id) => this.seek(id), hire: (job, n) => this.hire(job, n), make: (job) => this.make(job), forge: (kit) => this.forge(kit), feast: () => this.feast(), stock: () => this.stock(), trade: (what) => this.trade(what), fetch: (what) => this.fetch(what), lodgers: (id) => this.houses().find((h) => h.prop.id === id) ?? null, site: () => this.site(), knock: (on) => this.sound.play(({ take: "pick", drop: "step", barn: "place", shoot: "coin" } as const)[on]), played: (end) => this.played(end), sail: (place) => this.sail(place), where: () => this.where(), newStory: () => this.newStory(), give: (what) => this.give(what), matter: () => this.matter(), measure: () => this.measure(),
        agree: () => this.agree(), hangUp: () => this.hangUp(), sell: () => this.sell(), buy: (item) => this.buy(item),
      },
    });
    this.raf = requestAnimationFrame(this.loop);
  }

  // --- objects ------------------------------------------------------------------------------------

  private pixelOf(a: number, b: number): { x: number; y: number } {
    return { x: Math.round(a - b), y: Math.round((a + b) / 2 - this.terrain.height(a, b)) };
  }
  /** The sprite an object shows now: way it sways, lamps on or off, snow or not. */
  /** The design an object shows: public works show how far they are. */
  private design(p: Pick<Prop, "item" | "variant">): number { return isWork(p.item) ? stageOf(this.story.crew, p.item) : p.variant; }
  /** Does snow settle here? */
  private cold(): boolean { return this.season === "winter"; }
  /** A felled tree is drawn as its stump, a broken rock as rubble. */
  private guise(p: Pick<Prop, "item"> & { id?: number }): Guise | null { return p.id === undefined ? null : guiseOf(this.story.crew, p.id, p.item); }
  private lookUp(p: Pick<Prop, "item" | "a" | "b" | "variant" | "facing"> & { id?: number }, frame: number, style: Style = {}): AtlasEntry {
    const as = this.guise(p);
    if (as) { p = { ...p, id: undefined, item: as, variant: 0 }; frame = 0; }
    const d = def(p.item), winter = this.cold(), lit = this.lit && d.lights.length > 0;
    const variant = this.design(p) % d.variants, facing = p.facing % d.facings;
    return this.atlas.get([p.item, variant, frame, facing, lit ? "lit" : "", winter ? "winter" : "", style.tint ?? "", style.sheer ? "sheer" : ""].join(":"),
      () => d.draw({ variant, frame, facing, lit, winter }), style);
  }
  /** Small things are one sprite sorted by their center. Buildings are cut into strips, each sorted by the wall it shows. */
  private dress(sprites: PixiSprite[], e: AtlasEntry, p: Pick<Prop, "item" | "a" | "b" | "facing">, x: number, y: number, back = false): void {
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
      // Front edge of the footprint in this column, or the back edge for a floor that people stand on.
      s.zIndex = base + (back ? Math.max(X + 2 * f.b0, 2 * f.a0 - X) : Math.min(X + 2 * f.b1, 2 * f.a1 - X));
    });
  }
  private addProp(prop: Prop): Placed {
    const { x, y } = this.pixelOf(prop.a * TILE, prop.b * TILE), entry = this.lookUp(prop, 0), as = this.guise(prop), item = as ?? prop.item, d = def(item);
    const placed: Placed = { prop, sprites: [], near: [], thin: false, shadow: null, entry, x, y, frame: 0, hop: HOP.length, shown: false, design: this.design(prop), as };
    this.clothe(placed, y);
    if (d.shades) {
      const v = as ? 0 : this.design(prop) % d.variants, f = prop.facing % d.facings, s = this.atlas.get(`shadow:${item}:${v}:${f}`, () => drawShadow(item, v, f)!, { shade: true });
      placed.shadow = this.shadows.addChild(new PixiSprite({ texture: s.texture, x: x - s.ax, y: y - s.ay, blendMode: "add", visible: false }));
    }
    this.placed.set(prop.id, placed);
    this.touched++;
    this.eachTile(prop, (k) => { let set = this.grid.get(k); if (!set) this.grid.set(k, (set = new Set())); set.add(prop.id); });
    this.viewKey = "";
    return placed;
  }
  private removeProp(id: number): void {
    const p = this.placed.get(id);
    if (!p) return;
    for (const s of [...p.sprites, ...p.near]) s.destroy();
    p.shadow?.destroy();
    this.placed.delete(id);
    this.seen = this.seen.filter((q) => q !== p);
    this.touched++;
    this.eachTile(p.prop, (k) => this.grid.get(k)?.delete(id));
    this.viewKey = "";
  }
  private redress(p: Placed): void {
    const tint = p.prop.id === this.hover ? 2 : p.prop.id === this.store.getState().selected?.id ? 3 : undefined;
    this.clothe(p, p.y - (HOP[p.hop] ?? 0), { tint, sheer: p.thin });
  }
  private clothe(p: Placed, y: number, style: Style = {}): void {
    p.entry = this.lookUp(p.prop, p.frame, style);
    const { layers } = def(p.prop.item);
    if (layers) {
      const winter = this.cold(), look = { variant: 0, frame: 0, facing: p.prop.facing % 2, lit: this.lit, winter };
      const part = (name: "floor" | "near") => this.atlas.get([p.prop.item, name, look.facing, winter, style.tint ?? ""].join(":"), () => layers[name]!(look), { tint: style.tint });
      this.dress(p.sprites, part("floor"), p.prop, p.x, y, true);
      if (layers.near) this.dress(p.near, part("near"), p.prop, p.x, y);
    } else this.dress(p.sprites, p.entry, p.prop, p.x, y);
    for (const s of p.sprites) s.visible = p.shown && !p.away && !this.roams(p.prop);
    for (const s of p.near) s.visible = p.shown;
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
  private fits(p: Pick<Prop, "item" | "a" | "b" | "facing">, ignore = -1, /** Plants are no hindrance. */ plants = false): boolean {
    const f = footprintOf(p.item, p.facing), a = p.a * TILE, b = p.b * TILE, h = this.terrain.height(a, b), { on } = def(p.item), house = isHouse(p.item);
    if (this.onStairs(p, ignore)) return false;
    if (on === "span" && !this.spans(f, a, b)) return false;
    if (on !== "span") for (let y = f.b0; ; y = Math.min(y + 5, f.b1)) {
      for (let x = f.a0; ; x = Math.min(x + 5, f.a1)) {
        const m = this.terrain.mat(a + x, b + y);
        if (on === "water" ? m !== Mat.Water : m === Mat.Water || m === Mat.Mud || m === STONE || (house && OPEN.has(m)) || this.terrain.height(a + x, b + y) !== h) return false;
        if (x >= f.a1) break;
      }
      if (y >= f.b1) break;
    }
    for (let d = 2; d <= PEAK * LEVEL; d += 4) if (this.terrain.height(a + f.a1 + d, b + f.b1 + d) - h > d) return false;
    let free = true;
    this.eachTile(p, (k) => {
      for (const id of this.grid.get(k) ?? []) {
        if (id === ignore) continue;
        const q = this.placed.get(id)!.prop;
        if (plants && def(q.item).category === "Nature") continue;
        const g = footprintOf(q.item, q.facing), da = (q.a - p.a) * TILE, db = (q.b - p.b) * TILE;
        if (da + g.a0 < f.a1 - 0.5 && da + g.a1 > f.a0 + 0.5 && db + g.b0 < f.b1 - 0.5 && db + g.b1 > f.b0 + 0.5) free = false;
      }
    });
    return free;
  }

  /** Something solid would stand on a flight of stairs, or where people step on and off it. What stood there from the start may stay. */
  private onStairs(p: Pick<Prop, "item" | "a" | "b" | "facing">, id = -1): boolean {
    const first = this.seed.props.get(id), f = footprintOf(p.item, p.facing);
    if (def(p.item).solid?.length === 0 || (first && first.item === p.item && first.a === p.a && first.b === p.b)) return false;
    return this.world.stairs.some((s) => {
      const [v0, v1, u0, u1] = s.turn ? [p.a + f.a0 / TILE - s.a, p.a + f.a1 / TILE - s.a, p.b + f.b0 / TILE - s.b, p.b + f.b1 / TILE - s.b] : [p.b + f.b0 / TILE - s.b, p.b + f.b1 / TILE - s.b, p.a + f.a0 / TILE - s.a, p.a + f.a1 / TILE - s.a], side = s.width / 2 + 0.35;
      return v1 > -1.6 && v0 < s.steps / 4 + 2.2 && u1 > -side && u0 < side;
    });
  }
  /** How many trees stand so close in front of this that they cover it. */
  private hiddenBy(p: Spot): number {
    let n = 0;
    for (const q of this.world.props.values()) if (def(q.item).category === "Nature" && !["flowers", "lily", "rocks", "bush"].includes(q.item)) { const s = q.a + q.b - p.a - p.b, x = Math.abs(q.a - q.b - p.a + p.b); if (s > 0 && s < 9 && x < 4) n++; }
    return n;
  }
  /** The free spot nearest to a plan, out from behind the trees if there is one. */
  private plot(item: ItemId, at: Spot, id = -1): Spot | null {
    let best: Spot | null = null, least = Infinity;
    for (let r = 0; r < 14; r += 0.5) for (let i = 0; i < Math.max(1, r * 5); i++) {
      const q = (i / Math.max(1, r * 5)) * Math.PI * 2, p = { a: Math.round((at.a + Math.cos(q) * r) * 2) / 2, b: Math.round((at.b + Math.sin(q) * r) * 2) / 2 };
      if (!this.fits({ item, facing: 0, ...p }, id)) continue;
      // Nor should it stand right in front of a flight of stairs.
      const n = isHouse(item) ? this.hiddenBy(p) + this.world.stairs.filter((s) => { const m = s.steps / 8, a = s.a + (s.turn ? m : 0), b = s.b + (s.turn ? 0 : m), d = p.a + p.b - a - b; return d > 0 && d < 8 && Math.abs(p.a - p.b - a + b) < 3.6; }).length : 0;
      if (n < least) { least = n; best = p; }
      if (!n) return p;
    }
    return best;
  }
  /** A house stands on a road or in a field. */
  private inTheWay(p: Pick<Prop, "item" | "a" | "b" | "facing">): boolean {
    const f = footprintOf(p.item, p.facing);
    if (isHouse(p.item)) for (let y = f.b0; ; y = Math.min(y + 5, f.b1)) { for (let x = f.a0; ; x = Math.min(x + 5, f.a1)) { if (OPEN.has(this.terrain.mat(p.a * TILE + x, p.b * TILE + y))) return true; if (x >= f.a1) break; } if (y >= f.b1) break; }
    return false;
  }
  /** Once, for islands from before the clinic had a shape of its own and before new houses kept out from behind the trees. */
  private tidy(): void {
    const { picks } = this.story.rule, own = (at: Spot, far: number, byAge = false) => [...this.world.props.values()].filter((p) => p.item === "farmhouse" && !this.seed.props.has(p.id) && Math.hypot(p.a - at.a, p.b - at.b) < far).sort((p, q) => (byAge ? p.id - q.id : Math.hypot(p.a - at.a, p.b - at.b) - Math.hypot(q.a - at.a, q.b - at.b)));
    const move = (p: Prop, item: ItemId, at: Spot) => this.write({ kind: "prop", id: p.id, before: p, after: { ...p, item, variant: 0, a: at.a, b: at.b } }, "after");
    // The clinic may have been moved far from its first place. Then it is the oldest house, if there are only those of the story.
    const all = own({ a: 58, b: 66 }, 300, true), made = 1 + (picks.boats === "all" ? 2 : picks.boats === "limit" ? 1 : 0);
    const old = picks.budget !== "clinic" ? undefined : own({ a: 58, b: 66 }, 14)[0] ?? (all.length === made ? all[0] : undefined);
    if (old) { const stay = !this.onStairs(old) && !this.hiddenBy(old); move(old, "clinic", (stay ? null : this.plot("clinic", CLINIC_AT, old.id)) ?? old); }
    for (const at of picks.boats === "all" ? [{ a: 51, b: 99 }, { a: 40, b: 104 }] : picks.boats === "limit" ? [{ a: 51, b: 99 }] : []) { const [p] = own(at, 6), to = p && this.hiddenBy(p) ? this.plot("farmhouse", at.a > 45 && picks.boats === "all" ? { a: 81.5, b: 96.5 } : { a: 39.5, b: 98.5 }, p.id) : null; if (p && to && this.hiddenBy(to) < this.hiddenBy(p)) move(p, "farmhouse", to); }
    // The cedars at the beach are new. Where the inn stands or is being built they are gone.
    const inn = [...this.world.props.values()].find((p) => p.item === "inn");
    if (inn) for (const p of [...this.world.props.values()]) if (p.id >= 12e6 && this.seed.props.has(p.id) && Math.abs(p.a - inn.a) < 8 && Math.abs(p.b - inn.b) < 7) this.write({ kind: "prop", id: p.id, before: p, after: null }, "after");
    this.changed();
    save(this.seed, this.world);
  }
  /** Houses that were put on a road or in a field before that was forbidden move to the nearest free ground. */
  private clearRoads(): void {
    let n = 0;
    // What a player had put where the goods harbour stands now makes room for it too.
    const port = [...this.world.props.values()].filter((p) => (p.item === "port" || p.item === "pier") && p.b < 118 && p.a > 80).map((p) => ({ p, f: footprintOf(p.item, p.facing) }));
    const onSeed = (q: Prop) => { const s = this.seed.props.get(q.id); return s?.a === q.a && s.b === q.b; };
    const onPort = (q: Prop) => { if (def(q.item).category === "Story") return false; const g = footprintOf(q.item, q.facing); return port.some(({ p, f }) => (q.a - p.a) * TILE + g.a1 > f.a0 && (q.a - p.a) * TILE + g.a0 < f.a1 && (q.b - p.b) * TILE + g.b1 > f.b0 && (q.b - p.b) * TILE + g.b0 < f.b1); };
    for (const p of [...this.world.props.values()]) if (this.inTheWay(p) || onPort(p) || (!onSeed(p) && this.onStairs(p, p.id))) search: for (let r = 0.5; r < 30; r += 0.5) for (let i = 0; i < r * 6; i++) {
      const w = (i / (r * 6)) * Math.PI * 2, after = { ...p, a: Math.round((p.a + Math.cos(w) * r) * 2) / 2, b: Math.round((p.b + Math.sin(w) * r) * 2) / 2 };
      if (!this.fits(after, p.id)) continue;
      this.write({ kind: "prop", id: p.id, before: p, after }, "after");
      n++;
      break search;
    }
    if (!n) return;
    this.changed();
    save(this.seed, this.world);
    this.store.setState({ notice: t("Nothing may stand on stairs any more, and no building on a road or in a rice field. Moved to the nearest free ground: {n}", { n }) });
  }
  /** Say why nothing was put down. */
  private refuse(p: Pick<Prop, "item" | "a" | "b" | "facing">): void {
    const { on } = def(p.item);
    this.sound.play("blocked");
    this.toast(t(on === "water" ? "This belongs on open water" : on === "span" ? "It needs water between two low banks. Turn it if it lies the wrong way" : this.inTheWay(p) ? "This can't stand on a road or in a rice field" : this.onStairs(p) ? "The stairs must stay free" : "No room here. It needs level, free ground"));
  }
  /** Both ends on the lowest land, water somewhere between. */
  private spans(f: Footprint, a: number, b: number): boolean {
    const alongA = f.a1 - f.a0 > f.b1 - f.b0, end = (t: number, s: number) => (alongA ? [a + t, b + s] : [a + s, b + t]) as [number, number];
    const [t0, t1, s0, s1] = alongA ? [f.a0, f.a1, f.b0, f.b1] : [f.b0, f.b1, f.a0, f.a1];
    for (const t of [t0 + 2, t1 - 2]) for (const s of [s0 + 4, 0, s1 - 4]) {
      const m = this.terrain.mat(...end(t, s));
      if (m === Mat.Water || m === Mat.Rock || m === Mat.Snow || this.terrain.height(...end(t, s))) return false;
    }
    let wet = false;
    for (let t = t0 + 8; t < t1 - 8; t += 4) { if (this.terrain.mat(...end(t, 0)) === Mat.Water) wet = true; if (this.terrain.height(...end(t, 0))) return false; }
    return wet;
  }

  // --- the villager -----------------------------------------------------------------------------------

  private makeGround(): Ground {
    const n = this.world.size, span = n * TILE;
    const near = function* (this: Engine, a: number, b: number): Generator<Prop> {
      const i = Math.floor(a / TILE), j = Math.floor(b / TILE);
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) for (const id of this.grid.get((j + q) * n + i + p) ?? []) yield this.placed.get(id)!.prop;
    }.bind(this);
    /** Height of a bridge deck here, if there is one. */
    const deck = (a: number, b: number): number | null => {
      for (const id of this.grid.get(Math.floor(b / TILE) * n + Math.floor(a / TILE)) ?? []) {
        const { prop } = this.placed.get(id)!;
        if (prop.item !== "bridge" && prop.item !== "pier" && prop.item !== "jetty") continue;
        const da = a - prop.a * TILE, db = b - prop.b * TILE, [t, s] = prop.facing % 2 ? [db, da] : [da, db];
        if (prop.item === "jetty") { if (jettyAway(da, db) < JETTY_WIDE) return PIER.deck; continue; }
        if (prop.item === "pier") { if (Math.abs(t) <= PIER.long / 2 && Math.abs(s) <= PIER.wide / 2) return PIER.deck; continue; }
        if (Math.abs(t) <= BRIDGE.long / 2 && Math.abs(s) <= BRIDGE.wide / 2) return bridgeDeck(t);
      }
      return null;
    };
    const blocked = (a: number, b: number, r: number): boolean => {
      for (const p of near(a, b)) for (const s of solidsOf(p.item, p.facing)) {
        const x = a - p.a * TILE, y = b - p.b * TILE;
        if (x > s.a0 - r && x < s.a1 + r && y > s.b0 - r && y < s.b1 + r) return true;
      }
      return false;
    };
    const known = new Map<number, number | null>();
    let seen = -1;
    const survey = (i: number, j: number): number | null => {
      const a = (i + 0.5) * (TILE / 2), b = (j + 0.5) * (TILE / 2), k = (j >> 1) * n + (i >> 1);
      if (blocked(a, b, 3)) return null;
      const over = deck(a, b);
      if (over !== null) return over;
      for (const s of this.world.stairs) {
        const along = (s.turn ? a - s.a * TILE : b - s.b * TILE), side = Math.abs(s.turn ? b - s.b * TILE : a - s.a * TILE), hw = (s.width * TILE) / 2;
        if (side < hw + 8 && along > -4 && along < s.steps * 4 + 1) return side < hw - 1 ? this.terrain.height(a, b) : null;
      }
      return this.world.mat[k] ? this.world.level[k] * LEVEL + Math.round(hillAt(a, b)) : null;
    };
    return {
      cells: n * 2, blocked,
      // Where there is water and still ground to walk on, it is a bridge.
      road: (i, j) => { const m = this.world.mat[(j >> 1) * n + (i >> 1)]; return m === Mat.Path || m === Mat.Plaza || m === Mat.Water || this.world.stairs.some((s) => { const da = i / 2 - s.a, db = j / 2 - s.b, [along, side] = s.turn ? [da, db] : [db, da]; return Math.abs(side) < s.width && along > -1 && along < s.steps / 4 + 1; }); },
      at: (a, b) => {
        if (a < 8 || b < 8 || a > span - 8 || b > span - 8) return null;
        return deck(a, b) ?? (this.terrain.mat(a, b) === Mat.Water ? null : this.terrain.height(a, b));
      },
      // When a day ends dozens set out within moments, over the same ground.
      plan: (i, j) => {
        if (seen !== this.touched) { known.clear(); seen = this.touched; }
        const k = j * n * 2 + i;
        let h = known.get(k);
        if (h === undefined) known.set(k, (h = survey(i, j)));
        return h;
      },
    };
  }
  /** Salt water with room for the hull. */
  private makeSea(): Ground {
    const { world, grid } = this, n = world.size, span = n * TILE;
    const open = (i: number, j: number) => { const k = j * n + i; if (i < 2 || j < 2 || i >= n - 2 || j >= n - 2 || world.mat[k] || world.fresh[k]) return false; for (const id of grid.get(k) ?? []) { const p = this.placed.get(id)?.prop; if (p?.item === "pier" || p?.item === "jukung" || (p?.item === "jetty" && jettyAway((i + 0.5 - p.a) * TILE, (j + 0.5 - p.b) * TILE) < JETTY_WIDE + 8)) return false; } return true; };
    return {
      cells: n * 2, blocked: () => false,
      at: (a, b) => {
        if (a < 40 || b < 40 || a > span - 40 || b > span - 40) return null;
        for (let t = 0; t < 8; t++) { const x = a + Math.cos(t * 0.785) * 17, y = b + Math.sin(t * 0.785) * 17; if (this.terrain.mat(x, y) !== Mat.Water || !open(Math.floor(x / TILE), Math.floor(y / TILE))) return null; }
        return 0;
      },
      plan: (i, j) => { for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (!open((i >> 1) + p, (j >> 1) + q)) return null; return 0; },
    };
  }
  /** After the island changed under them. */
  private checkFooting(): void {
    this.touched++;
    const w = this.walker, h = w.ground.at(w.a, w.b);
    if (h === null || w.ground.blocked(w.a, w.b, 1)) w.settle(); else w.h = h;
    for (const p of this.people) { const g = this.ground.at(p.w.a, p.w.b); if (g === null || this.ground.blocked(p.w.a, p.w.b, 1)) p.w.settle(); else p.w.h = g; }
  }

  private moveWalker(dt: number): void {
    if (this.aside) { this.aside = false; this.body.sprite.visible = true; }
    const w = this.walker, { x, y } = this.steering(), before = Math.floor(w.steps), walking = !this.planning && !this.store.getState().scene && (x || y);
    const l = Math.hypot(x + y, y - x) || 1;
    // On a long course the sail fills: twice as fast until the pier is near.
    if (this.sailing) w.pace = this.knots * (w.way.length > 14 && !blind(this.story.ash) ? 2 : 1);
    if (this.team.race) this.ride(dt, y || x); else w.update(dt, walking ? { a: (x + y) / l, b: (y - x) / l } : null);
    this.drawTeam(dt);
    if (Math.floor(w.steps) !== before && (!this.sailing || Math.floor(w.steps) % 5 === 0)) this.sound.play(this.sailing ? "oar" : "step");
    const px = Math.round(w.a - w.b), py = Math.round((w.a + w.b) / 2 - w.h);
    // While something is being built the view stays where it is, even if the villager is still on the way somewhere.
    if (this.planning) this.follow = null;
    else if ((w.moving || this.team.race) && !this.panning && !this.follow) this.follow = { x: this.cam.x - px, y: this.cam.y - py };
    if (this.follow) {
      // Locked to the villager's whole pixels, so they never jitter against the ground.
      const k = Math.exp(-dt * 3.6);
      this.follow.x *= k; this.follow.y = (this.follow.y + 14) * k - 14;
      if (Math.abs(this.follow.x) < 0.5) this.follow.x = 0;
      if (Math.abs(this.follow.y + 14) < 0.5) this.follow.y = -14;
      this.cam.x = px + this.follow.x; this.cam.y = py + this.follow.y;
    }
    if (this.sailing) this.drawSailor(dt); else this.drawPerson(w, this.body, 0);
    this.drawBoat();
    this.drawShine();
    const goal = w.way.at(-1);
    this.flag.visible = !!goal;
    if (goal) {
      const t = this.atlas.get(`target:${(this.frame >> 2) & 1}`, () => targetSprite((this.frame >> 2) & 1));
      this.flag.texture = t.texture;
      this.flag.position.set(Math.round(goal.a - goal.b) - t.ax, Math.round((goal.a + goal.b) / 2 - (this.ground.at(goal.a, goal.b) ?? 0)) - t.ay);
    }
    const lights = this.gradeMesh.shader!.resources.grade.uniforms.uLights as Float32Array;
    lights.set([px, py - 8, 34, +!this.dark]);
  }
  /** The boat rocks with the water: one pixel, slowly. */
  private bob(): number { return this.still.matches ? 0 : Math.round(Math.sin(this.clock * 1.7)); }
  private drawBoat(): void {
    const { story } = this, pier = this.world.piers[story.pier], w = this.walker;
    const at = this.sailing ? w : { a: pier.boat.a * TILE, b: pier.boat.b * TILE, dir: pier.turn ? 0 : 2 };
    this.hull.visible = story.boat;
    if (!story.boat) return;
    // The rice for Baramaya is in it, from the first sack to the far shore.
    const rice = story.ash.load > 0 && gloom(story.ash) === 1 && (!story.pier || story.ash.at === "isamu" || this.sailing), e = rice ? this.atlas.get(`cargo:${at.dir}:food`, () => boatSprite(at.dir, DIRECTIONS, "food")) : this.atlas.get(`boat:${at.dir}`, () => boatSprite(at.dir, DIRECTIONS));
    this.hull.texture = e.texture;
    this.hull.position.set(Math.round(at.a - at.b) - e.ax, Math.round((at.a + at.b) / 2) + this.bob() - e.ay);
    this.hull.zIndex = at.a + at.b;
  }
  // --- goods for the other islands ---------------------------------------------------------------------

  /** The way over the sea to an island, with the distance sailed at each point. Found once. */
  private lane(to: Isle): { a: number; b: number; far: number }[] {
    const known = this.lanes[to];
    if (known) return known;
    const from = { a: PORT_PIER.a * TILE, b: (PORT_PIER.b + 8.4) * TILE }, end = this.world.piers[to].boat, w = new Walker(this.sea, from.a, from.b);
    w.goTo(end.a * TILE, end.b * TILE, 300000);
    let far = 0, last: Spot = from;
    // They stop short of the pier: the player's boat may lie there.
    return (this.lanes[to] = [from, ...w.way.slice(0, -5)].map((p) => { far += Math.hypot(p.a - last.a, p.b - last.b); last = p; return { ...p, far }; }));
  }
  /** Where the boat of a trip is, and which way its bow points. */
  private shipAt(k: number): { a: number; b: number; dir: number; moving: boolean } {
    const trip = this.story.trade.trips[k], { leg, part } = legOf(trip, Date.now()), lane = this.lane(trip.to), berth = BERTHS[trip.berth % BERTHS.length], home = { a: berth.a * TILE, b: berth.b * TILE };
    if (leg === "load") return { ...home, dir: 2, moving: false };
    const all = lane[lane.length - 1].far, at = (leg === "out" ? part : leg === "unload" ? 1 : 1 - part) * all;
    let i = lane.findIndex((p) => p.far >= at);
    i = Math.max(1, i < 0 ? lane.length - 1 : i);
    const p = lane[i - 1], q = lane[i], f = Math.max(0, Math.min(1, (at - p.far) / (q.far - p.far || 1)));
    // Out of the berth and into it again over the first stretch.
    const near = Math.max(0, 1 - at / 70), a = p.a + (q.a - p.a) * f, b = p.b + (q.b - p.b) * f, turn = Math.atan2(q.b - p.b, q.a - p.a) + (leg === "back" ? Math.PI : 0);
    return { a: a + (home.a - lane[0].a) * near, b: b + (home.b - lane[0].b) * near, dir: ((Math.round((turn / (Math.PI * 2)) * DIRECTIONS) % DIRECTIONS) + DIRECTIONS) % DIRECTIONS, moving: leg !== "unload" };
  }
  private moveFleet(dt: number): void {
    if ((this.tide += dt) > 1) { this.tide = 0; this.stepTrade(); }
    const { crew, trade } = this.story, away = trade.trips.length, idle = BERTHS.filter((_, i) => !trade.trips.some((q) => q.berth === i)).slice(0, Math.max(0, crew.tools.sailor - away)), all = away + idle.length;
    while (this.fleet.length < all) this.fleet.push({ hull: this.objects.addChild(new PixiSprite()), man: this.objects.addChild(new PixiSprite()) });
    for (const [k, { hull, man }] of this.fleet.entries()) {
      const trip = k < all ? trade.trips[k] : undefined, at = k >= all ? null : trip ? this.shipAt(k) : { a: idle[k - away].a * TILE, b: idle[k - away].b * TILE, dir: 2, moving: false };
      hull.visible = !!at && this.inView(at.a, at.b, 70);
      man.visible = hull.visible && !!trip;
      if (!at || !hull.visible) continue;
      const leg = trip && legOf(trip, Date.now()).leg, load = trip && (leg === "load" || leg === "out" || (leg === "unload" && !trip.there)) ? trip.good : "none", bob = this.still.matches ? 0 : Math.round(Math.sin(this.clock * 1.5 + k * 1.9));
      const e = this.atlas.get(`cargo:${at.dir}:${load}`, () => boatSprite(at.dir, DIRECTIONS, load));
      hull.texture = e.texture; hull.position.set(Math.round(at.a - at.b) - e.ax, Math.round((at.a + at.b) / 2) + bob - e.ay); hull.zIndex = at.a + at.b;
      if (!trip) continue;
      const t = (at.dir / DIRECTIONS) * Math.PI * 2, seat = Math.cos(t) + Math.sin(t) > 0.5 ? 17 : -22, a = at.a + Math.cos(t) * seat, b = at.b + Math.sin(t) * seat, m = this.figure(SAILOR, at.dir, 0);
      man.texture = this.cropped(m, `${SAILOR}:${at.dir}:0`, 5); man.position.set(Math.round(a - b) - m.ax, Math.round((a + b) / 2) - 3 + bob - m.ay); man.zIndex = hull.zIndex + 0.5;
      if (at.moving && Math.floor(this.clock * 2.5 + k) !== Math.floor((this.clock - dt) * 2.5 + k)) this.life.splash(at.a - Math.cos(t) * 33 - (at.b - Math.sin(t) * 33), (at.a - Math.cos(t) * 33 + at.b - Math.sin(t) * 33) / 2);
    }
  }
  /** Boats that reached an island or came home since the last look. */
  private stepTrade(): void {
    if (this.store.getState().scene) return;
    const { trade, coins, news } = advance(this.story.trade, Date.now());
    if (!news.length) return;
    const { story } = this, { crew } = story, back = news.filter((n) => n.what === "home").length;
    this.tell({ ...story, trade, coins: story.coins + coins, crew: { ...crew, skill: { ...crew.skill, sailor: crew.skill.sailor + back } } });
    if (news.some((n) => n.low)) this.better({ joy: 2 });
    let { bonds } = this.story, met = false;
    for (const n of news) if (n.what === "there") { const r = delivered(bonds, n.trip.to, n.trip.good, n.trip.n, !!n.low, crew.day); bonds = r.b; met ||= r.met; }
    if (bonds !== this.story.bonds) this.tell({ ...this.story, bonds });
    const last = news[news.length - 1], isle = t(PLACES[last.trip.to].name), what = t(GOODS_NAMES[last.trip.good]).toLowerCase();
    this.sound.play(back ? "coin" : "place");
    if (met) this.notify(t("{isle} got what it had asked for. They will not forget it.", { isle }));
    this.toast(back ? t("A sailor is back: +{n} coins", { n: coins }) : last.low ? t("{n} {what} reached {isle}. They were nearly out of it", { n: last.trip.n, what, isle }) : t("{n} {what} reached {isle}", { n: last.trip.n, what, isle }));
  }
  private voyage(to: Isle, n: number): { out: number; back: number } { return sailing(to, n, this.climate.sky, this.story.crew.skill.sailor, this.site().up.includes("lighthouse"), sworn(this.story, 2)); }
  private ship(to: Isle, good: Shared, n: number): void {
    const now = Date.now(), why = refusal(this.story, to, good, n, now);
    if (why) { this.sound.play("blocked"); this.toast(t(why)); return; }
    this.tell(depart(this.story, to, good, n, this.climate.sky, this.site().up.includes("lighthouse"), now), 0);
    this.sound.play("coin");
    this.toast(t("The boat for {isle} is being loaded. Freight: {n} coins", { isle: t(PLACES[to].name), n: freight(to, n, sworn(this.story, 1)) }));
  }
  /** The column over the mountain, for as long as it smokes, and in the pictures that show it. */
  private plume: PixiSprite | null = null;
  private drawPlume(): void {
    const shot = this.before ? this.theatre.shot : null, v = VOLCANO, a = v.a * TILE, b = v.b * TILE, on = (shot ? !!shot.plume || (!shot.memory && smokes(this.story.ash)) : smokes(this.story.ash)) && this.inView(a - v.h, b - v.h, 260);
    if (!on) { if (this.plume) this.plume.visible = false; return; }
    this.plume ??= this.objects.addChild(new PixiSprite());
    const f = this.still.matches ? 0 : (this.frame >> 2) % 8, e = this.atlas.get(`plume:${f}`, () => plumeSprite(f));
    this.plume.visible = true;
    this.plume.texture = e.texture;
    this.plume.position.set(Math.round(a - b) - e.ax, Math.round((a + b) / 2 - v.h) - e.ay);
    this.plume.zIndex = a + b + 180;
  }
  /** Is the player at the goods harbour? */
  private get atPort(): boolean { const a = this.walker.a / TILE, b = this.walker.b / TILE; return Math.hypot(a - PORT_AT.a, b - PORT_AT.b) < 4.8 || Math.hypot(a - PORT_PIER.a, b - PORT_PIER.b) < 5.4; }

  private drawSailor(dt: number): void {
    const w = this.walker, t = (w.dir / DIRECTIONS) * Math.PI * 2, seat = Math.cos(t) + Math.sin(t) > 0.5 ? 14 : -10, a = w.a + Math.cos(t) * seat, b = w.b + Math.sin(t) * seat, e = this.figure(0, w.dir, 0);
    // Seated on whichever bench the sail does not hide, with the legs below the rim.
    this.body.sprite.texture = this.cropped(e, `0:${w.dir}:0`, 5);
    this.body.sprite.position.set(Math.round(a - b) - e.ax, Math.round((a + b) / 2) - 3 + this.bob() - e.ay);
    this.body.sprite.zIndex = w.a + w.b + 0.5;
    this.body.shade.visible = false;
    if (w.moving && (this.wake -= dt) <= 0) { this.wake = 0.22; const c = Math.cos(t), s = Math.sin(t); this.life.splash(w.a - c * 27 - (w.b - s * 27), (w.a - c * 27 + w.b - s * 27) / 2); }
  }
  private board(): void {
    const w = this.walker, pier = this.world.piers[this.story.pier];
    this.sailing = true;
    w.ground = this.sea;
    Object.assign(w, { a: pier.boat.a * TILE, b: pier.boat.b * TILE, h: 0, way: [], dir: pier.turn ? 0 : 2 });
    this.knots = blind(this.story.ash) ? 90 : this.site().up.includes("lighthouse") ? 150 : 118;
    w.settle();
    this.follow ??= { x: 0, y: -14 };
    this.sound.play("splash");
    this.toast(t(matchMedia("(pointer: coarse)").matches ? "Tap the sea to sail" : "Sail with WASD, or click the sea"));
  }
  private land(pier: number): void {
    const w = this.walker, { tip } = this.world.piers[pier], { tale } = this.story;
    if (pier === 2 && !tale.keeps.includes("chart")) { this.toast(t("Too misty to land. Someone must have a chart")); return; }
    this.sailing = false;
    w.ground = this.ground;
    Object.assign(w, { a: tip.a * TILE, b: tip.b * TILE, way: [], pace: 54 });
    w.settle();
    this.tell({ ...this.story, pier });
    this.sound.play("place");
    this.toast(t(PLACES[pier].name));
  }
  /** The harbour market pays better for fish. */
  private rate(): number { return Math.hypot(this.walker.a / TILE - HARBOR.a, this.walker.b / TILE - HARBOR.b) < 24 && !this.sailing ? 1.5 : 1; }
  /** Somebody, seen from one of eight sides. Under ash in colors that stand out from it. */
  private figure(who: number, dir: number, frame: number): AtlasEntry {
    if (this.cover !== "ash") return this.atlas.get(`villager:${who}:${dir}:${frame}`, () => villagerSprite(dir, frame, who));
    return this.atlas.get(`villager:${who}:${dir}:${frame}:ash`, () => { const e = villagerSprite(dir, frame, who); e.bmp.px.forEach((c, i) => { e.bmp.px[i] = IN_ASH[c]; }); return e; });
  }
  private makeBody(): Body {
    const e = this.atlas.get("shadow:villager", () => shadowSprite(villagerShades), { shade: true });
    const shade = this.shadows.addChild(new PixiSprite({ texture: e.texture, blendMode: "add" }));
    shade.pivot.set(e.ax, e.ay);
    return { shade, sprite: this.objects.addChild(new PixiSprite()) };
  }
  private drawPerson(w: Pick<Walker, "a" | "b" | "h" | "dir" | "frame">, body: Body, who: number, sunk = 0): void {
    const x = Math.round(w.a - w.b), y = Math.round((w.a + w.b) / 2 - w.h);
    // Ground that rises just in front hides the legs.
    let hidden = 0;
    if (this.ground.at(w.a, w.b) === this.terrain.height(w.a, w.b)) for (let d = 2; d < 30; d += 2) hidden = Math.max(hidden, this.terrain.height(w.a + d, w.b + d) - w.h - d);
    const e = this.figure(who, w.dir, w.frame);
    body.sprite.texture = this.cropped(e, `${who}:${w.dir}:${w.frame}`, Math.round(Math.max(hidden, sunk)));
    body.sprite.position.set(x - e.ax, y - e.ay);
    body.sprite.zIndex = w.a + w.b;
    body.shade.position.set(x, y);
    body.shade.visible = hidden <= 0 && sunk <= 0;
  }

  // --- the village ------------------------------------------------------------------------------------

  private get story(): Story { return this.store.getState().story; }
  /** `origin`: who brought what is new in the store. */
  private tell(next: Story, origin: Origin = 1): void { const story = settle(free() ? { ...next, coins: RICH } : next, origin); this.store.setState({ story }); saveStory(story); }
  private toast(text: string): void {
    clearTimeout(this.toastTimer);
    this.store.setState({ toast: { text, key: performance.now() } });
    this.toastTimer = window.setTimeout(() => this.store.setState({ toast: null }), 3200);
  }
  /** Things of one kind the player added within ten tiles of someone's home. */
  private nearHome = (id: PersonId, item: ItemId): number => {
    const home = this.postOf(id);
    let n = 0;
    for (const p of this.world.props.values()) if (p.item === item && !this.seed.props.has(p.id) && Math.hypot(p.a - home.a, p.b - home.b) < AROUND) n++;
    return n;
  };
  /** Where the story has put somebody, if it has. */
  private moved(id: PersonId): Spot | null { const s = this.party > this.clock ? { four: { at: "eid" as const, picks: {} } } : this.story, at = fourWhere(s, id, MUSALA_AT); return at ? this.nowAt(at, s.four.at === "dish" || s.four.at === "yes" ? undefined : this.musala) : whereIs(this.story, id); }
  private homeOf(id: PersonId): Spot { return this.moved(id) ?? (id === "sayo" && this.story.tale.chapter === 7 ? { a: 149, b: 135.2 } : this.postOf(id)); }
  /** Where somebody lives and works: beside their building, wherever that is by now. Without it they stay where it was. */
  private postOf(id: PersonId): Spot {
    const { home } = PEOPLE[id], first = this.anchorOf(home), now = first && this.stands.get(first.id);
    if (!first || !now || !shifted(first, now)) return home;
    const key = `${now.a},${now.b},${now.facing},${id}`;
    let spot = this.posts.get(key);
    if (!spot) this.posts.set(key, (spot = this.besideOf(now, postBy(home, first, now))));
    return spot;
  }
  private posts = new Map<string, Spot>();
  /** The free spot nearest to `at` that is on the same level as the building: on a hill, not at the foot of the cliff. */
  private besideOf(prop: Prop, at: Spot): Spot {
    const { a, b } = this.freeOn(at.a * TILE, at.b * TILE, this.ground.at(prop.a * TILE, prop.b * TILE) ?? 0, 6);
    return { a: a / TILE, b: b / TILE };
  }
  /** The nearest free ground of one height, in ground units. */
  private freeOn(a0: number, b0: number, level: number, body = 3): Spot {
    for (let r = 0; r < 128; r += 6) for (let t = 0; t < 6.28; t += r ? 0.39 : 7) {
      const a = a0 + Math.cos(t) * r, b = b0 + Math.sin(t) * r;
      if (this.ground.at(a, b) === level && !this.ground.blocked(a, b, body)) return { a, b };
    }
    return { a: a0, b: b0 };
  }

  // --- the story follows the island ---------------------------------------------------------------------

  private get musala(): Prop { return this.anchors.find((p) => p.item === "musala")!; }
  /** The building a place belongs to, as it stood at first. */
  private anchorOf({ a, b }: Spot): Prop | null {
    let best: Prop | null = null, near = BESIDE;
    for (const p of this.anchors) { const d = Math.hypot(p.a - a, p.b - b); if (d < near) { near = d; best = p; } }
    return best;
  }
  /** Where a place of the story is now. */
  private nowAt(at: Spot, first = this.anchorOf(at)): Spot { const now = first && this.stands.get(first.id); return first && now ? postBy(at, first, now) : at; }
  /** A picture of the story on the island as the player has made it: beside its building if that was moved or turned, and on open ground if something else stands there now. */
  private onSite(shot: Shot): Shot {
    // Boats, floods and wide views belong to the shore and the river.
    if (shot.boats || shot.dam || shot.wide) return shot;
    // Told before it stands: the picture brings the inn along.
    if (shot.inn && !this.stands.get(-10)) return { ...shot, props: [...(shot.props ?? []), ["inn", INN_AT.a, INN_AT.b, shot.inn]] };
    const at = { a: shot.at[0], b: shot.at[1] }, lamp = Math.hypot(at.a - FIRST_LANTERN.a, at.b - FIRST_LANTERN.b) < 1.2, shrine = this.stands.get(0), home = lamp ? null : this.anchorOf(at);
    const first: Stand | null = lamp ? { ...FIRST_LANTERN, facing: FIRST_SHRINE.facing } : home, now: Stand | null = lamp ? { ...this.placed.get(HEART)!.prop, facing: shrine?.facing ?? 0 } : (home && this.stands.get(home.id)) ?? null;
    const went = !!first && !!now && shifted(first, now), from = first ?? { ...at, facing: 0 }, to = went ? now! : from;
    const out = relocate(shot, from, to);
    if (shot.flood) return went && out.at[0] > 66 && out.at[0] < 98 && out.at[1] > 60 && out.at[1] < 94 && !this.ground.at(out.at[0] * TILE, out.at[1] * TILE) ? out : shot;
    const spots = [out.at, ...(out.cast ?? []).filter(([, , , act]) => !act?.z && (act?.sit ?? 0) < 5).flatMap(([, a, b, act]) => (act?.to ? [[a, b], act.to] : [[a, b]])), ...(out.props ?? []).map(([, a, b]) => [a, b])] as [number, number][];
    if (!went && !spots.some(([a, b]) => this.changedAt(a, b))) return shot;
    // The step aside that leaves the fewest people in a wall, in the water or below the cliff.
    let best = { bad: Infinity, a: 0, b: 0, level: 0 };
    for (let r = 0; r <= (went ? 3 : 14); r += went ? 0.5 : 1) for (let i = 0, n = Math.max(1, Math.round(r * 6)); i < n; i++) {
      const a = Math.cos((i / n) * 6.283) * r, b = Math.sin((i / n) * 6.283) * r, level = this.ground.at((went ? to.a : out.at[0] + a) * TILE, (went ? to.b : out.at[1] + b) * TILE);
      if (level === null) continue;
      const bad = spots.reduce((k, [x, y]) => k + +(this.ground.at((x + a) * TILE, (y + b) * TILE) !== level || this.ground.blocked((x + a) * TILE, (y + b) * TILE, 4)), 0) + r * (went ? 0.8 : 0.2);
      if (bad < best.bad) best = { bad, a, b, level };
    }
    return best.bad === Infinity ? out : { ...relocate(shot, from, to, best.a, best.b), level: best.level };
  }
  /** Has the player changed what is here: the ground, or something that stands on it? */
  private changedAt(a: number, b: number): boolean {
    const k = Math.floor(b) * this.world.size + Math.floor(a), now = tileOf(this.world, k), was = tileOf(this.seed, k);
    if (now.level !== was.level || !now.mat !== !was.mat) return true;
    for (const id of this.grid.get(k) ?? []) {
      const p = this.placed.get(id)!.prop, old = this.seed.props.get(id), f = footprintOf(p.item, p.facing), x = (a - p.a) * TILE, y = (b - p.b) * TILE;
      if (id >= 0 && def(p.item).solid?.length !== 0 && (!old || old.a !== p.a || old.b !== p.b || old.facing !== p.facing) && x > f.a0 - 4 && x < f.a1 + 4 && y > f.b0 - 4 && y < f.b1 + 4) return true;
    }
    return false;
  }
  /** Put someone at home, for example when they come back from a journey. */
  private bringHome(id: PersonId): void { const { w } = this.people.find((p) => p.id === id)!, h = this.homeOf(id); Object.assign(w, { a: h.a * TILE, b: h.b * TILE, way: [] }); w.settle(); }
  /** What somebody with a name does now. Whoever has something to tell waits where they can be found. */
  private dayOf(id: PersonId, k: number): Duty {
    if (ashOn(this.story) || this.moved(id)) return "post";
    // A greeting or an offer can wait until morning; a piece of the story cannot.
    const { hour } = this.store.getState(), s = this.story.people[id];
    if (this.tells(id)) return "post";
    // Who waits for something you promised stays where you met them.
    if (!asleep(hour) && !this.wet && s.taken) return "post";
    const d = duty("resident", hour, k, fasting(this.story.four));
    if (this.wet && (d === "post" || d === "play" || d === "shop")) return "shelter";
    // Nothing of the kind here, or it was taken down: they do it at home.
    return d === "post" || this.placeOf(id, d) ? d : this.placeOf(id, "home") ? "home" : "post";
  }
  /** It rains hard enough to look for a roof. */
  private get wet(): boolean { return this.climate.rain > 0.3; }
  /** Where a person with a name goes for this: on the first island where everybody goes, elsewhere to whatever is near. */
  private placeOf(id: PersonId, d: Duty): Prop | undefined {
    if (d !== "home" && LOCALS.includes(id)) return this.places[d];
    const key = `${id}:${d}`;
    if (!this.near.has(key)) {
      const at = this.homeOf(id), far = (p: Prop) => { const f = footprintOf(p.item, p.facing); return Math.hypot(p.a - at.a, p.b - at.b) - (f.a1 - f.a0) / 2 / TILE; }, items = d === "home" ? ROOFS : PLACE_AWAY[d] ?? [];
      const all = [...this.world.props.values()].filter((p) => items.includes(p.item) && far(p) < 30).sort((p, q) => far(p) - far(q));
      this.near.set(key, d === "home" ? all[0] : items.map((i) => all.find((p) => p.item === i)).find(Boolean));
    }
    return this.near.get(key);
  }
  private near = new Map<string, Prop | undefined>();
  /** A dry spot by the wall of the nearest house, in ground units. */
  private eaves(w: Spot): Spot | null {
    let best: Prop | null = null, d = 34 * TILE;
    for (const p of this.world.props.values()) if (EAVES.includes(p.item) && (!isWork(p.item) || isDone(this.story.crew, p.item))) { const r = Math.hypot(p.a * TILE - w.a, p.b * TILE - w.b); if (r < d) { d = r; best = p; } }
    if (!best) return null;
    const f = footprintOf(best.item, best.facing), turned = best.facing % 2, [from, to, out] = turned ? [f.b0, f.b1, f.a1] : [f.a0, f.a1, f.b1], along = from + 4 + Math.random() * (to - from - 8), away = out + 4 + Math.random() * 5;
    return { a: best.a * TILE + (turned ? away : along), b: best.b * TILE + (turned ? along : away) };
  }
  private tripOf(d: Duty, k: number): Spot | null {
    const p = this.people[k];
    if (d === "shelter") p.dry ??= this.eaves(p.w); else p.dry = null;
    const at = d === "shelter" ? p.dry : d === "home" || !LOCALS.includes(p.id) ? this.standFor(d, 5 + k, this.placeOf(p.id, d)) : this.standFor(d, 5 + k);
    return at && { a: at.a / TILE, b: at.b / TILE };
  }
  private movePeople(dt: number): void {
    this.thought = 0;
    const me = this.walker, { dialog, hour, scene: now } = this.store.getState(), v = this.viewRect;
    // While a scene is read nobody goes anywhere, and whoever told it stays a moment longer.
    if (now) { for (const p of this.people) { p.met = 0; p.rest = Math.max(p.rest, 4); p.body.sprite.visible = p.body.shade.visible = p.mark.visible = false; } return; }
    for (const [i, p] of this.people.entries()) {
      const { w } = p, x = w.a - w.b, y = (w.a + w.b) / 2 - w.h, day = p.due, trip = day === "post" ? null : this.tripOf(day, i), rest = asleep(hour), near = isHere(this.story, p.id) && x > v.x - 60 && x < v.x + v.w + 60 && y > v.y - 60 && y < v.y + v.h + 80;
      p.inside = day === "home" && !!trip && !w.way.length && Math.hypot(w.a - trip.a * TILE, w.b - trip.b * TILE) < 14;
      p.body.sprite.visible = p.mark.visible = near && !p.inside;
      if (p.inside) { p.body.shade.visible = false; p.day = day; continue; }
      // Carried there, not walked.
      if (lame(this.story.ash, p.id)) { const h = this.homeOf(p.id); if (Math.hypot(w.a - h.a * TILE, w.b - h.b * TILE) > 24) this.bringHome(p.id); }
      if (p.day !== day) { p.day = day; p.rest = Math.random() * 2.5; w.way = []; }
      if (!near) {
        p.body.shade.visible = false;
        // Whoever the story needs is there, also from another island.
        if (this.tells(p.id)) { const h = this.homeOf(p.id); if (Math.hypot(w.a - h.a * TILE, w.b - h.b * TILE) > 80) this.bringHome(p.id); continue; }
        // On their way out of sight, or into it.
        if (lame(this.story.ash, p.id)) w.way = []; else if (w.way.length) w.update(dt, null); else if ((p.rest -= dt) <= 0 && this.thought < THINK) { const at = trip ?? this.homeOf(p.id); p.rest = 5; if (Math.hypot(w.a - at.a * TILE, w.b - at.b * TILE) > (day === "home" ? 12 : 50)) this.send(w, { a: at.a * TILE, b: at.b * TILE }, 16000, STROLL, trip ? SOON : undefined); }
        continue;
      }
      const close = Math.hypot(me.a - w.a, me.b - w.b);
      p.met = close < 26 ? p.met + dt : 0;
      // Whoever is on the way somewhere greets and goes on, so that nobody is held up by a player on the stairs.
      if ((close < 26 && (!trip || p.met < 2.5)) || dialog?.person === p.id || this.called === p.id) { w.way = []; w.dir = (Math.round((Math.atan2(me.b - w.b, me.a - w.a) / (Math.PI * 2)) * 8) + 8) % 8; w.frame = 0; } else {
        if (lame(this.story.ash, p.id)) w.way = []; else if (!w.way.length && (p.rest -= dt) <= 0 && this.thought < THINK) {
          p.rest = 3 + Math.random() * 7;
          const home = trip ?? this.homeOf(p.id), t = Math.random() * 6.28, r = Math.random() * (this.tells(p.id) ? 0 : this.story.people[p.id].taken && !trip ? 14 : this.story.ash.at === "raise" ? 5 : trip ? (day === "play" ? 26 : 0) : rest ? 8 : 46);
          this.send(w, { a: home.a * TILE + Math.cos(t) * r, b: home.b * TILE + Math.sin(t) * r }, 16000, STROLL, trip ? SOON : undefined);
          // No long detours, such as around a terrace.
          let long = 0, at: Spot = w;
          for (const q of w.way) { long += Math.hypot(q.a - at.a, q.b - at.b); at = q; }
          const off = (q: Spot) => Math.hypot(q.a - home.a * TILE, q.b - home.b * TILE), up = Math.abs((this.ground.at(home.a * TILE, home.b * TILE) ?? w.h) - w.h) > 12;
          if (long > 120 && !trip && off(w) < 80 && !up) w.way = [];
          // The house was moved to where no stairs lead: then they are simply there.
          else if (!trip && off(w) > 80 && off(at) > off(w) - 32) this.bringHome(p.id);
          else if (!trip && (up || off(w) > 80) && off(w) < 480 && (off(at) > 80 || Math.abs((this.ground.at(at.a, at.b) ?? 0) - (this.ground.at(home.a * TILE, home.b * TILE) ?? 0)) > 12)) this.bringHome(p.id);
        }
        w.update(dt, null);
      }
      if (lame(this.story.ash, p.id)) w.frame = 0;
      this.drawPerson(w, p.body, PEOPLE[p.id].who, lame(this.story.ash, p.id) ? 5 : 0);
      if (lame(this.story.ash, p.id)) p.body.sprite.y += 4;
      const s = this.story.people[p.id], pr = s.taken ? progress(this.story, p.id, this.nearHome) : null, told = this.sceneFor(p.id), quiet = told === "chat" || told === "ash:stay" || (told === "boat" && this.story.tale.chapter < 2 && this.story.coins < BOAT_PRICE);
      const kind = this.awaits(p.id) ? "tale" : quiet || (!told && this.story.ash.at === "raise") || this.party > this.clock || this.story.four.at === "wed" || this.story.four.at === "eid" ? null : told ? (told === "boat" && this.story.coins < BOAT_PRICE ? "ask" : "tale") : !s.taken ? (busy(this.story.ash, p.id) ? null : "ask") : pr!.have >= pr!.need ? "ready" : null;
      p.mark.visible = !!kind && dialog?.person !== p.id;
      if (kind) {
        const e = this.atlas.get(`mark:${kind}`, () => markSprite(kind), { tint: 4 });
        p.mark.texture = e.texture;
        p.mark.position.set(Math.round(x) - e.ax, Math.round(y) - 28 - e.ay - ((this.frame >> 3) & 1));
        p.mark.zIndex = 9e5;
      } else if (dialog?.person !== p.id) this.sign(p.mark, w, w.way.length ? null : rest && !trip ? "sleep" : day === "eat" ? "eat" : day === "shop" ? "shop" : null, i);
    }
    // Whoever was tapped waits, and speaks when the player gets there.
    if (this.called && !me.way.length) { const id = this.called, { w } = this.people.find((p) => p.id === id)!; this.called = null; if (this.idle && Math.hypot(me.a - w.a, me.b - w.b) < 24) this.talk(id); }
    if (dialog) { const { w } = this.people.find((p) => p.id === dialog.person)!; if (Math.hypot(me.a - w.a, me.b - w.b) > 46) this.hangUp(); }
  }
  /** Has a piece of the story for the player, or waits for something. They stay where they are. */
  private tells(id: PersonId): boolean { const told = this.sceneFor(id); return this.awaits(id) || (!!told && !["chat", "ash:stay", "boat"].includes(told) && !told.startsWith("hello:")); }
  /** The story waits for something the player brings to this person. */
  private awaits(id: PersonId): boolean {
    const { ash } = this.story, due = fourMay(this.story) ? cue(this.story) : null;
    return (id === "nami" && ash.at === "feed" && !ash.picks.pot) || (!!due && "bring" in due.by && due.by.to === id);
  }
  /** `favour`: past what they have to tell, to what they need. */
  private talk(id: PersonId, favour = false): void {
    this.walker.way = [];
    if (id === "nami" && this.story.ash.at === "feed" && !this.story.ash.picks.pot) {
      if (!this.fillPot(POT)) return;
      this.tell({ ...this.story, ash: { ...this.story.ash, picks: { ...this.story.ash.picks, pot: "full" } } });
    }
    const due = fourMay(this.story) ? cue(this.story) : null;
    if (due && "bring" in due.by && due.by.to === id) { if (due.by.bring === "dish" ? this.fillPot(DISH) : this.layTable()) this.open(due.scene); return; }
    const next = yearsMay(this.story) ? yearCue(this.story) : null;
    if (next && "bring" in next.by && next.by.to === id && this.sceneFor(id)?.startsWith("year:")) { if (this.hand(next.by.bring)) this.unfold(next.scene); return; }
    let told = this.sceneFor(id);
    // The boat can wait: a favour that is done comes first, and Kenji can be asked for one.
    if (told === "boat" && (favour || (this.story.people[id].taken && progress(this.story, id, this.nearHome).have >= requestOf(id, this.story.people[id].stage).need.n))) told = null;
    if (told?.startsWith("year:")) { this.unfold(told.slice(5) as YearBeat); return; }
    if (told) { this.show(told); return; }
    const s = this.story.people[id], r = requestOf(id, s.stage), { have, need } = progress(this.story, id, this.nearHome), no = s.taken ? null : busy(this.story.ash, id);
    if (no) { this.store.setState({ dialog: { person: id, phase: "busy", have: 0, need: 0, text: t(no), coins: 0 }, prompts: [], selected: null }); this.sound.play("talk"); return; }
    this.store.setState({ dialog: { person: id, phase: !s.taken ? "ask" : have >= need ? "done" : "wait", have, need, text: r.need.kind === "rice" && have < need && this.store.getState().season !== "autumn" ? `${t(r.ask)} ${t("Nothing is ripe yet. It can wait until autumn.")}` : r.ask, coins: r.coins }, prompts: [], selected: null });
    this.sound.play("talk");
  }
  private agree(): void {
    const { dialog } = this.store.getState();
    if (!dialog) return;
    const { person } = dialog;
    if (dialog.phase === "ask") {
      this.tell(accept(this.story, person));
      const { have, need } = progress(this.story, person, this.nearHome);
      if (have >= need) this.talk(person); else { this.hangUp(); this.sound.play("pick"); }
    } else if (dialog.phase === "done") {
      // Check again: things may have been sold or removed while the dialog was open.
      const { have, need } = progress(this.story, person, this.nearHome), r = requestOf(person, this.story.people[person].stage);
      if (have < need) { this.talk(person); return; }
      this.tell(finish(this.story, person));
      // What was put up for them is theirs now, and is not taken back with Undo.
      if (r.need.kind === "near") { this.doneList.length = this.undone.length = 0; this.changed(); save(this.seed, this.world); }
      this.better({ joy: 2 });
      this.store.setState({ dialog: { ...dialog, phase: "thanks", text: r.thanks } });
      this.sound.play("coin");
      const { w } = this.people.find((p) => p.id === person)!;
      this.life.shower(w.a, w.b, w.h);
    } else {
      this.hangUp();
      if (dialog.phase === "thanks" && this.sceneFor(person) && this.sceneFor(person) !== "boat") this.talk(person);
    }
  }
  private hangUp(): void { this.store.setState({ dialog: null }); }
  private sell(): void {
    const { story, earned, count } = sale(this.story, this.rate());
    if (!count) return;
    this.tell(story);
    this.sound.play("coin");
    this.toast(t("Sold {n} for {coins} coins", { n: count, coins: earned }));
  }
  private buy(item: ItemId): boolean {
    const { price = 0, rank = 0, name } = def(item), s = this.story, at = free() ? 0 : needs(s, item);
    if (at) { this.sound.play("blocked"); this.toast(t("{name}: opens at level {n}", { name: t(name), n: at })); return false; }
    if (s.crew.rank < rank) { this.sound.play("blocked"); this.toast(t("{name}: once this is a {place}", { name: t(name), place: t(RANKS[rank].name).toLowerCase() })); return false; }
    if (s.owned.includes(item)) return true;
    if (s.coins < price) { this.sound.play("blocked"); this.toast(t("{name}: {n} more coins needed", { name: t(name), n: price - s.coins })); return false; }
    this.tell({ ...s, coins: s.coins - price, owned: [...s.owned, item] });
    this.sound.play("catch");
    this.toast(t("{name} is yours. Place as many as you like", { name: t(name) }));
    return true;
  }

  // --- the main story -----------------------------------------------------------------------------------

  private retell(tale: Partial<Tale>): void { this.tell({ ...this.story, tale: { ...this.story.tale, ...tale } }); }
  /** Things the player added to the island. */
  private additions(): number {
    let n = 0;
    for (const id of this.world.props.keys()) if (!this.seed.props.has(id) && id !== SIXTH_BARN) n++;
    return n;
  }
  /** Put the old lantern by the shrine, or on the nearest free ground if something was built there. */
  private standLantern(): void {
    const { tale } = this.story, variant = tale.step === 4 ? 1 : 0, old = this.placed.get(HEART)?.prop;
    this.removeProp(HEART); this.removeProp(SECOND_HEART);
    this.standBarn();
    this.addProp({ id: SECOND_HEART, item: "heartLantern", variant: tale.chapter >= 7 ? 1 : 0, facing: 0, ...SECOND });
    // It goes with the shrine.
    const by = this.nowAt(FIRST_LANTERN, this.anchors.find((p) => p.item === "shrine")), at = old ?? (() => {
      for (let r = 0; r < 12; r += 0.5) for (let i = 0; i < Math.max(1, r * 6); i++) {
        const t = (i / Math.max(1, r * 6)) * Math.PI * 2, p = { item: "heartLantern" as const, facing: 0, a: by.a + Math.round(Math.cos(t) * r * 2) / 2, b: by.b + Math.round(Math.sin(t) * r * 2) / 2 };
        if (this.fits(p)) return p;
      }
      return by;
    })();
    this.addProp({ id: HEART, item: "heartLantern", variant, facing: 0, a: at.a, b: at.b });
  }
  /** Four stones among the rice barns of Baramaya, and what stands on them by now. */
  private standBarn(): Placed { this.removeProp(SIXTH_BARN); return this.addProp({ id: SIXTH_BARN, item: "sixthBarn", variant: Math.min(HEAVES, this.story.ash.up), facing: 0, ...SIXTH }); }
  private show(id: SceneId, again = false): void {
    this.walker.way = [];
    this.endFishing();
    this.store.setState({ scene: { id, page: 0, again }, dialog: null, prompts: [], selected: null });
    this.sound.play("talk");
  }
  private next(choice?: string): void {
    const { scene: now } = this.store.getState();
    if (!now) return;
    const pages = scene(now.id, now.as ?? this.story), page = pages[now.page];
    if (page.choices && !choice) return;
    if (now.page < pages.length - 1) { this.store.setState({ scene: { ...now, page: now.page + 1 } }); this.sound.play("pick"); } else this.endScene(choice);
  }
  /** The last page was read, or the rest was skipped. A scene that needs an answer simply closes without one. */
  private endScene(choice?: string): void {
    const { scene: now, set } = this.store.getState(), { tale } = this.story;
    if (!now) return;
    set({ scene: null });
    const { id } = now;
    if (now.again) { this.again(id, now.as ?? this.story, choice); return; }
    if (id.startsWith("rule:")) { this.ruled(id.slice(5) as NodeId, choice); return; }
    if (id.startsWith("four:")) { this.foured(id as FourScene, choice); return; }
    if (id.startsWith("year:")) { this.yeared(id as YearScene, choice); return; }
    if (id.startsWith("life:")) { this.lived(id as LifeScene, choice); return; }
    if (id.startsWith("ash:") || id.startsWith("hello:")) { this.ashen(id as AshScene, choice); return; }
    if (id.startsWith("low:")) { this.tell(relieve(this.story, id.slice(4) as Meter, choice)); return; }
    if (id === "letter") this.retell({ step: 1 });
    else if (id === "welcome") this.retell({ step: 2 });
    else if (id.startsWith("light:")) {
      const who = id.slice(6) as PersonId, lights = [...tale.lights, who];
      this.retell({ lights, step: lights.length === KEEPERS.length ? 3 : 2 });
      this.sound.play("catch");
      this.toast(t("A small light: {side}", { side: t(SIDES[who]!).toLowerCase() }));
    } else if (id === "lit") {
      this.retell({ chapter: 1 });
      set({ hour: 7, notice: t("The story goes on: climb to the mountain top. What you promised ({reason}) still counts; the journal shows how far you are.", { reason: t(REASONS[this.story.tale.reason!].short).toLowerCase() }) });
    }
    else if (id === "view") { /** They may have a boat already. */ this.retell({ chapter: this.story.boat ? 3 : 2 }); this.toast(t("You keep the notebook")); this.sound.play("pick"); }
    else if (id === "boat" && choice === "work") this.talk("kenji", true);
    else if (id === "boat" && choice === "buy") {
      const s = this.story;
      if (s.coins < BOAT_PRICE) { this.sound.play("blocked"); this.toast(t("{name}: {n} more coins needed", { name: t("The boat"), n: BOAT_PRICE - s.coins })); return; }
      this.tell({ ...s, coins: s.coins - BOAT_PRICE, boat: true, pier: 0, tale: { ...tale, chapter: tale.chapter === 2 ? 3 : tale.chapter } });
      this.sound.play("catch");
      this.toast(t("She's yours! She waits at the end of the pier"));
    } else if (id === "nami") this.retell({ chapter: 4 });
    else if (id === "recipe" || id === "chart") {
      const keeps = [...tale.keeps, id];
      this.retell({ keeps, chapter: keeps.length === 2 ? 5 : 4 });
      this.sound.play("catch");
      this.toast(t(id === "chart" ? "Goro's chart of the misty sea" : "A recipe for plum rice, for two"));
    } else if (id === "isamu") this.retell({ chapter: 6 });
    else if (id === "notebook" && choice) {
      this.retell({ word: choice as Tale["word"], chapter: 7 });
      set({ hour: 19 });
      this.standLantern();
      this.bringHome("sayo");
      this.sound.play("drum");
      this.life.shower(SECOND.a * TILE, SECOND.b * TILE, this.terrain.height(SECOND.a * TILE, SECOND.b * TILE));
      this.show("relit");
    } else if (id === "reunion") {
      this.tell({ ...this.story, coins: this.story.coins + 300, tale: { ...tale, chapter: 8 } });
      this.bringHome("sayo");
      this.sound.play("catch");
      this.toast(t("Grandmother is going home. 300 coins from her umbrella"));
    } else if (id === "chat") this.retell({ told: tale.told + 1 });
    else if (id === "dim" && choice === "wait") { set({ hour: 18.7 }); this.show("question"); }
    else if (id === "question" && choice) {
      this.answer(choice as ReasonId);
      this.standLantern();
      const { a, b } = this.placed.get(HEART)!.prop;
      this.sound.play("drum");
      this.life.shower(a * TILE, b * TILE, this.terrain.height(a * TILE, b * TILE));
      this.show("lit");
    } else if (id === "sit" && choice && choice !== "keep") { this.answer(choice as ReasonId); this.sound.play("catch"); this.toast(t("The lantern listens")); }
    else if (id === "postcard") {
      const gift = GIFTS[tale.tier];
      this.tell({ ...this.story, coins: this.story.coins + gift, tale: { ...tale, tier: tale.tier + 1 } });
      this.sound.play("coin");
      this.toast(t("{n} coins were tucked inside", { n: gift }));
    }
  }
  private answer(reason: ReasonId): void { this.retell({ step: 4, reason, tier: 0, base: deeds(this.story, reason, this.additions()) }); }
  /** A postcard comes when an aim is reached and nothing else is going on. */
  private checkPost(): void {
    const { scene: now, dialog, tool, building } = this.store.getState();
    if (now || dialog || building || tool.kind !== "look" || this.fishing || this.leap || this.team.race || ashOn(this.story)) return;
    const { chapter } = this.story.tale, a = aim(this.story, this.additions());
    // The post waits while Sayo herself is the story.
    if ((chapter > 4 && chapter < 8) || (chapter === 8 && this.story.pier)) return;
    if (a && a.have >= a.need) this.show("postcard");
  }
  // --- the picture that goes with the words ---------------------------------------------------------------

  /** Another page, or no scene any more: change the picture. */
  private direct(): void {
    const { scene: now } = this.store.getState();
    // Another scene may follow at once: look again with the next frame before going back.
    if (!now) return;
    const s = now.as ?? this.story, page = stage(now.id, now.page, s, scene(now.id, s));
    if (!page) return;
    this.findPlaces();
    const shot = this.onSite(page);
    if (!this.before) this.before = { follow: this.follow ?? { x: 0, y: -14 }, x: this.cam.x, y: this.cam.y };
    this.follow = null;
    const old = (this.cut?.shot ?? this.theatre.shot)?.at, far = !old || !this.theatre.shot || Math.hypot(old[0] - shot.at[0], old[1] - shot.at[1]) > 16 || !!this.theatre.shot.memory !== !!shot.memory;
    if (far) { this.dim(0); this.cut = { shot, in: 0.26 }; } else this.setStage(shot);
  }
  /** Back to where the story goes on: to the villager, unless the player was looking elsewhere. */
  private comeBack(): void {
    const { follow, x, y } = this.before!, w = this.walker, px = Math.round(w.a - w.b), py = Math.round((w.a + w.b) / 2 - w.h), to = follow ? { x: px, y: py - 14 } : { x, y }, near = Math.hypot(this.cam.x - to.x, this.cam.y - to.y) < 420;
    this.before = null; this.cut = null; this.trace = "?"; this.lift = near ? 0 : 1.5; this.drawn = 0;
    this.theatre.play(null);
    this.replaySeason(null);
    this.flood.set(0, { still: true });
    this.leave();
    this.zoomTo(this.store.getState().zoom);
    if (!near) { Object.assign(this.cam, to); this.dim(0); } else this.dim(1);
    // The camera glides the rest of the way by itself.
    this.follow = follow ? { x: this.cam.x - px, y: this.cam.y - py } : null;
  }
  private dim(v: 0 | 1): void { const { style } = this.renderer.canvas as HTMLCanvasElement; style.transition = "opacity .22s linear"; style.opacity = `${v}`; }
  private setStage(shot: Shot, jump = false): void {
    if (this.theatre.shot === shot) return;
    const { flood, theatre } = this, z = this.closeUp(shot), was = theatre.shot;
    theatre.play(shot);
    if (shot.ash) this.climate.snap(shot.ash, shot.sky && shot.sky !== "auto" ? shot.sky : shot.ash >= 0.7 ? "clear" : "snow");
    const { scene: now } = this.store.getState();
    this.replaySeason(now?.again ? seasonOf(now.id) : null);
    // Water that was there in the picture before goes on from where it stood.
    const from = was?.flood && !jump ? flood.now : shot.flood ? shot.flood * 0.35 : 0;
    if (shot.mud) flood.set(shot.mud, { mud: true, still: true }); else { flood.set(from, { dam: !!shot.dam, still: true }); flood.set(shot.flood ?? 0, { dam: !!shot.dam }); }
    if (z !== this.zoom) this.zoomTo(z);
    this.quake = shot.shake && !this.still.matches ? 1.5 : 0;
    if (jump) Object.assign(this.cam, this.aimOf(shot));
    if (shot.petals) this.life.shower(shot.at[0] * TILE, shot.at[1] * TILE, 40);
    if (shot.sound === "thunder") this.sound.thunder(0.2); else if (shot.sound === "trough") this.sound.trough(0.8, 0); else if (shot.sound) this.sound.play(shot.sound);
  }
  /** Until Escape is forgotten. */
  private stay = 0;
  private replaySeason(season: Season | null): void {
    if (season === this.replayed) return;
    const was = this.season;
    this.replayed = season;
    if (this.season !== was) { this.writeGrade(); this.dressAll(); }
  }
  private quake = 0;
  /** Near enough to see faces, far enough to see what happens. */
  private closeUp(shot: Shot): number {
    const w = this.host.clientWidth, h = this.host.clientHeight, [x, y] = shot.wide ? [480, 300] : (shot.flood && w > h) || shot.boats || (shot.cast?.length ?? 0) > 9 ? [300, 210] : [190, 200];
    return [5, 4, 3, 2, 1].find((z) => w / z >= x && h / z >= y) ?? (shot.wide && MIN_ZOOM < 1 ? MIN_ZOOM : 1);
  }
  /** The camera that puts the middle of the picture in the part of the screen the words leave free. */
  private aimOf(shot: Shot): { x: number; y: number } {
    const [a, b] = [shot.at[0] * TILE, shot.at[1] * TILE], h = this.host.clientHeight, card = document.querySelector(".scene")?.getBoundingClientRect(), free = card ? Math.max(0.3, Math.min(1, card.top / h)) : 0.66;
    return { x: a - b, y: (a + b) / 2 - (this.ground.at(a, b) ?? 0) - 9 + ((1 - free) / 2) * (this.device.h / this.scale) };
  }
  /** Every frame while a scene is told. */
  private film(dt: number): void {
    if (this.before && !this.store.getState().scene) this.comeBack();
    if (this.cut && (this.cut.in -= dt) <= 0) { const { shot } = this.cut; this.cut = null; this.setStage(shot, true); this.lift = 1.5; this.drawn = 0; }
    // Light again once the ground there is drawn, or soon anyway on a slow phone.
    if (this.lift > 0 && ((this.lift -= dt) <= 0 || this.drawn === 1)) { this.lift = 0; this.dim(1); }
    const { shot } = this.theatre;
    if (!shot || !this.before || this.panning) return;
    const to = this.aimOf(shot), k = this.still.matches ? 1 : 1 - Math.exp(-dt * 2.6);
    this.cam.x += (to.x - this.cam.x) * k; this.cam.y += (to.y - this.cam.y) * k;
    if (this.quake > 0) { this.quake -= dt; this.cam.x += (Math.random() - 0.5) * 4 * this.quake; this.cam.y += (Math.random() - 0.5) * 3 * this.quake; }
  }
  private lift = 0;
  private drawn = 0;
  /** What the story has left on the island, while nothing is told. */
  private leave(): void {
    if (this.before) return;
    const t = traces(this.story), key = t ? `${this.story.rule.picks.storm}:${t.ribbons}` : "";
    if (key === this.trace) return;
    this.trace = key;
    this.theatre.play(t as Shot | null);
    this.flood.set(t?.mud ?? 0, { mud: true, still: true });
  }
  /** A scene that is only shown once more: nothing changes, but what follows at once follows here too. */
  private again(id: SceneId, s: Story, choice?: string): void {
    if (!id.startsWith("rule:") || !choice) return;
    const node = id.slice(5) as NodeId, rule = decide(s.rule, node, choice);
    if (rule.node && NODES[rule.node].chain) this.store.setState({ scene: { id: `rule:${rule.node}`, page: 0, again: true, as: { ...s, rule } } });
  }

  // --- leading the island ------------------------------------------------------------------------------

  private get idle(): boolean { const { scene: now, dialog, tool, ready, dakon, building } = this.store.getState(); return ready && !building && !now && !dakon && !dialog && tool.kind === "look" && !this.fishing && !this.leap && !this.sailing && !this.team.race; }
  /** The seal is offered once the first light is earned; after that one matter follows another. */
  private matter(): { who: PersonId | null } | null {
    const { rule, tale } = this.story;
    // While the ash falls the council has only one matter.
    if (ashOn(this.story)) return null;
    if (!rule.node || this.ruleWait > 0 || (rule.node === "seal" && !tale.lights.length && tale.step < 3)) return null;
    return { who: NODES[rule.node].who };
  }
  /** What someone has to say first: the main story, then the council's business. */
  private sceneFor(id: PersonId): SceneId | null {
    const told = talkScene(this.story, id);
    if (told && told !== "boat" && told !== "chat") return told;
    return this.matter()?.who === id ? `rule:${this.story.rule.node!}` : told;
  }
  private better(d: Partial<Record<Meter, number>>): void {
    const { rule } = this.story;
    if (rule.on && !rule.end) this.tell({ ...this.story, rule: calm(change(rule, d)) });
  }
  /** Called twice a second. */
  private stepRule(dt: number): void {
    const { rule } = this.story;
    if (ashOn(this.story)) return;
    if (rule.on && !rule.end && this.store.getState().ready && !this.store.getState().scene) {
      const low = crisis(rule);
      if (low && this.idle) { this.show(`low:${low}`); return; }
    }
    if (!rule.node || !this.store.getState().ready) return;
    // Nobody is torn away from the water: whoever fishes, or did so a moment ago, is left alone.
    if (this.fishing || (this.angler && this.clock < this.dry + 8)) return;
    if (this.ruleWait > 0) {
      if (!this.store.getState().scene) this.ruleWait -= dt;
      if (this.ruleWait <= 0) this.enter(rule.node);
      return;
    }
    // What nobody brings happens by itself, but only at home.
    if (this.matter()?.who === null && this.idle && !this.story.pier) { this.enter(rule.node); this.show(`rule:${rule.node}`); }
  }
  /** The world keeps step with the story: its season, its hour and its storm. */
  private enter(node: NodeId): void {
    const { season, hour } = NODES[node], { autoSeason, set } = this.store.getState();
    if (NODES[node].who === null && this.story.pier) return;
    if (season && autoSeason && season !== this.store.getState().season) { set({ season }); this.toast(this.arrived(season)); }
    if (hour !== undefined) set({ hour });
    if (node === "storm") { set({ weather: "rain" }); this.sound.play("drum"); } else if (node === "loan") set({ weather: "auto" });
  }
  private ruled(node: NodeId, choice?: string): void {
    const before = this.story.rule;
    // Closed without an answer: whoever asked keeps waiting, and what happens by itself comes back soon.
    if (NODES[node].choices && !choice) { if (NODES[node].who === null) this.ruleWait = 12; return; }
    const rule = decide(before, node, choice);
    this.tell({ ...this.story, rule: calm(rule) });
    this.ruleWait = rule.wait;
    if (node === "seal") { this.sound.play("catch"); this.toast(t("You now lead the island")); }
    if (node === "count") { this.sound.play("drum"); const w = this.walker; this.life.shower(w.a, w.b, w.h); }
    this.raise(node, choice);
    this.tendInn();
    if (rule.node && NODES[rule.node].chain) this.show(`rule:${rule.node}`);
  }
  /** Decisions that can be seen: new buildings on free ground near where they belong. */
  private raise(node: string, choice?: string): void {
    const plans: Record<string, [ItemId, number, number][]> = {
      "budget:granary": [["kura", 74, 80]], "budget:harbour": [["paperLantern", 44.5, 107], ["paperLantern", 48.5, 105.5], ["banner", 49.5, 108]], "budget:clinic": [["clinic", CLINIC_AT.a, CLINIC_AT.b]],
      "inn:yes": [["paperLantern", 52.5, 106]], "inn:terms": [["cedar", 61, 104], ["cedar", 62, 101], ["cedar", 51, 105]],
      "year:racks:keep": [["gapura", 53, 107], ["fence", 50, 107], ["fence", 56.5, 107]], "year:racks:share": [["bench", 50.5, 108]], "year:racks:back": [["bench", 50.5, 108], ["paperLantern", 53, 107]], "year:cistern:undefined": [["well", 66, 82]], "year:cloud:them": [["fox", 48.8, 108.6]],
      "boats:all": [["farmhouse", 39.5, 98.5], ["farmhouse", 81.5, 96.5]], "boats:limit": [["farmhouse", 39.5, 98.5]],
    };
    const plan = plans[`${node}:${choice}`];
    if (!plan) return;
    let any = false;
    for (const [item, a, b] of plan) {
      const at = this.plot(item, { a, b });
      if (!at) continue;
      const after: Prop = { item, variant: 0, facing: 0, ...at, id: this.nextId++ };
      this.write({ kind: "prop", id: after.id, before: null, after }, "after");
      any = true;
    }
    if (any) { this.changed(); this.toast(t("The island has changed")); }
  }
  /** Goro's inn, as far as the story has come. `before`: in stories from before it had a shape of its own, it takes the place of the farmhouse that stood for it. */
  private tendInn(before = false): void {
    const look = innOf(this.story.rule), all = [...this.world.props.values()], now = all.find((p) => p.item === "inn");
    if (look === null) { if (now) { this.write({ kind: "prop", id: now.id, before: now, after: null }, "after"); this.changed(); } return; }
    if (now) {
      if (now.variant === look) return;
      this.write({ kind: "prop", id: now.id, before: now, after: { ...now, variant: look } }, "after");
      this.life.dust(this.placed.get(now.id)!.x, this.placed.get(now.id)!.y, 44);
      this.changed();
      return;
    }
    const near = (p: Spot) => Math.hypot(p.a - INN_AT.a, p.b - INN_AT.b), old = !before ? undefined : all.filter((p) => p.item === "farmhouse" && !this.seed.props.has(p.id) && near(p) < 9).sort((p, q) => near(p) - near(q))[0], at = old ?? INN_AT;
    if (old) this.write({ kind: "prop", id: old.id, before: old, after: null }, "after");
    for (let r = 0; r < 24; r += 0.5) for (let i = 0; i < Math.max(1, r * 5); i++) {
      const q = (i / Math.max(1, r * 5)) * Math.PI * 2, p = { item: "inn" as const, variant: look, facing: 0, a: Math.round((at.a + Math.cos(q) * r) * 2) / 2, b: Math.round((at.b + Math.sin(q) * r) * 2) / 2 };
      if (!this.fits(p, -1, true)) continue;
      // The trees on the plot are gone for good; those around it are felled, and grow again.
      const cut = { ...this.story.crew.cut };
      for (const t of [...this.world.props.values()]) if (def(t.item).category === "Nature") {
        const a = Math.abs(t.a - p.a), b = Math.abs(t.b - p.b);
        if (a < 3.6 && b < 2.6) this.write({ kind: "prop", id: t.id, before: t, after: null }, "after"); else if (look < 2 && isTimber(t.item) && a < 8 && b < 7) cut[t.id] = this.story.crew.day;
      }
      const after: Prop = { ...p, id: this.nextId++ };
      this.write({ kind: "prop", id: after.id, before: null, after }, "after");
      this.tell({ ...this.story, crew: { ...this.story.crew, cut } });
      this.showCuts();
      this.changed();
      return;
    }
  }
  // --- the ash year --------------------------------------------------------------------------------------

  /** What follows by itself: scenes nobody brings. Everything is read from the story, so a reload changes nothing. Called twice a second. */
  private stepAsh(dt: number): void {
    const s = this.story, { ash } = s, home = !s.pier, w = this.walker, { set } = this.store.getState();
    if (!this.store.getState().ready) return;
    const g = grey(ash) && w.a / TILE - w.b / TILE > 90 && (w.a + w.b) / TILE > 236;
    this.wasGrey = g;
    this.pound(dt);
    if (!this.idle) return;
    const later = (id: AshScene) => { if ((this.ashWait -= dt) <= 0) this.show(id); };
    if (mayBegin(s) && home) { if ((this.ashWait -= dt) <= 0) { set({ hour: 20 }); this.show("ash:signal"); } }
    else if (ash.at === "return" && home) later("ash:noon");
    else if (ash.at === "load" && ash.load >= LOADS[ash.picks.noon ?? "half"]) later("ash:board");
    else if (ash.at === "cross" && s.pier === 4) later("ash:shore");
    else if (ash.at === "feed" && !ash.picks.winter) later("ash:winter");
    else if (ash.at === "spring") { if (ash.picks.thaw) this.show("ash:said"); else if ((this.ashWait -= dt) <= 0) { set({ season: "spring", hour: 8 }); this.show("ash:thaw"); } }
    else if (landing(s) && s.pier === 4) later("ash:riku");
    else if (ash.at === "raise" && ash.up >= HEAVES) { if (ash.picks.raised) { set({ hour: 20 }); this.show("ash:night"); this.sound.play("catch"); } else later("ash:raised"); }
    else if (ash.at === "letter" && home) later("ash:after");
  }
  /** Three beats and a rest. Out on blind water they are the only way to find Baramaya; Isamu puts them into words. */
  private pound(dt: number): void {
    const { at } = this.story.ash, w = this.walker;
    if (!["cross", "palace", "udin", "barn"].includes(at)) return;
    const to = at === "cross" ? this.world.piers[4].boat : { a: SIXTH.a + 3, b: SIXTH.b + 5 }, a = to.a - w.a / TILE, b = to.b - w.b / TILE, far = Math.hypot(a, b);
    if (at !== "cross" && !this.wasGrey) return;
    // The keel finds the sand before anyone sees it.
    if (at === "cross" && this.sailing && far < 13) { this.land(4); return; }
    if ((this.beat -= dt) > 0) return;
    this.beat = 2.4;
    let x = a - b, y = (a + b) / 2;
    if (at === "cross" && this.sailing) { const p = this.lead(to, 22); x = p.a - w.a - p.b + w.b; y = (p.a - w.a + p.b - w.b) / 2; }
    this.sound.trough(Math.max(0.12, 1 - far / 85) ** 1.4, (x / (Math.hypot(x, y) || 1)) * Math.min(1, far / 8));
    if (at !== "cross" || !this.sailing) return;
    const turned = (w.dir / DIRECTIONS) * Math.PI * 2, u = Math.cos(turned) - Math.sin(turned), v = (Math.cos(turned) + Math.sin(turned)) / 2, along = (u * x + v * y) / ((Math.hypot(u, v) * Math.hypot(x, y)) || 1);
    this.toast(t(w.moving && along > 0.86 ? (far < 34 ? NEAR : STRAIGHT) : HEARS[Math.round(Math.atan2(y, x) / (Math.PI / 4)) & 7]));
  }
  /** A point a little ahead on the open water to `to`. */
  private lead(to: Spot, ahead: number): Spot {
    const { a, b } = this.walker, near = () => { let k = -1, best = 7 * TILE; this.water.forEach((p, i) => { const d = Math.hypot(p.a - a, p.b - b); if (d < best) { best = d; k = i; } }); return k; };
    let k = near();
    if (k < 0) { const w = new Walker(this.sea, a, b); w.goTo(to.a * TILE, to.b * TILE, 200000); this.water = w.way; k = near(); }
    return this.water[Math.min(this.water.length - 1, k + ahead)] ?? { a: to.a * TILE, b: to.b * TILE };
  }
  /** A scene of the ash year was read to its end. */
  private ashen(id: AshScene, choice?: string): void {
    const before = this.story, ash = turn(before.ash, id, choice), places = new Map(this.people.map((p) => [p.id, this.homeOf(p.id)])), { set } = this.store.getState();
    if (ash === before.ash) return;
    // How the island fares by what was decided. Nobody is voted out over the ash.
    const d: Partial<Record<Meter, number>> = ({ "ash:noon": { half: { food: -10, joy: 4 }, all: { food: -20, joy: 7 }, spare: { food: -4, joy: -4 } }, "ash:winter": { same: { joy: 6 }, small: { joy: 5, food: 1 }, work: { joy: -2, food: 4 } }, "ash:raised": { nothing: { joy: 12, nature: 4 }, tomorrow: { joy: 12, nature: 4 }, room: { joy: 12, nature: 4 } } } as Record<string, Record<string, Partial<Record<Meter, number>>>>)[id]?.[choice ?? ""] ?? {};
    this.tell({ ...before, ash, rule: before.rule.on ? calm(change(before.rule, d)) : before.rule });
    this.ashWait = id === "ash:song" ? 14 : 1;
    if (id.startsWith("hello:")) return;
    if (id === "ash:noon") this.sound.thunder(0.15);
    if (id === "ash:isamu") this.toast(t("Isamu sits in the bow and listens"));
    if (id === "ash:wax") this.show("ash:goro");
    if (id === "ash:riku") this.sound.play("catch");
    if (id === "ash:kin") { set({ season: "winter", hour: 9 }); this.land(0); this.show("ash:exodus"); }
    if (id === "ash:book" || id === "ash:stones" || id === "ash:udin" || id === "ash:song") this.sound.play("catch");
    if (["ash:seed", "ash:goro", "ash:rope", "ash:bamboo"].includes(id)) { this.sound.play("catch"); this.toast(t(({ "ash:seed": "Nine sacks of red rice", "ash:goro": "Four ships, and soup", "ash:rope": "Rope enough to go round the world", "ash:bamboo": "Bamboo for the roof" } as Record<string, string>)[id])); }
    if (id === "ash:raised") { this.life.shower(SIXTH.a * TILE, SIXTH.b * TILE, 40); }
    if (id === "ash:after") {
      const s = this.story;
      this.tell({ ...s, coins: s.coins + 300, owned: s.owned.includes("umaLengge") ? s.owned : [...s.owned, "umaLengge"] });
      this.sound.play("catch");
      this.toast(t("300 coins were in the umbrella. Rice barns are yours to build now"));
    }
    for (const p of this.people) { const old = places.get(p.id)!, now = this.homeOf(p.id); if (old.a !== now.a || old.b !== now.b) this.bringHome(p.id); }
  }
  /** Food from the store into the boat, as much as there is. */
  private loadBoat(): void {
    const s = this.story, { ash, crew } = s, n = Math.min(LOADS[ash.picks.noon ?? "half"] - ash.load, Math.floor(crew.food));
    if (n <= 0) { this.sound.play("blocked"); this.toast(t("The store is empty. Hired hands fill it, or rice from your bag")); return; }
    this.tell({ ...s, crew: { ...crew, food: crew.food - n }, ash: { ...ash, load: ash.load + n } });
    this.ashWait = 1;
    this.sound.play("place");
    this.toast(t("{n} food is in the boat", { n: ash.load + n }));
  }
  /** Everyone lifts on the third beat. */
  private heave(): void {
    if (this.clock < this.rest) return;
    this.rest = this.clock + 1.5;
    const s = this.story, up = s.ash.up + 1;
    this.tell({ ...s, ash: { ...s.ash, up } });
    this.ashWait = 2.5;
    this.standBarn().hop = 0;
    this.viewKey = "";
    this.sound.trough(1, 0);
    this.toast(t(LIFTS[up - 1]));
    if (up === HEAVES) { this.sound.play("drum"); this.life.shower(SIXTH.a * TILE, SIXTH.b * TILE, 40); }
  }
  // --- four seasons ---------------------------------------------------------------------------------------

  /** Scenes of the fourth part that nobody brings. Read from the story, so a reload changes nothing. Called twice a second. */
  private stepFour(dt: number): void {
    const s = this.story, w = this.walker, c = fourMay(s) ? cue(s) : null, { hour } = this.store.getState();
    if (this.party && this.party <= this.clock) { this.party = 0; for (const p of this.people) if (!LOCALS.includes(p.id) || !this.inView(p.w.a, p.w.b, 0)) this.bringHome(p.id); }
    if (this.fourAt !== s.four.at) { this.fourAt = s.four.at; this.fourWait = c && "wait" in c.by ? c.by.wait : 0; }
    if (!c || !this.idle || this.matter()) return;
    if ("wait" in c.by) { if (!s.pier && (this.fourWait -= dt) <= 0 && hour >= c.by.from && hour < c.by.to) this.open(c.scene); return; }
    if (!("go" in c.by)) return;
    const at = this.nowAt(MUSALA_AT, this.musala), late = hour < c.by.from ? hour + 24 : hour;
    if (late < c.by.from || late >= c.by.to) return;
    if (c.by.go === "hill" ? s.pier === 3 && w.h >= 40 : !s.pier && Math.hypot(w.a / TILE - at.a, w.b / TILE - at.b) < 6.5) this.open(c.scene);
  }
  // --- the years after ----------------------------------------------------------------------------------

  private yearWait = 0; private yearAt = ""; private sprung = false; private lastSeason = "";
  /** Read from the story, like the parts before. Called twice a second. */
  private stepYears(dt: number): void {
    const s = this.story, c = yearsMay(s) && !ashOn(s) ? yearCue(s) : null, { hour, season } = this.store.getState(), w = this.walker;
    if (this.lastSeason && season !== this.lastSeason && season === "spring") {
      this.sprung = true;
      // When everything is told the years still go by.
      if (yearsMay(s) && s.years.at === "end") this.tell({ ...s, years: { ...s.years, more: s.years.more + 1 } });
    }
    this.lastSeason = season;
    if (this.yearAt !== s.years.at) { this.yearAt = s.years.at; this.sprung = false; this.yearWait = c && "wait" in c.by ? c.by.wait : 8; }
    if (!c || !this.idle || s.pier) return;
    if ("spring" in c.by) { if (this.sprung && (this.yearWait -= dt) <= 0) this.unfold(c.scene); return; }
    if ("wait" in c.by) { if ((this.yearWait -= dt) <= 0 && hour >= c.by.from && hour < c.by.to) this.unfold(c.scene); return; }
    if (!("go" in c.by) || hour < c.by.from || hour >= c.by.to) return;
    const at = this.nowAt(c.by.go === "hall" ? { a: 62.4, b: 68.6 } : { a: 60, b: 90.6 });
    if (Math.hypot(w.a / TILE - at.a, w.b / TILE - at.b) < 7) this.unfold(c.scene);
  }
  private unfold(beat: YearBeat): void {
    const { season, hour, sky } = SETTING[beat] ?? {}, { set, autoSeason } = this.store.getState();
    if (season && autoSeason) { set({ season }); this.lastSeason = season; this.seasonAge = 0; }
    if (hour !== undefined) set({ hour });
    if (sky) set({ weather: sky });
    this.show(`year:${beat}`);
  }
  /** What the winter tells by itself. Other stories go first, and between two of its own scenes there is a pause. */
  private lifeWait = 25;
  private stepLife(dt: number): void {
    const s = this.story, id = lifeCue(s, this.store.getState().season);
    if (!id || !this.idle || s.pier || this.matter()) return;
    if ((this.lifeWait -= dt) > 0) return;
    this.lifeWait = 30;
    if (id === "life:leave") this.store.setState({ hour: 5 });
    this.show(id);
  }
  private lived(id: LifeScene, choice?: string): void {
    const s = this.story, now = lifeTurn(s, id, choice), kin = family(s);
    if (now === s) { this.lifeWait = 8; return; }
    this.tell(now);
    if (id.startsWith("life:page:")) { this.sound.play("catch"); this.toast(t("The cookbook: {n} of 4 pages", { n: now.life.pages.length })); }
    if (id === "life:book") { this.sound.play("catch"); this.life.shower(this.walker.a, this.walker.b, 30); this.toast(t("The island thanks you: {n} coins", { n: 100 })); }
    if (id === "life:mid" && now.life.jars.fish > s.life.jars.fish) this.toast(t("{n} dried fish into the jars", { n: now.life.jars.fish - s.life.jars.fish }));
    if (id === "life:sworn" && kin) { this.sound.play("catch"); this.notify(`${t(PLACES[kin].name)}: ${t(PERK[kin]).toLowerCase()}.`); }
    if (id === "life:five") { this.sound.play("drum"); this.life.shower(this.walker.a, this.walker.b, 30); this.toast(t("The island thanks you: {n} coins", { n: 300 })); }
    if (id === "life:omen" && now.fate.good === "singers") this.sound.play("coin");
    if (id === "life:strike") { this.sound.play(now.fate.ready ? "catch" : "drum"); if (now.fate.bad === "storm") this.store.setState({ weather: "rain" }); }
    if (id === "life:count") this.notify(t("From now on everybody eats from the store. How long it will do is written under Island, Store."));
  }
  /** How the winter looks, from autumn until it is over. */
  private outlook(): { food: number; wood: number; of: number } | null {
    const { season } = this.store.getState();
    if (!living(this.story) || this.story.life.at === "count" || (season !== "autumn" && season !== "winter")) return null;
    const o = outlook(this.story, this.site());
    return o.of ? o : null;
  }
  private cook(what: Cook): void {
    const why = this.hitch(what), s = this.story;
    if (why) { this.sound.play("blocked"); this.toast(t(why)); return; }
    this.tell(cook(s, what));
    this.sound.play(what === "pound" ? "cut" : "place");
    if (what === "broth") this.toast(t("A pot of broth. {n} people are back on their feet", { n: s.life.ill - this.story.life.ill }));
  }
  private hitch(what: Cook): string | null {
    let racks = 0;
    for (const p of this.world.props.values()) if (p.item === "rack") racks++;
    return hitch(this.story, what, this.site(), racks, this.climate.rain > 0.3 || this.store.getState().weather === "snow");
  }
  private gate(to: Gate): void {
    const s = this.story;
    if (to === s.water.to) return;
    this.tell({ ...s, water: { ...s.water, to } });
    this.sound.play(to === "keep" ? "place" : "splash");
    this.toast(`${t("The weir")}: ${t(GATE_NAMES[to]).toLowerCase()}`);
  }
  private vend(jar: Jar): void {
    const s = this.story;
    if (s.life.jars[jar] < 10) { this.sound.play("blocked"); return; }
    this.tell({ ...s, coins: s.coins + jarPrice(jar, this.site(), booming(this.story)), life: { ...s.life, jars: { ...s.life.jars, [jar]: s.life.jars[jar] - 10 } } });
    this.sound.play("coin");
  }
  /** One fish out of the bag is food for two. */
  private larder(fish: FishId): void {
    const s = this.story;
    if (!s.fish[fish] || s.crew.food + 2 > room(this.site())) { this.sound.play("blocked"); if (s.fish[fish]) this.toast(brimText(s.crew, this.site(), ["food"])); return; }
    this.tell({ ...s, fish: { ...s.fish, [fish]: s.fish[fish] - 1 }, crew: { ...s.crew, food: s.crew.food + 2 } });
    this.sound.play("place");
  }
  /** Things from the store that somebody asked for. */
  private hand({ wood = 0, stone = 0, food = 0 }: Goods): boolean {
    const { crew } = this.story;
    if (crew.food < food) { this.sound.play("blocked"); this.toast(t("The store has {n} of {all} food", { n: Math.floor(crew.food), all: food })); return false; }
    if (!this.spend(wood, stone)) return false;
    if (food) this.tell({ ...this.story, crew: { ...this.story.crew, food: this.story.crew.food - food } });
    return true;
  }
  private yeared(id: YearScene, choice?: string): void {
    const s = this.story, years = yearTurn(s.years, id, choice), beat = id.slice(5);
    if (years === s.years) return;
    this.tell({ ...s, years, rule: change(s.rule, YEAR_GAIN[choice ? `${beat}:${choice}` : beat] ?? {}) });
    this.raise(`year:${beat}`, beat === "racks" ? s.years.picks.beach : beat === "cloud" ? s.years.picks.jars : choice);
    if (beat === "cloud") this.store.setState({ weather: "rain" });
    if (["net", "cloud", "hand", "quiet"].includes(beat)) { this.sound.play("catch"); this.life.shower(this.walker.a, this.walker.b, 30); }
    if (beat === "net" || beat === "cloud" || beat === "hand") { const n = { net: 60, cloud: 80, hand: 150 }[beat], now = this.story; this.tell({ ...now, coins: now.coins + n }); this.toast(t("The island thanks you: {n} coins", { n })); }
  }
  /** Begin a scene with the light it needs. */
  private open(beat: NonNullable<ReturnType<typeof cue>>["scene"]): void {
    const { set } = this.store.getState(), hour = ({ wed: 9.5, hilal: 18.1, fast: 4.2, iftar: 18, takbir: 19.6, eid: 7.5 } as Record<string, number>)[beat], season = FOUR_SEASON[beat];
    if (hour !== undefined) set({ hour });
    if (season) set({ season });
    if (beat === "wed" || beat === "eid") for (let k = 0; k < 3; k++) { const m = this.nowAt({ a: MUSALA_AT.a + 3 + k, b: MUSALA_AT.b }, this.musala); this.life.shower(m.a * TILE, m.b * TILE, 30); }
    if (beat === "iftar" || beat === "eid") this.sound.play("drum");
    this.show(`four:${beat}`);
  }
  /** A scene of the fourth part was read to its end. */
  private foured(id: FourScene, choice?: string): void {
    const before = this.story, four = fourTurn(before.four, id, choice), places = new Map(this.people.map((p) => [p.id, this.homeOf(p.id)])), { crew } = before;
    if (four === before.four) return;
    if (id === "four:wed" || id === "four:eid") this.party = this.clock + 50;
    // What was decided about the woods is a real rule from now on.
    const law = ({ ban: { hold: 70 }, born: { hold: 45 }, share: { hold: 25, forest: Math.min(100, crew.forest + 10) } } as Record<string, Partial<typeof crew>>)[id === "four:law" ? choice! : ""] ?? {};
    const game = id === "four:rows" ? Math.min(crew.game, 12) : id === "four:law" ? Math.max(crew.game, 48) : crew.game;
    const d: Partial<Record<Meter, number>> = ({ "four:after": { joy: 5 }, "four:edge": { nature: 6 }, "four:wed": { joy: 8 }, "four:iftar": { joy: 5 }, "four:eid": { joy: 10 } } as Record<string, Partial<Record<Meter, number>>>)[id] ?? {};
    this.tell({ ...before, four, crew: { ...crew, ...law, game }, rule: before.rule.on ? calm(change(before.rule, d)) : before.rule });
    if (["four:after", "four:edge", "four:dish", "four:hilal"].includes(id)) this.sound.play("catch");
    if (id === "four:eid") { const s = this.story; /** Sayo came home for the feast, and stays. */ this.tell({ ...s, coins: s.coins + 200, ash: { ...s.ash, back: true } }); this.sound.play("coin"); this.toast(t("Everyone put a coin into your pocket, like for a child: 200")); }
    for (const p of this.people) { const old = places.get(p.id)!, now = this.homeOf(p.id); if (old.a !== now.a || old.b !== now.b) this.bringHome(p.id); }
  }
  /** Fish and rice for a big pot. Rice is only cut in autumn, so more fish will do instead. */
  private fillPot(want: { fish: number; rice: number }): boolean {
    const s = this.story, fish = { ...s.fish }, have = FISH_IDS.reduce((n, f) => n + fish[f], 0), rice = Math.min(s.rice, want.rice), need = want.fish + want.rice - rice;
    if (have < need) { this.toast(t(rice < want.rice ? "For the pot: {f}/{F} fish, {r}/{R} rice. Where rice is short, fish will do" : "For the pot: {f}/{F} fish, {r}/{R} rice", { f: Math.min(have, need), F: need, r: rice, R: want.rice })); this.sound.play("blocked"); return false; }
    for (let k = 0; k < need; k++) fish[FISH_IDS.filter((f) => fish[f]).sort((p, q) => FISH[p].value - FISH[q].value)[0]]--;
    this.tell({ ...s, fish, rice: s.rice - rice });
    return true;
  }
  /** Food for the long table: out of the store first, then rice and fish from the bag. */
  private layTable(): boolean {
    const s = this.story, fish = { ...s.fish }, store = Math.min(TABLE, Math.floor(s.crew.food)), rice = Math.min(TABLE - store, s.rice), left = TABLE - store - rice, have = FISH_IDS.reduce((n, f) => n + fish[f], 0);
    if (have < left) { this.toast(t("For the table: {n}/{all} food. The store, rice and fish all count", { n: TABLE - left + have, all: TABLE })); this.sound.play("blocked"); return false; }
    for (let k = 0; k < left; k++) fish[FISH_IDS.filter((f) => fish[f]).sort((p, q) => FISH[p].value - FISH[q].value)[0]]--;
    this.tell({ ...s, fish, rice: s.rice - rice, crew: { ...s.crew, food: s.crew.food - store } });
    return true;
  }

  private give(what: "food" | "purse" | "store"): void {
    const s = this.story, more = (d: Partial<Record<Meter, number>>) => this.tell({ ...this.story, rule: calm(change(this.story.rule, d)) });
    if (what === "store") {
      if (s.crew.food < 10) { this.sound.play("blocked"); this.toast(t("Not enough food in the store")); return; }
      this.tell({ ...s, crew: { ...s.crew, food: s.crew.food - 10 } });
      more({ food: 8 });
      this.sound.play("place");
      this.toast(t("Carried over. The jars are fuller"));
      return;
    }
    const short = what === "food" ? s.rice < 10 : s.coins < 50;
    if (short) { this.sound.play("blocked"); this.toast(t("Not enough in your bag")); return; }
    this.tell(what === "food" ? { ...s, rice: s.rice - 10 } : { ...s, coins: s.coins - 50 });
    more(what === "food" ? { food: 5, joy: 1 } : { purse: 6 });
    this.sound.play("coin");
    this.toast(t(what === "food" ? "Thank you. The granary is a little fuller" : "Thank you. The treasury is a little fuller"));
  }
  private newStory(): void {
    const { story } = this;
    // Coins, bag and bought things stay; favours and the tale begin again.
    this.tell({ ...freshStory(), coins: story.coins, rice: story.rice, fish: story.fish, seen: story.seen, owned: story.owned, boat: story.boat, pier: story.pier, crew: story.crew, from: story.from, trade: story.trade, level: story.level });
    this.tendInn();
    this.standLantern();
    this.show("letter");
  }

  // --- rice -------------------------------------------------------------------------------------------

  /** Ripe paddy tiles around the villager, nearest first. */
  private ripe(): number[] {
    if (this.store.getState().season !== "autumn") return [];
    const { a, b } = this.walker, n = this.world.size, i = Math.floor(a / TILE), j = Math.floor(b / TILE), out: [number, number][] = [];
    if (this.terrain.mat(a, b) !== Mat.Paddy) return [];
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const k = (j + q) * n + i + p, d = Math.hypot((i + p + 0.5) * TILE - a, (j + q + 0.5) * TILE - b);
      if (this.world.mat[k] === Mat.Paddy && !this.world.fresh[k] && d < 20) out.push([d, k]);
    }
    return out.sort((x, y) => x[0] - y[0]).slice(0, 3).map(([, k]) => k);
  }
  private harvest(): void {
    const tiles = this.ripe(), { a, b } = this.walker;
    if (!tiles.length) return;
    for (const k of tiles) {
      const before = tileOf(this.world, k);
      this.write({ kind: "tile", k, before, after: { ...before, fresh: 1 } }, "after");
    }
    this.life.dust(a - b, (a + b) / 2, 9);
    this.sound.play("cut");
    this.tell({ ...this.story, rice: this.story.rice + tiles.length, tale: { ...this.story.tale, reaped: this.story.tale.reaped + tiles.length } });
    this.toast(t("Rice +{n} ({all})", { n: tiles.length, all: this.story.rice }));
    this.changed();
  }
  /** The next crop: when autumn ends, or a new day begins. */
  private regrow(): void {
    let any = false;
    for (let k = 0; k < this.world.mat.length; k++) if (this.world.mat[k] === Mat.Paddy && this.world.fresh[k]) {
      const before = tileOf(this.world, k);
      this.write({ kind: "tile", k, before, after: { ...before, fresh: 0 } }, "after");
      any = true;
    }
    if (any) this.changed();
  }

  // --- hired hands and public works -------------------------------------------------------------------

  private site(): Site {
    const up: WorkId[] = [];
    let open: WorkId | null = null;
    for (const p of this.world.props.values()) if (isWork(p.item)) { if (isDone(this.story.crew, p.item)) up.push(p.item); else open ??= p.item; }
    // Little grows in the year of the ash.
    const rooms = this.houses().reduce((n, h) => n + h.of, 0);
    return { up, open, rooms, level: this.story.level, free: free(), season: gloom(this.story.ash) ? "winter" : this.store.getState().season, hard: bitter(this.story, this.store.getState().season), luck: Object.fromEntries(JOB_IDS.map((j) => [j, (luck(this.story, this.store.getState().season)[j] ?? 1) * (perks(this.story)[j] ?? 1)])), flow: living(this.story) ? flow(this.story, this.store.getState().season, this.sky().parched) : 1 };
  }
  private sky(): Sky { return { rain: this.climate.rain > 0.3, parched: drought(this.story) || barren(this.story, this.store.getState().season) }; }
  /** Houses for hands on the first island, oldest first, and how many live in each. */
  private houses(): { prop: Prop; of: number; n: number }[] {
    let left = headcount(this.story.crew);
    // An account without limits can have more hands than beds. Then every house takes in its share.
    const all = [...this.world.props.values()].filter((p) => ROOMS[p.item] && p.a < 118 && p.b < 118 && (p.id === FIRST_HOUSE || !this.seed.props.has(p.id)) && (!isWork(p.item) || isDone(this.story.crew, p.item)))
      .sort((p, q) => p.id - q.id).map((prop) => ({ prop, of: ROOMS[prop.item]!, n: 0 }));
    const beds = all.reduce((n, h) => n + h.of, 0), full = Math.floor(left / beds);
    left %= beds;
    for (const h of all) { const n = Math.min(left, h.of); left -= n; h.n = full * h.of + n; }
    return all;
  }
  /** The house of the hand with this number. With more hands than beds the houses fill a second time, and so on. */
  private homeOfHand(k: number): Prop | undefined { const all = this.houses(); k %= all.reduce((n, h) => n + h.of, 0); return all.find((h) => (k -= h.of) < 0)?.prop; }
  private hire(job: JobId, n: 1 | -1): void {
    const { story } = this, { crew } = story;
    if (n < 0 ? !crew.hands[job] || (job === "sailor" && crew.hands.sailor <= story.trade.trips.length) : !mayHire(job, crew, story.coins, this.site())) { this.sound.play("blocked"); return; }
    this.tell({ ...story, coins: story.coins - (n > 0 ? FEE : 0), crew: { ...crew, at: Date.now(), hands: { ...crew.hands, [job]: crew.hands[job] + n }, tools: { ...crew.tools, [job]: Math.max(crew.tools[job], free() ? crew.hands[job] + n : 0) } } });
    this.sound.play(n > 0 ? "coin" : "pick");
  }
  /** Take wood and stone from the store, or say what is missing. */
  private spend(wood: number, stone: number): boolean {
    const { crew } = this.story, lack = ([["wood", wood - Math.floor(crew.wood)], ["stone", stone - Math.floor(crew.stone)]] as const).filter(([, n]) => n > 0);
    if (lack.length) { this.sound.play("blocked"); this.toast(t("Still needed: {list}. Gather it by hand, hire someone for it, or buy it under Store", { list: lack.map(([what, n]) => `${n} ${t(what === "wood" ? "Wood" : "Stone").toLowerCase()}`).join(", ") })); return false; }
    if (wood || stone) this.tell({ ...this.story, crew: { ...crew, wood: crew.wood - wood, stone: crew.stone - stone } });
    return true;
  }
  private make(job: JobId): void {
    const { name, wood, stone } = TOOLS[job];
    if (JOBS_AT[job] > this.story.level && !free() && this.story.crew.tools[job] >= this.story.crew.hands[job]) { this.sound.play("blocked"); return; }
    if (!this.spend(wood, stone)) return;
    const { story } = this, { crew } = story;
    this.tell({ ...story, crew: { ...crew, tools: { ...crew.tools, [job]: crew.tools[job] + 1 } } });
    this.sound.play("cut");
    this.toast(t("A new tool on the rack: {name}", { name: t(name) }));
  }
  private forge(kit: KitId): void {
    const { name, wood, stone } = KIT[kit], has = this.story.crew.kit[kit];
    if (has === 2) return;
    if (has && this.story.coins < IRON) { this.sound.play("blocked"); this.toast(t("{name}: {n} more coins needed", { name: t(name), n: IRON - this.story.coins })); return; }
    if (!this.spend(wood, has ? 0 : stone)) return;
    const { story } = this, { crew } = story;
    this.tell({ ...story, coins: story.coins - (has ? IRON : 0), crew: { ...crew, kit: { ...crew.kit, [kit]: has + 1 } } });
    this.sound.play("catch");
    this.toast(t(has ? "{name}: now with an iron head. Half the blows" : kit === "axe" ? "Your own axe. Stand by a cedar or a pine" : "Your own pickaxe. Stand by a rock", { name: t(name) }));
  }

  // --- felling and breaking ---------------------------------------------------------------------------

  /** The nearest tree or rock that can be worked, with something left on it. */
  private quarry(): Placed | null {
    const w = this.walker;
    let best: Placed | null = null, near = 24;
    for (const p of this.seen) if ((isTimber(p.prop.item) || p.prop.item === "rocks") && !p.as) { const d = Math.hypot(p.prop.a * TILE - w.a, p.prop.b * TILE - w.b); if (d < near) { near = d; best = p; } }
    return best;
  }
  /** Into the store, as far as there is room. */
  private bring(what: "wood" | "stone", n: number): boolean {
    const { story } = this, { crew } = story, cap = room(this.site()), has = crew[what];
    if (has >= cap) { this.sound.play("blocked"); this.toast(brimText(crew, this.site(), [what])); return false; }
    this.tell({ ...story, crew: { ...crew, [what]: Math.min(cap, has + n) } });
    this.toast(t(what === "wood" ? "+{n} wood. {all} in the store" : "+{n} stone. {all} in the store", { n: Math.floor(Math.min(cap, has + n)) - Math.floor(has), all: Math.floor(Math.min(cap, has + n)) }));
    return true;
  }
  /** Twigs and pebbles: by hand, once a day from each tree and rock. */
  private gather(p: Placed): void {
    if (!this.bring(isTimber(p.prop.item) ? "wood" : "stone", 1)) return;
    this.gathered.add(p.prop.id);
    this.life.dust(p.x, p.y, 5);
    this.sound.play("pick");
  }
  private startCut(p: Placed): void {
    const { crew } = this.story, tree = isTimber(p.prop.item), w = this.walker;
    if (tree && crew.forest < 10) { this.sound.play("blocked"); this.toast(t("The forest is bare. Plant trees before you cut more")); return; }
    if (crew[tree ? "wood" : "stone"] >= room(this.site())) { this.sound.play("blocked"); this.toast(brimText(crew, this.site(), [tree ? "wood" : "stone"])); return; }
    w.way = [];
    w.dir = (Math.round((Math.atan2(p.prop.b * TILE - w.b, p.prop.a * TILE - w.a) / (Math.PI * 2)) * 8) + 8) % 8;
    this.cutting = { id: p.prop.id, left: BLOWS[crew.kit[tree ? "axe" : "pick"]], wait: 0.25, a: w.a, b: w.b };
    this.showPrompts([]);
  }
  /** Blow after blow, until it falls or the villager walks away. */
  private stepCut(dt: number): void {
    const c = this.cutting, w = this.walker, p = c && this.placed.get(c.id);
    if (!c) return;
    if (!p || p.as || this.store.getState().scene || Math.hypot(w.a - c.a, w.b - c.b) > 2) { this.cutting = null; return; }
    c.wait -= dt;
    w.frame = c.wait > 0.22 ? 3 : 1;
    if (c.wait > 0) return;
    c.wait = 0.45; c.left--;
    this.sound.play("cut");
    this.life.dust(p.x, p.y, 5);
    p.hop = 0;
    if (c.left > 0) return;
    this.cutting = null;
    const tree = isTimber(p.prop.item), { story } = this, { crew } = story;
    this.tell({ ...story, crew: { ...crew, forest: crew.forest - (tree ? 1 : 0), cut: { ...crew.cut, [c.id]: crew.day } } });
    this.bring(tree ? "wood" : "stone", YIELD);
    this.showCuts();
    this.sound.play("place");
  }
  /** Redraw what was cut, or has grown back. */
  private showCuts(): void {
    for (const p of [...this.placed.values()]) if (p.as !== this.guise(p.prop)) { this.removeProp(p.prop.id); this.addProp(p.prop); if (this.inView(p.prop.a * TILE, p.prop.b * TILE, 0)) this.life.dust(p.x, p.y, 10); }
  }
  /** What the hands did today, seen on the island: felled trees and broken rocks near the village, and stumps that were planted again. */
  private leaveMarks(before: Crew, now: Crew): Crew {
    const cut = { ...now.cut }, did = (j: JobId) => now.skill[j] - before.skill[j], hub = { a: 53, b: 82 };
    const mark = (n: number, tree: boolean, job: JobId) => {
      const all = [...this.world.props.values()].filter((p) => (tree ? isTimber(p.item) : p.item === "rocks") && Math.hypot(p.a - hub.a, p.b - hub.b) < 46), whole = all.filter((p) => !guiseOf({ cut, day: now.day }, p.id, p.item));
      const at = this.hands.filter((h) => h.job === job).map((h) => h.w), far = (p: Prop) => Math.min(Math.hypot(p.a - hub.a, p.b - hub.b) + 40, ...at.map((w) => Math.hypot(p.a - w.a / TILE, p.b - w.b / TILE)));
      // Two in three always stand, however many hands there are.
      whole.sort((p, q) => far(p) - far(q)).slice(0, Math.max(0, Math.min(n, whole.length - Math.ceil((all.length * 2) / 3)))).forEach((p) => { cut[p.id] = now.day; });
    };
    mark(did("woodcutter"), true, "woodcutter");
    mark(Math.ceil(did("mason") / 2), false, "mason");
    let plant = did("planter");
    for (const id of Object.keys(cut).map(Number)) if (plant > 0 && now.day - cut[id] < SPROUT && isTimber(this.world.props.get(id)?.item ?? "")) { cut[id] = now.day - SPROUT; plant--; }
    return { ...now, cut };
  }
  private stock(): void {
    const { story } = this, { crew } = story, n = Math.min(5, story.rice, Math.floor(room(this.site()) - crew.food));
    if (n < 1) { this.sound.play("blocked"); return; }
    this.tell({ ...story, rice: story.rice - n, crew: { ...crew, food: crew.food + n } });
    this.sound.play("place");
  }
  private trade(what: "food" | "wood" | "stone"): void {
    const { story } = this, { crew } = story;
    if (crew[what] < 10) { this.sound.play("blocked"); return; }
    this.tell({ ...story, coins: story.coins + priceOf(what, this.site()), crew: { ...crew, [what]: crew[what] - 10 } });
    this.sound.play("coin");
  }
  private fetch(what: Shared): void {
    const { story } = this, { crew } = story, short = BUY[what] - story.coins;
    if (short > 0 || crew[what] + 10 > room(this.site())) { this.sound.play("blocked"); this.toast(short > 0 ? t("{name}: {n} more coins needed", { name: t({ wood: "Wood", stone: "Stone", food: "Food" }[what]), n: short }) : brimText(crew, this.site(), [what])); return; }
    this.tell({ ...story, coins: story.coins - BUY[what], crew: { ...crew, [what]: crew[what] + 10 } }, 2);
    this.sound.play("coin");
  }
  /** Basiru: today we build yours, tomorrow someone else's. Whoever calls the neighbours feeds them. */
  private feast(): void {
    const { crew } = this.story;
    if (crew.helped || crew.food < FEAST) { this.sound.play("blocked"); return; }
    const steps = this.buildOn(FEAST_STEPS);
    if (!steps) return;
    const now = this.story;
    this.tell({ ...now, crew: { ...now.crew, food: now.crew.food - FEAST, helped: true } });
    this.toast(t("The neighbours came: {n} steps in one afternoon", { n: steps }));
  }
  /** Build with what is in the store. */
  private buildOn(n: number): number {
    const { story } = this, { open } = this.site(), r = build(story.crew, open, n);
    if (!r.steps) { this.sound.play("blocked"); this.toast(t(open ? "Not enough wood or stone in the store" : "Choose a place for a public work first")); return 0; }
    this.tell({ ...story, crew: r.crew });
    this.sound.play("cut");
    this.showWorks();
    return r.steps;
  }
  /** Redraw public works that have reached another stage. */
  private showWorks(quiet = false): void {
    for (const p of [...this.placed.values()]) {
      const { item } = p.prop;
      if (!isWork(item)) continue;
      const d = def(item), stage = stageOf(this.story.crew, item);
      if (p.design === stage) continue;
      this.removeProp(p.prop.id);
      this.addProp(p.prop);
      if (quiet) continue;
      const { x, y } = this.pixelOf(p.prop.a * TILE, p.prop.b * TILE);
      this.life.dust(x, y, 34);
      if (stage < 2) continue;
      this.life.shower(p.prop.a * TILE, p.prop.b * TILE, 20);
      this.sound.play("drum");
      this.better({ joy: 5 });
      this.toast(`${t("{name} is finished!", { name: t(d.name) })} ${t(WORKS[item].gain)}`);
    }
  }
  /** The hamlet becomes a village once it has earned it, and there is a quiet moment to say so. */
  private grow(): void {
    const { story } = this, { crew } = story;
    if (crew.rank === 2 || ashOn(story) || !this.idle || this.store.getState().dakon || !mayGrow(goals(story, this.site()))) return;
    const rank = (crew.rank + 1) as 1 | 2, w = this.walker;
    this.tell({ ...story, crew: { ...crew, rank } });
    this.better({ joy: 8 });
    this.life.shower(w.a, w.b, w.h);
    this.show(`rank:${rank}`);
    this.sound.play("drum");
  }
  /** The island has reached a level: say what opens. */
  private stepLevel(): void {
    const { story } = this, now = levelFor(total(story));
    if (now <= story.level || !this.idle || this.store.getState().notice) return;
    const level = story.level + 1, w = this.walker, opens = [...JOB_IDS.filter((j) => JOBS_AT[j] === level).map((j) => t(JOBS[j].name)), ...ITEMS.filter((i) => ITEMS_AT[i] === level).map((i) => t(def(i).name))];
    this.tell({ ...story, level });
    this.life.shower(w.a, w.b, w.h);
    this.sound.play("drum");
    const notice = t("Level {n}! Now open: {list}.", { n: level, list: opens.join(", ") });
    this.notify(notice);
  }
  /** News that goes away by itself. */
  private notify(notice: string): void {
    this.store.setState({ notice });
    window.setTimeout(() => { if (this.store.getState().notice === notice) this.store.setState({ notice: null }); }, 9000);
  }
  private endDay(): void {
    const { story } = this, { s: next, notes, news } = day(story, this.site(), this.sky()), r = { crew: next.crew, notes };
    this.tell({ ...next, crew: { ...this.leaveMarks(story.crew, r.crew), at: Date.now() } }, 0);
    this.gathered.clear();
    this.showWorks();
    this.showCuts();
    const better = JOB_IDS.find((j) => skillOf(r.crew.skill[j]) > skillOf(story.crew.skill[j]));
    if (better) { this.sound.play("catch"); this.toast(t("{job}: skill {n}. They get more done now", { job: t(JOBS[better].name), n: skillOf(r.crew.skill[better]) })); }
    // Say what is wrong once, not every day.
    const say: Partial<Record<Note, string>> = { tools: "Some hands have no tool and rest. Make one under Crew", unpaid: "Not enough coins for wages. Some hands rest", hungry: "The food has run out. Some hands rest", bare: "The forest is bare. Plant trees before you cut more", scarce: "Few animals are left. The hunters rest until there are more", full: "Full" };
    const trouble = r.notes.filter((n) => say[n]), key = trouble.join();
    if (key !== this.notes && trouble.length && !r.notes.includes("done")) this.toast(trouble[0] === "full" ? brimText(r.crew, this.site()) : t(say[trouble[0]]!));
    this.notes = key;
    const hard = news.includes("left") ? "Somebody has moved away until it is warm" : news.includes("ill") ? (news.includes("hungry") ? (news.includes("cold") ? "Hunger and cold: more people are ill" : "Not enough to eat: more people are ill") : "Not enough wood for the stoves: more people are ill") : news.includes("hungry") ? "The store is empty. People go to bed hungry" : news.includes("cold") ? "There is no wood left for the stoves" : null;
    if (news.includes("flood")) { this.sound.play("drum"); this.notify(t("The weir ran over: a tenth of the store is gone. Let some of the water run when it is nearly full.")); }
    if (hard && (hard !== this.hard || this.site().hard)) { this.sound.play("blocked"); this.toast(t(hard)); } else if (news.includes("over")) this.toast(t("The worst of the cold is over"));
    this.hard = hard;
    if (living(this.story)) {
      const { b: bonds, news: word } = dawn(this.story, Date.now()), w = bonds.want ?? this.story.bonds.want;
      if (bonds !== this.story.bonds) this.tell({ ...this.story, bonds });
      if (word && w) this.notify(word === "asks" ? t(ASKS[w.to], { n: w.n, what: t(GOODS_NAMES[w.good]).toLowerCase(), days: TERM }) : t("{isle} waited for {what} in vain.", { isle: t(PLACES[w.to].name), what: t(GOODS_NAMES[w.good]).toLowerCase() }));
    }
    // What no longer fits goes to the families, so a full store and an island short of food do not stay side by side.
    const { rule } = this.story;
    if (rule.on && rule.food < 60 && r.crew.food >= room(this.site()) - 0.5) this.tell({ ...this.story, rule: calm(change(rule, { food: 1 })) }, 0);
  }
  /** The days that passed while the page was closed, up to a limit. */
  private catchUp(): void {
    const { crew, coins } = this.story, days = crew.at ? Math.min(AWAY, Math.floor((Date.now() - crew.at) / 1000 / DAY)) : 0;
    if (days < 1) return;
    // Straight from the rules: nothing is drawn yet.
    let now = crew, purse = coins;
    for (let i = 0; i < days; i++) { const r = workday(now, purse, this.site()); now = this.leaveMarks(now, r.crew); purse = r.coins; }
    this.tell({ ...this.story, coins: purse, crew: { ...now, at: Date.now() } }, 0);
    const gain = [now.food - crew.food, now.wood - crew.wood, now.stone - crew.stone, purse - coins].some((v) => Math.round(v));
    if (headcount(crew) && gain) this.notify(t("While you were away: food {f}, wood {w}, stone {s}, coins {c}.", Object.fromEntries([["f", now.food - crew.food], ["w", now.wood - crew.wood], ["s", now.stone - crew.stone], ["c", purse - coins]].map(([k, v]) => [k as string, `${(v as number) >= 0 ? "+" : ""}${Math.round(v as number)}`]))));
  }
  /** Places to work for a job, those near the village first. */
  private workplaces(job: JobId): Spot[] {
    const hub = { a: 53, b: 82 }, near = (s: Spot) => Math.hypot(s.a - hub.a, s.b - hub.b), n = this.world.size, out: Spot[] = [];
    // Between the shed, the crane and the pier.
    if (job === "sailor") return [[-1.2, 2], [1.2, 2], [2.9, 1.6], [PORT_PIER.a - PORT_AT.a, 3], [PORT_PIER.a - PORT_AT.a - 0.4, 5.4], [PORT_PIER.a - PORT_AT.a + 0.4, 7]].map(([a, b]) => ({ a: PORT_AT.a + a, b: PORT_AT.b + b }));
    if (job === "builder") { const { open } = this.site(); for (const p of this.world.props.values()) if (p.item === open) { const f = footprintOf(p.item, p.facing); for (const [x, y] of [[f.a1 + 9, 0], [0, f.b1 + 9], [f.a1 + 9, f.b1 * 0.6], [f.a0 * 0.5, f.b1 + 9], [f.a0 - 9, 0], [0, f.b0 - 9]]) if (this.terrain.mat(p.a * TILE + x, p.b * TILE + y) !== Mat.Water) out.push({ a: p.a + x / TILE, b: p.b + y / TILE }); } return out; }
    if (job === "woodcutter" || job === "mason" || job === "planter") { for (const p of this.world.props.values()) if ((job === "mason" ? p.item === "rocks" : isTimber(p.item)) && near(p) < 46 && !this.guise(p) === (job !== "planter")) out.push({ a: p.a + (job === "planter" ? 1.6 : 0.8), b: p.b + 0.7 }); }
    else for (let j = 40; j < 118; j++) for (let i = 8; i < 122; i++) {
      const m = this.world.mat[j * n + i];
      if (job === "farmer" ? m === Mat.Paddy : m === Mat.Sand && [1, -1, n, -n].some((d) => !this.world.mat[j * n + i + d] && !this.world.fresh[j * n + i + d])) out.push({ a: i + 0.5, b: j + 0.5 });
    }
    return out.sort((p, q) => near(p) - near(q)).slice(0, 26);
  }
  /** The nearest place of each kind on the first island. */
  private findPlaces(): void {
    const near = (p: Prop) => Math.hypot(p.a - HUB.a, p.b - HUB.b), props = [...this.world.props.values()].filter((p) => p.a < 100 && p.b < 118 && near(p) < 60 && (!isWork(p.item) || isDone(this.story.crew, p.item)));
    this.places = {};
    this.near.clear();
    for (const first of this.anchors) this.stands.set(first.id, this.world.props.get(first.id) ?? [...this.world.props.values()].filter((p) => p.item === first.item && !this.seed.props.has(p.id) && Math.hypot(p.a - first.a, p.b - first.b) < 40).sort((p, q) => Math.hypot(p.a - first.a, p.b - first.b) - Math.hypot(q.a - first.a, q.b - first.b))[0] ?? null);
    const s = this.stands.get(0), by = s ? `${s.a},${s.b},${s.facing}` : this.lanternBy;
    if (by !== this.lanternBy && this.placed.has(HEART)) { this.removeProp(HEART); this.standLantern(); }
    this.lanternBy = by;
    for (const [d, items] of Object.entries(PLACE) as [Duty, readonly ItemId[]][]) for (const item of items) { const best = (item === "musala" && this.stands.get(this.musala.id)) || props.filter((p) => p.item === item).sort((p, q) => near(p) - near(q))[0]; if (best) { this.places[d] = best; break; } }
  }
  /** Where number `k` stands for this, in ground units, or null if there is no such place. */
  /** `home`: this building instead of the usual one. */
  private standFor(d: Duty, k: number, home?: Prop): Spot | null {
    // While they fast, one table stands outside the musala for everybody.
    const p = d === "eat" && fasting(this.story.four) ? this.places.pray : home ?? this.places[d === "rest" ? "home" : d];
    if (!p) return null;
    const f = footprintOf(p.item, p.facing), turned = p.facing % 2, wide = turned ? [f.b0, f.b1] : [f.a0, f.a1], out = (turned ? f.a1 : f.b1) + 7;
    if (d === "home") return { a: p.a * TILE + (turned ? out : 4), b: p.b * TILE + (turned ? -4 : out) };
    // Children run about; everybody else keeps to rows in front.
    if (d === "play" || d === "recess") { const t = Math.random() * 6.28, r = (f.a1 - f.a0) / 2 + 4 + Math.random() * 16; return { a: p.a * TILE + Math.cos(t) * r, b: p.b * TILE + Math.sin(t) * r }; }
    const along = wide[0] + 6 + ((wide[1] - wide[0] - 12) * ((k * 2) % 5)) / 4, away = out + Math.floor(k / 5) * 10;
    return { a: p.a * TILE + (turned ? away : along), b: p.b * TILE + (turned ? along : away) };
  }
  private inView(a: number, b: number, m: number): boolean { const x = a - b, y = (a + b) / 2, v = this.viewRect; return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m + 20; }
  /** Send somebody somewhere, to be there within so many seconds if they can. If nobody can see them set out or arrive, they are simply there. */
  private thought = 0;
  private send(w: Walker, to: Spot, reach: number, pace: number, within = Infinity): void {
    if (this.inView(w.a, w.b, 40) || this.inView(to.a, to.b, 40)) {
      const t = performance.now();
      w.goTo(to.a, to.b, reach, true);
      this.thought += performance.now() - t;
      // Noon lasts twenty seconds: whoever has far to go hurries, or the meal is over before they get there.
      let long = 0, at: Spot = w;
      for (const q of w.way) { long += Math.hypot(q.a - at.a, q.b - at.b); at = q; }
      w.pace = Math.max(pace, Math.min(HURRY, long / within));
      return;
    }
    this.appear(w, to);
  }
  private appear(w: Walker, to: Spot): void { Object.assign(w, { a: to.a, b: to.b, way: [] }); w.settle(); }
  private makeFolk(k: number, at: Spot): Folk { return { k, w: new Walker(this.ground, at.a * TILE, at.b * TILE), body: this.makeBody(), mark: this.objects.addChild(new PixiSprite({ visible: false })), duty: "post", at: null, busy: 0, lost: 0, rest: Math.random() * 3, tired: Math.random() * 3 }; }
  private dropFolk(f: Folk): void { f.body.sprite.destroy(); f.body.shade.destroy(); f.mark.destroy(); }
  /** A little sign over the head, for a moment every few seconds. */
  private sign(mark: PixiSprite, w: Walker, what: Doing | null, k: number): void {
    mark.visible = !!what && (this.clock + k * 1.7) % 7 < 2.4;
    if (!mark.visible) return;
    const e = this.atlas.get(`mark:${what}`, () => markSprite(what!), { tint: 4 });
    mark.texture = e.texture;
    mark.position.set(Math.round(w.a - w.b) - e.ax, Math.round((w.a + w.b) / 2 - w.h) - 28 - e.ay);
    mark.zIndex = 9e5;
  }
  /** Hired hands and children keep the hours of the day: work, noon, work again, the park, the musala, bed. */
  private moveHands(dt: number): void {
    const { crew } = this.story, { hour, passing, scene: now } = this.store.getState(), dark = gloom(this.story.ash) === 1, fast = fasting(this.story.four);
    if (!now && (this.shift += dt * shiftRate(hour, passing)) >= DAY) { this.shift = 0; this.endDay(); }
    for (const job of JOB_IDS) {
      const mine = this.hands.filter((h) => h.job === job), seen = Math.min(crew.hands[job], SEEN);
      for (let k = mine.length; k < seen; k++) this.hands.push({ ...this.makeFolk(this.hands.length, HUB), job });
      for (const h of mine.slice(seen)) { this.dropFolk(h); this.hands.splice(this.hands.indexOf(h), 1); }
    }
    // Samsu's family stayed after the ash year.
    while (this.kids.length < KIDS + (fourMay(this.story) ? 1 : 0)) this.kids.push(this.makeFolk(this.kids.length, HUB));
    if ((this.look1 -= dt) <= 0) { this.look1 = 1; const site = this.site(); this.resting = new Set(JOB_IDS.filter((j) => idle(j, crew, site))); this.stepLevel(); }
    const seen: Partial<Record<JobId, number>> = {};
    let away = this.story.trade.trips.length;
    for (const h of this.hands) {
      // At sea. Back home they step onto the pier.
      if (h.job === "sailor" && away-- > 0) { Object.assign(h.w, { a: PORT_PIER.a * TILE, b: PORT_PIER.b * TILE, h: PIER.deck, way: [] }); h.duty = "post"; h.body.sprite.visible = h.body.shade.visible = h.mark.visible = false; continue; }
      const due = duty("hand", hour, h.k, fast), nth = (seen[h.job] = (seen[h.job] ?? 0) + 1);
      // Nothing to do, or no tool to do it with: they rest where they live, and one can see it.
      this.moveFolk(h, dt, due === "work" && (this.resting.has(h.job) || nth > crew.tools[h.job]) ? "rest" : due, h.job);
    }
    // Under ash the children stay in.
    for (const c of this.kids) this.moveFolk(c, dt, dark ? "home" : duty("kid", hour, c.k, fast), null);
  }
  private moveFolk(f: Folk, dt: number, due: Duty, job: JobId | null): void {
    const { w } = f, tired = due === "work" && f.tired > 4 && !!this.places.play, free = tired || due === "play" || due === "recess" || due === "shop" || due === "rest";
    // In the rain whoever is not at work looks for a roof. What there is no place for, they do at home.
    const d: Duty = free && this.wet ? "shelter" : tired ? "play" : due === "work" || due === "rest" || this.places[due] ? due : "home";
    if (f.duty !== d) { f.duty = d; f.at = null; f.busy = 0; f.lost = 0; f.rest = Math.random() * 2.5; }
    const inside = (d === "home" || (d === "learn" && this.places.learn?.item === "school")) && !!f.at && !w.way.length && f.rest > 100, seen = !inside && this.inView(w.a, w.b, 40);
    f.body.sprite.visible = seen;
    if (!seen) { f.body.shade.visible = false; f.mark.visible = false; }
    if ((f.rest -= dt) <= 0 && this.thought < THINK) {
      let at = d === "work" ? null : d === "shelter" ? this.eaves(w) : this.standFor(d, d === "rest" ? f.k % 15 : f.k, (d === "home" || d === "rest") && job ? this.homeOfHand(this.hands.findIndex((h) => h === f)) : undefined);
      f.rest = 9999;
      f.busy = 0;
      if (d === "work") {
        const prey = job === "hunter" ? this.herd.prey(w) : null, spots = job === "hunter" ? [] : this.workplaces(job!), s = spots[Math.floor(Math.random() * spots.length)];
        at = prey ?? (s ? { a: s.a * TILE, b: s.b * TILE } : null);
        f.rest = job === "hunter" ? 2.5 : 16 + Math.random() * 12;
        f.tired += job === "hunter" ? 0.12 : 1;
      } else if (tired && d === "play") { f.rest = 14; f.tired = 0; f.duty = "work"; } else if (d === "play" || d === "recess") f.rest = job ? 6 + Math.random() * 8 : 0.8 + Math.random() * 2.4;
      f.at = at;
      if (at) this.send(w, at, job && d === "work" ? 6000 : 16000, job ? 34 : d === "play" || d === "recess" ? 62 : 40, d === "work" || d === "home" || d === "rest" ? undefined : SOON);
      // Squeezed into a gap that no way leads out of, such as the one behind the musala: they are simply where they were going.
      if (at && !w.way.length && Math.hypot(w.a - at.a, w.b - at.b) > 40 && d !== "work") this.appear(w, at);
    }
    if (w.way.length) {
      w.update(dt, null);
      // Somebody or something was in the way, and they stopped halfway: they try again, and then find a free spot.
      if (!w.way.length && f.at && f.rest > 100 && Math.hypot(w.a - f.at.a, w.b - f.at.b) > 40) { if (f.lost++) w.settle(); if (f.lost < 4) f.rest = 1; else this.appear(w, f.at); }
    }
    if (!seen) return;
    if (!w.way.length && f.at) {
      if (d === "work" && job) this.labour(f, job, dt); else w.frame = 0;
      // Look at the table, the stall or the door, not away from it.
      const p = this.places[d];
      if (p && d !== "work") w.dir = (Math.round((Math.atan2(p.b * TILE - w.b, p.a * TILE - w.a) / (Math.PI * 2)) * 8) + 8) % 8;
    }
    this.drawPerson(w, f.body, job === "hunter" ? HUNTER : job === "sailor" ? SAILOR : job ? 16 + CREW_LOOKS.indexOf(job) : f.k < KIDS ? KID + f.k : SAMSU);
    this.sign(f.mark, w, w.way.length ? null : d === "eat" ? "eat" : d === "shop" ? "shop" : d === "rest" ? "sleep" : null, f.k);
  }
  /** The movements of a job, once somebody has reached the place. */
  private labour(f: Folk, job: JobId, dt: number): void {
    const { w } = f, x = w.a - w.b, y = (w.a + w.b) / 2 - w.h, before = Math.floor(f.busy / 0.55);
    f.busy += dt;
    if (job === "hunter") { w.frame = 0; return; }
    w.frame = job === "fisher" ? 0 : Math.floor(f.busy / 0.28) % 2 ? 1 : 3;
    if (Math.floor(f.busy / 0.55) === before || before % 3) return;
    if (job === "fisher") this.life.splash(x + (this.terrain.mat(w.a + 20, w.b) === Mat.Water ? 18 : -18), y + 9); else this.life.dust(x, y, 4);
    if (job !== "fisher" && job !== "sailor" && Math.hypot(this.walker.a - w.a, this.walker.b - w.b) < 130) this.sound.play("cut");
  }
  /** Buffalo, deer and rabbits. */
  private moveHerd(dt: number): void {
    const { hour, tool } = this.store.getState(), hunters = this.hands.filter((h) => h.job === "hunter" && h.duty === "work").map((h) => h.w), live = tool.kind === "look";
    this.herd.step(dt, { walker: this.walker, hunters, hour, game: this.story.crew.game, calm: gloom(this.story.ash) < 1, last: ["deer", "law", "edge"].includes(this.story.four.at), fawn: past(this.story.four, "law"), seen: (a, b, m) => this.inView(a, b, m), mat: (a, b) => this.terrain.mat(a, b), caught: (w) => this.life.dust(w.a - w.b, (w.a + w.b) / 2 - w.h, 6) });
    this.watchDeer(dt);
    for (const b of this.herd.beasts) {
      const { w } = b, shot = this.before ? this.theatre.shot : null, on = b.here && this.inView(w.a, w.b, 40) && (live || b.kind !== "buffalo") && !(shot?.cast && Math.hypot(w.a / TILE - shot.at[0], w.b / TILE - shot.at[1]) < 7);
      b.sprite.visible = b.shade.visible = on;
      if (!on) continue;
      const x = Math.round(w.a - w.b), y = Math.round((w.a + w.b) / 2 - w.h), frame = b.mood === "graze" && !w.moving ? GRAZE : w.frame;
      const e = this.atlas.get(`${b.kind}:${b.look}:${w.dir}:${frame}`, () => (b.kind === "buffalo" ? buffaloSprite(w.dir, frame, b.look) : beastSprite(b.kind, w.dir, frame, b.look)));
      b.sprite.texture = e.texture; b.sprite.position.set(x - e.ax, y - e.ay); b.sprite.zIndex = w.a + w.b;
      const r = { buffalo: 14, deer: 8, rabbit: 5 }[b.kind], s = this.atlas.get(`shadow:${b.kind}`, () => shadowSprite(beastShades(r)), { shade: true });
      b.shade.texture = s.texture; b.shade.position.set(x - s.ax, y - s.ay);
    }
  }
  /** The last deer lets herself be seen by somebody who stands still. */
  private watchDeer(dt: number): void {
    if (this.story.four.at !== "deer" || !fourMay(this.story) || !this.idle) return;
    const w = this.walker, d = this.herd.lastDeer, far = Math.hypot(d.a - w.a, d.b - w.b), was = this.watched;
    this.watched = far < 150 && !w.moving ? was + dt : 0;
    if (far < 150 && Math.floor(was / 4) === 0 && was === 0 && !w.moving) this.toast(t("There she is. Stand still"));
    if (this.watched > 3.5) { this.watched = 0; this.show("four:deer"); }
  }
  /** Buffalo walk about; while the player builds, each stands where it was put, so that it can be moved. */
  private roams(p: Prop): boolean { return p.item === "buffalo" && this.store.getState().tool.kind === "look"; }

  /** A game of congklak is over. Nothing is at stake; Jiro has a present for whoever beats him. */
  private played(end: "won" | "lost" | "even"): void {
    const s = this.story, n = end === "won" ? PRESENT : 0;
    this.tell({ ...s, rice: s.rice + n, did: { ...s.did, dakon: s.did.dakon + (end === "won" ? 1 : 0) } });
    if (end === "won") this.better({ joy: 2 });
    this.sound.play(end === "won" ? "catch" : "undo");
  }

  // --- the buffalo race -------------------------------------------------------------------------------

  private startRace(): void {
    const { team, walker } = this;
    Object.assign(team, { a: RACE.a0 * TILE, b: RACE.b * TILE, way: 1, race: { v: 34, side: 0, seed: Math.random() * 100, t: 0, wake: 0 } });
    walker.way = [];
    this.follow ??= { x: 0, y: -14 };
    this.showPrompts([{ id: "up" }, { id: "down" }]);
    this.sound.play("drum");
    this.toast(t("Keep the pair in the middle and touch the post!"));
  }
  private nudge(way: number): void { if (this.team.race) { this.team.race.side += way * 17; this.sound.play("step"); } }
  /** One step of the ride. `steer` is the vertical arrow key: minus is up the screen. */
  private ride(dt: number, steer: number): void {
    const { team, walker: w } = this, r = team.race!, half = 25;
    r.t += dt;
    // The pair wavers, leans to one side for the whole race, and pulls harder as it gets faster. Nobody hits the post without steering.
    const pull = (Math.sin(r.t * 1.7 + r.seed) + Math.sin(r.t * 2.9 + r.seed * 2) * 0.7 + (r.seed > 50 ? 0.6 : -0.6)) * r.v * 0.62;
    r.side = (r.side + (pull + steer * 90) * dt) * Math.exp(-dt * 1.5);
    team.b += r.side * dt;
    const off = team.b - RACE.b * TILE;
    if (Math.abs(off) > half) { team.b = RACE.b * TILE + Math.sign(off) * half; r.side *= -0.3; r.v = Math.max(34, r.v * 0.72); }
    r.v = Math.min(74, r.v + dt * 13);
    team.a += r.v * dt;
    if ((r.wake -= dt) <= 0) { r.wake = 0.13; for (const s of [-8, 8]) this.life.dust(team.a - team.b - s, (team.a + team.b + s) / 2, 3); this.sound.play("step"); }
    Object.assign(w, { a: team.a - 17, b: team.b, h: 4, dir: 0, frame: 0, moving: false });
    if (team.a < RACE.a1 * TILE - 8) return;
    // The post stands between the two animals if the ride was straight.
    const miss = Math.abs(team.b - RACE.b * TILE), coins = miss < 6 ? 30 : miss < 13 ? 15 : 0, { story } = this;
    team.race = null;
    w.settle();
    if (coins) { this.tell({ ...story, coins: story.coins + coins, did: { ...story.did, race: story.did.race + 1 } }); this.life.shower(w.a, w.b, 0); }
    this.sound.play(coins ? "catch" : "blocked");
    this.toast(t(coins === 30 ? "Right on the post! 30 coins" : coins ? "You touched the post! 15 coins" : "Missed the post. The buffalo are proud anyway"));
    this.showPrompts([]);
  }
  /** After a race the pair walks back by itself. */
  private drawTeam(dt: number): void {
    const { team } = this, home = RACE.a0 * TILE;
    if (!team.race && team.a > home) { team.way = -1; team.a = Math.max(home, team.a - 46 * dt); team.b += (RACE.b * TILE - team.b) * Math.min(1, dt); if (team.a === home) team.way = 1; }
    const moving = !!team.race || team.a > home, X = team.a - team.b, Y = (team.a + team.b) / 2;
    team.run = moving ? team.run + dt * (team.race ? 5 + team.race.v / 9 : 5) : 0;
    this.oxen.visible = Math.abs(X - this.cam.x) < 2800 && Math.abs(Y - this.cam.y) < 1600;
    if (!this.oxen.visible) return;
    const frame = moving ? 1 + (Math.floor(team.run) % 4) : 0, e = this.atlas.get(`team:${team.way}:${frame}`, () => teamSprite(team.way, frame));
    this.oxen.texture = e.texture;
    this.oxen.position.set(Math.round(X) - e.ax, Math.round(Y) - e.ay);
    this.oxen.zIndex = team.a + team.b;
  }

  // --- fishing ----------------------------------------------------------------------------------------

  private cast(): void {
    if (!this.feedSpot) return;
    const w = this.walker, at = this.feedSpot, sea = !this.terrain.freshAt(at.a, at.b);
    w.way = [];
    w.frame = 0;
    w.dir = (Math.round((Math.atan2(at.b - w.b, at.a - w.a) / (Math.PI * 2)) * 8) + 8) % 8;
    this.fishing = { at, sea, phase: "wait", left: (2.2 + Math.random() * 4) * (this.climate.rain > 0.3 ? 0.6 : 1), nibble: 1 + Math.random() * 1.6 };
    this.sound.play("cast");
    this.life.splash(at.a - at.b, (at.a + at.b) / 2);
    this.showPrompts([{ id: "pull" }]);
  }
  private reel(): void {
    const f = this.fishing;
    if (!f) return;
    this.endFishing();
    if (f.phase === "wait") { this.toast(t(f.left < 1.6 ? "Too early! Wait for the !" : "Reeled in")); return; }
    const id = bite(f.sea, this.store.getState().hour, this.climate.rain > 0.3, Math.random()), first = !this.story.seen.includes(id);
    this.tell({ ...this.story, fish: { ...this.story.fish, [id]: this.story.fish[id] + 1 }, seen: first ? [...this.story.seen, id] : this.story.seen, tale: { ...this.story.tale, caught: this.story.tale.caught + 1 } });
    this.showCatch(id, f.at);
    this.sound.play("catch");
    this.toast(t(first ? "New! {fish} caught" : "{fish} caught", { fish: t(FISH[id].name) }));
  }
  private showCatch(id: FishId, at: Spot): void {
    this.leap?.sprite.destroy();
    const e = this.atlas.get(`fish:${id}`, () => fishSprite(id)), sprite = this.objects.addChild(new PixiSprite({ texture: e.texture, zIndex: 9e5 })), from = { x: at.a - at.b, y: (at.a + at.b) / 2 };
    sprite.pivot.set(e.ax, e.ay);
    sprite.position.set(from.x, from.y);
    this.leap = { sprite, from, t: 0 };
    this.life.splash(from.x, from.y);
  }
  private dry = 0; private angler: Spot | null = null;
  private endFishing(): void {
    // The key that was meant for the fish does not go to the boat, and here they came to fish.
    if (this.fishing) { this.dry = this.clock + 1.1; this.angler = { a: this.walker.a, b: this.walker.b }; }
    this.fishing = null;
    this.life.tackle = null;
    this.floatView.visible = this.alarm.visible = false;
  }
  private stepFishing(dt: number): void {
    const w = this.walker, px = w.a - w.b, py = (w.a + w.b) / 2 - w.h;
    if (this.leap) {
      const l = this.leap;
      l.t += dt * 1.5;
      if (l.t > 1.7) { l.sprite.destroy(); this.leap = null; } else {
        // Up out of the water, over to the villager, then held overhead for a moment.
        const u = Math.min(1, l.t);
        l.sprite.position.set(Math.round(l.from.x + (px - l.from.x) * u), Math.round(l.from.y + (py - 34 - l.from.y) * u - Math.sin(u * Math.PI) * 26));
      }
    }
    const f = this.fishing;
    if (!f) return;
    if (w.moving || this.store.getState().tool.kind !== "look") { this.endFishing(); return; }
    f.left -= dt;
    if (f.phase === "wait" && f.left <= 0) { f.phase = "bite"; f.left = 1.5; this.sound.play("bite"); this.life.splash(f.at.a - f.at.b, (f.at.a + f.at.b) / 2); this.showPrompts([{ id: "bite" }]); }
    else if (f.phase === "bite" && f.left <= 0) { this.endFishing(); this.toast(t("It got away...")); return; }
    f.nibble -= dt;
    const twitch = f.phase === "wait" && f.nibble < 0.18;
    if (f.nibble < 0) f.nibble = 0.9 + Math.random() * 1.6;
    const frame = f.phase === "bite" ? 2 : twitch || (this.frame >> 3) & 1 ? 1 : 0, e = this.atlas.get(`float:${frame}`, () => floatSprite(frame), { tight: false }), x = f.at.a - f.at.b, y = (f.at.a + f.at.b) / 2;
    this.floatView.texture = e.texture;
    this.floatView.visible = true;
    this.floatView.position.set(Math.round(x) - e.ax, Math.round(y) - e.ay);
    if (f.phase === "bite") {
      const m = this.atlas.get("mark:bite", () => markSprite("bite"), { tint: 4 });
      this.alarm.texture = m.texture;
      this.alarm.visible = true;
      this.alarm.position.set(Math.round(px) - m.ax, Math.round(py) - 28 - m.ay - ((this.frame >> 1) & 1));
    }
    const side = Math.sign(x - px) || 1, tip = { x: px + side * 13, y: py - 27 + (f.phase === "bite" ? 5 : 0) };
    this.life.tackle = { hand: { x: px + side * 4, y: py - 8 }, tip, float: { x, y: y - 4 + frame }, slack: f.phase === "bite" ? 0 : 7 };
  }

  private cropped(e: AtlasEntry, name: string, rows: number): Texture {
    if (rows <= 0) return e.texture;
    const keep = Math.max(1, e.bmp.h - rows), key = `${name}:${keep}:${this.cover === "ash"}`;
    let t = this.cuts.get(key);
    if (!t) { const f = e.texture.frame; this.cuts.set(key, (t = new Texture({ source: e.texture.source, frame: new Rectangle(f.x, f.y, f.width, keep) }))); }
    return t;
  }
  /** While others play a scene the people of the island are not in the picture. */
  private stepAside(): void {
    const mine = this.theatre.shot!.cast?.some(([w]) => w === "me") || this.theatre.shot!.boats?.some((b) => b.crew?.includes("me"));
    for (const p of this.people) p.body.sprite.visible = p.body.shade.visible = p.mark.visible = false;
    for (const f of [...this.hands, ...this.kids]) f.body.sprite.visible = f.body.shade.visible = f.mark.visible = false;
    for (const b of this.herd.beasts) b.sprite.visible = b.shade.visible = false;
    if (mine || Math.hypot(this.walker.a / TILE - this.theatre.shot!.at[0], this.walker.b / TILE - this.theatre.shot!.at[1]) < 12) { this.body.sprite.visible = this.body.shade.visible = false; this.aside = true; }
    if (this.theatre.shot!.boats?.length) this.hull.visible = false;
  }
  private aside = false;
  /** The villager once more, in front of what covers them. */
  private covered = false;
  private shine: PixiSprite | null = null;
  private drawShine(): void {
    const { sprite } = this.body, on = this.covered && sprite.visible && !this.sailing && !this.before;
    if (!on) { if (this.shine) this.shine.visible = false; return; }
    this.shine ??= this.objects.addChild(new PixiSprite());
    Object.assign(this.shine, { texture: sprite.texture, zIndex: 8.5e5, visible: true });
    this.shine.position.copyFrom(sprite.position);
  }
  /** Let the player see the villager behind trees and houses. */
  private thinOut(): void {
    const acting = this.before && this.theatre.full, all = (acting ? this.theatre.spots() : [this.walker]).map((w) => { const h = acting ? 0 : this.walker.h; return { s: w.a + w.b + (acting ? 0 : 0), x: Math.round(w.a - w.b), y: Math.round((w.a + w.b) / 2 - h) - 9 }; });
    let covered = false;
    for (const p of this.seen) {
      let thin = false;
      if (!def(p.prop.item).layers && p.prop.id > FIRST_PROP) for (const { s, x, y } of all) if (!thin && (p.prop.a + p.prop.b) * TILE + 4 > s && Math.abs(p.x - x) < 80 && p.y > y && p.y - y < 130)
        for (const [dx, dy] of [[0, 0], [0, -7], [-3, 3], [3, 3]]) if (p.entry.bmp.get(x + dx - p.x + p.entry.ax, y + dy - p.y + p.entry.ay)) thin = true;
      // Trees make room for a scene; houses only become see-through.
      const away = thin && !!acting && def(p.prop.item).category === "Nature";
      if (away) thin = false;
      covered ||= thin && !acting;
      if (thin !== p.thin || away !== !!p.away) { p.thin = thin; p.away = away; this.redress(p); if (p.shadow) p.shadow.visible = p.shown && !away && !this.roams(p.prop); }
    }
    this.covered = covered;
  }
  /** Who could be spoken to a moment ago. They walk on while a finger is on its way to the key. */
  private left: { person: PersonId; at: number } | null = null;
  private greet(): boolean {
    const w = this.walker, p = this.left && this.clock - this.left.at < 0.7 && this.idle ? this.people.find((q) => q.id === this.left!.person && !q.inside) : null;
    if (!p || Math.hypot(p.w.a - w.a, p.w.b - w.b) > 44) return false;
    this.talk(p.id);
    return true;
  }
  private showPrompts(prompts: Prompt[]): void {
    const now = this.store.getState().prompts, same = (p: Prompt, q?: Prompt) => q?.id === p.id && (p.id !== "talk" || (q.id === "talk" && p.person === q.person));
    if (prompts.length !== now.length || !prompts.every((p, i) => same(p, now[i]))) {
      if (now[0]?.id === "talk" && prompts[0]?.id !== "talk") this.left = { person: now[0].person, at: this.clock };
      this.store.setState({ prompts });
    }
  }
  /** What can be done from here, most fitting first. Two at most. */
  private lookAround(): void {
    if (this.fishing || this.team.race || this.cutting) return;
    const w = this.walker, out: Prompt[] = [], { dialog, tool, scene: now, dakon } = this.store.getState();
    if (dialog || now || dakon || tool.kind !== "look" || this.clock < this.dry) { this.showPrompts([]); return; }
    if (this.sailing) {
      const pier = this.world.piers.findIndex((p) => Math.hypot(w.a - p.boat.a * TILE, w.b - p.boat.b * TILE) < 74);
      if (pier >= 0) out.push({ id: "land" });
      this.feedSpot = { a: w.a + Math.cos(w.dir * Math.PI / 4 + 1.57) * 30, b: w.b + Math.sin(w.dir * Math.PI / 4 + 1.57) * 30 };
      if (!w.moving && this.terrain.mat(this.feedSpot.a, this.feedSpot.b) === Mat.Water) out.push({ id: "fish" });
      this.showPrompts(out);
      return;
    }
    const { story } = this, dock = this.world.piers[story.pier].tip;
    if (story.boat && Math.hypot(w.a - dock.a * TILE, w.b - dock.b * TILE) < 30) out.push({ id: "board" });
    if (story.tale.chapter === 1 && w.h >= PEAK * LEVEL) out.push({ id: "view" });
    if (story.ash.at === "hill" && story.pier === 3 && w.h >= 40) out.push({ id: "view" });
    if (story.ash.at === "load" && !story.pier && story.ash.load < LOADS[story.ash.picks.noon ?? "half"] && Math.hypot(w.a - dock.a * TILE, w.b - dock.b * TILE) < 110) out.unshift({ id: "load" });
    if (story.ash.at === "raise" && story.ash.picks.gather && story.ash.up < HEAVES && Math.hypot(w.a - SIXTH.a * TILE, w.b - SIXTH.b * TILE) < 80) out.push({ id: "heave" });
    const person = this.people.filter((p) => isHere(story, p.id) && !p.inside).map((p) => ({ id: p.id, d: Math.hypot(p.w.a - w.a, p.w.b - w.b) })).sort((p, q) => p.d - q.d)
      // In a crowd whoever has something to tell comes first.
      .map((p, i, all) => (i ? p : all.find((q) => q.d < 24 && ![null, "chat", "ash:stay", "boat"].includes(this.sceneFor(q.id))) ?? p))[0] as { id: PersonId; d: number } | undefined;
    if (person && person.d < 24) out.push({ id: "talk", person: person.id });
    if (person && person.d < 24 && person.id === "jiro" && story.tale.step > 1) out.push({ id: "dakon" });
    for (const p of this.seen) {
      if (p.prop.item !== "musala") continue;
      const f = footprintOf("musala", p.prop.facing), turned = p.prop.facing % 2, a = p.prop.a * TILE + (turned ? f.a1 + 5 : 0), b = p.prop.b * TILE + (turned ? 0 : f.b1 + 5);
      if (Math.hypot(w.a - a, w.b - b) < 30) { out.push({ id: "bell" }); break; }
    }
    const heart = this.placed.get(HEART)!.prop;
    if (Math.hypot(w.a - heart.a * TILE, w.b - heart.b * TILE) < 24) out.splice(this.story.tale.step === 3 ? 0 : out.length, 0, { id: "lantern" });
    if (Math.hypot(w.a - RACE.a0 * TILE, w.b - RACE.b * TILE) < 52 && !this.team.run && !this.tells("udin")) out.push({ id: "race" });
    for (const p of this.seen) if (p.prop.item === "umaLengge" && Math.hypot(w.a - p.prop.a * TILE, w.b - p.prop.b * TILE) < 27) { out.push({ id: "store" }); break; }
    for (const p of this.seen) if (isWork(p.prop.item) && !isDone(this.story.crew, p.prop.item) && p.prop.item === this.site().open) {
      const f = footprintOf(p.prop.item, p.prop.facing), x = w.a - p.prop.a * TILE, y = w.b - p.prop.b * TILE;
      if (x > f.a0 - 22 && x < f.a1 + 22 && y > f.b0 - 22 && y < f.b1 + 22) out.push({ id: "help" });
    }
    if (this.atPort) out.push({ id: "ship" });
    if (this.ripe().length) out.push({ id: "harvest" });
    this.feedSpot = null;
    for (let i = 0; i < 8 && !this.feedSpot; i++) {
      const t = (w.dir + [0, 1, -1, 2, -2, 3, -3, 4][i]) * (Math.PI / 4), at = (r: number) => ({ a: w.a + Math.cos(t) * r, b: w.b + Math.sin(t) * r }), n = at(15), m = at(28);
      if (this.terrain.mat(n.a, n.b) === Mat.Water && this.terrain.mat(m.a, m.b) === Mat.Water && !this.terrain.height(m.a, m.b)) {
        this.feedSpot = m;
        out.push({ id: "fish" });
        if (this.terrain.freshAt(m.a, m.b)) out.push({ id: "feed" });
      }
    }
    const q = this.quarry(), { kit } = this.story.crew;
    if (q) {
      const tree = isTimber(q.prop.item), own = kit[tree ? "axe" : "pick"];
      if (own) out.push({ id: tree ? "chop" : "mine" }); else if (!this.gathered.has(q.prop.id)) out.push({ id: tree ? "twigs" : "pebbles" });
    }
    // People come before things. Only what somebody is waiting for goes before talking to them.
    const who = out.findIndex((p) => p.id === "talk");
    if (who > 0 && !(out[0].id === "lantern" && story.tale.step === 3)) out.unshift(...out.splice(who, 1));
    if (out[0]?.id === "talk") {
      const q = this.story.people[out[0].person], { need } = requestOf(out[0].person, q.stage), helps = need.kind === "rice" ? "harvest" : need.kind === "did" ? need.what : need.kind, k = out.findIndex((p) => p.id === helps);
      if (q.taken && k > 0 && progress(this.story, out[0].person, this.nearHome).have < need.n) out.unshift(...out.splice(k, 1));
    }
    if (this.angler && Math.hypot(this.angler.a - w.a, this.angler.b - w.b) > 6) this.angler = null;
    const cast = this.angler ? out.findIndex((p) => p.id === "fish") : -1;
    if (cast > 0) out.unshift(...out.splice(cast, 1));
    // When the barn goes up, or the boat is loaded, that comes first.
    const first = out.findIndex((p) => p.id === "heave" || p.id === "load");
    if (first > 0) out.unshift(...out.splice(first, 1));
    this.showPrompts(out.slice(0, 2));
  }
  private interact(which: number): void {
    const { prompts, story, dialog } = this.store.getState(), w = this.walker, p = prompts[which];
    if (this.store.getState().scene) { if (which === 0) this.next(); return; }
    if (dialog) { if (which === 0) this.agree(); return; }
    if (!p) return;
    if (p.id === "talk") this.talk(p.person);
    else if (p.id === "lantern") { const { step } = story.tale, { hour } = this.store.getState(); this.show(step === 4 ? "sit" : step < 3 ? "cold" : hour >= 17.5 || hour < 5.5 ? "question" : "dim"); }
    else if (p.id === "board") this.board();
    else if (p.id === "ship") this.store.setState({ harbour: true });
    else if (p.id === "land") this.land(this.world.piers.findIndex((q) => Math.hypot(w.a - q.boat.a * TILE, w.b - q.boat.b * TILE) < 74));
    else if (p.id === "view") { if (story.ash.at === "hill") { this.store.setState({ hour: 5.7 }); this.show("ash:smoke"); } else this.show("view"); }
    else if (p.id === "load") this.loadBoat();
    else if (p.id === "heave") this.heave();
    else if (p.id === "chop" || p.id === "mine" || p.id === "twigs" || p.id === "pebbles") { const q = this.quarry(); if (q) { if (p.id === "chop" || p.id === "mine") this.startCut(q); else this.gather(q); } }
    else if (p.id === "fish") this.cast();
    else if (p.id === "pull" || p.id === "bite") this.reel();
    else if (p.id === "harvest") this.harvest();
    else if (p.id === "race") this.startRace();
    else if (p.id === "help") this.buildOn(1);
    else if (p.id === "dakon") { w.way = []; this.keys.clear(); this.store.setState({ dakon: true, prompts: [], selected: null }); this.sound.play("talk"); }
    else if (p.id === "up" || p.id === "down") this.nudge(p.id === "up" ? -1 : 1);
    else if (p.id === "store") {
      if (story.rice < 5) { this.toast(t("A barn takes five bundles of rice at a time")); return; }
      this.tell({ ...story, rice: story.rice - 5, coins: story.coins + 15, did: { ...story.did, store: story.did.store + 1 } });
      this.sound.play("place");
      this.toast(t("Five bundles are under the roof. The village gives you 15 coins"));
    }
    else if (p.id === "feed" && this.feedSpot) { this.life.feed(this.feedSpot.a, this.feedSpot.b); this.sound.play("splash"); this.tell({ ...story, did: { ...story.did, feed: story.did.feed + 1 } }); }
    else if (p.id === "bell") { this.sound.play("drum"); this.life.shower(w.a, w.b, w.h); this.life.startle(w.a - w.b, (w.a + w.b) / 2, 400); this.tell({ ...story, did: { ...story.did, bell: story.did.bell + 1 } }); }
  }
  /** Bring the view back to the villager. */
  private find(): void {
    const w = this.walker, x = this.cam.x - Math.round(w.a - w.b), y = this.cam.y - Math.round((w.a + w.b) / 2 - w.h), far = Math.hypot(x, y);
    const k = far > 500 ? 500 / far : 1;
    this.velocity = { x: 0, y: 0 };
    this.follow = { x: x * k, y: y * k };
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
      this.checkFooting();
      return;
    }
    const n = this.world.size, i = e.k % n, j = Math.floor(e.k / n), was = tileOf(this.world, e.k), now = e[side], shore = !was.mat !== !now.mat || (!now.mat && was.fresh !== now.fresh);
    setTile(this.world, e.k, now);
    this.terrain.touch(i, j, shore);
    this.chunks.tell(e.k, now.mat, now.level, now.fresh, shore);
    const r = shore ? 7 : 2, X = (i - j) * TILE, Y = ((i + j + 1) / 2) * TILE;
    this.checkFooting();
    this.chunks.invalidate(X - (r + 1) * 2 * TILE, Y - (r + 1) * TILE - MAX_LEVEL * LEVEL, X + (r + 1) * 2 * TILE, Y + (r + 2) * TILE);
  }
  /** Pay for what an edit adds and get back what it takes away. What the island came with costs nothing, and what was cut is used up. */
  private pay(edits: Edit[], side: "before" | "after"): boolean {
    let wood = 0, stone = 0;
    for (const e of edits) if (e.kind === "prop" && !this.seed.props.has(e.id)) {
      const from = side === "after" ? e.before : e.after, to = e[side];
      if (from?.item === to?.item) continue;
      if (to) { const [w, s] = costOf(to.item); wood += w; stone += s; }
      if (from && !this.guise(from)) { const [w, s] = costOf(from.item); wood -= w; stone -= s; }
    }
    if (!this.spend(wood, stone)) return false;
    if (wood < 0 || stone < 0) this.toast(t("Back in the store: {list}", { list: ([[-wood, "Wood"], [-stone, "Stone"]] as const).filter(([n]) => n > 0).map(([n, what]) => `${n} ${t(what).toLowerCase()}`).join(", ") }));
    return true;
  }
  /** Do something now and remember it as part of the running stroke, or as its own command. False if the store cannot pay for it. */
  private perform(e: Edit): boolean {
    if (!this.pay([e], "after")) return false;
    this.write(e, "after");
    if (this.stroke) this.stroke.push(e); else this.commit([e]);
    return true;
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
    if (!this.pay(edits, side)) { from.push(edits); return; }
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
    this.pay(edits, "after");
    for (const e of edits) this.write(e, "after");
    this.commit(edits);
  }

  private place(prop: Omit<Prop, "id">): void {
    if (isWork(prop.item)) {
      if ([...this.world.props.values()].some((p) => p.item === prop.item)) { this.sound.play("blocked"); this.toast(t("There is one of these already")); return; }
      this.store.setState({ tool: { kind: "look" } });
      const { open } = this.site();
      this.toast(open ? t("Marked out. It waits until the other work is done") : isDone(this.story.crew, prop.item) ? t(def(prop.item).name) : t("Marked out. Now it needs wood, stone and a builder"));
    }
    const p: Prop = { ...prop, id: this.nextId++ };
    if (!this.perform({ kind: "prop", id: p.id, before: null, after: p })) return;
    if (["sakura", "maple", "pine", "cedar", "bamboo"].includes(p.item) && this.story.rule.nature < 85) this.better({ nature: 1 });
    this.celebrate(p);
    for (const { id, have, need } of this.wishes(p.item)) { const h = this.postOf(id), name = t(PEOPLE[id].name); this.toast(Math.hypot(p.a - h.a, p.b - h.b) < AROUND ? t("{name}: {have}/{need} near home", { name, have: Math.min(have, need), need }) : t("Too far from {name}'s home to count", { name })); }
  }
  private celebrate(p: Prop): void {
    this.placed.get(p.id)!.hop = 0;
    const { x, y } = this.pixelOf(p.a * TILE, p.b * TILE), f = footprintOf(p.item, p.facing), half = Math.min(40, (f.a1 - f.b0) * 0.9 + 4);
    this.life.dust(x, y, half);
    this.sound.play("place");
  }
  private erase(id: number): void {
    const prop = this.world.props.get(id);
    if (!prop) return;
    if (def(prop.item).gift) { this.sound.play("blocked"); this.toast(t(prop.item === "inn" ? "This is Goro's. You may move it, but not take it down" : "The council built this. You may move it, but not take it down")); return; }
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
    if (what === "variant" && isWork(tool.kind === "item" ? tool.item : selected?.item ?? "")) return;
    const next = <T extends { item: ItemId; facing: number; variant: number }>(p: T): T => ({ ...p, [what]: (p[what] + 1) % def(p.item)[what === "facing" ? "facings" : "variants"] });
    if (tool.kind === "item") { set({ tool: next(tool) }); this.sound.play("pick"); return; }
    const before = selected && this.world.props.get(selected.id);
    if (!before) return;
    const after = next(before);
    if (after[what] === before[what]) return;
    if (!this.fits(after, before.id)) { this.refuse(after); return; }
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
    const tiles = this.brushTiles(at, tool.size), n = this.world.size, deep = SHAPING.has(tool.brush) || tool.brush === "paddy";
    // A single raised or flooded tile is smaller than the smoothing can show, so shaping is all or nothing.
    if (SHAPING.has(tool.brush) && !tiles.every(([i, j]) => visited.has(j * n + i) || typeof this.brushed(i, j, tool.brush, startLevel) !== "string")) return false;
    for (const [i, j] of tiles) {
      const k = j * this.world.size + i;
      if (visited.has(k)) { ok = true; continue; }
      const after = this.brushed(i, j, tool.brush, startLevel);
      if (typeof after === "string") continue;
      visited.add(k);
      ok = true;
      const before = tileOf(this.world, k);
      if (before.mat === after.mat && before.level === after.level) continue;
      // Bushes, flowers and stumps are dug up along the way.
      if (deep || !before.mat) for (const id of this.inWay(i, j, 7)) this.perform({ kind: "prop", id, before: this.world.props.get(id)!, after: null });
      this.perform({ kind: "tile", k, before, after });
      this.sound.play("paint");
    }
    return ok;
  }
  private brushTiles(at: Spot, size: number): [number, number][] {
    const o = (size - 1) / 2, i0 = Math.round(at.a / TILE - 0.5 - o), j0 = Math.round(at.b / TILE - 0.5 - o);
    return Array.from({ length: size * size }, (_, k) => [i0 + (k % size), j0 + Math.floor(k / size)]);
  }
  /** Objects that touch a tile. */
  private inWay(i: number, j: number, rim: number): number[] {
    const k = j * this.world.size + i, out = new Set<number>();
    // Smoothing moves an edge less than half a tile, so only objects closer than that are in the way.
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) for (const id of this.grid.get(k + q * this.world.size + p) ?? []) {
      const o = this.placed.get(id)!.prop, f = footprintOf(o.item, o.facing), a = o.a * TILE, b = o.b * TILE;
      if (a + f.a1 > i * TILE - rim && a + f.a0 < (i + 1) * TILE + rim && b + f.b1 > j * TILE - rim && b + f.b0 < (j + 1) * TILE + rim) out.add(id);
    }
    return [...out];
  }
  /** The tile after brushing, or why that is not allowed. */
  private brushed(i: number, j: number, brush: Brush, startLevel: number): Tile | string {
    const n = this.world.size, k = j * n + i;
    if (i < 3 || j < 3 || i >= n - 3 || j >= n - 3) return t("This is the edge of the map");
    // The mountain and the river on it are solid.
    if (this.world.level[k] > MAX_LEVEL || this.world.mat[k] === Mat.Rock || this.world.mat[k] === Mat.Snow || this.world.mat[k] === Mat.Mud || hillAt((i + 0.5) * TILE, (j + 0.5) * TILE) > 0 || (!this.world.mat[k] && this.world.level[k])) return t("This ground is too hard to dig");
    const t0 = tileOf(this.world, k), shapes = brush === "raise" || brush === "lower" || brush === "flatten" || brush === "water" || !t0.mat, rim = shapes ? 7 : 0;
    if (shapes || brush === "paddy") for (const id of this.inWay(i, j, rim)) {
      const { prop, as } = this.placed.get(id)!;
      if (!as && !["bush", "flowers", "lily"].includes(prop.item)) return t(isTimber(prop.item) ? "{thing} is in the way. Fell it first, or use the eraser" : prop.item === "rocks" ? "{thing} is in the way. Break it first, or use the eraser" : def(prop.item).category === "Story" ? "{thing} is in the way" : "{thing} is in the way. Move it, or use the eraser", { thing: t(def(prop.item).name) });
    }
    if (brush === "path") for (const id of this.inWay(i, j, 0)) { const { item } = this.placed.get(id)!.prop; if (isHouse(item)) return t("{thing} is in the way. Move it, or use the eraser", { thing: t(def(item).name) }); }
    if (this.world.stairs.some((s) => { const [v, u] = s.turn ? [i + 0.5 - s.a, j + 0.5 - s.b] : [j + 0.5 - s.b, i + 0.5 - s.a]; return Math.abs(u) < s.width / 2 + 1.6 && v > -1.6 && v < s.steps / 4 + 1.35; })) return t("The stairs need this ground");
    // Below the lowest ground there is water, and what is dug out can be filled in again.
    if (brush === "water" || (brush === "lower" && t0.mat && !t0.level)) {
      let sea = false;
      for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = k + q * n + p; if (!this.world.mat[m] && !this.world.fresh[m]) sea = true; }
      return { mat: Mat.Water, level: 0, fresh: sea ? 0 : 1 };
    }
    if (shapes && t0.mat) {
      const level = brush === "flatten" ? startLevel : t0.level + (brush === "raise" ? 1 : brush === "lower" ? -1 : 0);
      return level > MAX_LEVEL ? t("It cannot get any higher") : { ...t0, level };
    }
    if (!t0.mat && brush === "raise") return { mat: t0.fresh ? Mat.Grass : Mat.Sand, level: 0, fresh: 0 };
    if (!t0.mat && (brush === "lower" || brush === "flatten")) return t("This is water. Raise it to fill it in");
    const mat = { path: Mat.Path, plaza: Mat.Plaza, grass: Mat.Grass, sand: Mat.Sand, paddy: Mat.Paddy, raise: 0, lower: 0, flatten: 0, water: 0 }[brush];
    return { mat, level: t0.level, fresh: 0 };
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
    for (const [dx, dy] of tries) for (const p of order) if (def(p.prop.item).category !== "Story" && p.entry.bmp.get(Math.floor(x + dx) - p.x + p.entry.ax, Math.floor(y + dy) - p.y + p.entry.ay)) return p.prop.id;
    return -1;
  }
  /** Favours that ask for things of this kind near a home. */
  private wishes(item: ItemId): { id: PersonId; have: number; need: number }[] {
    return this.people.filter(({ id }) => { const s = this.story.people[id], { need } = requestOf(id, s.stage); return isHere(this.story, id) && s.taken && need.kind === "near" && need.item === item; }).map(({ id }) => ({ id, ...progress(this.story, id, this.nearHome) }));
  }
  /** While something is placed that somebody asked for: a dotted ring round their home, wherever it counts. */
  private ring: Graphics | null = null;
  private ringKey = "";
  private drawRing(): void {
    const { tool, selected } = this.store.getState(), item = tool.kind === "item" ? tool.item : selected?.item, homes = item ? this.wishes(item).map(({ id }) => this.postOf(id)) : [], key = homes.map((h) => `${h.a},${h.b}`).join(" ") + this.touched;
    if (!homes.length) { this.ring?.destroy(); this.ring = null; this.ringKey = ""; return; }
    if (key === this.ringKey) return;
    this.ringKey = key;
    this.ring?.destroy();
    // Red is the place in the palette; full blue keeps the dots bright at night.
    const g = (this.ring = this.marks.addChild(new Graphics())), dark = (R.bark[0] << 16) | 255, light = (R.paper.at(-1)! << 16) | 255;
    for (const h of homes) for (let i = 0; i < 120; i++) {
      const q = (i / 120) * Math.PI * 2, a = (h.a + Math.cos(q) * AROUND) * TILE, b = (h.b + Math.sin(q) * AROUND) * TILE, { x, y } = this.pixelOf(a, b);
      g.rect(x - 2, y - 1, 5, 3).fill(dark).rect(x - 1, y, 3, 1).fill(light);
    }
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
      const ok = test(([i, j]) => typeof this.brushed(i, j, tool.brush, tileOf(this.world, j * this.world.size + i).level) !== "string");
      this.showBrush(at, tool.size, ok);
    } else if (tool.kind === "erase" && e.pointerType === "mouse") this.setHover(this.objectAt(x, y, 0));
  }
  private cancelMove(): void {
    const m = this.moving;
    this.moving = null;
    if (m) { const p = this.placed.get(m.prop.id); if (p) this.veil(p, false); this.markSelection(); }
  }
  private veil(p: Placed, hide: boolean): void {
    for (const s of [...p.sprites, ...p.near]) s.renderable = !hide;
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
          } else { this.veil(p, false); if (after.a !== before.a || after.b !== before.b) this.refuse(after); }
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
        if (this.fits(p)) { recent.push(at); this.place(p); } else if (first) this.refuse(p);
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
    if (!this.paint(last, visited, level)) {
      this.sound.play("blocked");
      const why = this.brushTiles(last, tool.size).map(([i, j]) => this.brushed(i, j, tool.brush, level)).find((r) => typeof r === "string");
      if (typeof why === "string") this.toast(why);
    }
    this.track(e);
    return {
      move: (m) => {
        const now = plane(m), steps = Math.max(1, Math.ceil(Math.hypot(now.a - last.a, now.b - last.b) / (TILE / 2)));
        for (let i = 1; i <= steps; i++) this.paint({ a: last.a + ((now.a - last.a) * i) / steps, b: last.b + ((now.b - last.b) * i) / steps }, visited, level);
        last = now;
        this.track(m);
      },
      end: (m) => {
        if (tool.brush === "flatten" && !this.stroke?.length && visited.size) this.toast(t("Level already. Start where the height is right, then drag onto the slope"));
        this.endStroke();
        if (m.pointerType !== "mouse") this.clearGhost();
      },
      cancel: () => { this.rollBack(); this.clearGhost(); },
    };
  }
  private rollBack(): void {
    const s = this.stroke;
    this.stroke = null;
    if (!s) return;
    this.pay(s, "before");
    for (const e of s.reverse()) this.write(e, "before");
  }
  private tapped = -1; private hints = 3;
  /** Who was tapped and waits for the player. */
  private called: PersonId | null = null;
  private knots = 118;
  private tap(e: PointerEvent): void {
    if (this.fishing) { this.reel(); return; }
    // While racing, a tap above or below the team steers it.
    if (this.team.race) { this.nudge(this.worldAt(e).y < (this.team.a + this.team.b) / 2 ? -1 : 1); return; }
    if (this.store.getState().dialog) { this.hangUp(); return; }
    // Tapping a person walks over to them.
    this.called = null;
    const spot = this.worldAt(e), person = this.sailing ? undefined : this.people.find((p) => isHere(this.story, p.id) && !p.inside && Math.abs(p.w.a - p.w.b - spot.x) < 9 && Math.abs((p.w.a + p.w.b) / 2 - p.w.h - 11 - spot.y) < 15);
    if (person) {
      if (Math.hypot(person.w.a - this.walker.a, person.w.b - this.walker.b) < 24) this.talk(person.id); else if (this.walker.goTo(person.w.a + 6, person.w.b + 12)) this.called = person.id;
      return;
    }
    const { x, y } = this.worldAt(e), id = this.objectAt(x, y, e.pointerType === "mouse" ? 0 : 5), p = this.placed.get(id);
    if (!p && !this.sailing && [...this.seen].some((q) => q.prop.item === "port" && q.entry.bmp.get(Math.floor(x) - q.x + q.entry.ax, Math.floor(y) - q.y + q.entry.ay))) { this.sound.play("pick"); this.store.setState({ harbour: true, selected: null }); return; }
    const { selected: had, building } = this.store.getState();
    // Whoever clicks a house to walk there does not want to take it down: the first tap leads there, the second picks it up.
    if (p && !had && !building && this.tapped !== id) {
      const at = this.terrain.pick(x, y);
      this.tapped = id;
      this.walker.goTo(at.a, at.b);
      if (this.hints-- > 0) this.toast(t(e.pointerType === "mouse" ? "Click it again to move or remove it" : "Tap it again to move or remove it"));
      return;
    }
    this.tapped = -1;
    this.store.setState({ selected: p ? { id, item: p.prop.item } : null });
    if (p) { this.sound.play("pick"); return; }
    if (had) return;
    const at = this.terrain.pick(x, y);
    this.walker.goTo(at.a, at.b);
  }

  // --- camera and input -------------------------------------------------------------------------------

  /** Device pixels per art pixel. Always an integer, also on fractional-DPR screens. */
  private get scale(): number { return Math.max(1, Math.round(this.zoom * devicePixelRatio)); }

  private resize = (): void => {
    const w = Math.max(1, Math.round(this.host.clientWidth * devicePixelRatio)), h = Math.max(1, Math.round(this.host.clientHeight * devicePixelRatio));
    const s = this.scale, tw = Math.ceil(w / s) + 2, th = Math.ceil(h / s) + 2, { light } = this.store.getState(), { style } = this.renderer.canvas as HTMLCanvasElement;
    Object.assign(this.device, { w, h });
    // Light mode draws one canvas pixel per art pixel and lets the browser enlarge it, which is far less to fill.
    this.renderer.resize(light ? tw : w, light ? th : h);
    style.width = light ? `${(tw * s) / devicePixelRatio}px` : "100%";
    style.height = light ? `${(th * s) / devicePixelRatio}px` : "100%";
    style.transform = "";
    for (const t of [this.shoreMap, this.target, this.output]) t.resize(tw, th);
    setQuad(this.waterQuad, tw, th);
    setQuad(this.gradeQuad, tw, th);
    this.blit.scale.set(light ? 1 : s);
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
      this.pointer = { ...this.worldAt(e), at: performance.now() };
      const p = pointers.get(e.pointerId);
      if (!p) { if (e.pointerType === "mouse") this.track(e); return; }
      const far = press && Math.hypot(e.clientX - press.e.clientX, e.clientY - press.e.clientY) > (e.pointerType === "mouse" ? 4 : 8);
      if (press && far && !press.moved) { press.moved = true; begin(); }
      if (press?.g && press.moved) { p.x = e.clientX; p.y = e.clientY; press.g.move(e); return; }
      if (!this.panning || (press && !press.moved)) return;
      const k = devicePixelRatio / this.scale / pointers.size, dx = (e.clientX - p.x) * k, dy = (e.clientY - p.y) * k;
      p.x = e.clientX; p.y = e.clientY;
      this.cam.x -= dx; this.cam.y -= dy;
      this.follow = null;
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
      if (store.getState().locked || store.getState().dakon) return;
      const key = e.key.toLowerCase(), act = store.getState().act, onControl = e.target instanceof HTMLElement && e.target.matches("input, select, button");
      if ((e.metaKey || e.ctrlKey) && key === "z") { e.preventDefault(); if (e.shiftKey) act?.redo(); else act?.undo(); return; }
      if ((e.metaKey || e.ctrlKey) && key === "y") { e.preventDefault(); act?.redo(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (key === "r") act?.rotate();
      else if (key === "v") act?.design();
      else if (key === "escape") { if (store.getState().scene) {
          // One slip of the finger must not cost a whole scene.
          if (e.repeat) return;
          if (store.getState().leaving) { act?.skip(); return; }
          store.setState({ leaving: true });
          window.clearTimeout(this.stay); this.stay = window.setTimeout(() => store.setState({ leaving: false }), 3000);
          return;
        } act?.hangUp(); act?.deselect(); }
      else if (key === "e") { if (!e.repeat && !this.greet()) act?.interact(0); }
      else if (key === "f") { if (!e.repeat) act?.interact(1); }
      else if (key === "delete" || key === "backspace") act?.remove();
      if (e.target instanceof HTMLInputElement || (onControl && key === " ")) return;
      this.keys.add(key);
    }, { signal });
    addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()), { signal });
    addEventListener("blur", () => this.keys.clear(), { signal });
    // Leaving the page must not lose the last half second of edits.
    addEventListener("pagehide", () => { if (store.getState().ready) this.keepSky(); if (this.doneList.length || this.undone.length) save(this.seed, this.world); }, { signal });

    const watch = new ResizeObserver(this.resize);
    watch.observe(this.host);
    this.cleanups.push(() => watch.disconnect(), store.subscribe((s, prev) => {
      if (s.scene !== prev.scene) { this.direct(); if (s.leaving) store.setState({ leaving: false }); }
      if (s.zoom !== prev.zoom) this.zoomTo(s.zoom, ...(anchor ?? []));
      if (s.season !== prev.season) this.seasonAge = 0;
      // Not when it is chosen by hand, or the same field could be cut again and again.
      if (s.season !== prev.season && prev.season === "autumn" && s.autoSeason) this.regrow();
      if (s.season !== prev.season) { this.writeGrade(); this.dressAll(); }
      if (s.season !== prev.season || s.weather !== prev.weather || s.autoSeason !== prev.autoSeason || s.music !== prev.music || s.light !== prev.light || s.lang !== prev.lang) this.keepAt = -99;
      if (s.light !== prev.light) this.resize();
      if (s.music !== prev.music) this.sound.setMusic(s.music);
      if (s.sound !== prev.sound) { this.sound.set(s.sound); rememberSound(s.sound); }
      if (s.tool !== prev.tool) {
        if ((s.tool.kind === "look") !== (prev.tool.kind === "look")) for (const p of this.placed.values()) if (p.prop.item === "buffalo" && p.shown) { this.redress(p); if (p.shadow) p.shadow.visible = !this.roams(p.prop); }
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

  private get planning(): boolean { const { building, tool, scene: now } = this.store.getState(); return !now && (building || tool.kind !== "look"); }
  private steering(): { x: number; y: number } {
    const has = (...k: string[]) => (k.some((x) => this.keys.has(x)) ? 1 : 0);
    return { x: has("d", "arrowright") - has("a", "arrowleft"), y: has("s", "arrowdown") - has("w", "arrowup") };
  }
  private moveCamera(dt: number): void {
    // The keys walk the villager; with a tool in hand they move the view instead.
    const { x: kx, y: ky } = this.steering();
    if ((kx || ky) && this.planning) { this.velocity = { x: kx * 190, y: ky * 190 }; this.follow = null; }
    if (!this.panning && !this.follow) {
      this.cam.x += this.velocity.x * dt;
      this.cam.y += this.velocity.y * dt;
      const drag = this.still.matches ? 0 : Math.exp(-dt * 6);
      this.velocity.x *= drag; this.velocity.y *= drag;
    }
    this.film(dt);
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
    return this.store.getState().wind * (1 + this.climate.gale * 0.9 - this.climate.snow * 0.3) * (0.2 + 1.5 * Math.max(0, front - 0.42) * 1.7 + 0.16 * Math.sin(t * 2.1 + (a + b) / 19));
  };

  private animate(): void {
    this.frame++;
    if (this.frame % 2 === 0 && !this.store.getState().light) this.chunks.sway(this.wind);
    for (const p of this.seen) {
      let fresh = false;
      if (p.hop < HOP.length) { p.hop++; fresh = true; }
      const { frames, loop } = def(p.prop.item);
      // The wheel stands still when no water reaches it.
      if (loop) { if (this.frame % 2 === 0 && !(this.low > 4 && p.prop.item === "watermill")) { p.frame = (p.frame + 1) % frames; fresh = true; } }
      else if (frames > 1 && (this.frame + p.prop.id) % 3 === 0) {
        const goal = Math.max(0, Math.min(frames - 1, Math.round(this.wind(p.prop.a * TILE, p.prop.b * TILE) * 2.6)));
        if (goal !== p.frame) { p.frame += Math.sign(goal - p.frame); fresh = true; }
      }
      if (fresh) this.redress(p);
    }
    this.theatre.step(TICK, this.still.matches);
    this.flood.step(this.frame, TICK, this.viewRect);
    if (this.theatre.lamps().length) this.viewKey = "";
    this.life.step(TICK, this.season, this.grade.glow, this.still.matches);
    if (this.frame % 2 === 0) { this.thinOut(); this.lookAround(); this.drawRing(); }
    if (this.frame % 6 === 0) { this.listenAround(); this.stepRule(0.5); this.stepAsh(0.5); this.stepFour(0.5); this.stepYears(0.5); this.stepLife(0.5); this.grow(); }
    if (this.frame % 24 === 0) { this.checkPost(); this.findPlaces(); this.people.forEach((p, i) => { p.due = this.dayOf(p.id, i); }); this.leave(); this.herd.sync([...this.world.props.values()]); }
    if (this.frame - this.keepAt > 48) this.keepSky();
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
    const { hour } = this.store.getState();
    writePalette(this.paletteBytes, this.grade, this.season, this.cover);
    this.paletteSource.update();
    this.gradeMesh.shader!.resources.grade.uniforms.uGlow = this.grade.glow;
    this.hourWritten = hour;
    const lit = this.grade.glow > 0.3 && !this.dark;
    if (lit !== this.lit) { this.lit = lit; this.dressAll(); }
  }
  private arrived(season: Season): string { return t({ spring: "Spring has come", summer: "Summer has come", autumn: "Autumn has come", winter: "Winter has come" }[season]); }
  /** The season the story plays in next. It is not left before that, or it would have to come back. */
  private awaited(): Season | null {
    const { rule, four, ash } = this.story;
    if (rule.on && rule.node) return ruleSeason(rule) ?? null;
    return ash.at !== "done" ? null : four.at !== "done" ? fourSeason(four) : yearSeason(this.story);
  }
  private passTime(dt: number): void {
    const { hour, passing, set } = this.store.getState();
    if (passing) {
      const next = hour + (dt * 24 * pace(hour)) / DAY_SECONDS;
      if (next >= 24) this.regrow();
      // The drum of the musala, at noon and at dusk.
      const drum = this.places.pray;
      if (drum && [12, 18].some((h) => hour < h && next >= h) && !this.store.getState().scene && gloom(this.story.ash) < 1) this.sound.bedug(this.sailing || this.story.pier ? 0 : Math.max(0.12, 1 - Math.hypot(this.walker.a / TILE - drum.a, this.walker.b / TILE - drum.b) / 60) * 0.8);
      set({ hour: next % 24 });
    }
    const shot = this.before ? this.theatre.shot : null, sky = this.climate.tint(gradeAt(shot?.hour ?? (gloom(this.story.ash) === 1 ? 13 : this.store.getState().hour))), goal = shot?.memory ? faded(sky) : sky, far = Math.max(...goal.light.map((v, i) => Math.abs(v - this.grade.light[i])), Math.abs(goal.glow - this.grade.glow));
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
    if (this.store.getState().locked) return;
    const { weather, season, ready } = this.store.getState();
    if (ready) { this.moveWalker(dt); this.movePeople(dt); this.moveHands(dt); this.moveFleet(dt); this.moveHerd(dt); this.drawPlume(); this.stepFishing(dt); this.stepCut(dt); if (this.before && this.theatre.full) this.stepAside(); }
    this.moveCamera(dt);
    const shot = this.before ? this.theatre.shot : null, thick = shot?.ash ?? gloom(this.story.ash);
    this.climate.update(dt, shot?.sky ?? (thick >= 0.7 ? "clear" : thick ? "snow" : weather), this.season, thick, this.sailing && blind(this.story.ash), !shot && this.misty());
    this.sound.setRain(this.climate.rain);
    this.sound.ambient(this.hear.surf, this.hear.stream * (this.low > 4 ? 0.35 : 1), this.store.getState().hour, season, thick > 0.3);
    if (ready) this.thunder(dt);
    if (ready && this.store.getState().autoSeason && !this.store.getState().scene && !thick && this.awaited() !== season && (this.seasonAge += dt) > (season === "winter" ? (SEASON_SECONDS / 8) * spell(this.story) : SEASON_SECONDS)) {
      this.store.setState({ season: NEXT[season] });
      this.toast(this.arrived(NEXT[season]));
    }
    // Ash lies on every island for as long as it falls, and longest on Baramaya. In a picture it depends on the picture.
    const ash = shot ? !!shot.grey || (shot.ash ?? 0) >= 0.7 || (!shot.memory && this.wasGrey) : this.wasGrey || gloom(this.story.ash) === 1, land = ash ? "ash" : (this.before ? shot?.dry : barren(this.story, season) || drought(this.story)) ? "dry" : null;
    if (ready && !!shot?.out !== this.dark) { this.dark = !!shot?.out; this.writeGrade(); this.viewKey = ""; }
    // Rivers and ponds draw back in a dry year, and come back with the rain. One field still gets what is left.
    this.low += Math.max(-dt * 6, Math.min(dt * 6, (land === "dry" ? LOW : 0) - this.low));
    this.life.dry = this.low > 4;
    const gone = shot?.eaten || eaten(this.story) ? EATEN : null, wet = land === "dry" && this.story.years.picks.water !== "wells" ? WATERED : null;
    for (const [now, was, { a0, a1, b0, b1 }] of [[gone, this.terrain.eaten, EATEN], [wet, this.terrain.watered, WATERED]] as const) if (ready && now !== was) { this.chunks.eat(gone, wet); this.chunks.invalidate((a0 - b1) * TILE, ((a0 + b0) / 2) * TILE, (a1 - b0) * TILE, ((a1 + b1) / 2) * TILE); this.editing = Math.max(this.editing, 20); }
    if (ready && land !== this.cover) { this.cover = land; this.writeGrade(); }
    // No music while nobody can see; only the trough.
    if (thick < 1) this.sound.score({ hour: this.store.getState().hour, season, rain: this.climate.rain });
    this.watchPace(dt);
    this.drift.x += dt * (9 + this.climate.gale * 26); this.drift.y += dt * (3 + this.climate.gale * 8);
    this.passTime(dt);
    this.clock += dt;
    if (ready) while (this.frame * TICK < this.clock) this.animate();
    else this.frame = Math.floor(this.clock / TICK);
    this.draw();
  };

  private keepSky(): void {
    this.keepAt = this.frame;
    const { hour, passing, season, weather, zoom, music, mini, light, lang, autoSeason } = this.store.getState(), { tip } = this.world.piers[this.story.pier];
    // At sea the last pier is remembered, where the boat will be again.
    keep({ hour, passing, season, weather, autoSeason, age: this.seasonAge, zoom, music, mini, light, lang, spot: this.sailing ? { a: tip.a * TILE, b: tip.b * TILE } : { a: this.walker.a, b: this.walker.b } });
  }
  /** Turn the light mode on by itself after ten slow seconds, once, unless the player already chose. */
  private watchPace(dt: number): void {
    const p = this.pace, { light, ready } = this.store.getState();
    if (light !== null || !ready || !dt || document.hidden) return;
    p.time += dt;
    if (p.time > 0) p.frames++;
    if (p.time < 5) return;
    p.bad = p.frames / p.time < 40 ? p.bad + 1 : 0;
    p.frames = p.time = 0;
    if (p.bad > 1) { this.store.setState({ light: true }); this.toast(this.zoom < 2 ? t("Light mode is on. Zoom in for more speed") : t("Light mode is on for a smoother island")); }
  }
  /** Show another island. The view comes back as soon as the villager walks. */
  private look({ a, b }: { a: number; b: number }): void {
    this.follow = null;
    this.velocity = { x: 0, y: 0 };
    this.cam.x = (a - b) * TILE; this.cam.y = ((a + b) / 2) * TILE;
  }
  /** Haze round Quiet Isle for as long as nobody has a chart. */
  private misty(): boolean {
    if (this.story.tale.keeps.includes("chart")) return false;
    const { x, y } = this.cam;
    return Math.hypot((y + x / 2) / TILE - QUIET.a, (y - x / 2) / TILE - QUIET.b) < 34;
  }
  private seek(id: PersonId): void { const p = this.people.find((q) => q.id === id); if (p) this.look({ a: p.w.a / TILE, b: p.w.b / TILE }); }
  private sail(place: number): void {
    const { boat } = this.world.piers[place];
    if (!this.sailing) return;
    if (blind(this.story.ash)) { this.toast(t("The chart is no use out here. Listen")); return; }
    this.walker.goTo(boat.a * TILE, boat.b * TILE, 160000);
    this.find();
  }
  private where(): Whereabouts {
    const w = this.walker, you = { a: w.a / TILE, b: w.b / TILE }, k = devicePixelRatio / this.scale, vw = this.host.clientWidth * k, vh = this.host.clientHeight * k;
    return { world: this.world, you, boat: this.story.boat && !this.sailing ? this.world.piers[this.story.pier].boat : null, ships: this.story.trade.trips.map((_, k) => { const s = this.shipAt(k); return { a: s.a / TILE, b: s.b / TILE }; }), wanted: this.people.filter((p) => { return isHere(this.story, p.id) && (this.tells(p.id) || (this.story.tale.chapter === 2 && this.sceneFor(p.id) === "boat")); }).map(({ w: q }) => ({ a: q.a / TILE, b: q.b / TILE })).concat(fourSpot(this.story, this.nowAt(MUSALA_AT, this.musala)) ?? []), waiting: this.people.filter((p) => isHere(this.story, p.id) && !p.inside && this.story.people[p.id].taken && !this.tells(p.id)).map(({ w: q }) => ({ a: q.a / TILE, b: q.b / TILE })), sailing: this.sailing, view: { x: this.cam.x - vw / 2, y: this.cam.y - vh / 2, w: vw, h: vh } };
  }
  private measure(): Promise<{ fps: number; slow: number; via: string; size: string }> {
    return new Promise((done) => {
      const gaps: number[] = [];
      let last = 0;
      const tick = (t: number) => {
        if (last) gaps.push(t - last);
        last = t;
        if (gaps.length < 30 || gaps.reduce((x, y) => x + y, 0) < 5000) { requestAnimationFrame(tick); return; }
        const total = gaps.reduce((x, y) => x + y, 0);
        gaps.sort((x, y) => y - x);
        done({ fps: Math.round((gaps.length / total) * 1000), slow: Math.round(gaps[Math.floor(gaps.length / 100)]), via: this.renderer.name === "webgpu" ? "WebGPU" : "WebGL", size: `${this.device.w}x${this.device.h}` });
      };
      requestAnimationFrame(tick);
    });
  }

  /** How near the sea and running water are to the villager, or to the middle of the view when they are far off. */
  private listenAround(): void {
    const w = this.walker, n = this.world.size, c = this.follow ? w : { a: this.cam.y + this.cam.x / 2, b: this.cam.y - this.cam.x / 2 }, i = Math.floor(c.a / TILE), j = Math.floor(c.b / TILE);
    let sea = 99, land = 99, river = Math.max(0, Math.hypot(i - FALLS.a, j - FALLS.b) - 5);
    for (let q = -12; q <= 12; q++) for (let p = -12; p <= 12; p++) {
      if (i + p < 0 || j + q < 0 || i + p >= n || j + q >= n) { sea = Math.min(sea, Math.hypot(p, q)); continue; }
      const k = (j + q) * n + i + p;
      if (this.world.mat[k]) { land = Math.min(land, Math.hypot(p, q)); continue; }
      // A pond is still; only water that belongs to the stream is heard, and that is most of it.
      if (this.world.fresh[k]) river = Math.min(river, Math.hypot(p, q)); else sea = Math.min(sea, Math.hypot(p, q));
    }
    // Waves break on a shore; out at sea they only murmur.
    this.hear = { surf: Math.max(0, 1 - Math.max(0, sea - 1) / 11) * Math.max(0.35, 1 - land / 16), stream: Math.max(0, 1 - Math.max(0, river - 1) / 7) };
  }
  /** Lightning lights up the whole island for a moment; the thunder follows, later the farther it is. */
  private thunder(dt: number): void {
    const { strike } = this.climate;
    if (strike !== null) {
      this.sound.thunder(strike);
      if (!this.still.matches) this.flash = 1 - strike * 0.55;
      if (strike < 0.7) {
        const v = this.viewRect, e = this.atlas.get(`bolt:${Math.floor(Math.random() * 4)}`, () => boltSprite(Math.floor(Math.random() * 99)), { tint: 4 });
        this.bolt.texture = e.texture;
        this.bolt.position.set(Math.round(v.x + v.w * (0.12 + Math.random() * 0.76)) - e.ax, Math.round(v.y + v.h * (0.3 + strike * 0.2 + Math.random() * 0.2)) - e.ay);
        this.boltLeft = 0.26;
      }
    }
    this.boltLeft -= dt;
    this.bolt.visible = this.boltLeft > 0;
    if (this.flash <= 0) return;
    this.flash = Math.max(0, this.flash - dt * 2.1);
    // One bright beat, a gap, and a weaker one.
    const k = this.flash > 0.62 ? this.flash : this.flash > 0.5 ? 0.12 : this.flash * 0.9, up = (list: number[], to: number[]) => list.map((x, i) => x + (to[i] - x) * k), g = this.grade;
    writePalette(this.paletteBytes, { ...g, light: up(g.light, [1.18, 1.24, 1.38]), shadow: up(g.shadow, [0.86, 0.94, 1.22]), saturation: g.saturation * (1 - k * 0.45) }, this.season, this.cover);
    this.paletteSource.update();
    if (!this.flash) this.writeGrade();
  }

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
        if (this.dark) { /* no light */ } else if (isWork(p.prop.item) ? isDone(this.story.crew, p.prop.item) : p.prop.item === "sixthBarn" ? p.prop.variant === HEAVES : p.prop.item !== "heartLantern" || p.prop.variant) for (const l of lampsOf(p.prop.item, p.prop.facing)) { const x = p.x + l.a - l.b, y = p.y + (l.a + l.b) / 2 - l.z; lamps.push([Math.hypot(x - cx, y - cy), [x, y, l.r, 1]]); }
      }
      if (near === p.shown) continue;
      p.shown = near;
      if (near) this.redress(p); else for (const s of [...p.sprites, ...p.near]) s.visible = false;
      if (p.shadow) p.shadow.visible = near && !this.roams(p.prop);
    }
    this.seen = seen;
    for (const l of this.theatre.lamps()) lamps.push([-1, l]);
    const lights = this.gradeMesh.shader!.resources.grade.uniforms.uLights as Float32Array;
    // The first lamp is the villager's own.
    lights.fill(0, 4);
    lamps.sort((p, q) => p[0] - q[0]).slice(0, MAX_LAMPS - 1).forEach(([, l], i) => lights.set(l, i * 4 + 4));
  }

  private draw(): void {
    const s = this.scale, { w: width, h: height } = this.device;
    const left = this.cam.x - width / s / 2, top = this.cam.y - height / s / 2, ix = Math.floor(left), iy = Math.floor(top), w = this.target.width, h = this.target.height;
    const { ready, clouds } = this.store.getState(), drawn = this.chunks.update(ix, iy, w, h, ready ? (this.editing > 0 ? BUDGET.edit : BUDGET.idle) : BUDGET.load, !ready);
    this.drawn = drawn;
    if (this.editing > 0) this.editing--;
    Object.assign(this.viewRect, { x: ix, y: iy, w, h });
    if (ready || drawn === 1) this.cull(ix, iy, w, h);
    if (!ready && drawn === 1) {
      this.renderer.canvas.style.opacity = "1";
      this.store.setState({ ready: true });
      if (this.story.tale.step === 0) this.show("letter");
      if (process.env.NODE_ENV === "development") console.info(`island ready after ${Math.round(performance.now())} ms (${this.renderer.name})`);
    }
    if (!ready && drawn < 1) return; // still behind the loading screen
    this.view.position.set(-ix, -iy);
    this.chunks.shore.position.set(-ix, -iy);
    const water = this.waterMesh.shader!.resources.water.uniforms, grade = this.gradeMesh.shader!.resources.grade.uniforms;
    water.uOrigin.set([ix, iy]);
    water.uFrame = this.frame >> 1;
    water.uLow = this.low;
    grade.uOrigin.set([ix, iy]);
    grade.uCloud.set([4096 * 64 - Math.floor(this.drift.x), 4096 * 64 - Math.floor(this.drift.y)]);
    // Under an overcast sky there are no separate cloud shadows.
    grade.uCover = (clouds + this.climate.gale * 0.08) * (1 - Math.max(this.climate.rain, this.climate.snow, this.climate.ash));
    this.atlas.flush();
    this.renderer.render({ container: this.shoreScene, target: this.shoreMap, clear: true, clearColor: [1, 0, 0, 1] });
    this.renderer.render({ container: this.scene, target: this.target, clear: true, clearColor: [0, 0, 0, 1] });
    this.renderer.render({ container: this.gradeMesh, target: this.output, clear: true });
    const ox = -Math.round((left - ix) * s), oy = -Math.round((top - iy) * s);
    if (this.store.getState().light) (this.renderer.canvas as HTMLCanvasElement).style.transform = `translate(${ox / devicePixelRatio}px, ${oy / devicePixelRatio}px)`;
    this.blit.position.set(this.store.getState().light ? 0 : ox, this.store.getState().light ? 0 : oy);
    this.renderer.render({ container: this.screen, clear: true });
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.saveTimer);
    clearTimeout(this.toastTimer);
    if (this.doneList.length || this.undone.length) save(this.seed, this.world);
    this.abort.abort();
    this.cleanups.forEach((f) => f());
    this.sound.destroy();
    this.renderer.canvas.remove();
    this.chunks.destroy();
    this.scene.destroy({ children: true });
    this.flood.destroy();
    this.shoreScene.destroy({ children: true });
    this.gradeMesh.destroy();
    this.screen.destroy({ children: true });
    for (const t of [this.shoreMap, this.target, this.output]) t.destroy(true);
    this.paletteSource.destroy();
    this.cuts.forEach((t) => t.destroy(false));
    this.atlas.destroy();
    this.renderer.destroy();
    this.store.setState({ ready: false, act: null, selected: null, tool: { kind: "look" }, canUndo: false, canRedo: false, prompts: [], dialog: null, toast: null, scene: null, dakon: false });
  }
}
