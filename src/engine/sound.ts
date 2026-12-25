import { BAR, bar, secondsPerBeat, type Mood, type Note } from "./music";

type Cue = "place" | "blocked" | "erase" | "paint" | "pick" | "undo" | "step" | "drum" | "splash" | "cast" | "bite" | "catch" | "coin" | "talk" | "cut" | "oar";

/** Everything is synthesized. Nothing exists until the first click, because browsers forbid it. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private last = 0;
  private rainGain: GainNode | null = null;
  private wet = 0;
  /** Loops that swell when their source is near. */
  private near: { surf: GainNode; stream: GainNode } | null = null;
  private noise: AudioBuffer | null = null;
  private nextBird = 0; private nextDrip = 0;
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
    // A limiter, so close thunder over heavy rain is loud but never harsh.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.ratio.value = 12; limit.attack.value = 0.004; limit.release.value = 0.25;
    out.connect(limit).connect(ctx.destination);
    // Music goes through a soft echo.
    const band = (this.band = ctx.createGain()), echo = (this.echo = ctx.createGain()), delay = ctx.createDelay(1), back = ctx.createGain(), soft = ctx.createBiquadFilter();
    band.gain.value = this.music ? 1 : 0;
    delay.delayTime.value = 0.41; back.gain.value = 0.42; soft.type = "lowpass"; soft.frequency.value = 1900;
    band.connect(out);
    echo.connect(delay).connect(soft).connect(back).connect(delay);
    soft.connect(band);
    this.nextBar = ctx.currentTime + 1.2;
    // Leaves and a far sea, always: looped noise through slowly moving filters.
    const noise = this.noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0, v = 0; i < d.length; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = v * 5; }
    for (const [freq, gain, rate, depth] of [[420, 0.03, 0.11, 0.018], [1500, 0.022, 0.07, 0.015]]) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), amt = ctx.createGain();
      src.buffer = noise; src.loop = true; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = gain;
      lfo.frequency.value = rate; amt.gain.value = depth;
      lfo.connect(amt).connect(g.gain);
      src.connect(f).connect(g).connect(out);
      src.start(); lfo.start();
    }
    // Waves: two swells of different length, each a low rush with a hiss that comes a little later as it breaks.
    const loop = (rate: number, kind: BiquadFilterType, freq: number, q: number, to: AudioNode, level: number, swell: number[], late = 0) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = rate; f.type = kind; f.frequency.value = freq; f.Q.value = q; g.gain.value = level;
      for (const [hz, deep] of [swell]) {
        const o = ctx.createOscillator(), d = ctx.createGain();
        o.frequency.value = hz; d.gain.value = deep;
        o.connect(d).connect(g.gain); o.start(ctx.currentTime + late);
      }
      s.connect(f).connect(g).connect(to); s.start(0, Math.random() * 3);
    };
    const surf = ctx.createGain(), stream = ctx.createGain();
    surf.gain.value = stream.gain.value = 0;
    surf.connect(out); stream.connect(out);
    this.near = { surf, stream };
    loop(0.8, "lowpass", 520, 0.4, surf, 0.42, [0.12, 0.36]);
    loop(0.9, "lowpass", 380, 0.4, surf, 0.28, [0.083, 0.24], 2);
    loop(2.2, "bandpass", 3200, 0.5, surf, 0.24, [0.12, 0.23], 1.1);
    // Running water: a bright band that trembles, over a low murmur.
    loop(1.7, "bandpass", 1150, 0.9, stream, 0.5, [3.1, 0.12]);
    loop(2.4, "bandpass", 2600, 1.2, stream, 0.26, [5.3, 0.1]);
    loop(0.7, "lowpass", 300, 0.5, stream, 0.3, [0.7, 0.08]);
    this.nextBird = ctx.currentTime + 1.5;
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
  /** How close the sea and running water are (0..1), and what else can be heard: birds by day, an owl at night, gulls by the sea. */
  ambient(surf: number, stream: number, hour: number, season: string, still = false): void {
    const { ctx, near } = this;
    if (!ctx || !near || !this.on) return;
    near.surf.gain.setTargetAtTime(surf ** 1.5 * 0.8, ctx.currentTime, 0.6);
    near.stream.gain.setTargetAtTime(stream ** 1.5 * 0.75, ctx.currentTime, 0.6);
    if (stream > 0.35 && ctx.currentTime > this.nextDrip) {
      this.nextDrip = ctx.currentTime + 0.12 + Math.random() * 0.5;
      const f = 480 + Math.random() * 700;
      this.tone(f, f * 1.7, 0.05, 0.035 * stream, "sine");
    }
    if (ctx.currentTime < this.nextBird) return;
    const day = hour > 5 && hour < 18.6, dawn = hour > 5 && hour < 8.5;
    this.nextBird = ctx.currentTime + (day ? (dawn ? 1.2 : 2.6) + Math.random() * (season === "winter" ? 14 : 6) : 9 + Math.random() * 16);
    // Birds sit out the rain, and under ash there are none.
    if (this.wet > 0.25 || still) return;
    if (!day) this.call([[0, 390, 385, 0.28], [0.42, 390, 380, 0.5]], 0.05);
    else if (surf > 0.45 && Math.random() < 0.6) this.call([0, 0.34, 0.62].map((t) => [t, 1500, 1020, 0.26]), 0.035, "triangle");
    else if (season === "spring" && Math.random() < 0.4) this.call([[0, 1750, 1760, 0.75], [0.82, 2500, 3300, 0.1], [0.95, 3400, 1900, 0.16], [1.13, 2300, 2900, 0.12]], 0.05); // bush warbler
    else if (Math.random() < 0.5) { const f = 3400 + Math.random() * 1300; this.call(Array.from({ length: 2 + Math.floor(Math.random() * 4) }, (_, i) => [i * 0.13, f, f * 0.72, 0.07]), 0.04); }
    else { const f = 2600 + Math.random() * 900; this.call([[0, f, f * 1.25, 0.12], [0.16, f * 1.3, f, 0.1], [0.3, f * 1.1, f * 1.45, 0.16], [0.52, f * 1.4, f * 1.05, 0.2]], 0.035); }
  }
  /** One bird somewhere left or right: notes of start, pitch from, pitch to, length. */
  private call(notes: number[][], gain: number, type: OscillatorType = "sine"): void {
    const ctx = this.ctx!, pan = ctx.createStereoPanner(), far = 0.35 + Math.random() * 0.65;
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.out!);
    for (const [wait, from, to, long] of notes) {
      const t = ctx.currentTime + 0.02 + wait, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * far * 2, t + long * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(pan); o.start(t); o.stop(t + long);
    }
    setTimeout(() => pan.disconnect(), 4000);
  }
  /** `far` 0 is overhead, 1 is beyond the horizon: later, darker, longer. */
  thunder(far: number): void {
    const { ctx, noise } = this;
    if (!ctx || !noise || !this.on) return;
    const t0 = ctx.currentTime + 0.12 + far * 2.6;
    const burst = (t: number, long: number, freq: number, to: number, peak: number, rate: number, type: BiquadFilterType = "lowpass") => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; s.playbackRate.value = rate; f.type = type;
      f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.015 + far * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      s.connect(f).connect(g).connect(this.out!); s.start(t, Math.random() * 3); s.stop(t + long);
    };
    // A close strike tears first: a string of sharp cracks.
    if (far < 0.45) for (let i = 0, t = t0; i < 6; i++, t += 0.02 + Math.random() * 0.06) burst(t, 0.09 + Math.random() * 0.12, 5200, 900, (0.95 - i * 0.12) * (1 - far), 3, "highpass");
    // Then it rolls: overlapping rumbles that bounce back and fade.
    let t = t0 + 0.05;
    for (let i = 0; i < 7; i++) {
      burst(t, 1.1 + Math.random() * 1.5 + far, 340 - far * 170 + Math.random() * 90, 45, (3.1 - far * 1.5) * (0.45 + Math.random() * 0.55) * 0.83 ** i, 0.55 + Math.random() * 0.3);
      t += 0.16 + Math.random() * (0.35 + far * 0.4);
    }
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
    if (cue !== "drum") { if (now - this.last < 45) return; this.last = now; }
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
    else if (cue === "oar") { this.tone(300 * v, 130, 0.16, 0.07, "sine"); this.tone(720 * v, 330, 0.09, 0.03, "sine", 0.05); }
    else if (cue === "drum") this.bedug(1);
    else if (cue === "undo") this.tone(500, 380, 0.09, 0.16, "sine");
    else this.tone(700 * v, 900, 0.06, 0.12, "sine");
  }
  /** The big drum of the musala: slow, then quicker. `near` 0..1. */
  bedug(near: number): void {
    if (!this.on || !this.ctx || near <= 0) return;
    for (const at of [0, 0.62, 1.1, 1.46, 1.72]) { this.tone(104, 52, 0.55, 0.75 * near, "sine", at); this.tone(210, 90, 0.09, 0.3 * near, "triangle", at); }
  }
  /** The empty rice trough of Baramaya: three beats of wood on wood. `near` 0..1, `side` -1 left to 1 right. */
  trough(near: number, side: number): void {
    const { ctx } = this;
    if (!ctx || !this.on || near <= 0) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.9, Math.min(0.9, side));
    pan.connect(this.out!);
    for (const [i, wait] of [0, 0.3, 0.6].entries()) for (const [from, to, long, gain] of [[i === 2 ? 150 : 196, 92, 0.2, 0.9], [i === 2 ? 340 : 430, 240, 0.07, 0.4]]) {
      const t = ctx.currentTime + 0.02 + wait, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain * near, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(pan); o.start(t); o.stop(t + long + 0.02);
    }
    setTimeout(() => pan.disconnect(), 2000);
  }
  destroy(): void { void this.ctx?.close(); }
}
