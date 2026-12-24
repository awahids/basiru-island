type Cue = "place" | "blocked" | "erase" | "paint" | "pick" | "undo";

/** Everything is synthesized. Nothing exists until the first click, because browsers forbid it. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private last = 0;
  constructor(private on: boolean) {}

  /** Call from a user gesture. */
  wake(): void {
    if (this.ctx) { if (this.ctx.state === "suspended" && this.on) void this.ctx.resume(); return; }
    if (!this.on) return;
    const ctx = (this.ctx = new AudioContext()), out = (this.out = ctx.createGain());
    out.gain.value = 0.5;
    out.connect(ctx.destination);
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
  }
  set(on: boolean): void {
    this.on = on;
    if (on) this.wake(); else void this.ctx?.suspend();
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
    if (now - this.last < 45) return;
    this.last = now;
    const v = 1 + (Math.random() - 0.5) * 0.1;
    if (cue === "place") { this.tone(210 * v, 90, 0.12, 0.5, "triangle"); this.tone(620 * v, 830, 0.09, 0.12, "sine", 0.03); }
    else if (cue === "blocked") this.tone(150, 110, 0.12, 0.2, "square");
    else if (cue === "erase") this.tone(420 * v, 120, 0.13, 0.28, "triangle");
    else if (cue === "paint") this.tone(260 * v, 170, 0.07, 0.24, "triangle");
    else if (cue === "undo") this.tone(500, 380, 0.09, 0.16, "sine");
    else this.tone(700 * v, 900, 0.06, 0.12, "sine");
  }
  destroy(): void { void this.ctx?.close(); }
}
