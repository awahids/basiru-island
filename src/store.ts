import { create } from "zustand";
import type { Season } from "./art/palette";

export const MIN_ZOOM = 2;
export const MAX_ZOOM = 5;

type State = {
  /** 0..24. While time passes the engine writes this; the clock reads it without re-rendering React. */
  hour: number;
  passing: boolean;
  season: Season;
  /** Integer screen pixels per art pixel (before device pixel ratio). */
  zoom: number;
  ready: boolean;
  error: string | null;
  /** Dev tuning. */
  wind: number;
  clouds: number;
  set(patch: Partial<Omit<State, "set">>): void;
  setZoom(z: number): void;
};

export const useStore = create<State>((set) => ({
  hour: 15.5, passing: false, season: "spring", zoom: 3, ready: false, error: null, wind: 1, clouds: 0.3,
  set,
  setZoom: (z) => set({ zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z))) }),
}));
export type Store = typeof useStore;
