import type { JobId, KitId, Site } from "./engine/crew";
import type { Shared } from "./engine/stock";
import type { Isle } from "./engine/trade";
import type { World } from "./engine/world";
import { create } from "zustand";
import type { Season } from "./art/palette";
import type { ItemId } from "./art/registry";
import { homeLang, setLang, type Lang } from "./lang";
import { freshStory, type PersonId, type Story } from "./engine/story";
import type { SceneId } from "./engine/tale";
import type { Cook, Jar, Sky } from "./engine/living";
import type { Gate } from "./engine/water";
import type { FishId } from "./art/fish";
import type { Weather } from "./engine/weather";

/** Half size only where the screen has at least two pixels to draw one: every art pixel stays whole. */
export const MIN_ZOOM = typeof devicePixelRatio !== "undefined" && devicePixelRatio >= 1.5 ? 0.5 : 1;
export const MAX_ZOOM = 5;
const STEPS = [0.5, 1, 2, 3, 4, 5].filter((z) => z >= MIN_ZOOM);
export type Brush = "path" | "plaza" | "grass" | "sand" | "water" | "paddy" | "raise" | "lower" | "flatten";
export type Tool =
  | { kind: "look" }
  | { kind: "item"; item: ItemId; variant: number; facing: number }
  | { kind: "ground"; brush: Brush; size: number }
  | { kind: "erase" };
type Actions = { undo(): void; redo(): void; rotate(): void; design(): void; remove(): void; deselect(): void; reset(): void; interact(which?: number): void; find(): void;
  /** Dialog buttons. */
  agree(): void; hangUp(): void;
  /** Next page of a scene, or its end. `choice` is an id from the page. */
  next(choice?: string): void; skip(): void; read(id: SceneId): void; /** Show a scene once more, as this story had it. Nothing changes. */ replay(id: SceneId, as?: Story): void;
  /** Things the player added, for the long-term aim. */
  placed(): number;
  /** What fish fetches here, compared with home. */
  rate(): number;
  newStory(): void;
  /** Give from the bag to the island. */
  give(what: "food" | "purse" | "store"): void;
  /** Whose favour things of this kind count for, if they stand near that home. */
  wishes(item: ItemId): { id: PersonId; have: number; need: number }[];
  /** The matter before the council: who brings it, null if it comes by itself, or none. */
  matter(): { who: PersonId | null } | null;
  /** Frames per second over a few seconds, and the slowest hundredth in milliseconds. */
  /** Take on a hand, or let one go. */
  hire(job: JobId, n: 1 | -1): void;
  /** Make a tool for a job out of the store, or a better one for yourself. */
  make(job: JobId): void; forge(kit: KitId): void;
  /** Feed the neighbours, who then build along for a day. */
  feast(): void;
  /** Five bundles from the bag into the shared store. */
  stock(): void;
  /** Make something that keeps, sell ten of it, or put fish from the bag into the store. */
  cook(what: Cook): void; vend(jar: Jar): void; larder(fish: FishId): void;
  /** Why something cannot be cooked now, and how the winter looks. */
  hitch(what: Cook): string | null; outlook(): { food: number; wood: number; of: number } | null;
  /** Rain, or a year without it; and where the weir sends the water. */
  sky(): Sky; gate(to: Gate): void;
  /** Ten of something out of the store. */
  trade(what: Shared): void;
  /** And ten of something into it, for coins. */
  fetch(what: Shared): void;
  /** Send goods to another island. */
  ship(to: Isle, good: Shared, n: number): void;
  /** How long that takes in this weather, in seconds. */
  voyage(to: Isle, n: number): { out: number; back: number };
  /** Who lives in a house for hands, or null if it is not one. */
  lodgers(id: number): { n: number; of: number } | null;
  /** What stands, and what is being built. */
  site(): Site;
  /** The sounds of the congklak board, and how a game ended. */
  knock(on: "take" | "drop" | "barn" | "shoot"): void; played(end: "won" | "lost" | "even"): void;
  /** Move the view to a spot, in tiles. */
  look(at: { a: number; b: number }): void;
  /** Set course for the pier of an island. Only at sea. */
  sail(place: number): void;
  where(): Whereabouts;
  /** Move the view to somebody. */
  seek(id: PersonId): void;
  measure(): Promise<{ fps: number; slow: number; via: string; size: string }>;
  progress(id: PersonId): { have: number; need: number };
  sell(): void;
  /** Pay for an item once. False if there are not enough coins. */
  buy(item: ItemId): boolean;
};
/** For the map. Places in tiles, the view in art pixels. */
export type Whereabouts = { world: World; you: { a: number; b: number }; boat: { a: number; b: number } | null; /** Cargo boats at sea. */ ships: { a: number; b: number }[]; /** People with something of the story to tell. */ wanted: { a: number; b: number }[]; /** People who wait for something the player promised. */ waiting: { a: number; b: number }[]; sailing: boolean; view: { x: number; y: number; w: number; h: number } };
/** What the villager could do right here. */
export type Prompt = { id: "talk"; person: PersonId } | { id: "bell" | "feed" | "fish" | "harvest" | "pull" | "bite" | "lantern" | "view" | "board" | "land" | "race" | "up" | "down" | "store" | "help" | "dakon" | "load" | "ship" | "heave" | "chop" | "mine" | "twigs" | "pebbles" };
type Dialog = { person: PersonId; phase: "ask" | "wait" | "done" | "thanks" | "busy"; have: number; need: number; text: string; coins: number };
type Toast = { text: string; key: number };

type State = {
  /** 0..24. While time passes the engine writes this; the clock reads it without re-rendering React. */
  hour: number;
  passing: boolean;
  season: Season;
  weather: Weather;
  /** Seasons follow each other by themselves. */
  autoSeason: boolean;
  /** Integer screen pixels per art pixel (before device pixel ratio). */
  zoom: number;
  ready: boolean;
  error: string | null;
  /** A short message, such as a save that could not be read. */
  notice: string | null;
  tool: Tool;
  selected: { id: number; item: ItemId } | null;
  prompts: Prompt[];
  dialog: Dialog | null;
  toast: Toast | null;
  /** A letter or a moment of the main story, shown over everything. */
  scene: { id: SceneId; page: number; again?: boolean; /** Told as this story had it, for scenes that are only shown again. */ as?: Story } | null;
  story: Story;
  /** The congklak board is on the table. */
  dakon: boolean;
  /** Escape was pressed once in a scene. */
  leaving: boolean;
  /** The player builds: the bar below has the tools for it, and the story waits. */
  building: boolean;
  /** Somebody asked at the harbour: its panel opens. */
  harbour: boolean;
  canUndo: boolean; canRedo: boolean;
  sound: boolean; music: boolean;
  /** The small map in the corner is shown. */
  mini: boolean;
  lang: Lang;
  /** Less decoration for slow devices. Null until measured or chosen. */
  light: boolean | null;
  /** Why the game stands still: the guest time is over, the login ended, or another device saved a newer island. */
  locked: "time" | "back" | "clash" | null;
  /** Minutes a guest has left, and whether the account has the newest save. Both null where there are no accounts. */
  guest: number | null; synced: boolean | null;
  /** Set by the engine once it runs. */
  act: Actions | null;
  /** Dev tuning. */
  wind: number;
  clouds: number;
  set(patch: Partial<Omit<State, "set">>): void;
  /** One step toward a zoom. */
  setZoom(z: number): void;
};

const SOUND = "pixel-island-sound";
const heard = () => { try { return localStorage.getItem(SOUND) !== "off"; } catch { return true; } };
export const rememberSound = (on: boolean) => { try { localStorage.setItem(SOUND, on ? "on" : "off"); } catch { /* not kept */ } };

/** What the sky looked like, where the villager stood, and the settings: kept apart from the island and the story. */
type Kept = Pick<State, "hour" | "passing" | "season" | "autoSeason" | "weather" | "zoom" | "music" | "mini" | "light" | "lang"> & { /** Seconds this season has lasted. */ age: number; spot: { a: number; b: number } | null };
const KEPT = "pixel-island-sky", NEW: Kept = { hour: 9, passing: true, season: "spring", autoSeason: true, age: 0, weather: "auto", /** With a mouse the island opens wide, also in a side panel; under a finger things stay bigger. */ zoom: typeof matchMedia !== "undefined" && matchMedia("(pointer: fine)").matches ? 1 : 2, music: true, mini: true, light: null, lang: homeLang(), spot: null };
export function recall(): Kept {
  try {
    const old = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Kept> & { wide?: true; hours?: true };
    // Before the wide view existed the closest thing to it was 2, so that number says nothing about taste.
    if (!old.wide) delete old.zoom;
    // Before the island had hours the clock stood still for everybody; that was no choice either.
    if (!old.hours) delete old.passing;
    const k = { ...NEW, ...old };
    const ok = ["en", "id"].includes(k.lang) && Number.isFinite(k.hour) && k.hour >= 0 && k.hour < 24 && ["spring", "summer", "autumn", "winter"].includes(k.season) && ["auto", "clear", "rain", "snow", "windy"].includes(k.weather)
      && STEPS.includes(k.zoom) && Number.isFinite(k.age) && [k.passing, k.autoSeason, k.music, k.mini, k.light ?? false].every((v) => typeof v === "boolean") && (k.spot === null || (Number.isFinite(k.spot.a) && Number.isFinite(k.spot.b)));
    return ok ? k : NEW;
  } catch { return NEW; }
}
export const keep = (k: Kept) => { try { localStorage.setItem(KEPT, JSON.stringify({ ...k, wide: true, hours: true })); } catch { /* not kept */ } };
const { spot: _spot, age: _age, ...kept } = recall();

export const useStore = create<State>((set) => ({
  ...kept, ready: false, error: null, notice: null,
  tool: { kind: "look" }, selected: null, prompts: [], dialog: null, toast: null, scene: null, story: freshStory(), dakon: false, harbour: false, building: false, leaving: false, canUndo: false, canRedo: false, sound: heard(), locked: null, guest: null, synced: null, act: null, wind: 1, clouds: 0.3,
  set,
  setZoom: (z) => set(({ zoom }) => ({ zoom: (z > zoom ? STEPS.find((s) => s > zoom) : STEPS.findLast((s) => s < zoom)) ?? zoom })),
}));
setLang(useStore.getState().lang);
useStore.subscribe((s) => setLang(s.lang));
export type Store = typeof useStore;
