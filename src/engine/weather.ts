import type { Season } from "../art/palette";
import type { Grade } from "./grade";

export type Weather = "auto" | "clear" | "rain" | "snow" | "windy";
export type Sky = Exclude<Weather, "auto">;
const ODDS: Record<Season, [Sky, number][]> = {
  spring: [["clear", 0.55], ["rain", 0.2], ["windy", 0.25]], summer: [["clear", 0.62], ["rain", 0.26], ["windy", 0.12]],
  autumn: [["clear", 0.42], ["rain", 0.24], ["windy", 0.34]], winter: [["clear", 0.38], ["snow", 0.5], ["windy", 0.12]],
};

/** Decides what the sky does and eases between states. */
export class Climate {
  sky: Sky = "clear";
  /** 0..1 how strong rain, snow and wind are right now. */
  rain = 0; snow = 0; gale = 0;
  /** 0..1 volcanic ash in the air, and whether nothing at all can be seen. */
  ash = 0; blind = 0;
  /** 0..1 haze over the sea. */
  mist = 0;
  private left = 50;
  /** Seconds to the next lightning while it pours. */
  private charge = 4;
  /** Set for one frame when lightning strikes: how far away, 0..1. */
  strike: number | null = null;

  update(dt: number, chosen: Weather, season: Season, ash = 0, blind = false, mist = false): void {
    if (chosen !== "auto") { this.sky = chosen; this.left = 40; } else if ((this.left -= dt) <= 0) {
      let r = Math.random();
      this.sky = ODDS[season].find(([, p]) => (r -= p) <= 0)?.[0] ?? "clear";
      this.left = 45 + Math.random() * 60;
    }
    this.strike = null;
    if (this.rain > 0.8 && (this.charge -= dt) <= 0) { this.strike = Math.random() ** 0.8; this.charge = 6 + Math.random() * 15; }
    const ease = (v: number, on: boolean) => { const goal = on ? 1 : 0, d = goal - v; return Math.abs(d) < 0.004 ? goal : v + d * (1 - Math.exp(-dt * 0.9)); };
    this.rain = ease(this.rain, this.sky === "rain");
    this.snow = ease(this.snow, this.sky === "snow");
    this.gale = ease(this.gale, this.sky === "windy");
    const near = (v: number, to: number) => (Math.abs(to - v) < 0.004 ? to : v + (to - v) * (1 - Math.exp(-dt * 0.7)));
    this.ash = near(this.ash, ash); this.blind = near(this.blind, blind ? 1 : 0); this.mist = near(this.mist, mist ? 1 : 0);
  }
  /** A picture of the story opens in its own weather, whatever it was doing outside. */
  snap(ash: number, sky: Sky): void { this.sky = sky; this.ash = ash; this.rain = sky === "rain" ? 1 : 0; this.snow = sky === "snow" ? 1 : 0; }
  /** Overcast light: grey-blue and flat. */
  tint(g: Grade): Grade {
    const f = this.ash, h = this.mist;
    // Pale and flat: the dark parts are lifted, so that far things melt into each other.
    if (h) g = { ...g, light: g.light.map((v) => v * (1 - 0.34 * h)), shadow: g.shadow.map((v) => v * (1 - 0.3 * h)), lift: g.lift.map((v, i) => v + [0.25, 0.28, 0.31][i] * h * (1 - 0.6 * g.glow)), saturation: g.saturation * (1 - 0.55 * h) };
    if (f) {
      // Brown-grey dusk at any hour. On blind water only the glow of the boat's own lamp is left.
      const dark = (v: number[], by: number[]) => v.map((x, i) => x * (1 + (by[i] - 1) * f) * (1 - this.blind * 0.62));
      g = { ...g, light: dark(g.light, [0.6, 0.52, 0.5]), shadow: dark(g.shadow, [0.62, 0.55, 0.6]), saturation: g.saturation * (1 - 0.74 * f), glow: Math.max(g.glow, f * 0.85) };
    }
    const k = Math.max(this.rain, this.snow * 0.55);
    if (!k) return g;
    const m = (v: number[], by: number[]) => v.map((x, i) => x * (1 + (by[i] - 1) * k));
    return { ...g, light: m(g.light, [0.76, 0.84, 0.92]), shadow: m(g.shadow, [0.84, 0.9, 1]), saturation: g.saturation * (1 - 0.2 * k), glow: Math.max(g.glow, this.rain * 0.34) };
  }
}
