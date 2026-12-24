import { hash } from "../art/noise";
import type { Season } from "../art/palette";

/** Slow generated music: a plucked melody that repeats and varies like a folk tune, a low drone, and now and then a flute. */
export type Mood = { hour: number; season: Season; rain: number };
export type Note = { beat: number; midi: number; long: number; gain: number; voice: "pluck" | "flute" | "low" };
export const BAR = 4;
const isNight = (h: number) => h < 5.5 || h >= 19;
/** Semitones over D. Bright five-note scale by day in the warm seasons, the darker one at night and in the cold ones. */
const YO = [0, 2, 5, 7, 9], IN = [0, 1, 5, 7, 8];
export const scaleOf = (m: Mood): number[] => (isNight(m.hour) || m.season === "autumn" || m.season === "winter" ? IN : YO);
export const secondsPerBeat = (m: Mood): number => (isNight(m.hour) ? 1.02 : m.season === "summer" ? 0.74 : 0.84) * (1 + m.rain * 0.12);

/** One bar. The tune runs A A' B A over eight-bar halves, with a new tune every 32 bars and two bars of rest in every 16. */
export function bar(n: number, m: Mood): Note[] {
  const song = Math.floor(n / 32), part = [0, 0, 1, 0][Math.floor((n % 16) / 4)], line = n % 4, vary = (n >> 2) % 4 === 1, scale = scaleOf(m), out: Note[] = [];
  const pitch = (deg: number, base: number) => base + 12 * Math.floor(deg / 5) + scale[((deg % 5) + 5) % 5];
  if (line % 2 === 0) out.push({ beat: 0, midi: pitch([0, 3, 2, 3][(n >> 1) % 4], 38), long: 7.6, gain: 0.5, voice: "low" });
  if (n % 16 > 13) return out;
  const roll = (i: number, salt: number) => hash(song * 97 + part * 13 + line * 5 + i, salt, 811);
  let deg = 2 + Math.floor(roll(0, 1) * 4);
  for (let i = 0; i < 8; i++) {
    const strong = i % 4 === 0;
    if (roll(i, 2) > (strong ? 0.94 : i % 2 ? 0.24 : 0.56) - m.rain * 0.14) continue;
    // Mostly steps, sometimes a leap; phrases come home at the end of every fourth bar.
    deg += roll(i, 3) < 0.8 ? (roll(i, 4) < 0.5 ? -1 : 1) : roll(i, 4) < 0.5 ? -2 : 3;
    deg = Math.max(0, Math.min(9, deg));
    if (line === 3 && i >= 4) deg = 5;
    out.push({ beat: i / 2, midi: pitch(deg + (vary && i === 6 ? 1 : 0), 62), long: 2.4, gain: strong ? 0.9 : 0.62, voice: "pluck" });
    if (line === 3 && i >= 4) break;
  }
  if (part === 1 && line % 2 === 0) out.push({ beat: 1, midi: pitch(5 + Math.floor(roll(9, 5) * 3), 62), long: 5, gain: 0.5, voice: "flute" });
  return out;
}
