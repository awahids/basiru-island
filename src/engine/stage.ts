import type { ItemId } from "../art/registry";
import { WOODS, type FourPick } from "./four";
import { ROAD, SIXTH } from "./ash";
import { postBy, type Stand } from "./daily";
import { DAM_AT } from "./dam";
import { CLINIC_AT, NODES, type NodeId, type Rule } from "./rule";
import { third, type YearBeat } from "./years";
import type { PersonId, Story } from "./story";
import type { SceneId } from "./tale";
import type { Weather } from "./weather";
import { family, helper, VOICE } from "./bonds";
import { ARUNIKA, BARNS, HILLTOP, MUSALA_AT, PALACE, SECOND } from "./world";

/** What is seen on the island while a scene is read. All places in tiles. `npm run check` wants a picture for every page of every scene. */
export type Who = PersonId | "me" | "buffalo" | "deer" | "stag" | "fawn" | number;
export type Act = {
  /** Eighths of a turn; toward the middle of the picture if left out. */
  dir?: number;
  /** Walks there. */
  to?: [number, number];
  /** Held above the ground, such as somebody who is carried. */
  z?: number;
  /** Carried over the head, or beside them. */
  hold?: ItemId; /** Which design of it; for a buffalo: with ribbons. */ look?: number;
  /** Rows of legs that cannot be seen: seated, asleep, or in the water. */
  sit?: number;
  pace?: number;
  /** Has a light. */
  lamp?: true;
};
type Actor = [Who, number, number, Act?];
export type Boat = { a: number; b: number; to?: [number, number]; dir?: number; pace?: number; /** Without a sail, with outriggers. */ small?: true; lamp?: true; /** Full of rice sacks. */ load?: true; /** Going under and coming up again. */ dive?: true; crew?: Who[] };
export type Shot = {
  /** The middle of the picture. */
  at: [number, number];
  cast?: Actor[];
  props?: [ItemId, number, number, number?, number?][];
  boats?: Boat[];
  /** How far the river has come out of its bed, in ground units, and whether the dam holds. */
  flood?: number; dam?: true; mud?: number;
  hour?: number; sky?: Weather; /** 0..1 ash in the air. */ ash?: number;
  /** It happened long ago, or somewhere else: paler, and warm. */
  memory?: true;
  /** Small lights that go from one place to another: a, b, height, and the same again. */
  motes?: [number, number, number, number, number, number][];
  /** Ribbons on all trees near the middle. */
  ribbons?: true;
  /** The thin new moon: a, b, height. */
  moon?: [number, number, number];
  /** Smoke over the mountain. */
  plume?: true;
  /** The land is parched, or lies under ash. Where much ash is in the air it always does. */
  dry?: true; grey?: true;
  /** A wall of ash comes in from the right. */
  wall?: true;
  /** Goro's inn is in the picture, in this shape. */
  inn?: 2 | 3;
  /** Height of the ground it is played on, if not wherever people happen to stand. */
  level?: number;
  /** The first green in the ash. */
  sprouts?: [number, number][];
  /** No lamp is lit anywhere. */ out?: true;
  /** People look up: the sky stands behind them. */ stars?: true;
  /** The rice the deer took is gone. */ eaten?: true;
  petals?: true; shake?: true; wide?: true;
  sound?: "drum" | "splash" | "trough" | "thunder" | "catch" | "place" | "oar";
};
type Pages = (Shot | 0)[];
/** 0 keeps the picture of the page before. */
type Ctx = { s: Pick<Story, "tale" | "rule" | "ash" | "four" | "years" | "people" | "life" | "fate" | "bonds">; r: Rule; m: { a: number; b: number }; /** Who speaks on each page. */ from: (string | null)[] };

// --- places and people -------------------------------------------------------------------------------------
const PLAZA: [number, number] = [50.4, 49.8], HEART: [number, number] = [49, 50], HALL: [number, number] = [62.4, 68.6], STORE: [number, number] = [44.6, 84.6], BEACH: [number, number] = [54, 110.4], PIER: [number, number] = [46.6, 111.4];
/** Haru's house by the lower fields, and the way in front of it. */
const DOOR: [number, number] = [81.2, 79.4], FIELD: [number, number] = [60, 90.6], POND: [number, number] = [61.8, 55.4];
const BRIDE = 37, GROOM = 38, GRAN = 32, RIKU = 33, SAMSU = 31, HUNTER = 24, KID = 25;
/** People of the islands who have no name in the story. */
const FOLK = [16, 17, 34, 18, 19, 35, 20, 21], REEF = [35, 26, 34, 16, 28, 21, 35, 18, 27, RIKU];
/** A half circle that is open toward the viewer. */
const crowd = (who: readonly Who[], [a, b]: readonly [number, number], r: number, act?: Act): Actor[] => who.map((w, i) => { const t = Math.PI * (0.78 + (1.44 * (i + 0.5)) / who.length), q = r + (i % 2) * 0.9; return [w, a + Math.cos(t) * q, b + Math.sin(t) * q, act]; });
/** The top of the hill on Arunika, on the side that is seen. */
const TOP: [number, number] = [HILLTOP.a + 0.1, HILLTOP.b + 0.1];
const row = (who: readonly Who[], a: number, b: number, da: number, db: number, act?: Act): Actor[] => who.map((w, i) => [w, a + da * i, b + db * i, act]);
const two = (p: Who, a: number, b: number, more: Partial<Shot> = {}): Shot => ({ at: [a, b], cast: [[p, a - 0.6, b + 0.5, { dir: 0 }], ["me", a + 0.6, b - 0.5, { dir: 2 }]], ...more });
/** Someone waves from the harbour of the far island. */
const FAR: [number, number] = [99.4, 160];
const wave: Shot = { at: FAR, hour: 20, memory: true, cast: [["sayo", 100.4, 160, { dir: 0, hold: "paperLantern", lamp: true }]], motes: [[104, 158, 4, 112, 150, 30]] };
const VILLAGE: Who[] = ["yuki", "mika", "kenji", "haru", "jiro", 17, 34, 19];

// --- the first story, and grandmother ---------------------------------------------------------------------
const sharing = (at: [number, number], who: PersonId, more: Partial<Shot> = {}): Pages => [two(who, ...at, more), 0, { ...two(who, ...at, more), hour: 18.9, motes: [[at[0] - 0.6, at[1] + 0.5, 22, at[0] + 0.6, at[1] - 0.5, 12]], sound: "catch" }];
const TALE: Record<string, (c: Ctx) => Pages> = {
  letter: () => [
    { at: [57.4, 60.4], hour: 21, memory: true, cast: [["sayo", 57, 60, { dir: 1 }], [27, 58.2, 60.8, { dir: 1 }]] },
    { at: [47.2, 114.6], hour: 6.2, memory: true, cast: [["yuki", 46.5, 112.8, { dir: 2 }]], boats: [{ a: 46.5, b: 117, to: [50, 131], crew: ["sayo"], pace: 16 }], sound: "oar" },
    { at: HALL, hour: 15, memory: true, props: [["sixthBarn", 61.6, 67.6, 3]], cast: [...crowd(VILLAGE, HALL, 2.6), ["sayo", 63.6, 70.2, { dir: 5 }]], sound: "trough" },
    { at: HEART, hour: 20, cast: [["yuki", 49.9, 50, { dir: 3 }]] },
    { at: [46.8, 109.4], hour: 8.5, cast: [["me", 46.5, 111, { to: [46.6, 107] }], ["kenji", 43.8, 108.8]], boats: [{ a: 46.5, b: 117, to: [38, 128], pace: 14 }] }],
  welcome: () => [
    two("yuki", ...PLAZA),
    { at: HEART, hour: 5.7, memory: true, cast: [["yuki", 49.9, 50, { dir: 3 }]] },
    { at: PLAZA, hour: 19, cast: [["haru", 49, 49.4, { dir: 1 }], ["mika", 51.6, 48.8, { dir: 1 }], ["jiro", 49, 51.2, { dir: 0 }], ["yuki", 51.8, 50.8, { dir: 2 }]], motes: [[49, 49.4, 14, 49, 49.4, 26], [51.6, 48.8, 14, 51.6, 48.8, 26], [49, 51.2, 14, 49, 51.2, 26], [51.8, 50.8, 14, 51.8, 50.8, 26]] },
    two("yuki", ...PLAZA)],
  "light:haru": () => { const p = sharing([82, 80], "haru", { props: [["flowers", 80.8, 81.2], ["flowers", 82.8, 81.6, 1], ["flowers", 83.6, 80, 2]] }); return [{ ...(p[0] as Shot), petals: true }, 0, p[2]]; },
  "light:jiro": () => [{ at: POND, hour: 6.4, memory: true, cast: [["jiro", 62.2, 54.6, { dir: 7 }]] }, { at: POND, cast: [["me", 62.4, 54.4, { dir: 7 }], ["jiro", 61, 55.8, { dir: 7 }]] }, sharing(POND, "jiro")[2]],
  "light:yuki": () => [{ at: PLAZA, cast: [["yuki", 50.2, 50, { dir: 1, to: [50.2, 51] }]] }, { at: [48.6, 65.4], hour: 21.5, props: [["stoneLantern", 45.4, 66], ["stoneLantern", 49.4, 64.4]], cast: [[17, 48, 63, { to: [46.8, 69], pace: 11 }]] }, sharing(PLAZA, "yuki")[2]],
  "light:mika": () => [{ at: [66, 87.4], hour: 18.2, memory: true, cast: [["mika", 65.2, 87, { dir: 1 }], [22, 66.6, 87.4, { dir: 3 }]] }, { at: [64.8, 91.4], cast: [["me", 64.4, 90.6], ["mika", 64.4, 92.4], [17, 64.4, 94]], props: [["sacks", 63.6, 91.6, 1]] }, sharing([64, 91], "mika")[2]],
  cold: () => [{ at: HEART, cast: [["me", 49.9, 50, { dir: 3 }]] }],
  dim: () => [{ at: HEART, cast: [["me", 49.9, 50, { dir: 3 }]], motes: [[49.9, 50, 10, 49.4, 50.4, 22], [49.9, 50, 10, 50.4, 50.2, 20], [49.9, 50, 10, 50.2, 49.4, 26], [49.9, 50, 10, 49.4, 49.6, 28]] }],
  question: () => [
    { at: HEART, hour: 19.4, cast: [["me", 49.9, 50, { dir: 3 }]], motes: [[49.9, 50, 10, 48.5, 50.5, 26], [49.9, 50, 14, 48.5, 50.5, 31], [49.9, 50, 6, 48.5, 50.5, 34], [49.9, 50, 18, 48.5, 50.5, 38]], sound: "catch" },
    { at: HEART, hour: 19.4, cast: [["me", 49.9, 50, { dir: 3 }], ["haru", 47.4, 49.4, { dir: 1 }], ["jiro", 48.6, 48.6, { dir: 1 }], ["yuki", 50.4, 48.6, { dir: 2 }], ["mika", 51.4, 49.8, { dir: 3 }]] }, 0],
  lit: ({ s }) => [
    { at: HEART, hour: 20, cast: [["me", 49.9, 50, { dir: 3 }]], petals: true, sound: "drum" },
    { at: [47.2, 113.6], hour: 6.4, cast: [["me", 46.6, 111, { dir: 2 }], ["kenji", 45.4, 110.4, { dir: 1 }]], boats: [{ a: 50, b: 121, to: [46.5, 116.6], pace: 12 }], sound: "oar" }, wave,
    ({ beauty: { at: [82, 80.4], hour: 9, petals: true, cast: [["me", 82, 80.6, { dir: 1 }]], props: [["flowers", 80.8, 81.4], ["flowers", 83, 81.6, 1], ["flowers", 83.6, 80, 2]] }, craft: { at: POND, hour: 6.6, cast: [["me", 62.4, 54.4, { dir: 7 }]] }, care: { at: HALL, hour: 17, cast: [...crowd(["haru", "jiro", 17, 26, "yuki"], HALL, 2), ["me", ...HALL, { dir: 1 }]] }, living: { at: [64.8, 91.4], hour: 8, cast: [["me", 64.4, 91, { dir: 0 }]], props: [["sacks", 63.4, 92, 1]] } } as Record<string, Shot>)[s.tale.reason ?? "care"],
    { at: HEART, hour: 21, cast: [["sayo", 49.9, 50, { dir: 3 }]], memory: true },
    { at: [80.4, 159], hour: 18, memory: true, cast: [["sayo", 80.4, 159.8, { dir: 5 }], ["nami", 81, 157.9, { dir: 1 }]] }],
  postcard: ({ s }) => [({ beauty: { at: [73, 158.6], memory: true, hour: 10, cast: [["sayo", 73, 159, { dir: 5 }], [22, 75, 160], [19, 71, 160]] }, craft: { at: FAR, memory: true, hour: 7, cast: [["sayo", 100.4, 160.6, { dir: 2, sit: 4 }]] }, care: { at: [80.4, 159], memory: true, hour: 19, cast: [["sayo", 80, 160.2, { dir: 1, sit: 4 }]], props: [["book", 81, 160.8]] }, living: { at: [80.4, 159], memory: true, hour: 18.6, props: [["bigPot", 81, 160.6]], cast: [["sayo", 79.8, 160, { dir: 0 }], [17, 82.4, 161], [34, 82.4, 159.8], [20, 80.4, 162]] } } as Record<string, Shot>)[s.tale.reason ?? "care"]],
  sit: () => [{ at: HEART, hour: 20.5, cast: [["me", 49.9, 50, { dir: 3 }]] }],
  "rank:1": () => [
    { at: [47.4, 106.4], cast: [["kenji", 46.6, 105.8, { dir: 5 }], ["yuki", 48.2, 107], ["me", 48.6, 106]], props: [["banner", 45, 106.6]] },
    { at: [46.8, 109], cast: [["laila", 46.5, 111.4, { to: [46.4, 106.8], pace: 14 }], ["kenji", 44.4, 108.2], ["yuki", 47.8, 107]] },
    { at: HALL, hour: 16, props: [["berugak", 62, 68]], cast: [["jiro", 60.8, 69.8, { dir: 0 }], [19, 63.6, 70, { dir: 4 }], ["yuki", 64.4, 68.6, { dir: 4 }]] }],
  "rank:2": () => [
    { at: [47.6, 113.6], wide: true, boats: [{ a: 58, b: 127, to: [50.6, 118], pace: 20 }, { a: 38, b: 128, to: [42, 118.4], pace: 18 }], cast: [["kenji", 46.5, 113, { dir: 2 }], ["me", 46.4, 111.2, { dir: 2 }]] },
    { at: [46.8, 109.4], cast: [["daeng", 46.5, 112.6, { to: [46.4, 107.6], pace: 13, hold: "book" }], ["kenji", 44.4, 108.4]] },
    { at: [47.2, 105.4], props: [["gapura", 46.6, 104]], cast: [["kenji", 45.4, 106], ["daeng", 48, 106.6], ["me", 48.6, 105.4]] }],
  // --- the second part
  view: () => [
    { at: [61, 15.6], wide: true, cast: [["me", 61, 16, { dir: 1 }]] },
    { at: [60, 15.4], cast: [["me", 60.6, 15.8, { dir: 5 }]], props: [["book", 59.5, 15.2]] },
    { at: [47.4, 114.4], hour: 18.6, memory: true, cast: [["sayo", 46.5, 112.6, { dir: 2 }]], boats: [{ a: 46.5, b: 117, to: [56, 130], crew: ["isamu"], pace: 15 }], sound: "oar" },
    { at: [SECOND.a + 0.4, SECOND.b + 0.4], hour: 21.5, memory: true, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }]] },
    { at: [47, 112.6], hour: 5.7, memory: true, cast: [["sayo", 46.5, 113, { dir: 2 }]] }],
  boat: () => { const now: Shot = { at: [46.8, 113.4], cast: [["kenji", 46, 111.8, { dir: 2 }], ["me", 47, 111.2, { dir: 2 }]], boats: [{ a: 46.5, b: 116.6, dir: 2 }] }; return [now, { at: [48, 116], memory: true, hour: 6.2, boats: [{ a: 47, b: 117, to: [52, 129], small: true, crew: ["sayo"], pace: 12 }], cast: [["kenji", 46.5, 113, { dir: 2 }]] }, now]; },
  nami: () => [
    { at: [80.6, 158.8], cast: [["nami", 80.4, 157.8, { dir: 1 }], ["me", 81, 160, { dir: 5 }]] }, wave, { ...wave, motes: [[118, 146, 40, 106, 156, 8], [104, 158, 4, 112, 150, 30]] },
    { at: [101, 160], hour: 6.4, memory: true, boats: [{ a: 103.6, b: 160, to: [118, 152], crew: ["sayo"], pace: 16 }], cast: [["nami", 100, 160, { dir: 0 }]] }],
  recipe: () => [two("nami", 80.6, 159.6), { at: [80.6, 159.4], hour: 18.5, memory: true, cast: [["sayo", 80.4, 160, { dir: 1, sit: 4 }], ["nami", 81, 158, { dir: 1 }]] }],
  chart: () => [two("goro", 72.8, 160, { props: [["book", 73.6, 161]] }), { at: FAR, hour: 7, memory: true, cast: [["sayo", 94, 160, { to: [100.4, 160], hold: "umbrella" }]] }, { at: [128, 150], ash: 0.4, boats: [{ a: 125, b: 152, to: [133, 146], crew: ["me"], pace: 12 }] }],
  isamu: () => [
    { at: [149.4, 134], cast: [["isamu", 149.4, 132.6, { dir: 1 }], ["me", 150, 135.2, { dir: 6 }]] },
    { at: [SECOND.a + 0.4, SECOND.b + 0.4], hour: 21, memory: true, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }]], motes: [[SECOND.a, SECOND.b, 26, SECOND.a - 12, SECOND.b - 9, 60]] },
    { at: [150, 144], hour: 22, memory: true, cast: [["isamu", 150, 144.4, { dir: 3 }]] },
    { at: [150.4, 131.6], hour: 17.5, props: [["longTable", 150.6, 131.8]], cast: [["isamu", 149.4, 130.8, { dir: 2 }], ["me", 151.8, 132.6, { dir: 5 }]] }],
  notebook: () => [two("isamu", 150, 131.6), { at: HEART, hour: 21, memory: true, cast: [["sayo", 49.9, 50, { dir: 3 }]], motes: [[48.5, 50.5, 30, 62, 58, 70]] }, two("isamu", 150, 131.6, { props: [["book", 150.8, 131.2]] })],
  relit: ({ s, from }) => { const by: Shot = { at: [SECOND.a + 0.6, SECOND.b + 0.8], hour: 19.4, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }], ["me", SECOND.a + 2.5, SECOND.b + 0.9, { dir: 4 }]] }; return [...from.slice(2).map((): Shot => (s.tale.word === "gentle" ? { ...by, props: [["book", SECOND.a + 1.6, SECOND.b + 2.4]] } : by)), { ...by, petals: true, sound: "drum" }, { at: [151, 146], hour: 19.4, wide: true, cast: [["isamu", 150, 143.8, { dir: 2 }], ["me", 149.8, 142, { dir: 2 }]], boats: [{ a: 160, b: 158, to: [151.4, 147.6], crew: ["sayo"], pace: 18, lamp: true }], sound: "oar" }]; },
  reunion: ({ from }) => { const met: Shot = { at: [150, 137.6], hour: 19, cast: [["sayo", 149.6, 138.2, { dir: 7 }], ["isamu", 150.4, 136.8, { dir: 3 }], ["me", 151.6, 138.6]] }, held: Shot = { ...met, cast: [["sayo", 149.8, 137.7, { dir: 7 }], ["isamu", 150.1, 137.3, { dir: 3 }], ["me", 151.6, 138.6]], petals: true }; return from.map((_, i): Shot => (i < 3 ? { at: [150, 140.6], hour: 19, cast: [["sayo", 150, 143, { to: [149.8, 141.2], pace: 10 }], ["me", 150.2, 139.6, { dir: 2 }]] } : i < from.length - 2 ? met : i < from.length - 1 ? held : { at: [150, 141.4], hour: 19, cast: [["sayo", 150.2, 142.4, { dir: 5 }], ["me", 149.8, 140.8, { dir: 2 }], ["isamu", 150.4, 138, { dir: 2 }]] })); },
  chat: () => [two("sayo", 50.8, 49.2)],
};

// --- the year as leader -------------------------------------------------------------------------------------
const TEN: Actor[] = crowd(["yuki", "mika", "haru", "kenji", 16, 17, 34, 19, 20, 21], [72, 72.4], 2.7);
const night = { hour: 21.6, sky: "rain" as const };
const COUNCIL: Who[] = ["yuki", "mika", "kenji", "jiro", 17, 34, 19, 35, 20, 16];
const hall = (more: Partial<Shot> = {}, who: Who[] = COUNCIL): Shot => ({ at: HALL, hour: 19, cast: [...crowd(who, HALL, 3), ["me", HALL[0] + 0.4, HALL[1] + 0.4, { dir: 5 }]], ...more });
/** Whoever is blamed for the missing rice. */
const blamed = (r: Rule): PersonId => (r.picks.boats === "refuse" ? "ren" : "aoi");
const jiroSafe: Shot = { at: [76.4, 55.2], hour: 5.6, cast: [["jiro", 77.4, 54.8, { dir: 1, sit: 5 }], ["yuki", 75.8, 54.6, { dir: 0, lamp: true }], [16, 79, 55, { dir: 4, lamp: true }], ["me", 74.8, 55, { dir: 0 }]] };
const RULE: Record<NodeId, (c: Ctx) => Pages> = {
  seal: () => [two("yuki", ...PLAZA), { at: HALL, hour: 17, memory: true, cast: [...crowd(COUNCIL, HALL, 2.8), ["sayo", ...HALL, { dir: 1 }]] }, two("yuki", ...PLAZA), 0],
  budget: () => [
    { at: [60.4, 69.4], cast: [["yuki", 59.8, 69.8, { dir: 0 }], ["me", 61.4, 70, { dir: 4 }]], props: [["book", 60.6, 70.6]] },
    { at: DOOR, cast: [["haru", 83, 80.6, { dir: 5 }], [GRAN, 81.6, 79.4, { dir: 1 }]] },
    { at: [60.8, 68.6], cast: [["yuki", 59.8, 69.8, { dir: 7 }], ["me", 61.4, 70, { dir: 6 }], ["mika", 61, 67.6, { dir: 3 }], ["kenji", 62.2, 67.4, { dir: 3 }], ["haru", 63.2, 68.2, { dir: 3 }]], props: [["book", 60.6, 70.6]] }],
  tax: () => [two("jiro", ...POND), { at: POND, cast: [["jiro", 61.2, 55, { dir: 1 }], ...crowd([16, 17, 19, 20, 21, 18], [60.8, 54.6], 1.7, { dir: 1 }), ["me", 62.8, 56.6, { dir: 5 }]] }, 0],
  share: () => [{ at: [59, 102.4], cast: [["jiro", 58, 102], ["me", 59.6, 103.4], [18, 60.8, 101.4, { dir: 6 }]] }, { at: POND, cast: [["jiro", 61.2, 55, { dir: 1 }], ...crowd([16, 17, 19, 20], [60.8, 54.6], 1.7, { dir: 1 }), ["me", 62.8, 56.6, { dir: 5 }]] }],
  inn: () => [
    { at: [44.6, 108.6], cast: [["kenji", 43.8, 108.4, { dir: 0 }], ["me", 45.6, 109, { dir: 4 }]] },
    { at: [46.6, 110], cast: [[RIKU, 46.3, 110.6, { dir: 2 }], ["kenji", 45, 108.4, { dir: 1 }]], props: [["sacks", 47, 109.4, 0]] },
    { at: [62, 103.4], ribbons: true, cast: [["haru", 61.2, 103.2, { dir: 1 }], ["me", 62.8, 103.8, { dir: 4 }]] },
    { at: [44.6, 108.6], hour: 17.4, cast: [["kenji", 43.8, 108.4, { dir: 0 }], ["me", 45.6, 109, { dir: 4 }]], boats: [{ a: 46.5, b: 116.6, dir: 2 }] }],
  storm: ({ m }) => [
    { at: [m.a + 2.6, m.b + 0.4], ...night, props: [["wreck", m.a + 4.4, m.b + 1.8, 0], ["wreck", m.a + 3.2, m.b - 2.4, 1]], sound: "drum" },
    { at: DOOR, ...night, flood: 235, cast: [["yuki", 83.4, 81.4, { dir: 4, lamp: true }], ["haru", 81.6, 80.6, { dir: 5 }], [GRAN, 80.6, 78.6, { dir: 0 }], [17, 84, 79.8, { dir: 4 }]], sound: "splash" },
    { at: [DAM_AT.a - 1.2, DAM_AT.b + 0.6], ...night, flood: 60, dam: true, shake: true, props: [["dam", DAM_AT.a, DAM_AT.b, 0, 1]], cast: [["mika", 86, 77.8, { dir: 0 }], ...row([16, 19, 21, 20], 86.4, 73.2, 0, 1.1, { dir: 0 }), [18, 84.8, 78.8, { dir: 0, lamp: true }]], sound: "thunder" },
    { at: [52, 121.4], ...night, wide: true, boats: [{ a: 52, b: 121.6, dir: 0, dive: true, lamp: true, crew: ["jiro"] }], sound: "splash" },
    { at: [72, 72.4], ...night, flood: 330, cast: [...TEN.map(([w, a, b, x], i): Actor => [w, a, b, i % 3 ? x : { ...x, lamp: true }]), ["me", 72.4, 72.8, { dir: 5 }]] }],
  dawn: ({ r }) => r.picks.storm === "dam" ? [
    { at: [DAM_AT.a - 1.2, DAM_AT.b + 0.6], hour: 5.6, sky: "clear", flood: 46, dam: true, props: [["dam", DAM_AT.a, DAM_AT.b, 0, 1]], cast: [["me", 86.2, 76.4, { dir: 0 }], ["mika", 86, 77.8, { dir: 0 }], ...row([16, 19, 21], 86.4, 73.2, 0, 1.1, { dir: 0 })] },
    { at: DOOR, hour: 5.8, sky: "clear", flood: 170, cast: [["haru", 82.4, 80.6, { dir: 1 }], [GRAN, 83.2, 79.8, { dir: 1, sit: 4 }], ["me", 85, 82, { dir: 5 }]] }, { ...jiroSafe, sky: "clear" }]
    : r.picks.storm === "sea" ? [
      { at: [54, 115.4], ...night, cast: [...row([16, 17, 34, 19, "kenji", 20, 21, "yuki", 18], 54, 107.6, 0, 0.56, { dir: 2 }), ["me", 54, 115.6, { dir: 2, sit: 11 }], ["jiro", 54.6, 116.6, { dir: 6, sit: 12, lamp: true }]], boats: [{ a: 58, b: 120, dir: 1, dive: true }], sound: "splash" },
      { at: BEACH, hour: 4.9, sky: "clear", cast: [["jiro", 53.8, 110.4, { dir: 0, sit: 5 }], ["me", 55.2, 111, { dir: 4, sit: 4 }], ["kenji", 52.6, 108.8]], props: [["campfire", 55, 109.4]] },
      { at: DOOR, hour: 5.8, sky: "clear", flood: 260, props: [["dam", DAM_AT.a, DAM_AT.b, 1, 1]], cast: [["haru", 82.4, 80.6, { dir: 1 }], [GRAN, 83.2, 79.8, { dir: 1, sit: 4 }]] }]
      : [
        { at: DOOR, ...night, flood: 300, shake: true, cast: [["me", 82.6, 79.8, { to: [81.6, 85.6], pace: 9, lamp: true }], [GRAN, 82.5, 79.7, { z: 9, sit: 6, to: [81.5, 85.5], pace: 9 }], ["haru", 84, 79.6, { to: [83, 85.2], pace: 9, lamp: true }]], sound: "thunder" },
        { at: [DAM_AT.a - 1.6, DAM_AT.b + 0.6], hour: 4.9, sky: "rain", flood: 300, props: [["dam", DAM_AT.a, DAM_AT.b, 1, 1], ["wreck", 84.6, 78.6, 0]], cast: [["mika", 85.6, 76.6, { dir: 0 }], ["me", 84.4, 77.8, { dir: 0 }]] }, { ...jiroSafe, sky: "clear" }],
  shelter: ({ m }) => {
    const inside: Shot = { at: [m.a + 3.6, m.b + 0.2], hour: 5.4, sky: "clear", cast: [...row([17, 34, 26, 35], m.a + 3, m.b - 1.8, 0, 0.8, { dir: 0, sit: 4 }), ...row([19, "haru", GRAN, 28, 20], m.a + 4.4, m.b - 1.6, 0, 0.9, { dir: 4, sit: 4 }), ["hamid", m.a + 3, m.b + 2, { dir: 0 }], ["me", m.a + 5.4, m.b + 1.6, { dir: 4 }]] };
    return [inside, 0, { at: [m.a + 3, m.b - 0.4], hour: 23.4, sky: "rain", cast: [["hamid", m.a + 2.9, m.b - 1.2, { dir: 4, lamp: true }]], props: [["wreck", m.a + 4.4, m.b + 1.8, 0]], sound: "drum" },
      { at: [48, 116.6], hour: 23.4, sky: "rain", cast: [["jiro", 50, 120.4, { dir: 5, to: [47.4, 116], pace: 7, sit: 12, lamp: true }]], sound: "drum" }, { ...inside, hour: 6 }];
  },
  loan: ({ r }) => {
    const pier: Shot = { at: [46.8, 110], cast: [["goro", 46.4, 109.4, { dir: 5 }], ...row([16, 17, 18, 19], 45.8, 111, 0, 0.9, { dir: 6 }), ...row([20, 21, 35, 16], 47.2, 111, 0, 0.9, { dir: 6 }), ["me", 46, 107.4, { dir: 1 }]], boats: [{ a: 50.4, b: 116, dir: 2 }, { a: 42.6, b: 116, dir: 2 }], props: [["sacks", 48.8, 108.6, 2]] };
    return [{ at: DOOR, sky: "clear", mud: r.picks.storm === "dam" ? 170 : 270, props: [["wreck", 82.6, 82, 0], ["wreck", 84.8, 80.4, 1], ...(r.picks.storm === "dam" ? [] : [["dam", DAM_AT.a, DAM_AT.b, 1, 1] as [ItemId, number, number, number, number]])], cast: [["haru", 82, 80.6, { dir: 4 }], [17, 83.8, 81.4, { dir: 4 }], [19, 84.6, 79.4, { dir: 2 }], ["mika", 81.8, 82.6, { dir: 0 }]] },
      pier, { at: [46.8, 110], memory: true, cast: [["sayo", 46.2, 108, { dir: 1 }], ["goro", 46.6, 110.2, { dir: 5 }], ["yuki", 45, 107.4, { dir: 0 }]], boats: [{ a: 46.5, b: 116.6, dir: 2 }] },
      { ...pier, cast: [["goro", 46.4, 109, { dir: 5 }], ["me", 46.2, 107.6, { dir: 1 }], ...crowd(["yuki", "mika", "kenji", "haru", 34, 17], [46.4, 107], 2)] }];
  },
  boats: () => {
    const raft: Boat[] = [{ a: 54, b: 115.8, small: true, dir: 2, crew: REEF.slice(0, 5) }, { a: 56.4, b: 115.8, small: true, dir: 2, crew: REEF.slice(5) }];
    return [
      { at: [51, 107.8], cast: [["kenji", 50.6, 105.6, { to: [53.6, 109.6] }], ["me", 49.6, 105, { to: [52.4, 109.2] }]], boats: raft },
      { at: [55, 112.6], cast: [["aoi", 54.8, 112.2, { dir: 6, sit: 5 }], ["kenji", 53.4, 109.2, { dir: 1 }], ["me", 55, 109, { dir: 2 }]], boats: raft },
      { at: [54, 110], cast: [["mika", 53, 109.6, { dir: 0 }], ["me", 54.6, 110.2, { dir: 4 }], ["kenji", 52.2, 108.2], ["aoi", 54.8, 112.2, { dir: 6, sit: 5 }]], boats: raft },
      { at: [55, 112], cast: [["aoi", 54.8, 112.2, { dir: 6, sit: 5 }], ["me", 55, 110, { dir: 2 }], ["mika", 53, 109, { dir: 1 }], ["kenji", 52, 108.4, { dir: 1 }]], boats: raft }];
  },
  list: () => [{ at: BEACH, cast: [["aoi", 54, 110.6, { dir: 6 }], ...crowd(REEF, [54.4, 111], 2, { dir: 6 }), ["me", 54.6, 108.8, { dir: 2 }]] }, { at: [54.2, 109.8], cast: [["aoi", 54, 110.4, { dir: 6 }], ["me", 54.6, 109, { dir: 2 }]] }],
  beach: ({ r }) => r.picks.boats === "refuse" ? [
    { at: BEACH, hour: 23, props: [["campfire", 54.2, 110.2]], cast: crowd(["aoi", ...REEF], [54.4, 110.4], 1.9, { sit: 7 }) },
    { at: BEACH, hour: 6.6, props: [["book", 54.4, 110.6]], cast: [["me", 53.2, 109.6, { dir: 1 }]] }]
    : r.picks.boats === "all" ? [
      { at: BEACH, cast: [["aoi", 54, 110.2, { dir: 6 }], ...crowd(REEF, [54.4, 111], 2, { dir: 6 }), ["me", 54.6, 108.8, { dir: 2 }], ["mika", 52.4, 108.8, { dir: 1 }]] },
      { at: HALL, hour: 18.6, props: [["longTable", 62.6, 68.8], ["bigPot", 60.2, 69.4]], cast: [["mika", 60.8, 70.4, { dir: 7 }], ...row([35, 26, 34, 28, 16], 60.8, 67.6, 1, 0, { dir: 2, sit: 4 }), ["aoi", 64.4, 70.2, { dir: 5, sit: 4 }]] }]
      : [
        { at: BEACH, cast: [...row(["aoi", 26, 35, 28, 34, 27], 51.8, 109.6, 0.8, 0, { dir: 1 }), ...row([RIKU, 16, 21, 18, 20], 55.6, 111, 0.8, 0, { dir: 5 }), ["me", 54.4, 108.4, { dir: 2 }]] },
        { at: [54.6, 113.4], hour: 17.8, cast: [["aoi", 54.4, 111.8, { dir: 2 }], ["me", 53, 110, { dir: 1 }]], boats: [{ a: 56, b: 116, to: [66, 127], crew: [RIKU, 16, 21, 18], pace: 13 }], sound: "oar" }],
  opening: ({ r }) => {
    const front = { at: [56, 104.6] as [number, number], hour: 17.6, inn: (r.picks.inn === "terms" ? 3 : 2) as 2 | 3 }, at: Shot = { ...front, cast: [["goro", 56, 103.7, { dir: 2 }], ["me", 57.4, 105.4, { dir: 5 }], ["kenji", 53.6, 104.4, { dir: 0 }], ["haru", 59.4, 104.2, { dir: 4 }], [RIKU, 54.6, 106, { dir: 7 }], [17, 58.2, 106.4], [34, 55.8, 107], [26, 57.2, 107.4]] };
    return [{ ...at, petals: true, sound: "drum" }, at, { ...front, cast: [[RIKU, 55, 106.6, { to: [55.8, 103.8], pace: 9, hold: "sacks" }], ["kenji", 57.6, 105.4, { dir: 4 }], ["me", 58.4, 106.2, { dir: 5 }]] }, { ...front, at: [60.4, 104.6], hour: 18, cast: [["haru", 60.4, 104.4, { dir: 6 }], ["me", 61.4, 105.8, { dir: 5 }]], props: r.picks.inn === "terms" ? [["ribbon", 59.6, 105.4]] : [["stump", 59.4, 105.6], ["stump", 61.4, 103.6], ["stump", 59.6, 103.4]] }, { ...at, hour: 20.4, sound: "catch" }];
  },
  theft: ({ r }) => [
    { at: STORE, cast: [["mika", 44.6, 84, { dir: 2 }], ["me", 45.8, 85.6, { dir: 5 }]], props: [["sacks", 44.4, 86.4, 0]] },
    { at: HALL, cast: [[blamed(r), 63.6, 69.8, { dir: 5 }], ...crowd([16, 17, 34, 19, 20, 35, 21], [61.6, 67.8], 1.8, { dir: 1 })] },
    { at: STORE, hour: 17.4, cast: [["mika", 44.8, 84.4, { dir: 1 }], ["me", 46, 85.4, { dir: 5 }], ...row([16, 17, 34, 19], 47.6, 82.6, 0, 1, { dir: 4 })] }],
  night: ({ r }) => [
    r.picks.theft === "search" ? two(blamed(r), 51, 104.6, { hour: 22.4 }) : { at: STORE, hour: 23.2, cast: [["me", 44.4, 86.6, { dir: 6, sit: 5, ...(r.picks.theft === "open" ? { lamp: true as const } : {}) }]], props: [["sacks", 44.6, 85.6, 1]] },
    { at: STORE, hour: 23.2, cast: [["haru", 44.2, 84.4, { to: [45.6, 83.6], pace: 7, hold: "sacks" }], ["me", 44.4, 86.6, { dir: 6, sit: 5 }]], props: [["sacks", 44.6, 85.6, 1]] },
    { at: STORE, hour: 23.2, cast: [["haru", 45.2, 83.8, { dir: 2, hold: "sacks" }], ["me", 45.4, 85.8, { dir: 6 }]] },
    { at: DOOR, hour: 19, memory: true, cast: [["haru", 82, 80.4, { dir: 5 }], [GRAN, 81.2, 79.6, { dir: 1, sit: 4 }]], props: [["sacks", 83, 79.6, 0]] },
    { at: STORE, hour: 23.2, cast: [["haru", 45.2, 84.2, { dir: 2 }], ["me", 45.4, 85.6, { dir: 6 }]], props: [["sacks", 46.2, 84.6, 0]] }],
  hall: ({ r }) => r.picks.night === "quiet" ? [{ at: STORE, hour: 10, cast: [["mika", 44.6, 84.4, { dir: 0 }], ["me", 46.2, 85.2, { dir: 4 }]], props: [["book", 45.4, 84.8]] }]
    : r.picks.night === "law" ? [hall({ cast: [...hall().cast!, ["haru", 61.6, 69.2, { dir: 0 }]] }), { at: [60.4, 66.6], hour: 19, cast: [...hall().cast!, [GRAN, 59.6, 66, { dir: 1 }], ["haru", 61.6, 69.2, { dir: 5 }]] }]
      : [hall({ cast: [...hall().cast!, ["haru", 61.8, 69.4, { dir: 0 }]] }), { at: HALL, hour: 19, props: [["sacks", 62.4, 69.6, 2]], cast: [["haru", 61, 70, { dir: 0 }], ["me", 60.6, 69, { dir: 0 }], ["jiro", 66, 68.4, { to: [63.8, 69.2], pace: 8, hold: "sacks" }], ["kenji", 66.8, 69.8, { to: [64, 70.4], pace: 8, hold: "sacks" }], ...crowd(["yuki", "mika", 17, 34, 19, 35], HALL, 3)], sound: "place" }],
  rival: ({ from }) => from.map((f, i): Shot => i === 0 ? two("yuki", ...PLAZA, { hour: 17.6, sky: "snow" }) : { ...hall({ hour: 18, sky: "snow" }), cast: [...crowd(COUNCIL, HALL, 3), ["me", 63.4, 70.2, { dir: 5 }], ["ren", f === "aoi" ? 60.8 : 62.2, f === "aoi" ? 69.6 : 68.4, { dir: 1 }], ...(f === "aoi" ? [["aoi", 62.4, 68.6, { dir: 1 }] as Actor] : [])] }),
  whom: () => [{ at: HALL, hour: 18.4, sky: "snow", cast: [...crowd(COUNCIL, HALL, 3), ["me", 63.4, 70.2, { dir: 5 }], [GRAN, 59.8, 66.2, { to: [62, 68.6], pace: 7 }]] }, 0],
  count: ({ from, r }) => {
    const tally: Shot = { at: HALL, hour: 18.6, sky: "snow", props: [["longTable", 62.4, 69]], cast: [...crowd(["mika", "kenji", "jiro", 17, 34, 19, 35, 20, 16], HALL, 3.2), ["yuki", 62.2, 67.9, { dir: 2 }], ["me", 64.6, 70.4, { dir: 5 }], ["ren", 60.4, 70.6, { dir: 6 }]] };
    const last = from.at(-1);
    if (r.picks.whom === "council") return [{ at: HALL, hour: 19, sky: "snow", props: [["longTable", 62.4, 69]], cast: [["kenji", 62.2, 67.9, { dir: 2 }], ...crowd(["yuki", "mika", "jiro", "haru", 17, 34], HALL, 2.4), ["me", 64.4, 70.2, { dir: 5 }]] }, { ...hall({ hour: 19.4 }), petals: true }];
    if (last === "pen") return [tally, 0, { ...two("yuki", ...HALL, { hour: 19 }), petals: true, sound: "drum" }, wave];
    if (last === "yuki") return [tally, 0, { at: [54, 72.4], hour: 21, sky: "snow", wide: true, cast: [["me", 58, 71.6, { to: [51, 72.4], pace: 9, lamp: true }]] }, two("yuki", ...PLAZA, { hour: 9 })];
    return [tally, 0, two("ren", ...HALL, { hour: 19, sky: "snow" }), { at: HALL, hour: 19, sky: "snow", cast: [...crowd(["yuki", "mika", "kenji", "jiro", "haru", 17, 34, 19, 35, 20], HALL, 2.8), ["ren", ...HALL, { dir: 1 }], ["me", 63.6, 70, { to: [66.4, 71.6], pace: 8 }]] }];
  },
};
/** Lines that are only there on some islands have a picture of their own, by scene and speaker. */
const EXTRA: Record<string, (c: Pick<Ctx, "m">) => Shot> = {
  "ash:noon:hamid": ({ m }) => ({ at: [m.a + 3, m.b - 0.4], hour: 13, ash: 1, cast: [["hamid", m.a + 2.9, m.b - 1.2, { dir: 4, lamp: true }], [27, m.a + 4.2, m.b + 0.6, { dir: 5 }]], sound: "drum" }),
  "ash:board:daeng": () => ({ at: [46.8, 109.6], hour: 13, ash: 1, cast: [["daeng", 46.2, 108.6, { dir: 0, hold: "book", lamp: true }], ["me", 47.6, 107.6, { dir: 3 }]], boats: [{ a: 46.5, b: 116.6, dir: 2, lamp: true, load: true }] }),
  "ash:winter:laila": () => ({ at: [62.4, 68.8], hour: 19, ash: 0.45, sky: "snow", props: [["campfire", 62.4, 69]], cast: [["laila", 63.6, 70.2, { dir: 4 }], ...crowd(REFUGE, HALL, 2.6, { sit: 3 })] }),
  "four:wed:laila": ({ m }) => guests(m, {}, [[BRIDE, m.a + 4.9, m.b + 0.7, { dir: 0 }], ["laila", m.a + 5.2, m.b + 1.9, { dir: 5 }], [GROOM, m.a + 4.6, m.b - 0.9, { dir: 0 }]]),
  "four:wed:ren": ({ m }) => guests(m, {}, [["ren", m.a + 5.2, m.b + 0.3, { dir: 4 }], [BRIDE, m.a + 4.9, m.b + 0.7, { dir: 0 }], [GROOM, m.a + 4.6, m.b - 0.9, { dir: 0 }]]),
  "four:eid:daeng": () => ({ at: [48, 113.6], hour: 7.4, wide: true, boats: [{ a: 46.5, b: 117, dir: 6 }, { a: 51, b: 117.4, dir: 6 }, { a: 42, b: 117.6, dir: 6 }, { a: 55.6, b: 116.6, dir: 6, small: true }, { a: 59.6, b: 117, dir: 6, small: true }, { a: 48.6, b: 121.6, dir: 6 }, { a: 44, b: 122, dir: 6 }], cast: [["daeng", 46.4, 112, { dir: 2, hold: "book" }]] }),
};
/** Consequences that are told before a scene begins, by the answer that caused them. */
const ECHO: Record<string, Shot> = {
  "budget:granary": { at: [74.4, 82.2], hour: 8, cast: [...row([17, 34, 16, 26, 19], 73, 82.6, 0.9, 0.2, { dir: 5 }), ["mika", 75.6, 81.8, { dir: 2 }]], props: [["sacks", 72.4, 82, 2]] },
  "budget:harbour": { at: [46.8, 112.6], wide: true, boats: [{ a: 57, b: 124, to: [50.4, 117], pace: 16 }, { a: 42.6, b: 116, dir: 2 }], cast: [["kenji", 46.5, 112.8, { dir: 2 }], ...row([16, 18], 46, 110, 0.6, 0.8)], props: [["sacks", 48.4, 109, 2]] },
  "budget:clinic": { at: [CLINIC_AT.a + 1, CLINIC_AT.b + 2.2], cast: [[22, CLINIC_AT.a - 0.6, CLINIC_AT.b + 2.1, { dir: 1 }], ...row([17, 34, GRAN, 19, 20], CLINIC_AT.a + 0.6, CLINIC_AT.b + 2.2, 0.9, 0.25, { dir: 1 }), ["haru", CLINIC_AT.a + 1.6, CLINIC_AT.b + 4, { dir: 6 }]] },
  "tax:scaled": { at: [48, 115], cast: [["kenji", 46.5, 112.8, { dir: 1 }]], boats: [{ a: 50, b: 117, to: [60, 129], crew: [35, 21], pace: 13 }, { a: 47, b: 118.6, to: [55, 131], crew: [20], pace: 13 }] },
  "share:all": { at: DOOR, hour: 8, mud: 330, props: [["wreck", 82.6, 81, 0], ["wreck", 84, 83, 1], ["wreck", 80, 83.4, 0], ["rocks", 85.6, 82]], cast: [["jiro", 83, 82.4, { dir: 5 }]] },
  "share:limit": { at: POND, cast: [["jiro", 61.6, 55.2, { dir: 1, hold: "book" }], [17, 63, 56.4, { dir: 5 }]] },
  "inn:yes": { at: [55, 103.6], hour: 17, cast: [...row([22, 23, 35, 16], 53.6, 104, 0.9, 0.2, { dir: 1 }), ["kenji", 57.6, 104.6, { dir: 4 }], [19, 58.6, 105, { dir: 4 }]] },
  "inn:no": { at: [47.6, 114.6], hour: 6.6, boats: [{ a: 46.5, b: 117, to: [52, 131], crew: [RIKU], pace: 13 }], cast: [["kenji", 46.5, 113, { dir: 2 }]], sound: "oar" },
  "inn:terms": { at: [60, 107.6], hour: 7, props: [["cedar", 58, 106.8, 0], ["cedar", 59.6, 107.2, 1], ["cedar", 61.2, 107, 2], ["cedar", 62.8, 107.4, 0]], cast: [["goro", 60, 109.4, { dir: 6 }]] },
  "loan:borrow": { at: [46.8, 110], hour: 15, cast: [[23, 46.4, 110.4, { to: [46.4, 113], pace: 6 }], ["kenji", 44.6, 108.2, { dir: 0 }], ["me", 47.4, 107.4, { dir: 2 }]] },
  "loan:refuse": { at: DOOR, cast: [["haru", 82, 80.6, { dir: 4 }], [19, 83.2, 79.4, { dir: 4 }], ["kenji", 82.4, 82, { dir: 5 }], [GRAN, 84, 81.4, { dir: 4 }]], petals: true },
  "loan:doors": { at: HALL, hour: 18.6, props: [["longTable", 62.4, 68.8]], cast: [...row([17, 34, 26, 19, "haru"], 60.8, 67.6, 1, 0, { dir: 2, sit: 4 }), ...row([20, 35, "jiro", 28], 61, 70.4, 1, 0, { dir: 6, sit: 4 })] },
  "boats:all": { at: STORE, hour: 15, sky: "snow", props: [["wreck", 44.6, 86.8, 0], ["wreck", 43.6, 87.4, 1]], cast: [["aoi", 46, 85.6, { dir: 4 }], ...row([35, 34, 16, 21], 48.6, 83, 0, 1, { to: [46.2, 86], pace: 5, hold: "wreck" })] },
  "boats:limit": { at: [51, 103.6], hour: 18, cast: [["aoi", 51, 103.8, { dir: 1 }]], props: [["book", 52, 104.4]] },
};
let echoes: Map<string, string> | null = null;
/** Which answer a told consequence belongs to. */
function echoOf(text: string): string {
  echoes ??= new Map(Object.entries(NODES).flatMap(([node, n]) => (n.choices?.({ picks: {} } as Rule) ?? []).flatMap((c) => (c.later ? [[c.later.echo, `${node}:${c.id}`] as [string, string]] : []))));
  return echoes.get(text) ?? "";
}
const LOW: Record<string, Shot> = {
  food: { at: HALL, hour: 18, props: [["bigPot", 62.4, 68.6]], cast: [["mika", 61.4, 68.2, { dir: 0 }], ...row([17, 34, 26, 19, 20], 64, 68, 0.3, 1, { dir: 4 })] },
  purse: { at: PLAZA, cast: [["yuki", 50, 49.8, { dir: 1 }], ["me", 51.4, 50.8, { dir: 5 }]], props: [["book", 50.6, 51]] },
  joy: { at: [46.8, 109.4], hour: 17.6, cast: [["kenji", 46.2, 110.6, { dir: 6 }], ["haru", 48.4, 107.4, { dir: 2 }], [17, 45.4, 108.4, { dir: 1 }], [34, 46.6, 108.2, { dir: 2 }], [26, 47.2, 108.8, { dir: 2 }]], props: [["sacks", 44.8, 109.4, 1]] },
  nature: { at: [75.4, 58.4], mud: 40, cast: [["jiro", 75, 58, { dir: 0 }], ["me", 73.8, 59.2, { dir: 0 }]] },
};

// --- the ash year ---------------------------------------------------------------------------------------------
const SALIM: [number, number] = [167.4, 75.4], YARD: [number, number] = [PALACE.a + 1, PALACE.b + 5.6], SIX: [number, number] = [SIXTH.a + 1, SIXTH.b + 0.8], BARN: [number, number] = [BARNS.a + 2.6, BARNS.b + 2.6];
const REFUGE: Who[] = [35, 34, 26, 16, 22, 27, 21, 28, 18];
const dark = { hour: 13, ash: 1 };
const yard = (more: Partial<Shot> = {}): Shot => ({ at: YARD, ...dark, cast: [["rahman", YARD[0], YARD[1] - 0.4, { dir: 1, lamp: true }], ["me", YARD[0] + 1.2, YARD[1] + 0.6, { dir: 5 }], ["sayo", YARD[0] + 2.4, YARD[1] - 0.2, { dir: 4 }], ["isamu", YARD[0] - 1, YARD[1] + 1, { dir: 7 }], ...crowd(REFUGE, [YARD[0], YARD[1] - 0.2], 3, { sit: 4 })], ...more });
const kin = (more: Partial<Shot> = {}): Shot => ({ at: BARN, ...dark, props: [["trough", BARN[0] - 1.6, BARN[1] + 1.4]], cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 0, lamp: true }], ["sayo", BARN[0] + 1.2, BARN[1] - 0.2, { dir: 4 }], ["isamu", BARN[0] + 1.6, BARN[1] + 1.4, { dir: 4 }], ["me", BARN[0], BARN[1] + 2, { dir: 6 }]], ...more });
const POT: [number, number] = [52, 90.4];
const pot = (more: Partial<Shot> = {}): Shot => ({ at: POT, hour: 17, ash: 0.45, props: [["bigPot", 51.8, 90]], cast: [["nami", 51, 89.6, { dir: 0 }], ["me", 52.8, 91.4, { dir: 5 }], ...crowd([...REFUGE, "haru", 17, 19], POT, 2.8, { sit: 3 })], ...more });
const raise = (stage: number, more: Partial<Shot> = {}): Shot => ({ at: SIX, ...(stage < 5 ? { grey: true as const } : {}), props: [["sixthBarn", SIXTH.a, SIXTH.b, stage]], cast: [["siti", 240.6, 47.4, { dir: 5 }], ["sayo", 238.6, 47.7, { dir: 6 }], ["kenji", 240.5, 46.4, { dir: 4 }], ["salim", 240.6, 45.2, { dir: 3 }], ["me", 239.7, 47.9, { dir: 6 }], ["mika", 240.4, 44.1, { dir: 3 }], ["haru", 241.6, 44.2, { dir: 3 }], ["jiro", 239.4, 43.4, { dir: 2 }]], ...more });
/** Where it is green again: at first between two stones, and then, once one has seen it, everywhere. */
const FIRST_GREEN: [number, number][] = [[239.9, 47.5], [240.2, 47.8], [240.5, 47.4]], GREEN: [number, number][] = Array.from({ length: 46 }, (_, k): [number, number] => [235.5 + ((k * 47) % 97) / 9, 41.5 + ((k * 61) % 89) / 10]);
const helpers = (w: PersonId, a: number, b: number, props: Shot["props"], n: number): Pages => Array.from({ length: n }, (): Shot => two(w, a, b, { props }));
const BEATS: Record<string, (c: Ctx) => Pages> = {
  signal: () => [
    { at: [SECOND.a + 0.4, SECOND.b + 0.4], hour: 20, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }]], motes: [[SECOND.a, SECOND.b, 26, SECOND.a - 8, SECOND.b - 6, 50], [SECOND.a, SECOND.b, 26, SECOND.a - 10, SECOND.b - 5, 60], [SECOND.a, SECOND.b, 26, SECOND.a - 6, SECOND.b - 8, 70]] },
    { at: HEART, hour: 20, cast: [["sayo", 49.9, 50, { dir: 0 }], ["me", 51.2, 49.2, { dir: 2 }]] },
    { at: HEART, hour: 20, cast: [["sayo", 49.9, 50, { dir: 0 }], ["me", 51.2, 49.2, { dir: 2 }], ["kenji", 51.4, 50.4, { dir: 4, hold: "book" }]] }, 0],
  salim: () => [two("salim", ...SALIM), { at: TOP, hour: 5.6, memory: true, cast: [["salim", ...TOP, { dir: 0 }]] }, two("salim", ...SALIM)],
  smoke: () => [
    { at: TOP, hour: 5.6, cast: [["me", ...TOP, { dir: 0 }]] }, { at: [206.6, 51.6], hour: 5.7, wide: true, plume: true, props: [["campfire", 204.8, 50.2]] }, { at: [206.6, 51.6], hour: 6.6, plume: true, wide: true, shake: true, sound: "thunder" },
    two("salim", ...SALIM, { hour: 7 }), 0],
  book: () => [
    { at: YARD, cast: [["rahman", YARD[0], YARD[1] - 0.4, { dir: 1 }], ["me", YARD[0] + 1.4, YARD[1] + 0.8, { dir: 5 }], ["deer", YARD[0] - 4, YARD[1] + 3, { dir: 2 }]] },
    { at: YARD, props: [["book", YARD[0] + 0.8, YARD[1] - 0.2]], cast: [["rahman", YARD[0], YARD[1] - 0.4, { dir: 0 }], ["me", YARD[0] + 1.6, YARD[1] + 0.8, { dir: 5 }]] },
    { at: [213, 60], memory: true, plume: true, wide: true, hour: 17 },
    { at: YARD, hour: 20, cast: [["rahman", YARD[0], YARD[1] - 0.4, { dir: 1, lamp: true }], ...crowd(REFUGE, [YARD[0], YARD[1] + 0.2], 2.8)] },
    two("rahman", ...YARD)],
  stones: () => [
    { at: BARN, cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 1 }], ["me", BARN[0] + 0.8, BARN[1] + 1.2, { dir: 5 }]] }, 0,
    { at: BARN, props: [["trough", BARN[0] - 0.4, BARN[1] + 1.2]], cast: [["siti", BARN[0] - 0.6, BARN[1] + 0.2, { dir: 2 }], ["me", BARN[0] + 1.6, BARN[1] + 1.8, { dir: 4 }]], sound: "trough" },
    { at: SIX, cast: [["siti", 239.8, 47.3, { dir: 5 }], ["me", 240.8, 46.7, { dir: 4 }]] }, 0,
    { at: BARN, cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 1 }], ["me", BARN[0] + 0.8, BARN[1] + 1.2, { dir: 5 }]] }],
  noon: ({ from }) => [
    { at: BEACH, hour: 11.6, sky: "clear", cast: [["me", 53, 111, { to: [53, 108.8], pace: 9 }]] },
    // The mountain is far away: what one sees of it from here is the wall over the sea.
    { at: [54, 111.4], hour: 12, sky: "clear", ash: 0.3, wall: true, wide: true, shake: true, sound: "thunder", cast: [["me", 53, 108.8, { dir: 7 }]] },
    { at: HALL, ...dark, cast: [["me", ...HALL, { dir: 1 }], ...crowd([17, 34, 26, 19], HALL, 2.4)] },
    ...from.slice(3).map((): Shot => ({ at: HALL, ...dark, cast: [...crowd(["yuki", "mika", "kenji", "jiro", "haru", "ren", "sayo", 17, 34, 19], HALL, 2.8), ["me", HALL[0] + 0.8, HALL[1] + 1.2, { dir: 5, lamp: true }]] }))],
  // The last bag goes along: everything else is in the boat.
  board: ({ from }) => from.map((f, i): Shot => ({ at: [46.8, 110], ...dark, props: i > 1 && i < 4 ? [["book", 47, 108.4]] : i ? [] : [["sacks", 48.6, 108.4, 0]], cast: [["mika", 48.4, 107, { dir: 2 }], ["jiro", 46, 108, { dir: 0 }], ["sayo", 47.4, 109.6, { dir: 5, ...(f === "sayo" && i > 4 ? { hold: "umbrella" as const } : {}) }], ["kenji", 45.4, 110, { dir: 0, lamp: true }], ["me", 46.8, 107, { dir: 2 }]], boats: [{ a: 46.5, b: 116.6, dir: 2, lamp: true, load: true }] })),
  isamu: () => { const home: Shot = { at: [150.6, 131.4], ...dark, cast: [["isamu", 150, 131, { dir: 1 }], ["sayo", 151.6, 131.6, { dir: 4, lamp: true }], ["me", 150.6, 132.6, { dir: 6 }]] }; return [home, 0, 0, 0, { ...home, cast: [["isamu", 150, 131, { dir: 1 }], ["me", 150.5, 131.6, { dir: 1 }], ["sayo", 151.6, 131.6, { dir: 4, lamp: true }]] }, { at: [150.4, 146], ...dark, boats: [{ a: 150, b: 147.6, dir: 1, lamp: true, load: true, crew: ["isamu", "sayo", "me"] }], sound: "trough" }, 0]; },
  shore: () => [
    { at: [204, 107.6], ...dark, cast: [["me", 204, 106.6, { dir: 6, lamp: true }], ["sayo", 203.4, 105.4, { dir: 7 }], ["isamu", 204.6, 105.2, { dir: 6 }]], boats: [{ a: 203.9, b: 110.4, dir: 6, lamp: true, load: true }] },
    { at: [204, 105.4], ...dark, cast: [["sayo", 204, 104.8, { dir: 0 }], ["isamu", 204.8, 105.4, { dir: 0 }], ["me", 203.6, 106, { dir: 7, lamp: true }]], sound: "trough" }, 0],
  count: ({ from }) => from.map((_f, i): Shot => (i === from.length - 1 ? { at: [ROAD.a, ROAD.b], ...dark, cast: [["udin", ROAD.a, ROAD.b, { dir: 1, sit: 5 }], ["buffalo", ROAD.a - 1.6, ROAD.b + 0.4, { dir: 0 }], ["buffalo", ROAD.a + 1.2, ROAD.b - 1.2, { dir: 2 }]] } : yard({ props: i === 1 ? [["sacks", YARD[0] + 0.6, YARD[1] + 1.4, 2]] : [["book", YARD[0] + 0.9, YARD[1] - 0.6]] }))),
  udin: () => { const there: Shot = { at: [ROAD.a + 0.2, ROAD.b + 0.4], ...dark, cast: [["udin", ROAD.a, ROAD.b + 0.6, { dir: 1, sit: 5 }], ["buffalo", ROAD.a - 1.8, ROAD.b + 0.6, { dir: 0 }], ["buffalo", ROAD.a + 1.4, ROAD.b - 1.2, { dir: 2 }], ["me", ROAD.a + 1.8, ROAD.b + 1, { dir: 4, lamp: true }]] }; return [there, 0, { ...there, props: [["cart", ROAD.a - 0.2, ROAD.b - 2.2]] }, 0]; },
  kin: ({ from, s }) => {
    const way: Record<string, Shot> = {
      cart: { at: [ROAD.a + 1, ROAD.b + 2.6], ...dark, props: [["cart", ROAD.a, ROAD.b + 1.4]], cast: [["udin", ROAD.a, ROAD.b + 1.4, { z: 16, sit: 6, dir: 0 }], ["buffalo", ROAD.a + 2.4, ROAD.b + 1.9, { dir: 0 }], ["buffalo", ROAD.a + 2.4, ROAD.b + 0.9, { dir: 0 }], ["me", ROAD.a + 4, ROAD.b + 1.6, { dir: 0, lamp: true }]] },
      carry: { at: [ROAD.a + 0.6, ROAD.b + 3], ...dark, cast: [["me", ROAD.a, ROAD.b + 1, { to: [ROAD.a + 1, ROAD.b + 5], pace: 7, lamp: true }], ["udin", ROAD.a, ROAD.b + 0.98, { z: 9, sit: 6, to: [ROAD.a + 1, ROAD.b + 4.98], pace: 7 }], ["buffalo", ROAD.a - 1.4, ROAD.b - 1, { dir: 2 }]] },
      loose: { at: [ROAD.a + 0.6, ROAD.b + 3], ...dark, cast: [["buffalo", ROAD.a + 0.2, ROAD.b + 2.4, { to: [ROAD.a + 1, ROAD.b + 6], pace: 7 }], ["me", ROAD.a - 0.1, ROAD.b + 1, { to: [ROAD.a + 0.7, ROAD.b + 4.6], pace: 7, lamp: true }], ["buffalo", ROAD.a - 0.2, ROAD.b - 0.8, { to: [ROAD.a + 0.6, ROAD.b + 2.8], pace: 7 }], ["udin", ROAD.a - 0.2, ROAD.b - 0.82, { z: 12, sit: 6, to: [ROAD.a + 0.6, ROAD.b + 2.78], pace: 7 }]] } };
    const old: Shot = { at: SIX, memory: true, hour: 20, props: [["sixthBarn", SIXTH.a, SIXTH.b, 2], ["wreck", SIX[0] + 1.6, SIX[1] + 0.6, 1]], cast: [...crowd([35, 34, 16, 22, 18, 21, 26], SIX, 2.6, { hold: "wreck", look: 1 })] };
    return from.map((_f, i): Shot | 0 => (i === 0 ? way[s.ash.picks.udin ?? "cart"] ?? way.cart : i === 6 ? old : i === 8 ? { at: BARN, memory: true, hour: 19, props: [["trough", BARN[0] - 0.4, BARN[1] + 1.2]], cast: [[34, BARN[0] - 0.6, BARN[1], { dir: 2 }], [22, BARN[0] + 2, BARN[1] + 1.8, { to: [BARN[0] + 4, BARN[1] + 3], pace: 5 }]], sound: "trough" } : i === 11 ? { at: [47, 112.6], memory: true, hour: 18.4, cast: [["sayo", 46.5, 113, { dir: 1 }]] } : kin(i === 2 ? { sound: "trough" } : {})));
  },
  exodus: () => [
    { at: [204.2, 102.4], ...dark, cast: [["siti", 203.6, 104, { dir: 0, hold: "sacks" }], ["me", 204.8, 103.8, { dir: 3, lamp: true }], ...row(REFUGE, 204.4, 95.6, -0.04, 0.8, { dir: 2, to: [204, 103], pace: 5 })] },
    // Open sea between Quiet Isle and Baramaya.
    { at: [175, 111], ...dark, wide: true, boats: [{ a: 177, b: 113, to: [165, 117], pace: 9, lamp: true, crew: ["isamu", "me"] }, { a: 181, b: 111.6, to: [169, 115.6], pace: 9, crew: [35, 26], lamp: true }, { a: 185, b: 110.2, to: [173, 114.2], pace: 9, crew: [34, 16] }, { a: 178.6, b: 107, to: [166.6, 111], pace: 9, crew: [22, 27], small: true }, { a: 183, b: 105.6, to: [171, 109.6], pace: 9, crew: [21, 18], small: true, lamp: true }], sound: "oar" },
    { at: HEART, hour: 23, ash: 0.7, cast: [["yuki", 49.9, 50, { dir: 1 }]] },
    { at: [46.8, 110.4], hour: 23, ash: 0.7, boats: [{ a: 46.5, b: 117, dir: 6, lamp: true }], cast: [["sayo", 46.2, 112.2, { dir: 6 }], ["isamu", 46.8, 112.8, { dir: 6 }], ["yuki", 46.4, 107.8, { dir: 2, lamp: true }], ...row([35, 34, 26], 45.4, 109.4, 0.8, 0.2, { dir: 6 })] }, 0],
  winter: () => [
    { at: [62.4, 68.8], hour: 9, ash: 0.45, sky: "snow", props: [["campfire", 62.4, 69]], cast: [...crowd([...REFUGE, 17, 19, "jiro", "mika"], HALL, 2.8, { sit: 3 })] },
    { at: DOOR, hour: 20, ash: 0.45, cast: [["haru", 82, 80.4, { dir: 1 }], ...row([26, 27, 28, 35], 82.8, 78.8, 0.5, 0.8, { dir: 2 })] },
    { at: STORE, hour: 8, ash: 0.45, cast: [["kenji", 44.8, 84.4, { dir: 4 }], [35, 47.6, 84, { dir: 4 }], [26, 48, 85, { dir: 4 }], ["me", 45.4, 86, { dir: 5 }]] },
    { at: [51.8, 92.4], hour: 11, ash: 0.45, props: [["bigPot", 51.8, 90]], cast: [["aoi", 50.4, 92.6, { dir: 0 }], ["mika", 51.8, 93, { dir: 7 }], ...row([35, 34, 16, 26], 53.4, 90.4, 0.4, 0.9, { dir: 4, sit: 3 })] },
    pot()],
  song: ({ s, from }) => from.map((_f, i): Shot | 0 => (i === 0 ? pot() : i === 1 ? pot({ hour: 19, props: [["bigPot", 51.8, 90], [(s.ash.picks.kin ?? "trough") === "trough" ? "trough" : "wreck", 52.4, 92.4]], cast: [["siti", 52.4, 91.6, { dir: 1 }], ["ren", 54.2, 91, { dir: 4 }], ["nami", 51, 89.6, { dir: 0 }], ["haru", 50.6, 92, { dir: 0 }], ["me", 53.8, 92.6, { dir: 5 }], ...crowd(REFUGE, POT, 3, { sit: 3 })], sound: "trough" }) : i === from.length - 1 ? { at: STORE, hour: 7.6, ash: 0.45, cast: [["kenji", 45, 85, { dir: 1 }], ["me", 46.4, 85.8, { dir: 5 }]] } : 0)),
  thaw: () => [
    { at: HALL, hour: 8, cast: [["me", ...HALL, { dir: 1 }], [26, 63.6, 69, { dir: 3 }], [17, 61, 67.4, { dir: 1 }]], petals: true },
    { at: [221, 64], hour: 9, sky: "clear", ash: 0.3, grey: true, memory: true, props: [["wreck", 219.4, 63.2, 0], ["wreck", 222.8, 62.6, 1], ["wreck", 220.6, 66, 1], ["wreck", 223.4, 65.2, 0], ["cart", 217.8, 65.4]], cast: [["rahman", 220.8, 64.2, { dir: 6 }], ["isamu", 222, 64.8, { dir: 5 }]] },
    { at: POT, cast: [["siti", 51.6, 90.4, { dir: 0 }], ["me", 53.2, 91.2, { dir: 5 }], ["sayo", 53.2, 89.4, { dir: 3 }], ["rahman", 50.6, 91.8, { dir: 0 }]] }, 0, 0],
  said: () => [{ at: POT, cast: [["me", 52.2, 90.8, { dir: 1 }], ["siti", 51, 90, { dir: 0 }], ["sayo", 53.4, 89.6, { dir: 3 }], ...crowd(["mika", "kenji", "jiro", "haru", "yuki", 17, 34, 19], POT, 2.8)] }, 0, 0],
  seed: ({ from }) => helpers("mika", 64.4, 91, [["sacks", 63.2, 91.8, 2]], from.length),
  wax: ({ r }) => {
    const desk: Shot = { at: [72.8, 160.4], hour: 17.6, props: [["longTable", 73, 160.6], ["book", 74.6, 161.6]], cast: [["goro", 72.4, 159.4, { dir: 1 }], ["me", 74, 161.8, { dir: 5 }]] };
    const loan: Record<string, Shot> = { borrow: { at: [46.8, 110], memory: true, hour: 15, cast: [[23, 46.4, 110.4, { to: [46.4, 113], pace: 6 }], ["kenji", 45.8, 111.6, { dir: 1 }], [19, 47.2, 111, { dir: 2 }], [17, 46.8, 109, { dir: 2 }]] }, refuse: { at: DOOR, memory: true, hour: 9, mud: 270, cast: [["goro", 82, 81.4, { dir: 0 }], ["me", 83.6, 80, { dir: 2 }]] }, doors: { at: [48, 115], memory: true, hour: 16, boats: [{ a: 47, b: 117.6, to: [54, 129], crew: ["goro"], pace: 12 }], cast: [["kenji", 46.5, 113, { dir: 2 }]] } };
    return [desk, { ...desk, hour: 13, ash: 1, memory: true, cast: [["goro", 72.4, 159.4, { dir: 1, lamp: true }]] }, loan[r.picks.loan ?? ""] ?? { at: FAR, hour: 18, memory: true, cast: [["goro", 100, 160, { dir: 0 }]] },
      { at: [80, 160.4], hour: 17, memory: true, cast: [["goro", 79, 160.6, { dir: 0 }], ...crowd([17, 34, 19, 35, 20, 16, 22, 21], [80.4, 160.2], 2.4)] }, desk, 0];
  },
  riku: ({ r }) => {
    const ships: Boat[] = [{ a: 199.4, b: 111, dir: 6, crew: [16] }, { a: 208.4, b: 111.6, dir: 6, crew: [21] }, { a: 204.6, b: 115.4, dir: 6, crew: [18] }], quay: [number, number] = [204, 107];
    if (r.picks.boats === "refuse") {
      const met: Shot = { at: quay, cast: [["aoi", 203.6, 106.4, { dir: 0 }], ["me", 204.4, 105, { dir: 2 }]], boats: [{ a: 203.9, b: 110.6, dir: 6, crew: [35, 34] }, ...ships] };
      return [{ ...met, cast: [["me", 204.2, 105, { dir: 2 }]], boats: [{ a: 203.9, b: 110.6, dir: 6, crew: ["aoi", 35] }, ...ships] }, met, { ...met, cast: [["aoi", 203.6, 106.4, { dir: 0 }], ["me", 204.4, 104.6, { dir: 2 }], [26, 204.1, 105.4, { dir: 6 }], ...row([35, 34, 16, 28, 21], 203.8, 107.2, 0, 0.5, { dir: 6 })] }, met, 0, { at: SIX, props: [["sixthBarn", SIXTH.a, SIXTH.b, 1]], cast: [["aoi", 240.4, 46, { dir: 3 }], ["me", 239.8, 47.4, { dir: 6 }]] }];
    }
    const met: Shot = { at: quay, cast: [["aoi", 204.2, 105.4, { dir: 2 }], [RIKU, 203.7, 106.6, { dir: 6 }], ["me", 205, 104, { dir: 3 }]], boats: [{ a: 203.9, b: 110.6, dir: 6 }, ...ships] };
    return [{ ...met, cast: [["aoi", 204, 107.2, { dir: 2 }], ["me", 204.2, 104.8, { dir: 2 }]], boats: [{ a: 201, b: 119, to: [203.9, 110.6], pace: 34, crew: [RIKU] }, ...ships], sound: "splash" }, met, 0, { ...met, sound: "place" }, { ...met, cast: [["aoi", 204.4, 105.8, { dir: 4 }], [RIKU, 203.7, 106.2, { dir: 7 }], ["me", 204.4, 104.6, { dir: 3 }]] }, met];
  },
  goro: ({ from }) => from.map((_f, i): Shot => (i < 2 ? two("goro", 72.8, 160, { props: [["book", 73.6, 161]] }) : i < from.length - 1 ? { at: [101, 160], wide: true, cast: [["goro", 99.4, 160, { dir: 0 }], ["me", 98.4, 160.4, { dir: 0 }]], boats: [{ a: 104, b: 157.4, dir: 0, crew: [RIKU] }, { a: 104, b: 163, dir: 0, crew: [16] }, { a: 108, b: 158.6, dir: 0, crew: [21] }, { a: 108, b: 162, dir: 0, crew: [18] }] } : { at: [80.6, 158.8], props: [["bigPot", 81.6, 160]], cast: [["nami", 80.4, 159.6, { dir: 0 }], ["me", 82.6, 161, { dir: 5 }]] })),
  rope: () => helpers("salim", ...SALIM, [["sacks", 166.4, 73.6, 1]], 5),
  bamboo: () => [{ at: [152.4, 131], props: [["bamboo", 151.6, 129.6], ["bamboo", 152.6, 130.2, 1], ["bamboo", 151, 130.4]], cast: [["isamu", 152.4, 131.6, { dir: 1 }], ["me", 153.4, 132.4, { dir: 5 }]] }, 0, { at: [SECOND.a + 0.4, SECOND.b + 0.4], hour: 20, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }], ["me", SECOND.a + 2.5, SECOND.b + 0.9, { dir: 4 }]] }],
  gather: ({ from }) => from.map((_f, i): Shot | 0 => (i === 0 ? raise(0) : i === 6 ? raise(0, { props: [["sixthBarn", SIXTH.a, SIXTH.b, 0], ["wreck", SIX[0] + 1.5, SIX[1] - 1.6, 1]] }) : i === 9 ? raise(1, { sound: "trough" }) : 0)),
  raised: ({ from }) => from.map((f, i): Shot | 0 => (i === 0 ? raise(5, { grey: true, petals: true, sound: "drum" }) : i === 1 || i === 2 ? raise(5, { grey: true, ...(i === 1 ? { sprouts: FIRST_GREEN } : { sprouts: GREEN }), cast: [["haru", 240.8, 46.7, { dir: 2 }], ["me", 239.8, 47.3, { dir: 0 }]] }) : i === 5 || (f === "rahman" && i < 6) ? raise(5, { grey: true, sprouts: GREEN, props: [["sixthBarn", SIXTH.a, SIXTH.b, 5], ["book", 240.5, 47.3]], cast: [["rahman", 239.8, 47.3, { dir: 0 }], ["me", 241, 46.5, { dir: 3 }], ["siti", 240.6, 45.4, { dir: 2 }], ["sayo", 238.4, 47.6, { dir: 7 }]] }) : 0)),
  night: () => {
    const hook = raise(5, { grey: true, hour: 20, props: [["sixthBarn", SIXTH.a, SIXTH.b, 5], ["paperLantern", 240.1, 46.7]], cast: [["isamu", 239.8, 47.3, { dir: 5 }], ["sayo", 240.8, 46.7, { dir: 3 }]], motes: [[SIXTH.a, SIXTH.b, 20, SIXTH.a - 9, SIXTH.b + 6, 46]] });
    return [raise(5, { grey: true, hour: 19.4, props: [["sixthBarn", SIXTH.a, SIXTH.b, 5], ["book", 240.5, 47.3]], cast: [["rahman", 239.8, 47.3, { dir: 0 }], ["siti", 240.6, 45.4, { dir: 2 }], ["me", 241, 46.5, { dir: 3 }]] }), hook,
      // The one that answers, and the small one behind it.
      { at: [SECOND.a + 0.6, SECOND.b + 0.8], hour: 20, cast: [[17, SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }]], motes: [[SECOND.a, SECOND.b, 26, SECOND.a + 9, SECOND.b - 7, 60], [SECOND.a, SECOND.b, 26, SECOND.a - 8, SECOND.b - 6, 52]] },
      { at: HEART, hour: 20, cast: [["yuki", 49.9, 50, { dir: 1, lamp: true }]], motes: [[48.5, 50.5, 30, 60, 46, 66]] }, hook];
  },
  after: () => [
    { ...raise(5, { hour: 6.2, cast: [["sayo", 239.8, 47.3, { dir: 0, hold: "book" }], ["kenji", 240.9, 46.7, { dir: 3 }]] }), memory: true },
    raise(5, { cast: [["siti", 239.8, 47.3, { dir: 0 }], ["sayo", 240.8, 46.7, { dir: 2 }]] }), { at: HALL, hour: 21, sky: "rain", cast: [...crowd([...FOLK, 26, 28], HALL, 2.8, { lamp: true }), ["me", ...HALL, { dir: 1 }]] },
    { at: SIX, memory: true, hour: 6.4, props: [["sixthBarn", SIXTH.a, SIXTH.b, 2]], cast: crowd([35, 34, 16, 22], SIX, 2.2) }, raise(5, { hour: 6.4, cast: [["sayo", 240.8, 46.7, { dir: 0, hold: "umbrella" }]] })],
  stay: () => [raise(5, { cast: [["sayo", 239.8, 47.3, { dir: 0 }], ["me", 240.8, 46.7, { dir: 2 }]] })],
  home: () => [raise(5, { cast: [["sayo", 239.8, 47.3, { dir: 0 }], ["me", 240.8, 46.7, { dir: 2 }], ["siti", 240.6, 45.4, { dir: 2 }]], props: [["sixthBarn", SIXTH.a, SIXTH.b, 5]] }), 0, 0],
  "hello:salim": () => [{ at: SALIM, cast: two("salim", ...SALIM).cast }, { at: [172, 90], hour: 6, memory: true, boats: [{ a: 172, b: 91.5, dir: 2, crew: [RIKU] }] }],
  "hello:rahman": () => [two("rahman", ...YARD), two("rahman", ...YARD, { props: [["book", YARD[0] + 0.6, YARD[1] - 0.6]] }), 0],
  "hello:siti": () => [{ at: BARN, cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 1 }], ["me", BARN[0] + 0.8, BARN[1] + 1.2, { dir: 5 }]] }, { at: SIX, cast: [["siti", 239.8, 47.3, { dir: 5 }], ["me", 240.8, 46.7, { dir: 4 }]] }],
  "hello:udin": () => [{ at: [206.6, 97], cast: [["udin", 206, 96.6, { dir: 1 }], ["buffalo", 204.6, 95.6, { dir: 0 }], ["me", 207.2, 97.8, { dir: 5 }]] }],
};

// --- four seasons ------------------------------------------------------------------------------------------------
const school = (m: Ctx["m"], more: Partial<Shot> = {}): Shot => ({ at: [m.a + 3.4, m.b], hour: 10, sky: "clear", props: [["bench", m.a + 3.6, m.b + 2, 0, 0]], cast: [[25, m.a + 3, m.b - 1.4, { dir: 0, sit: 4 }], [26, m.a + 3, m.b - 0.6, { dir: 0, sit: 4 }], [27, m.a + 3, m.b + 0.4, { dir: 0, sit: 4 }], [28, m.a + 3, m.b + 1.2, { dir: 0, sit: 4 }], [SAMSU, m.a + 3.8, m.b + 2.6, { dir: 1, sit: 7 }]], ...more });
const FEAST: Who[] = ["mika", "haru", "jiro", "kenji", "sayo", "isamu", "salim", "goro", "nami", "yuki", "ren", "rahman", "siti", 17, 34, 26, 35, 16];
const guests = (m: Ctx["m"], more: Partial<Shot> = {}, front: Actor[] = []): Shot => ({ at: [m.a + 4.6, m.b + 0.4], cast: [...front, ...FEAST.filter((w) => !front.some((f) => f[0] === w)).map((w, i): Actor => [w, m.a + 6.2 + (i % 4) * 1.1 + Math.abs(i / 4 - 2) * 0.2, m.b - 3.4 + Math.floor(i / 4) * 1.7 + (i % 2) * 0.4, { dir: 4 }])], ...more });
const woods: [number, number] = [WOODS.a, WOODS.b], near: Actor = ["me", WOODS.a + 3.6, WOODS.b + 0.9, { dir: 4 }];
const FOUR: Record<string, (c: Ctx) => Pages> = {
  cloud: ({ m }) => [school(m), 0, 0, school(m, { cast: [...school(m).cast!, ["hamid", m.a + 4.8, m.b + 1.6, { dir: 3 }]] }), 0, { at: [46.8, 109.6], hour: 18, memory: true, cast: [["naya", 46.5, 111.6, { to: [46.5, 108], pace: 8 }], ["haru", 46.8, 106.6, { dir: 2 }]], props: [["boxes", 47.8, 109], ["boxes", 48.6, 107.6]] }],
  naya: ({ m }) => [two("naya", m.a + 4.4, m.b + 0.6), 0, school(m, { cast: [...school(m).cast!, ["naya", m.a + 5, m.b + 0.6, { dir: 4 }]] }), two("naya", m.a + 4.4, m.b + 0.6)],
  ask: ({ s }) => { const t = (s.four.picks.teacher ?? "isamu") as FourPick & PersonId; return ({ udin: [two(t, 206.6, 97), { at: [206.6, 97], memory: true, props: [["cart", 206.4, 97]], cast: [["udin", 206.6, 98, { dir: 1, sit: 7 }]] }, two(t, 206.6, 97), 0], ren: [two(t, 87, 161), 0, 0, 0], isamu: [two(t, 150, 131.6), { at: [150, 131.6], hour: 21, memory: true, cast: [["isamu", 150, 131.6, { dir: 1, sit: 4 }]] }, two(t, 150, 131.6), 0] } as Record<string, Pages>)[t] ?? [two(t, 150, 131.6), 0, 0, 0]; },
  night: ({ m, s, from }) => { const t = (s.four.picks.teacher ?? "isamu") as PersonId, kids = school(m).cast!.slice(0, 4), dark: Shot = { at: [m.a + 3.6, m.b], hour: 21, sky: "clear", out: true, cast: [...kids, [SAMSU, m.a + 3.9, m.b + 0.1, { dir: 0, sit: 4 }], ["naya", m.a + 5, m.b, { dir: 4 }], [t, m.a + 4.6, m.b - 1.8, { dir: 3, sit: 4 }], ["me", m.a + 5.2, m.b + 1.6, { dir: 4 }]] }; return from.map((_f, i): Shot | 0 => (i === 0 ? { ...dark, out: undefined, props: [["paperLantern", m.a + 4.4, m.b + 0.6]] } : i === 1 ? dark : i === 3 ? { ...dark, stars: true, cast: ([25, 26, SAMSU, 27, 28, "naya", t, "me"] as Who[]).map((w, k): Actor => [w, m.a + 3.4 + k * 0.45, m.b + 5.6 - k * 0.45, { dir: 5 }]) } : i === from.length - 1 ? { at: [49, 72.6], hour: 21.6, sky: "clear", cast: [["me", 48.6, 69.4, { to: [48.4, 76], pace: 6 }], [SAMSU, 49.1, 69.4, { to: [48.9, 76], pace: 6, ...(s.four.picks.dark === "lamp" ? { lamp: true as const } : {}) }]] } : 0)); },
  after: ({ m }) => [school(m), school(m, { cast: [...school(m).cast!.slice(0, 4), [SAMSU, m.a + 4.8, m.b + 1, { dir: 1 }], ["naya", m.a + 5, m.b - 0.8, { dir: 3 }]] }), 0, { at: [m.a + 4.4, m.b + 0.6], cast: [["naya", m.a + 4, m.b + 0.2, { dir: 1 }], ["hamid", m.a + 5, m.b - 0.6, { dir: 2 }], ["me", m.a + 5.4, m.b + 1.4, { dir: 5 }]], props: [["book", m.a + 4.8, m.b + 0.6]] }, 0],
  rows: () => [
    { at: [64.6, 91], eaten: true, cast: [["mika", 64.4, 90.6, { dir: 0 }], ["me", 64.4, 92, { dir: 7 }], ["haru", 64.4, 89.2, { dir: 1 }]] },
    { at: woods, hour: 18, memory: true, cast: [["deer", woods[0] - 0.8, woods[1] + 0.8, { dir: 7 }]] },
    { at: [64.6, 91], eaten: true, cast: [["mika", 64.4, 90.6, { dir: 1 }], ["haru", 64.4, 89.4, { dir: 2 }], ["hamid", 64.4, 93, { dir: 6 }], ["me", 64.4, 92, { dir: 7 }], [HUNTER, 64.4, 94, { dir: 6 }], [HUNTER, 64.4, 95, { dir: 6 }]] }, 0, 0, 0],
  deer: () => [
    { at: woods, hour: 17.6, cast: [["deer", woods[0] - 0.8, woods[1] + 0.8, { dir: 7 }], near] }, 0,
    { at: woods, hour: 17.6, cast: [["deer", woods[0] - 0.8, woods[1] + 0.8, { dir: 7 }], ["fawn", woods[0] - 0.4, woods[1] + 1.2, { to: [woods[0] + 0.9, woods[1] + 0.9], pace: 5 }], near] }, 0],
  law: ({ s }) => [{ at: [64.6, 91], eaten: true, cast: [["mika", 64.4, 90.6, { dir: 1 }], ["me", 64.4, 92.2, { dir: 6 }]] }, { at: [64.6, 91], eaten: true, ...(s.people.mika.stage > 1 ? { props: [["fence", 63.6, 90.4, 0, 0]] as Shot["props"] } : {}), cast: [["mika", 64.4, 90.6, s.people.mika.stage > 1 ? { dir: 1, sit: 4, z: 8 } : { dir: 1, sit: 4 }], ["me", 64.4, 92.2, { dir: 6 }]] }, { at: YARD, memory: true, props: [["book", YARD[0] + 0.6, YARD[1]]] }, { at: [64.6, 91], eaten: true, cast: [["mika", 64.4, 90.6, { dir: 1, sit: 4 }], ["me", 64.4, 92.2, { dir: 6 }], [HUNTER, 64.4, 94, { dir: 6 }], [27, 64.4, 95, { dir: 6 }]] }, 0],
  edge: () => { const eve: Shot = { at: [66.4, 87.4], hour: 17.8, cast: [["mika", 64.4, 90.6, { dir: 7 }], ["me", 64.4, 91.8, { dir: 7 }], ["haru", 64.4, 93, { dir: 7 }]] }; return [eve, { ...eve, cast: [...eve.cast!, ["deer", 70, 85, { to: [67, 87], pace: 7 }], ["fawn", 70, 86.4, { to: [66.4, 88.2], pace: 8 }], ["stag", 73.4, 87.4, { to: [69.2, 89.4], pace: 7 }], ["deer", 73, 83.4, { to: [69.4, 84.6], pace: 7 }], ["deer", 74, 85.4, { to: [70.6, 86.6], pace: 7 }], ["stag", 74, 91, { to: [70.8, 90.6], pace: 7 }], ["deer", 76, 86.6, { to: [72.4, 88], pace: 7 }], [HUNTER, 63.6, 95, { dir: 7 }]] }, 0, 0]; },
  rice: () => [{ at: [50, 72.8], cast: [["udin", 48.6, 72.6, { dir: 6 }], ["haru", 51, 74, { dir: 5 }], ["me", 52, 73.4, { dir: 4 }], ["jiro", 50, 75.4, { dir: 6 }]] }, 0, 0, { at: [46.6, 66.6], cast: [["naya", 46.4, 66.4, { dir: 1 }], [25, 45.6, 67.8, { dir: 0, sit: 4 }], ["haru", 48.4, 68, { dir: 5 }]] }],
  groom: () => [{ at: [206.6, 97], cast: [["udin", 206, 96.6, { dir: 1 }], ["buffalo", 204.6, 95.6, { dir: 0 }], ["buffalo", 208.4, 95.6, { dir: 3 }], ["me", 207.2, 97.8, { dir: 5 }]] }, { at: [215, 101], memory: true, cast: [["buffalo", 212, 100.6, { to: [219, 100.6], pace: 30 }], ["buffalo", 212, 101.6, { to: [219, 101.6], pace: 30 }], ["udin", 211.2, 101.1, { to: [218.2, 101.1], pace: 30, z: 4 }]] }, { at: [206.6, 97], cast: [["udin", 206, 96.6, { dir: 1 }], ["buffalo", 204.6, 95.6, { dir: 0 }], ["buffalo", 208.4, 95.6, { dir: 3 }], ["me", 207.2, 97.8, { dir: 5 }]] }, 0],
  aunt: () => [two("siti", ...BARN), { at: [205, 103.6], hour: 9, memory: true, cast: row([22, 34, 35, 26, 16, 21], 204, 99, 0.1, 1.2, { dir: 6, to: [204.6, 98], pace: 6, hold: "sacks" }), sound: "drum" }, { at: HALL, hour: 16, memory: true, props: [["longTable", 62.4, 68.8]], cast: [...row([17, 34, "jiro", 19], 61, 67.6, 1.1, 0, { dir: 2, sit: 4 }), ...row([20, 22, 18], 61.4, 70.2, 1.1, 0, { dir: 6, sit: 4 })] }, two("siti", ...BARN)],
  yes: ({ m }) => [two("naya", m.a + 4.4, m.b + 0.6), { at: [206.6, 97], memory: true, cast: [["udin", 206.4, 97, { dir: 1 }], ["buffalo", 208, 96, { dir: 3 }]] }, { at: BEACH, memory: true, hour: 17, cast: row([22, 34, 35, 26], 52, 109.6, 1.3, 0.2, { dir: 0, to: [58, 110.6], pace: 6 }) }, two("naya", m.a + 4.4, m.b + 0.6)],
  dish: () => { const cook: Shot = { at: [58.8, 71.2], props: [["bigPot", 59.8, 71.4]], cast: [["nami", 58.8, 71, { dir: 0 }], ["me", 60.6, 72.4, { dir: 5 }]] }; return [cook, { at: POT, hour: 17, ash: 0.45, memory: true, props: [["bigPot", 51.8, 90]], cast: [["nami", 51, 89.6, { dir: 0 }], ...crowd(REFUGE, POT, 2.6, { sit: 3 })] }, cook]; },
  wed: ({ m }) => {
    const pair: Actor[] = [[BRIDE, m.a + 4.9, m.b + 0.7, { dir: 0 }], [GROOM, m.a + 4.6, m.b - 0.9, { dir: 0 }], ["hamid", m.a + 3.1, m.b + 0.1, { dir: 0 }]];
    return [{ at: [47, 97.6], hour: 9, cast: [...row(["siti", "salim", 22, "goro", 34, 35, "isamu", 16, 21, 26], 47.4, 93.6, -0.12, 1.05, { dir: 6, hold: "sacks" }).map(([w, a, b, act]): Actor => [w, a, b, { ...act, to: [a + 0.1, b - 2.4], pace: 8 }]), ["buffalo", 45.6, 98.6, { to: [45.9, 95.6], pace: 8, look: 1 }], ["buffalo", 45.4, 101.6, { to: [45.7, 98.6], pace: 8, look: 1 }]], petals: true, sound: "drum" },
      guests(m, { props: [["longTable", m.a + 5.4, m.b + 5, 0, 0]] }, pair), guests(m, {}, pair), 0, { ...guests(m, { props: [["book", m.a + 4.4, m.b - 1.8]] }, [...pair, ["rahman", m.a + 4, m.b - 2.4, { dir: 0 }]]) }, 0, guests(m, { petals: true, sound: "catch" }, [...pair, ["sayo", m.a + 5.2, m.b + 0.4, { dir: 4, hold: "umbrella" }]])];
  },
  moon: ({ m }) => [{ at: [m.a + 4, m.b + 0.6], hour: 18, cast: [["hamid", m.a + 3.8, m.b + 0.2, { dir: 1 }], ["naya", m.a + 5.4, m.b + 0.4, { dir: 4 }], ["me", m.a + 4.8, m.b + 1.8, { dir: 5 }]] }, 0, 0, { at: TOP, hour: 18.6, memory: true, cast: [["salim", ...TOP, { dir: 4 }]] }],
  hilal: () => { const [a, b] = TOP, hill = (hour: number, front = false): Shot => ({ at: [a + 0.6, b + 0.6], hour, cast: [["salim", a + 1, b + 0.2, { dir: 4 }], ["me", a + 0.3, b + 1.3, { dir: 5 }], ...row([25, 26, 27, 28], a + 1.7, b - 0.7, 0.35, 0.55, { dir: 4 }), [SAMSU, front ? a : a + 1, front ? b + 0.2 : b + 1.1, { dir: 4 }]] }); return [hill(18), hill(18.6), 0, hill(19.4, true), { ...hill(20, true), out: true, moon: [a - 5.1, b - 0.5, 50], sound: "catch" }, 0]; },
  fast: () => [
    { at: [53, 73.4], hour: 3.6, cast: [["yuki", 51.6, 73.4, { to: [55, 73.6], pace: 6, lamp: true }]] }, { at: [57, 73.2], hour: 4, cast: [["yuki", 56, 73, { dir: 0, lamp: true }], [17, 57.6, 72.6, { dir: 4 }], [26, 58, 73.6, { dir: 4 }]] },
    { at: HALL, hour: 5.6, props: [["longTable", 62.4, 68.8]], cast: [...row([17, 34, 19, "haru"], 61, 67.6, 1.1, 0, { dir: 2, sit: 4 }), ...row(["mika", "jiro", 20], 61.4, 70.2, 1.1, 0, { dir: 6, sit: 4 })] },
    { at: HALL, hour: 13, cast: [["haru", ...HALL, { dir: 1 }], ["me", 63.8, 69.6, { dir: 5 }]] }, { at: [44.4, 109.8], hour: 13, cast: [["kenji", 44, 110, { dir: 3, sit: 4 }]], boats: [{ a: 46.5, b: 116.6, dir: 2 }] }, { at: [46.8, 66.8], cast: [["hamid", 46.4, 66.4, { dir: 1 }], ["me", 47.6, 67.6, { dir: 5 }]] }],
  iftar: ({ m, from }) => { const long: Shot = { at: [m.a + 5, m.b + 0.4], hour: 17.8, props: [["longTable", m.a + 4.6, m.b - 2.2, 0, 1], ["longTable", m.a + 4.6, m.b + 2.1, 0, 1], ["paperLantern", m.a + 3.6, m.b + 4.6], ["paperLantern", m.a + 3.6, m.b - 4.8]], cast: [...row(["yuki", "mika", 17, 34, "haru", 26, "jiro", 19], m.a + 3.6, m.b - 3.8, 0, 1.05, { dir: 0, sit: 4 }), ...row(["kenji", "salim", 35, "sayo", 16, "naya", 28, 20], m.a + 5.6, m.b - 3.8, 0, 1.05, { dir: 4, sit: 4 }), ["hamid", m.a + 3.2, m.b + 0.4, { dir: 0 }], ["me", m.a + 6.6, m.b + 1.6, { dir: 4 }]] }; return from.map((_f, i): Shot | 0 => (i === 0 ? long : i === 2 ? { ...long, hour: 18.2, sound: "drum" } : i === 3 ? { ...long, hour: 18.2 } : 0)); },
  takbir: ({ m }) => [
    { at: [47, 111.4], hour: 20, wide: true, boats: [{ a: 46.5, b: 116.6, dir: 2, lamp: true }, { a: 51, b: 117, dir: 2, lamp: true }, { a: 42, b: 117, dir: 2, lamp: true, small: true }], props: [["paperLantern", 44.6, 108], ["paperLantern", 48.4, 109], ["paperLantern", 50.4, 108.4]], cast: [["kenji", 46.4, 109, { dir: 1 }], ["buffalo", 49.4, 110, { dir: 1, lamp: true }], [26, 47.6, 108, { dir: 1, lamp: true }]] },
    { at: DOOR, hour: 17.4, cast: [["me", 82.4, 80.2, { dir: 4 }], [GRAN, 81, 79.4, { dir: 0 }]], props: [["sacks", 82, 79, 0]] },
    { at: [m.a + 3.4, m.b + 0.4], hour: 20, props: [["paperLantern", m.a + 3.6, m.b + 3.6], ["paperLantern", m.a + 3.6, m.b - 3.6]], cast: [["hamid", m.a + 3.2, m.b, { dir: 0 }], ...row([17, 19, "jiro", 16], m.a + 4.4, m.b - 1.8, 0, 1.1, { dir: 4 })], motes: [[m.a, m.b, 40, m.a + 16, m.b - 4, 90], [m.a, m.b, 40, m.a + 4, m.b - 14, 90]], sound: "drum" }, two("naya", m.a + 4.6, m.b + 0.8, { hour: 20 }), 0],
  eid: ({ m, from }) => from.map((_f, i): Shot | 0 => (i === 0 ? { at: [48, 114], hour: 7.4, wide: true, boats: [{ a: 46.5, b: 117, dir: 6, crew: ["isamu"] }, { a: 52, b: 126, to: [51, 117.4], crew: [16, 34], pace: 12 }, { a: 40, b: 127, to: [42, 117.6], crew: ["salim"], pace: 12 }, { a: 57, b: 124, to: [55.6, 116.6], crew: [35, 26], small: true, pace: 12 }, { a: 61, b: 127, to: [59.6, 117], crew: [21, 28], small: true, pace: 12 }], cast: [["rahman", 46.4, 112.4, { dir: 6, to: [46.4, 108], pace: 7 }], ["siti", 46.6, 113.6, { dir: 6, to: [46.6, 109.4], pace: 7 }], ["kenji", 45, 107.6, { dir: 1 }]], sound: "drum" }
    : i === 1 ? guests(m, { petals: true }, [["mika", m.a + 4, m.b - 0.6, { dir: 2 }], ["haru", m.a + 4, m.b + 0.6, { dir: 6 }]]) : i === 2 ? guests(m, {}, [["sayo", m.a + 4, m.b - 0.4, { dir: 1 }], ["me", m.a + 4.8, m.b + 0.6, { dir: 5 }]]) : i === 3 ? guests(m, {}, [["udin", m.a + 4, m.b - 0.6, { dir: 1 }], ["naya", m.a + 4, m.b + 0.5, { dir: 7 }]])
      : i === 4 ? { at: [m.a + 3.4, m.b + 0.4], cast: [[SAMSU, m.a + 3.2, m.b, { dir: 0, sit: 4 }], [28, m.a + 3.2, m.b + 0.9, { dir: 0, sit: 4 }]] } : i === from.length - 1 ? guests(m, { petals: true, sound: "drum", props: [["longTable", m.a + 5.4, m.b + 5, 0, 0]] }) : i === 5 ? guests(m) : i === 6 ? { ...two("sayo", m.a + 4.6, m.b + 0.6) } : 0)),
};

// --- the years after ----------------------------------------------------------------------------------------
/** Guests: people of the islands in their good clothes. The one with the white gloves comes first. */
const GLOVES = 20, GUESTS: Who[] = [GLOVES, 34, 35, 16, 19, 21, 17, 26];
const PEAK_AT: [number, number] = [65, 13.6], EATING: [number, number] = HALL;
const ropes = (b = 109.2): NonNullable<Shot["props"]> => [["rope", 51.4, b], ["rope", 53.9, b], ["rope", 56.4, b]];
const tents: NonNullable<Shot["props"]> = [["tent", 52, 106.6], ["tent", 55, 106.2], ["tent", 58, 106.6], ["tent", 53.6, 104.2], ["tent", 56.8, 104]];
/** Everyone at the eating house. */
const evening = (front: Actor[], more: Partial<Shot> = {}): Shot => ({ at: EATING, hour: 18.6, props: [["longTable", 62.4, 68.8]], cast: [...front, ...row([17, 34, 19, 26], 60.4, 67.2, 1.3, 0, { dir: 2, sit: 4 }), ...row([35, 20, 28], 60.8, 70.6, 1.3, 0, { dir: 6, sit: 4 })], ...more });
const DRY: Partial<Shot> = { hour: 13.4, sky: "clear", dry: true };
const FIVE: Record<YearBeat, (c: Ctx) => Pages> = {
  guests: ({ r }) => {
    const has = r.picks.inn === "yes" || r.picks.inn === "terms", arrive: Shot = { at: [48, 112], wide: true, hour: 10, boats: [{ a: 46.5, b: 117, dir: 6 }, { a: 58, b: 126, to: [52, 118], pace: 14, crew: [34, 35] }], cast: GUESTS.map((w, i): Actor => [w, 46.5, 112.8 - i * 0.7, { to: [47 + (i % 3) * 0.7, 107 - i * 0.6], pace: 10, ...(i % 3 === 1 ? { hold: "umbrella" as const } : {}) }]), sound: "oar" };
    return [has ? arrive : { at: [55, 107.4], hour: 10, props: tents, cast: [...row([GLOVES, 34, 35, 16], 52.4, 108.2, 1.5, 0.2, { dir: 2 }), ["goro", 57.4, 108.6, { dir: 4 }]] },
      { at: [46.4, 108.8], cast: [["kenji", 45.4, 108.6, { dir: 0 }], ["me", 47.2, 109, { dir: 4 }], [RIKU, 47.4, 107, { dir: 2, hold: "sacks" }]] },
      { at: FIELD, hour: 11, cast: [["mika", 59.4, 90.2, { dir: 0 }], [GLOVES, 61, 90.8, { dir: 4, hold: "umbrella" }], ["me", 60, 92, { dir: 6 }]] },
      { at: [54, 109], hour: 18.8, props: [...ropes(), ...(has ? [] : tents)], cast: [["jiro", 53.4, 110.8, { dir: 6 }]] }];
  },
  rope: () => { const by: Shot = { at: [54, 110], hour: 10, props: [...ropes(), ["bench", 52.6, 111.6]], cast: [["jiro", 53.4, 110.6, { dir: 0 }], ["me", 55, 110.8, { dir: 4 }]] }; return [by, { ...by, memory: true, cast: [[GLOVES, 54, 108, { to: [57, 108.2], pace: 6, hold: "wreck" }], ["jiro", 53.4, 110.6, { dir: 7 }]] }, { ...by, cast: [["jiro", 52.2, 111, { dir: 2, sit: 4 }], ["me", 53.4, 111, { dir: 2, sit: 4 }]] }]; },
  deed: () => { const desk: Shot = two("goro", 72.8, 160.4, { hour: 16, props: [["longTable", 73, 161.4], ["book", 73.4, 161]] }); return [desk, { at: FAR, hour: 21, memory: true, boats: [{ a: 110, b: 158, to: [103, 160], crew: ["sayo"], pace: 10, lamp: true }], cast: [["goro", 99, 160, { dir: 0, lamp: true }]], sound: "oar" }, desk, 0]; },
  sold: () => { const seat = two("sayo", 50.6, 49.4, { hour: 16.4 }); return [seat, { at: [48, 119], hour: 22.6, memory: true, boats: [{ a: 47, b: 117.6, to: [56, 128], crew: ["sayo"], pace: 11, lamp: true, small: true }], sound: "oar" }, { at: BEACH, hour: 6.4, memory: true, cast: [["sayo", 50.6, 110, { to: [57.6, 110.6], pace: 7 }]] }, seat]; },
  meet: ({ s }) => [
    evening(s.years.picks.told === "me" ? [["me", 62.4, 66.4, { dir: 2 }], ["jiro", 64.6, 69.6, { dir: 4 }], ["sayo", 64.8, 68.2, { dir: 4, sit: 4 }]] : [["sayo", 62.4, 66.4, { dir: 2 }], ["me", 63.6, 66.4, { dir: 2 }], ["jiro", 64.8, 69.4, { dir: 4 }]]),
    evening([["mika", 62.4, 66.4, { dir: 2 }], ["me", 65, 68.6, { dir: 4 }], ["sayo", 64.8, 70, { dir: 4, sit: 4 }]]), evening([["haru", 62.4, 66.4, { dir: 2 }], ["me", 65, 68.6, { dir: 4 }], ["mika", 64.8, 70, { dir: 4, sit: 4 }]]), evening([["kenji", 62.4, 66.4, { dir: 2 }], ["me", 65, 68.6, { dir: 4 }], ["mika", 64.8, 70, { dir: 4, sit: 4 }]]),
    evening([["me", 62.4, 66.2, { dir: 2 }], ["jiro", 65, 69.4, { dir: 5 }], ["mika", 59, 68.6, { dir: 0 }], ["haru", 65, 67.6, { dir: 4 }]])],
  racks: ({ s }) => {
    const pick = s.years.picks.beach;
    if (pick === "back") return [{ at: PIER, hour: 9, props: [["sacks", 45.6, 108.4, 2]], cast: [["mika", 47.2, 107, { to: [46.8, 110.4], pace: 7, hold: "sacks" }], ["jiro", 45, 109.8, { dir: 0 }], ["me", 48.4, 109, { dir: 4 }]] }, { at: [50.6, 49.4], hour: 17, props: [["book", 50.4, 50.2]], cast: [["goro", 49.6, 49.6, { dir: 0 }], ["sayo", 51.4, 49.2, { dir: 4 }], ["me", 50.8, 51, { dir: 6 }]] }];
    if (pick === "keep") return [{ at: [54, 108.6], props: [["gapura", 54, 107.6], ["rope", 51, 107.6], ["rope", 57, 107.6]], cast: [["kenji", 53, 109.4, { dir: 0 }], ["me", 55.2, 109.6, { dir: 4 }]] }, { at: [54, 108.6], hour: 18.6, props: [["gapura", 54, 107.6], ["rope", 51, 107.6], ["rope", 57, 107.6]], cast: [["jiro", 54, 106, { to: [54, 110.4], pace: 6, hold: "wreck" }]], sound: "place" }];
    return [{ at: BEACH, hour: 9, props: [["fence", 52, 110.4], ["fence", 55, 110.8]], cast: [["jiro", 53.4, 111, { dir: 0 }], ["me", 54.8, 109.4, { dir: 3 }], ["kenji", 56.6, 110.2, { dir: 4 }]] }, { at: BEACH, hour: 12, props: [["fence", 57, 111]], cast: [["jiro", 50, 110, { to: [56, 110.6], pace: 24, hold: "wreck" }], [GLOVES, 50.2, 111.2, { to: [56, 111.8], pace: 22, hold: "wreck" }]] }];
  },
  net: ({ s }) => {
    const sea = (h: number, n: number): Shot => ({ at: [54, 111], hour: h, cast: [["jiro", 54.4, 112.6, { dir: 6, sit: 3 }], ...GUESTS.slice(0, n).map((w, i): Actor => [w, 51 + i * 0.95, 110.8 - (i % 2) * 0.5, { dir: 2 }])], props: n ? [["rope", 52.6, 111.8], ["rope", 55.2, 111.8]] : [["wreck", 55.6, 112.2, 1]] });
    const eat: Shot = { at: [54, 109.6], hour: 7, props: [["campfire", 54, 110], ["longTable", 54, 108]], cast: [...crowd([...GUESTS, "jiro", "mika", 28, 25], [54, 110], 2.6, { sit: 4 }), ["me", 56.8, 111.2, { dir: 5 }]] };
    return [sea(5, 0), { ...sea(5.4, 8), sound: "splash" }, { ...sea(5.6, 8), shake: true, sound: "splash" }, { ...eat, cast: [["goro", 53, 109, { dir: 1 }], ["me", 55, 109.4, { dir: 4 }], ...row(GUESTS.slice(0, 5), 51.6, 111, 1.2, 0, { dir: 2 })] }, { at: [57, 110], hour: 6.6, cast: [["sayo", 53.6, 110, { to: [57, 110.4], pace: 7 }], ["me", 58.4, 109.6, { dir: 4 }], ...(s.years.picks.told === "wait" ? [["jiro", 59, 111, { dir: 4 }] as Actor] : [])] }, { ...eat, petals: true, sound: "catch" }];
  },
  dry: () => [{ at: [74, 53.4], ...DRY, cast: [["haru", 73.4, 53.6, { dir: 0, sit: 3 }], [27, 74.8, 54.6, { dir: 5 }]] }, { at: FIELD, ...DRY, cast: [["mika", 59.4, 90.2, { dir: 0 }], ["me", 61, 91.2, { dir: 4 }]] }, { at: POND, ...DRY, cast: [["jiro", 61, 55.8, { dir: 7 }], ["me", 62.4, 54.6, { dir: 3 }]] }, { at: [50.6, 50], hour: 18.8, dry: true, cast: [["me", 50.4, 48.8, { dir: 2 }], ...row([17, 34, 19, 26, 35], 48.8, 51.4, 0.9, 0.2, { dir: 6 })], props: [["fox", 48.4, 52.4], ["fox", 52.8, 52.4]] }],
  sluice: () => [{ at: [66, 91], ...DRY, cast: [["mika", 65.4, 90.4, { dir: 1 }], ["me", 66.8, 91.6, { dir: 5 }]], props: [["wreck", 66.4, 89.4, 0]] }, 0, 0],
  jars: () => {
    const quay: Shot = { at: [47.6, 113], ...DRY, wide: true, boats: [{ a: 46.5, b: 117, dir: 6, small: true }, { a: 51, b: 117.4, dir: 6, small: true }, { a: 42, b: 117.4, dir: 6, small: true }, { a: 48.6, b: 121.4, dir: 6, small: true }, { a: 44, b: 122, dir: 6, small: true }, { a: 53.4, b: 121.8, dir: 6, small: true }], cast: [["siti", 46.5, 112.4, { dir: 6 }], ["udin", 46.5, 114, { dir: 6 }]] };
    const meet: Shot = { at: [47, 107.8], ...DRY, props: [["fox", 45.4, 109], ["fox", 46.2, 109.6], ["fox", 48.8, 109.4], ["fox", 49.6, 108.6]], cast: [["siti", 46.8, 108.4, { dir: 6 }], ["me", 47.4, 106.4, { dir: 2 }], ["mika", 48.8, 106.6, { dir: 3 }], ...row([22, 35, 34, 16, 21, 26], 44.6, 110.4, 1.05, 0, { dir: 6 })] };
    return [quay, meet, 0, { ...meet, cast: [["mika", 47.8, 107.2, { dir: 2, hold: "fox" }], ["siti", 46.8, 108.4, { dir: 6 }], ["me", 46, 106.4, { dir: 1 }], ...row([22, 35, 34, 16, 21, 26], 44.6, 110.4, 1.05, 0, { dir: 6 })] }, meet];
  },
  cistern: () => { const pit: Shot = { at: [66, 82], ...DRY, props: [["dam", 68.4, 80.6, 1], ["rubble", 64.2, 83.6], ["rubble", 67.6, 84]] }; return [{ ...pit, cast: [["kenji", 65.4, 82, { dir: 0 }], ["me", 66.8, 82.8, { dir: 4 }]] }, { ...pit, cast: [...crowd([22, 35, 17, 34, "udin", 19, 26, "haru", 20, 16], [66, 82], 2.6), ["kenji", 66, 82, { dir: 1, sit: 6 }]], sound: "place" }, { ...pit, cast: [["naya", 65, 81.6, { dir: 1 }], ...row([25, 26, 27, 28, SAMSU], 64.6, 83.4, 0.9, 0.15, { dir: 6 })] }]; },
  cloths: () => { const top: Shot = { at: PEAK_AT, hour: 21, dry: true, props: [["wash", 63.4, 14.8, 0], ["wash", 66.6, 14.6, 1], ["wash", 65, 16.6, 1]] }; return [{ at: PEAK_AT, hour: 20, dry: true, cast: [["naya", 64.4, 14, { dir: 0, lamp: true }], ["me", 65.8, 14.8, { dir: 4 }]] }, { ...top, cast: [["haru", 62.4, 15.8, { dir: 7, lamp: true }], ["kenji", 67.8, 15.8, { dir: 5, lamp: true }], ["naya", 65, 15, { dir: 2 }]] }, { ...top, hour: 5.8, props: [...top.props!, ["fox", 62.4, 16], ["fox", 64.6, 15.8], ["fox", 67.4, 15.8]], cast: [["me", 65.4, 15.6, { dir: 5 }]], sound: "splash" }, { at: PEAK_AT, hour: 6.4, dry: true, cast: [[SAMSU, 65, 13.6, { dir: 2, sit: 4 }], ["me", 66.2, 14.4, { dir: 4 }]] }]; },
  pray: () => { const rows: Actor[] = [["hamid", 60, 87.8, { dir: 6 }], ...row(["kenji", 17, "udin", 34, 19], 58, 89.6, 1.05, 0, { dir: 6 }), ...row([35, "haru", 16, "naya", 26, 28], 57.6, 91, 1.05, 0, { dir: 6 }), ...row(["siti", 22, SAMSU, 27, "mika"], 58, 92.4, 1.05, 0, { dir: 6 }), ["buffalo", 60.6, 94.4, { dir: 6 }]], field: Shot = { at: FIELD, hour: 8.5, sky: "clear", dry: true, cast: rows }; return [field, 0, { at: [73.4, 56], hour: 9, dry: true, cast: [["yuki", 72.4, 56.4, { to: [74.6, 55], pace: 5 }]] }, { at: [57.4, 85.6], hour: 10, dry: true, props: [["fox", 57.2, 85.4], ["fox", 58.4, 85.6]], cast: crowd(["hamid", 17, 34, "siti", 22, "haru", "udin"], [57.4, 85.8], 2) }]; },
  cloud: ({ s, r }) => {
    const wet: Partial<Shot> = { sky: "rain", hour: 14 }, pick = s.years.picks.jars;
    return [{ at: [62, 60], hour: 13.6, sky: "clear", dry: true, cast: [[SAMSU, 65.4, 57, { to: [59.6, 63], pace: 34 }]], sound: "drum" }, { at: [57.4, 85.6], ...wet, dry: true, props: [["fox", 56.4, 85.2], ["fox", 57.6, 85.8], ["fox", 58.8, 85.4]], cast: [["me", 57.6, 87, { dir: 6 }], ["haru", 59.6, 86.6, { dir: 5 }]], sound: "splash" }, { at: [66, 82], ...wet, props: [["well", 66, 81.4], ["dam", 68.4, 80.6, 1]], cast: [["kenji", 65.2, 83, { dir: 7 }], ["me", 67, 83.4, { dir: 5 }]] },
      { at: FIELD, ...wet, cast: [["mika", 59.4, 90.2, { dir: 0 }], ["me", 61, 91.2, { dir: 4 }], ["buffalo", 62.8, 92.4, { dir: 4 }]] }, pick === "stay" ? { at: [50.6, 49.6], ...wet, cast: [["siti", 50, 50, { dir: 0 }], ["me", 51.4, 49.2, { dir: 4 }], ...row([25, 28, 27], 49, 51.4, 0.9, 0, { dir: 6 })] } : { at: [47, 108], ...wet, props: [["fox", 48.4, 108.6]], cast: [["siti", 46.6, 108.4, { dir: 0 }], ["me", 47.8, 107.4, { dir: 3 }]], boats: [{ a: 46.5, b: 116.6, dir: 6, small: true }] },
      { at: FIELD, ...wet, petals: true, cast: [[SAMSU, 60, 90.8, { dir: 2 }], ...crowd(["haru", "mika", "kenji", 17, 34, 22, "siti", "udin", 26, 19, "naya", r.end ? "ren" : 35], [60, 90.8], 3)], sound: "catch" }];
  },
  bench: () => [{ at: [50.6, 49.6], hour: 16.6, petals: true, cast: [["sayo", 50, 49.8, { dir: 2, sit: 4 }], ["me", 51.2, 49.4, { dir: 2, sit: 4 }]] }, 0, { at: [47, 112.6], hour: 6.2, memory: true, cast: [["yuki", 46.5, 112, { dir: 2 }]], boats: [{ a: 46.5, b: 118, to: [50, 131], crew: ["sayo"], pace: 14 }] }, { at: [50.6, 49.6], hour: 17.2, cast: [["sayo", 50, 49.8, { dir: 0, sit: 4 }], ["me", 51.2, 49.4, { dir: 4, sit: 4 }]] }],
  haru: () => [two("haru", 82, 80), { at: STORE, hour: 23.2, memory: true, cast: [["haru", 44.2, 84.4, { to: [45.6, 83.6], pace: 7, hold: "sacks" }]], props: [["sacks", 44.6, 85.6, 1]] }, two("haru", 57, 73.6)],
  naya: ({ m }) => [two("naya", m.a + 4.4, m.b + 0.6), { at: [m.a + 4, m.b], cast: [["naya", m.a + 3.2, m.b, { dir: 0 }], ...row([25, 26, 27, 28, SAMSU], m.a + 5, m.b - 1.8, 0, 0.9, { dir: 4, sit: 4 })] }, two("naya", m.a + 4.4, m.b + 0.6)],
  third: ({ s }) => (third(s) === "aoi" ? [{ at: [54, 113.4], hour: 21, memory: true, boats: [{ a: 58, b: 127, to: [54, 117], pace: 12, crew: ["aoi", 28, 26, 35] }] }, two("aoi", 50.6, 104.6, { hour: 18.6 }), 0] : [two("kenji", 44.6, 109), { at: PIER, hour: 7, memory: true, cast: [["kenji", 46.4, 112.6, { dir: 2 }]], boats: [{ a: 47, b: 118, to: [54, 130], crew: [RIKU], pace: 14 }] }, two("kenji", 44.6, 109)]),
  choose: () => [two("sayo", 50.6, 49.4, { hour: 17.6 }), 0, 0, { ...two("sayo", 50.6, 49.4), hour: 18.4 }],
  letter: () => [{ at: [50.6, 49.6], hour: 21.4, props: [["longTable", 50.8, 50.4], ["book", 50.6, 50.2], ["paperLantern", 52.6, 49.4]], cast: [["me", 50.6, 49, { dir: 2, sit: 2 }]] }, { at: [47.2, 114.6], hour: 6.2, memory: true, cast: [["yuki", 46.5, 112.8, { dir: 2 }]], boats: [{ a: 50, b: 131, to: [46.5, 118], pace: 14 }] }, { at: [50.6, 49.6], hour: 21.8, props: [["longTable", 50.8, 50.4], ["book", 50.6, 50.2], ["paperLantern", 52.6, 49.4]], cast: [["me", 50.6, 49, { dir: 2, sit: 2, lamp: true }]] }],
  hand: ({ s, from }) => {
    const next: Who = s.years.picks.next === "naya" ? "naya" : s.years.picks.next === "third" ? third(s) : "haru", hall = (front: Actor[], more: Partial<Shot> = {}): Shot => evening([...front, ["mika", 59, 68.4, { dir: 0 }], ["jiro", 65.4, 70, { dir: 4, sit: 4 }], ["sayo", 65.4, 68, { dir: 4, sit: 4 }]], more), n = from.length;
    return from.map((_f, i): Shot | 0 => (i === 0 ? hall([[SAMSU, 62.6, 66.4, { dir: 2 }], ["me", 63.8, 66.6, { dir: 4 }]]) : i < n - 5 ? hall([[next, 62.4, 66.2, { dir: 2 }]], i === n - 6 ? { petals: true, sound: "drum" } : {}) : i === n - 5 ? hall([["me", 61.8, 66.4, { dir: 0 }], [next, 63, 66.2, { dir: 4 }]], { sound: "place" }) : i === n - 4 ? hall([[next, 62.4, 66.2, { dir: 2, hold: "book" }], ["me", 60.8, 66.2, { dir: 0 }]]) : i === n - 3 ? hall([["ren", 62.4, 66.2, { dir: 2 }], [next, 63.8, 66.4, { dir: 4 }]], { motes: [[62.4, 66.2, 14, 64, 63, 44], [62.4, 66.2, 14, 60, 64, 40]] }) : i === n - 2 ? { at: [64.6, 72], hour: 20.4, cast: [["sayo", 64, 72.2, { dir: 0 }], ["me", 65.4, 71.6, { dir: 4 }]] } : { at: HEART, hour: 21, cast: [["me", 49.9, 50, { dir: 3 }]], petals: true, sound: "catch" }));
  },
  small: ({ m }) => { const by: Shot = { at: [m.a + 4.4, m.b + 0.6], hour: 10, props: [["bench", m.a + 4.4, m.b + 0.4]] }; return [{ ...by, cast: [[SAMSU, m.a + 5.4, m.b + 1.4, { dir: 5, sit: 3 }], [28, m.a + 4.2, m.b + 0.9, { dir: 1, sit: 7 }]] }, 0, { ...by, cast: [["naya", m.a + 3.2, m.b - 1, { dir: 1 }], ["me", m.a + 3.2, m.b + 1.8, { dir: 0 }], [SAMSU, m.a + 5.2, m.b + 1.2, { dir: 5, sit: 6 }]] }]; },
  steps: ({ m }) => { const room: Shot = { at: [m.a + 5, m.b + 0.4], hour: 16, cast: [["naya", m.a + 5, m.b - 1.6, { dir: 2 }], ["udin", m.a + 5, m.b + 2.4, { dir: 6 }], [28, m.a + 5, m.b - 1, { to: [m.a + 5, m.b + 0.6], pace: 3 }], ["sayo", m.a + 7, m.b + 0.2, { dir: 4 }]] }; return [room, { ...room, cast: [["naya", m.a + 5, m.b - 1.6, { dir: 2 }], ["udin", m.a + 5, m.b + 2.4, { dir: 6 }], [28, m.a + 5, m.b + 0.4, { dir: 1, sit: 6 }], ["sayo", m.a + 7, m.b + 0.2, { dir: 4 }]] }, 0]; },
  rod: () => [{ at: POND, hour: 8, cast: [["jiro", 61, 55.8, { dir: 0 }], ["me", 62.4, 54.8, { dir: 4 }]] }, { at: PIER, hour: 9, cast: [["jiro", 46, 111, { dir: 2, sit: 4 }], [27, 47, 112.4, { dir: 2 }], [26, 46.6, 113.4, { dir: 2 }]] }, { at: [50.6, 49.6], hour: 18.6, cast: [["jiro", 50, 50.4, { dir: 7 }], ["me", 51.2, 49.2, { dir: 3 }]] }],
  wood: () => [{ at: [60.6, 104.6], hour: 10, cast: [["haru", 60.4, 104.2, { dir: 0 }], ["me", 61.6, 105.2, { dir: 4 }]] }, { at: [40, 60], hour: 17.6, cast: [["stag", 38.6, 59, { dir: 1 }], ["deer", 39.8, 58.4, { dir: 1 }], ["fawn", 40.4, 59.2, { dir: 1 }], ["deer", 37.8, 60.4, { dir: 0 }], ["me", 42.4, 61.8, { dir: 5 }]] }],
  boat: () => [{ at: [47, 112.6], hour: 8.4, boats: [{ a: 54, b: 128, to: [46.5, 117], pace: 20 }], cast: [["me", 47, 109.4, { dir: 2 }], [35, 46.5, 113.4, { to: [46.6, 110.8], pace: 6, hold: "book" }]], sound: "oar" }, { at: [47, 109], hour: 8.6, cast: [["yuki", 45.4, 108.6, { dir: 0 }], ["me", 47, 108.6, { dir: 4 }], [35, 46.6, 110.6, { dir: 6 }]] }, { at: [47, 109], hour: 9, petals: true, cast: [["me", 47, 108.6, { dir: 2 }], [35, 46.6, 110.4, { dir: 6 }], ["yuki", 45.4, 107.8, { to: [46.4, 104], pace: 6 }]] }],
  quiet: () => [{ at: BEACH, hour: 10, cast: [["me", 54, 110.2, { dir: 2, sit: 4 }]] }, { at: FIELD, hour: 11, cast: [["mika", 59.4, 90.2, { dir: 0 }], ["kenji", 61.2, 91, { dir: 4 }], ["buffalo", 62.8, 92.6, { dir: 3 }]] }, { at: BEACH, hour: 17, cast: [["sayo", 53.4, 110.4, { dir: 2, sit: 4 }], ["me", 54.8, 110.2, { dir: 2, sit: 4 }]] }, { at: [54, 112], hour: 18.6, wide: true, petals: true, cast: [["sayo", 53.4, 110.4, { dir: 2, sit: 4 }], ["me", 54.8, 110.2, { dir: 2, sit: 4 }]] }],
};

// --- winters, and Grandmother's cookbook ------------------------------------------------------------------------
const SNOW: Partial<Shot> = { sky: "snow" }, JARS: [number, number] = [STORE[0], STORE[1]];
const jars: NonNullable<Shot["props"]> = [["fox", JARS[0] - 1.4, JARS[1] + 0.4], ["fox", JARS[0] - 0.4, JARS[1] + 1.4], ["sacks", JARS[0] + 1.4, JARS[1] + 1.6, 1]];
const bonfire = (front: Actor[], more: Partial<Shot> = {}): Shot => ({ at: HALL, hour: 19, ...SNOW, props: [["campfire", 62.4, 69]], cast: [...front, ...crowd([17, 34, 26, 19, 35, 20, 28], [62.4, 69], 2.8, { sit: 4 })], ...more });
const share = (who: PersonId, a: number, b: number, more: Partial<Shot> = {}): Shot => two(who, a, b, { ...more, props: [["book", a, b + 1.2], ...(more.props ?? [])] });
const key: Shot = { at: [46.8, 111.4], hour: 5, ...SNOW, boats: [{ a: 46.5, b: 117, dir: 2, small: true, lamp: true, crew: [35, 28] }], cast: [[34, 46.5, 113, { dir: 6, hold: "sacks" }], ["me", 46.7, 111.2, { dir: 2 }], ["kenji", 45.8, 112.2, { dir: 1 }]] };
const LIVING: Record<string, (c: Ctx) => Pages> = {
  count: () => { const look: Shot = { at: JARS, hour: 10, props: jars, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 0 }], ["me", JARS[0] + 0.6, JARS[1] + 2.6, { dir: 4 }]] }; return [look, { ...look, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 0 }], ["me", JARS[0] - 0.2, JARS[1] + 2.4, { dir: 5 }], [17, JARS[0] + 3, JARS[1] + 1.6, { to: [JARS[0] + 2, JARS[1] + 2.4], pace: 5, hold: "sacks" }]] }, { at: DOOR, hour: 17, ...SNOW, memory: true, cast: [["haru", 81.6, 80.2, { dir: 0 }], [GRAN, 80.8, 79.6, { dir: 1 }]] }, { at: [JARS[0] + 0.6, JARS[1] + 2.4], hour: 11, props: [["rack", JARS[0] + 2.4, JARS[1] + 3.6], ...jars], cast: [["mika", JARS[0] + 0.4, JARS[1] + 3, { dir: 0 }], ["me", JARS[0] + 1.6, JARS[1] + 2, { dir: 3 }]] }]; },
  first: ({ s, from }) => [{ at: [57.4, 60.4], hour: 6.6, ...SNOW, wide: true, cast: [["me", 57, 60.4, { dir: 1 }]] }, { at: DOOR, hour: 8, ...SNOW, cast: [["haru", 81, 79.8, { dir: 0 }], ["me", 82.4, 79.4, { dir: 3 }], [GRAN, 80.6, 78.8, { dir: 1, sit: 4 }]] }, { at: BEACH, hour: 20, ...SNOW, memory: true, props: [["campfire", 54.4, 110.2]], cast: from[2] === "aoi" ? crowd(["aoi", ...REEF], [54.4, 110.4], 2, { sit: 7 }) : crowd([27, 26, 35, 17, 19, 21, 16], [54.4, 110.4], 2, { sit: 7 }) }, { at: HALL, hour: 17, ...SNOW, props: [["campfire", 62.4, 69]], cast: [["yuki", 61, 69.4, { dir: 0 }], ["me", 63.8, 69.2, { dir: 4 }], ["mika", 62.6, 67.4, { dir: 2 }], [17, 60.8, 67.4], [34, 64.4, 67.4]], ...(s.life.winters ? {} : { sound: "place" as const }) }],
  mid: () => { const end: Shot = { at: [46.6, 113], hour: 9, ...SNOW, boats: [{ a: 46.5, b: 116.8, dir: 2, small: true }], cast: [["jiro", 46.4, 113.6, { dir: 2 }]] }; return [end, { ...end, cast: [["jiro", 46.4, 113.6, { dir: 6 }], ["me", 46.6, 111.4, { dir: 2 }]] }, { ...end, cast: [["jiro", 46.4, 113.6, { dir: 6 }], ["me", 46.6, 111.4, { dir: 2 }], ["haru", 46.4, 107, { to: [46.4, 110], pace: 9 }]] }, { ...end, cast: [["jiro", 46.4, 113.6, { dir: 6 }], ["me", 46.6, 111.6, { dir: 2 }], ["haru", 46.2, 110.4, { dir: 2 }]] }]; },
  thaw: ({ s, from }) => { const sun: Partial<Shot> = { hour: 8.4, sky: "clear" }, table: Shot = { at: HALL, ...sun, cast: [...row([17, 34, 19, "kenji"], 60.6, 68, 1.3, 0.1, { dir: 6 }), ["me", 62.6, 69.8, { dir: 6 }]] }, sea = s.life.picks.sea;
    const old: Shot = sea === "stay" ? { at: [46.6, 113], hour: 9, ...SNOW, memory: true, cast: [["jiro", 46.4, 113.4, { dir: 2, sit: 4 }], ["me", 46.6, 111, { dir: 2 }]] } : { at: [47, 119], hour: 11, ...SNOW, memory: true, boats: [{ a: 47, b: 120, dir: 1, small: true, crew: sea === "with" ? ["jiro", "me"] : ["jiro"] }], sound: "oar" };
    return [table, ...(from.length > 4 ? [old] : []), { at: JARS, ...sun, props: jars, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 0 }], ["me", JARS[0] + 0.4, JARS[1] + 2.4, { dir: 4 }]] }, { at: DOOR, ...sun, props: [["bench", 80.6, 80.4]], cast: [[GRAN, 80.6, 80.6, { dir: 1, sit: 4 }], ["haru", 81.8, 80.4, { dir: 4 }]] }, { at: JARS, ...sun, props: jars, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 0 }], ["me", JARS[0] + 0.4, JARS[1] + 2.4, { dir: 4 }]] }]; },
  again: () => [{ at: JARS, hour: 9, ...SNOW, props: jars, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 1 }], ["me", JARS[0] + 0.4, JARS[1] + 2.4, { dir: 4 }]] }, bonfire([["yuki", 60.8, 71, { dir: 7 }], ["me", 64, 71, { dir: 5 }]])],
  leave: () => [{ ...key, cast: [[34, 46.5, 113, { dir: 6, hold: "sacks" }], ["kenji", 45.8, 112.2, { dir: 1 }]] }, { ...key, cast: [[34, 46.5, 113, { dir: 2, hold: "sacks" }], ["me", 46.6, 109, { dir: 2 }], ["kenji", 46.4, 110.6, { dir: 6 }]] }, { ...key, boats: [{ a: 46.5, b: 118, to: [54, 130], small: true, lamp: true, crew: [35, 28, "kenji"], pace: 9 }], cast: [["me", 46.6, 113, { dir: 2 }]], sound: "oar" }],
  back: () => { const home: Partial<Shot> = { hour: 9, petals: true }; return [{ at: [47, 114], ...home, boats: [{ a: 49.6, b: 121, to: [46.6, 117], small: true, crew: [34, 35], pace: 10 }], cast: [["me", 46.6, 110.6, { dir: 2 }], [28, 46.4, 113.6, { to: [46.4, 111.6], pace: 9 }]], sound: "oar" }, { at: [46.8, 111], ...home, cast: [[34, 46.4, 112, { dir: 6 }], ["me", 46.6, 110.4, { dir: 2 }], [28, 47, 108.6, { dir: 6 }]] }, { at: [46.8, 108.8], ...home, props: [["sacks", 47.6, 108.4]], cast: [["mika", 46, 108.4, { dir: 0 }], ["me", 47.4, 109.6, { dir: 5 }]] }]; },
  "page:nami": () => [two("nami", 80.8, 160.6, { props: [["bigPot", 79.4, 160.6]] }), two("nami", 80.8, 160.6, { props: [["bigPot", 79.4, 160.6]], hour: 11 }), share("nami", 80.8, 160.6), share("nami", 80.8, 160.6, { hour: 16 })],
  "page:salim": () => [two("salim", ...SALIM, { hour: 17, props: [["rack", SALIM[0] + 1.8, SALIM[1] + 1.4], ["campfire", SALIM[0] + 2.2, SALIM[1] + 2.4]] }), { at: SALIM, hour: 18.4, memory: true, props: [["campfire", SALIM[0] + 1.4, SALIM[1] + 1]], cast: [["salim", SALIM[0] - 0.6, SALIM[1] + 0.5, { dir: 2 }], ["sayo", SALIM[0] + 0.2, SALIM[1] + 1.4, { dir: 0, sit: 4 }]] }, share("salim", ...SALIM, { hour: 17.6 })],
  "page:siti": () => [{ at: BARN, cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 1 }], ["me", BARN[0] + 0.8, BARN[1] + 1.2, { dir: 5 }]] }, { at: BARN, hour: 16, memory: true, props: [["book", BARN[0] + 0.8, BARN[1] + 0.8]], cast: [["siti", BARN[0] - 0.6, BARN[1] - 0.2, { dir: 1 }], ["sayo", BARN[0] + 1.4, BARN[1] + 0.8, { dir: 5 }]] }, share("siti", ...BARN)],
  "page:isamu": () => { const at: [number, number] = [150, 131.6]; return [two("isamu", ...at, { props: [["bigPot", at[0] - 1.6, at[1] + 1]] }), { at: [57, 73.2], hour: 17.4, memory: true, props: [["bigPot", 57.6, 74.2]], cast: [[27, 56, 73.4, { dir: 0 }], [26, 58, 73, { dir: 3 }]] }, share("isamu", ...at, { hour: 17.8 })]; },
  river: () => { const by: Shot = { at: [80.6, 75], hour: 13, sky: "clear", dry: true, cast: [["mika", 80, 74.6, { dir: 0 }], ["me", 81.4, 74.2, { dir: 3 }]] }; return [{ ...by, wide: true, cast: [["me", 81.4, 74.2, { dir: 0 }]] }, by, { ...by, cast: [...by.cast!, ["kenji", 80.8, 76, { dir: 7 }]] }, { ...by, props: [["book", 80.8, 75.4]], cast: [...by.cast!, ["kenji", 80.8, 76.4, { dir: 7 }]] }]; },
  gate: () => { const by: Shot = { at: [80.6, 75], hour: 10, cast: [["kenji", 79.8, 74.8, { dir: 0 }], ["mika", 80.4, 76, { dir: 7 }], ["jiro", 81.6, 75.6, { dir: 5 }], ["me", 81.4, 74.2, { dir: 3 }]] }; return [by, 0, by]; },
  flood: () => [{ at: [82.6, 77.6], hour: 6.4, sky: "rain", flood: 200, shake: true, sound: "thunder", cast: [["me", 78.6, 80.6, { dir: 7 }]] }, { at: JARS, hour: 8, sky: "rain", mud: 40, props: jars, cast: [["mika", JARS[0] - 1.6, JARS[1] + 1.8, { dir: 0 }], ["me", JARS[0] + 0.4, JARS[1] + 2.4, { dir: 4 }]] }, { at: [80.6, 75], hour: 10, mud: 40, cast: [["kenji", 80, 74.8, { dir: 0 }], ["me", 81.4, 74.2, { dir: 3 }]] }],
  // Whoever read the sign stands where it was seen.
  omen: ({ from }) => { const by = (w: string | null): Shot => (w === "mika" || w === "haru" ? { at: [64.6, 91], hour: 9, cast: [[w, 64.4, 90.6, { dir: 0 }], ["me", 64.4, 92, { dir: 7 }]] } : w === "jiro" || w === "kenji" ? { at: PIER, hour: 9, cast: [[w, 46, 110.6, { dir: 0 }], ["me", 47, 110, { dir: 4 }]] } : w === "ren" || w === "goro" ? two(w, 62.4, 69.4, { hour: 11 }) : w === "hamid" ? two("hamid", 46.6, 66.6, { hour: 9 }) : two(w === "sayo" ? "sayo" : "yuki", 50.6, 49.6, { hour: 9 })); return [by(from[0]), by(from[1]), { at: HALL, hour: 16, cast: [["yuki", 61, 69.4, { dir: 0 }], ["me", 63.8, 69.2, { dir: 4 }], ...row([17, 34, 19], 60.8, 67.4, 1.6, 0, { dir: 2 })] }]; },
  strike: ({ s }) => { const ok = s.fate.ready, field: Shot = { at: [64.6, 91], hour: 9, cast: [["mika", 64.4, 90.6, { dir: 0 }], ["me", 64.4, 92.2, { dir: 6 }]] };
    return [{ pests: { ...field, ...(ok ? { cast: [...field.cast!, [KID, 64.4, 94, { dir: 6 }]] as Actor[] } : { eaten: true as const }) }, storm: { at: PIER, hour: 7, sky: "rain" as const, sound: "thunder" as const, shake: !ok || undefined, props: ok ? [] : [["wreck", 48.4, 108.6], ["wreck", 45, 107.6, 1]] as Shot["props"], cast: [["jiro", 46, 110.6, { dir: 0 }], ["me", 47, 109.6, { dir: 4 }]] as Actor[] },
      drought: { at: [80.6, 75] as [number, number], hour: 13, sky: "clear" as const, dry: true as const, wide: true as const, cast: ok ? row([17, 34, 19, "yuki", 26], 78.4, 77.4, 0.7, -0.6, { dir: 5 }) : [["yuki", 80, 74.6, { dir: 0 }], [KID, 81.6, 75.4, { dir: 4 }]] as Actor[] }, long: { ...two("sayo", 50.6, 49.6), hour: 17, ...SNOW, props: [["campfire", 51.8, 50.8]] as Shot["props"] },
      fever: { ...two("hamid", ...(ok ? [46.6, 66.6] : [62.4, 69.4]) as [number, number]), hour: 10, props: [["fox", (ok ? 46.6 : 62.4) + 1.4, ok ? 67.4 : 70.2]] as Shot["props"] }, jelly: { at: PIER, hour: 9, cast: [["kenji", 46.4, 111.6, { dir: 2 }], ["me", 46.8, 110, { dir: 2 }]] as Actor[], boats: [{ a: 46.5, b: 116.8, dir: 2, small: true as const }] } }[s.fate.bad ?? "storm"]]; },
  bond: () => [two("goro", 99, 109.8, { hour: 10 }), { at: [98, 110.4], hour: 10, memory: true, props: [["sacks", 97.4, 110.2, 2]], cast: [["goro", 98.6, 109.6, { dir: 2, hold: "book" }], [34, 96.6, 110.8, { dir: 0 }]] }, two("goro", 99, 109.8, { hour: 11, props: [["book", 99.2, 110.8]] })],
  aid: ({ s }) => { const who = VOICE[helper(s) ?? 1], at: Shot = { at: [46.8, 113], hour: 6.4, ...SNOW, boats: [{ a: 46.5, b: 117, dir: 6, lamp: true, load: true }] }; return [{ ...at, boats: [{ a: 49.6, b: 121, to: [46.6, 117], pace: 8, lamp: true, load: true }], cast: [["kenji", 46.4, 112.6, { dir: 2 }]], sound: "oar" }, { ...at, cast: [[who, 46.4, 113.2, { dir: 6 }], ["me", 46.6, 111, { dir: 2 }]] }, { ...at, props: [["sacks", 47.8, 108.4, 2]], at: [46.8, 109.6], cast: [["mika", 45.8, 109, { dir: 0 }], ["me", 47, 110.4, { dir: 6 }], [who, 46.4, 112.6, { dir: 6 }]] }]; },
  sworn: ({ s }) => { const i = family(s) ?? 1, at = ({ 1: [72.8, 160.4], 2: [150, 131.6], 3: SALIM, 4: BARN } as const)[i] as [number, number]; return [two(VOICE[i], ...at, { hour: 16 }), two(VOICE[i], ...at, { hour: 17.6, petals: true })]; },
  five: () => [{ at: [48.4, 50.6], hour: 20.6, cast: [["me", 49.9, 50, { dir: 2 }]], motes: [[48.5, 50.5, 30, 60, 46, 66], [48.5, 50.5, 30, 38, 56, 60], [48.5, 50.5, 30, 56, 60, 40]] }, { at: [SECOND.a + 0.6, SECOND.b + 0.8], hour: 20.6, cast: [["isamu", SECOND.a + 1.5, SECOND.b + 0.5, { dir: 3 }]], motes: [[SECOND.a, SECOND.b, 26, SECOND.a - 8, SECOND.b - 6, 52]] }, { at: [54, 112], hour: 20, wide: true, petals: true, cast: [["sayo", 53.4, 110.4, { dir: 2, sit: 4 }], ["me", 54.8, 110.2, { dir: 2, sit: 4 }]], motes: [[54, 118, 10, 66, 124, 30], [50, 118, 8, 40, 124, 26]] }],
  book: () => [two("sayo", 50.6, 49.4, { hour: 11 }), { at: [48, 114], hour: 6.4, memory: true, boats: [{ a: 47, b: 117.6, to: [55, 128], crew: ["sayo"], pace: 11, small: true }], cast: [["kenji", 46.5, 113, { dir: 2 }]], sound: "oar" }, share("sayo", 50.6, 49.4, { hour: 17, petals: true, sound: "catch" })],
};
const scriptOf = (id: SceneId): ((c: Ctx) => Pages) | undefined => (id.startsWith("life:") ? LIVING[id.slice(5)] : id.startsWith("rule:") ? RULE[id.slice(5) as NodeId] : id.startsWith("low:") ? () => [LOW[id.slice(4)]] : id.startsWith("ash:") ? BEATS[id.slice(4)] : id.startsWith("hello:") ? BEATS[id] : id.startsWith("four:") ? FOUR[id.slice(5)] : id.startsWith("year:") ? FIVE[id.slice(5) as YearBeat] : TALE[id]);
/** The picture for a page, on the island as it was at first; the engine moves it along with its building. `from` and `echo`: who speaks on each page, and the consequences told first. */
export function stage(id: SceneId, page: number, s: Ctx["s"], pages: readonly { from: string | null }[]): Shot | null {
  const m = MUSALA_AT;
  const echo = id.startsWith("rule:") ? s.rule.later.filter((l) => l.at === id.slice(5)) : [];
  if (page < echo.length) { const told = ECHO[echoOf(echo[page].echo)]; if (told) return told; }
  const extra = (p: { from: string | null }) => EXTRA[`${id}:${p.from}`], own = pages.slice(echo.length), mine = extra(own[page - echo.length] ?? { from: null });
  if (mine) return mine({ m });
  const shots = scriptOf(id)?.({ s, r: s.rule, m, from: own.filter((p) => !extra(p)).map((p) => p.from) }) ?? [];
  let k = Math.max(0, Math.min(shots.length - 1, own.slice(0, page - echo.length).filter((p) => !extra(p)).length));
  while (k > 0 && !shots[k]) k--;
  return shots[k] || null;
}
/** The same picture beside a building that was moved or turned: every place in it keeps its distance to the building, and everybody looks the same way as seen from it. */
export function relocate(shot: Shot, first: Stand, now: Stand, da = 0, db = 0): Shot {
  const turned = (first.facing + now.facing) % 2, go = (a: number, b: number): [number, number] => { const p = postBy({ a, b }, first, now); return [p.a + da, p.b + db]; }, way = (d: number) => (turned ? (10 - d) % 8 : d);
  return {
    ...shot, at: go(...shot.at),
    cast: shot.cast?.map(([who, a, b, act]): Actor => [who, ...go(a, b), act && { ...act, ...(act.dir === undefined ? {} : { dir: way(act.dir) }), ...(act.to ? { to: go(...act.to) } : {}) }]),
    props: shot.props?.map(([item, a, b, look = 0, facing = 0]) => [item, ...go(a, b), look, facing ^ turned]),
    motes: shot.motes?.map(([a, b, z, c, d, y]) => [...go(a, b), z, ...go(c, d), y]),
    moon: shot.moon && [...go(shot.moon[0], shot.moon[1]), shot.moon[2]],
  };
}
/** What a story leaves on the island after its scenes: the mud of the flood, the broken dam, the ribbons while the council thinks. */
export function traces({ rule }: Pick<Story, "rule">): Pick<Shot, "mud" | "props" | "ribbons" | "at"> | null {
  const { picks, node } = rule;
  if (picks.storm && !picks.theft && (node === "dawn" || node === "shelter" || node === "loan" || node === "boats" || node === "list" || node === "beach" || node === "theft")) {
    const held = picks.storm === "dam";
    return { at: DOOR, mud: held ? 170 : 270, props: [["dam", DAM_AT.a, DAM_AT.b, held ? 0 : 1, 1], ["wreck", 82.6, 82.4, 0], ["wreck", 85, 81.4, 1]] };
  }
  return node === "inn" ? { at: [62, 103.4], ribbons: true } : null;
}

