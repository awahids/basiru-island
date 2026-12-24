import { BAR, bar, secondsPerBeat, type Mood, type Note } from "./music";

type Cue = "place" | "blocked" | "erase" | "paint" | "pick" | "undo" | "step" | "bell" | "splash" | "cast" | "bite" | "catch" | "coin" | "talk" | "cut";

/** Everything is synthesized. Nothing exists until the first click, because browsers forbid it. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private last = 0;
  private rainGain: GainNode | null = null;
  private wet = 0;
  private band: GainNode | null = null;
  private echo: GainNode | null = null;
  private bars = Math.floor(Math.random() * 8) * 32;
  private nextBar = 0;
  constructor(private on: boolean, private music: boolean) {}


  /** Call from a user gesture. */
  wake(): void {
    if (this.ctx) { if (this.ctx.state === "suspended" && this.on) void this.ctx.resume(); return; }
    if (!this.on) return;
    const ctx = (this.ctx = new AudioContext()), out = (this.out = ctx.createGain());
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    // Music goes through a soft echo.
    const band = (this.band = ctx.createGain()), echo = (this.echo = ctx.createGain()), delay = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter();
    band.gain.value = this.music ? 1 : 0;
    delay.delayTime.value = 0.41; back.gain.value = 0.42; soft.type = "lowpass"; soft.frequency.value = 1900;
    band.connect(out);
    echo.connect(delay).connect(soft).connect(back).connect(delay);
    soft.connect(band);
    this.nextBar = ctx.currentTime + 1.2;
    // Surf and leaves: looped noise through slowly moving filters.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = v * 5; }
    for (const [freq, gain, rate, depth] of [[420, 0.1, 0.11, 0.06], [1500, 0.028, 0.07, 0.018]]) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), amt = ctx.createGain();
      src.buffer = noise; src.loop = true; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = gain;
      lfo.frequency.value = rate; amt.gain.value = depth;
      lfo.connect(amt).connect(g.gain);
      src.connect(f).connect(g).connect(out);
      src.start(); lfo.start();
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = (this.rainGain = ctx.createGain());
    src.buffer = noise; src.loop = true; src.playbackRate.value = 2.6; f.type = "highpass"; f.frequency.value = 900; g.gain.value = this.wet * 0.34;
    src.connect(f).connect(g).connect(out);
    src.start();
  }
  set(on: boolean): void {
    this.on = on;
    if (on) this.wake(); else void this.ctx?.suspend();
  }
  setMusic(on: boolean): void {
    this.music = on;
    if (!this.ctx || !this.band) return;
    this.band.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.4);
    this.nextBar = Math.max(this.nextBar, this.ctx.currentTime + 0.3);
  }
  /** Keep a bar of music ahead of the clock. Called every frame. */
  score(mood: Mood): void {
    const { ctx } = this;
    if (!ctx || !this.on || !this.music || this.nextBar > ctx.currentTime + 0.4) return;
    // After a hidden tab, go on from now instead of catching up.
    const start = Math.max(this.nextBar, ctx.currentTime + 0.05), beat = secondsPerBeat(mood);
    for (const n of bar(this.bars++, mood)) this.sing(n, start + n.beat * beat, n.long * beat);
    this.nextBar = start + BAR * beat;
  }
  private sing(n: Note, t: number, long: number): void {
    const ctx = this.ctx!, f = 440 * 2 ** ((n.midi - 69) / 12), g = ctx.createGain(), o = ctx.createOscillator(), end = t + long;
    g.connect(this.band!); g.connect(this.echo!);
    o.frequency.value = f;
    o.connect(g);
    if (n.voice === "pluck") {
      // A bright second string that dies quickly gives the attack.
      const p = ctx.createOscillator(), q = ctx.createGain();
      o.type = "triangle"; p.type = "sawtooth"; p.frequency.value = f * 2.003;
      q.gain.setValueAtTime(0.055 * n.gain, t); q.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      p.connect(q).connect(this.band!);
      p.start(t); p.stop(t + 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17 * n.gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, end);
    } else {
      const peak = (n.voice === "low" ? 0.13 : 0.075) * n.gain;
      o.type = n.voice === "low" ? "triangle" : "sine";
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + long * 0.25); g.gain.linearRampToValueAtTime(0.0001, end);
      if (n.voice === "flute") {
        const v = ctx.createOscillator(), a = ctx.createGain();
        v.frequency.value = 4.6; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(f * 0.006, t + long * 0.5);
        v.connect(a).connect(o.frequency);
        v.start(t); v.stop(end);
      }
    }
    o.start(t); o.stop(end);
  }
  /** 0..1 */
  setRain(v: number): void {
    if (Math.abs(v - this.wet) < 0.02 && v !== 0) return;
    this.wet = v;
    if (this.rainGain && this.ctx) this.rainGain.gain.setTargetAtTime(v * 0.34, this.ctx.currentTime, 0.3);
  }
  private tone(freq: number, to: number, time: number, gain: number, type: OscillatorType, wait = 0): void {
    const ctx = this.ctx!, t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.connect(g).connect(this.out!);
    o.start(t); o.stop(t + time);
  }
  play(cue: Cue): void {
    if (!this.on || !this.ctx) return;
    const now = performance.now();
    if (cue !== "bell") { if (now - this.last < 45) return; this.last = now; }
    const v = 1 + (Math.random() - 0.5) * 0.1;
    if (cue === "place") { this.tone(210 * v, 90, 0.12, 0.5, "triangle"); this.tone(620 * v, 830, 0.09, 0.12, "sine", 0.03); }
    else if (cue === "blocked") this.tone(150, 110, 0.12, 0.2, "square");
    else if (cue === "erase") this.tone(420 * v, 120, 0.13, 0.28, "triangle");
    else if (cue === "paint") this.tone(260 * v, 170, 0.07, 0.24, "triangle");
    else if (cue === "step") this.tone(150 * v, 80, 0.045, 0.07, "triangle");
    else if (cue === "splash") { this.tone(520 * v, 190, 0.1, 0.16, "sine"); this.tone(900 * v, 420, 0.07, 0.07, "sine", 0.07); }
    else if (cue === "cast") this.tone(700, 260, 0.2, 0.1, "sine");
    else if (cue === "bite") { this.tone(880, 880, 0.07, 0.16, "square"); this.tone(1170, 1170, 0.09, 0.16, "square", 0.08); }
    else if (cue === "catch") [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.16, 0.17, "triangle", i * 0.08));
    else if (cue === "coin") { this.tone(988, 988, 0.07, 0.14, "square"); this.tone(1319, 1319, 0.24, 0.12, "square", 0.07); }
    else if (cue === "talk") [0, 1, 2, 3].forEach((i) => this.tone((330 + Math.random() * 160), 380, 0.05, 0.12, "triangle", i * 0.07));
    else if (cue === "cut") { this.tone(1500 * v, 500, 0.06, 0.09, "sawtooth"); this.tone(1100 * v, 400, 0.06, 0.07, "sawtooth", 0.06); }
    else if (cue === "bell") for (const [f, g, t] of [[392, 0.26, 2.6], [786, 0.13, 1.9], [1174, 0.08, 1.2], [2110, 0.03, 0.6]]) this.tone(f, f * 0.996, t, g, "sine");
    else if (cue === "undo") this.tone(500, 380, 0.09, 0.16, "sine");
    else this.tone(700 * v, 900, 0.06, 0.12, "sine");
  }
  destroy(): void { void this.ctx?.close(); }
}
