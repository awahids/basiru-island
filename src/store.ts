import { create } from "zustand";
import type { Season } from "./art/palette";
import type { ItemId } from "./art/registry";
import { freshStory, type PersonId, type Story } from "./engine/story";
import type { Weather } from "./engine/weather";

export const MIN_ZOOM = 2;
export const MAX_ZOOM = 5;
export type Brush = "path" | "plaza" | "grass" | "sand" | "water" | "paddy" | "raise" | "lower" | "flatten";
export type Tool =
  | { kind: "look" }
  | { kind: "item"; item: ItemId; variant: number; facing: number }
  | { kind: "ground"; brush: Brush; size: number }
  | { kind: "erase" };
export type Actions = { undo(): void; redo(): void; rotate(): void; design(): void; remove(): void; deselect(): void; reset(): void; interact(which?: number): void; find(): void;
  /** Dialog buttons. */
  agree(): void; hangUp(): void;
  progress(id: PersonId): { have: number; need: number };
  sell(): void;
  /** Pay for an item once. False if there are not enough coins. */
  buy(item: ItemId): boolean;
};
/** What the villager could do right here. */
export type Prompt = { id: "talk"; person: PersonId } | { id: "bell" | "feed" | "fish" | "harvest" | "pull" | "bite" };
export type Dialog = { person: PersonId; phase: "ask" | "wait" | "done" | "thanks"; have: number; need: number; text: string; coins: number };
export type Toast = { text: string; key: number };

type State = {
  /** 0..24. While time passes the engine writes this; the clock reads it without re-rendering React. */
  hour: number;
  passing: boolean;
  season: Season;
  weather: Weather;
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
  story: Story;
  canUndo: boolean; canRedo: boolean;
  sound: boolean;
  /** Set by the engine once it runs. */
  act: Actions | null;
  /** Dev tuning. */
  wind: number;
  clouds: number;
  set(patch: Partial<Omit<State, "set">>): void;
  setZoom(z: number): void;
};

const SOUND = "pixel-island-sound";
const heard = () => { try { return localStorage.getItem(SOUND) !== "off"; } catch { return true; } };
export const rememberSound = (on: boolean) => { try { localStorage.setItem(SOUND, on ? "on" : "off"); } catch { /* not kept */ } };

export const useStore = create<State>((set) => ({
  hour: 15.5, passing: false, season: "spring", weather: "auto", zoom: 2, ready: false, error: null, notice: null,
  tool: { kind: "look" }, selected: null, prompts: [], dialog: null, toast: null, story: freshStory(), canUndo: false, canRedo: false, sound: heard(), act: null, wind: 1, clouds: 0.3,
  set,
  setZoom: (z) => set({ zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z))) }),
}));
export type Store = typeof useStore;
