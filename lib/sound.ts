// A small generative soundtrack, synthesised live with the Web Audio API.
// No audio files and nothing to license. Browser-only: create it inside an effect.
//
// The music is a 4-bar lo-fi loop. Each slide sets an "energy" level that adds layers:
//   0 pads · 1 + bass · 2 + drums · 3 + hats on every 16th and an arpeggio.
// Sound effects (whoosh, blips, chimes) are timed to match the slide animations.

const BPM = 84;
const STEP = 60 / BPM / 4; // one 16th note, in seconds
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Am7, Fmaj7, Cmaj7, G6: warm and a little wistful, loops cleanly.
const CHORDS = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 59, 60, 64],
  [55, 59, 62, 64],
];
const BASS = [45, 41, 48, 43];
const PENTA = [69, 72, 74, 76, 79]; // A minor pentatonic, for blips and sparkles

export type Energy = 0 | 1 | 2 | 3;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private reverb!: ConvolverNode;
  private echo!: DelayNode;
  private noise!: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | undefined;
  private step = 0;
  private nextTime = 0;
  private energy: Energy = 0;
  private on = false;
  private onVisibility = () => (document.hidden ? this.suspend() : this.resume());

  get playing() {
    return this.on;
  }

  /** Must be called from a user gesture (tap, click, keypress). Safe to call repeatedly. */
  start() {
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    void ctx.resume();
    if (!this.timer) {
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.schedule(), 25);
    }
    this.on = true;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.6); // fade in
  }

  /** Fade out and pause. */
  stop() {
    if (!this.ctx || !this.on) return;
    this.on = false;
    const ctx = this.ctx;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => {
      if (!this.on) {
        clearInterval(this.timer);
        this.timer = undefined;
        void ctx.suspend();
      }
    }, 700);
  }

  /** Pause without forgetting that sound is on (e.g. the tab is hidden). */
  suspend() {
    if (this.ctx && this.on) void this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.on) void this.ctx.resume();
  }

  setEnergy(e: Energy) {
    this.energy = e;
  }

  dispose() {
    clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    void this.ctx?.close();
    this.ctx = null;
    this.on = false;
  }

  // ---------- Sound effects ----------

  /** Soft filtered-noise sweep between slides; rises going forward, falls going back. */
  whoosh(forward: boolean) {
    const t = this.now();
    if (t === null) return;
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const bp = this.ctx!.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(forward ? 500 : 2600, t);
    bp.frequency.exponentialRampToValueAtTime(forward ? 2600 : 500, t + 0.32);
    const g = this.env(t, 0.05, 0.08, 0.3);
    src.connect(bp).connect(g).connect(this.sfx);
    src.start(t);
    src.stop(t + 0.45);
  }

  /** Small click-pluck when a guess is picked. */
  pick() {
    const t = this.now();
    if (t === null) return;
    this.pluck(midi(81), t, 0.09, 0.18);
    this.pluck(midi(88), t + 0.06, 0.07, 0.22);
  }

  /** The answer: an upward chime if right, a soft two-note "womp" if wrong, a single chime if skipped. */
  reveal(result: "right" | "wrong" | "skipped") {
    const t = this.now();
    if (t === null) return;
    if (result === "right") {
      [72, 76, 79, 84, 88].forEach((m, k) => this.pluck(midi(m), t + 0.15 + k * 0.07, 0.07, 0.9, "triangle", true));
    } else if (result === "wrong") {
      this.pluck(midi(64), t + 0.15, 0.09, 0.35, "sine");
      this.pluck(midi(60), t + 0.42, 0.09, 0.7, "sine");
    } else {
      this.pluck(midi(79), t + 0.15, 0.07, 0.9, "triangle", true);
      this.pluck(midi(84), t + 0.15, 0.05, 0.9, "triangle", true);
    }
  }

  /** One rising blip per streak square, matching the pop-in delays (in ms). */
  streak(delaysMs: number[]) {
    const t = this.now();
    if (t === null) return;
    delaysMs.forEach((d, k) => {
      const m = PENTA[k % PENTA.length] + 12 * Math.floor(k / PENTA.length);
      this.pluck(midi(Math.min(m, 105)), t + d / 1000, 0.035, 0.15, "triangle");
    });
  }

  /** Sparkles for the confetti on the last slide. */
  confetti() {
    const t = this.now();
    if (t === null) return;
    for (let k = 0; k < 14; k++) {
      const m = PENTA[Math.floor(Math.random() * PENTA.length)] + 12 + (Math.random() < 0.4 ? 12 : 0);
      this.pluck(midi(m), t + 0.1 + Math.random() * 1.4, 0.03, 0.5, "sine", true);
    }
  }

  // ---------- Internals ----------

  private now() {
    return this.ctx && this.on ? this.ctx.currentTime : null;
  }

  private build() {
    const ctx = new AudioContext();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.music = ctx.createGain();
    this.music.gain.value = 0.8;
    this.music.connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);

    // Reverb from a decaying noise impulse.
    const len = Math.floor(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    this.reverb.connect(wet).connect(this.master);

    // Dotted-eighth echo for the arpeggio.
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = STEP * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.35;
    this.echo.connect(fb).connect(this.echo);
    this.echo.connect(echoOut).connect(this.music);

    // One second of white noise, reused by drums and whooshes.
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + 0.12) {
      // Light swing on the off-beat 16ths.
      const swing = this.step % 2 === 1 ? STEP * 0.16 : 0;
      this.playStep(this.step, this.nextTime + swing);
      this.nextTime += STEP;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, t: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const e = this.energy;

    if (s === 0) this.pad(CHORDS[bar], t, STEP * 16);
    if (e >= 1 && (s === 0 || s === 6 || s === 8)) this.bass(midi(BASS[bar]), t, s === 6 ? 0.25 : 0.45);
    if (e >= 2) {
      if (s === 0 || s === 10) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
      if (s % 2 === 0 || (e >= 3 && s % 2 === 1)) this.hat(t, s % 4 === 2 ? 0.035 : 0.02);
    }
    if (e >= 3 && s % 2 === 0) {
      const chord = CHORDS[bar];
      this.pluck(midi(chord[(s / 2) % chord.length] + 12), t, 0.045, 0.28, "triangle", false, true);
    }
  }

  private env(t: number, peak: number, attack: number, decay: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  private pad(notes: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 650 + this.energy * 350;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.7);
    g.gain.setValueAtTime(0.05, t + dur - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
    lp.connect(g);
    g.connect(this.music);
    g.connect(this.reverb);
    for (const n of notes) {
      for (const [type, detune] of [["triangle", 0], ["sawtooth", 7], ["sawtooth", -7]] as const) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = midi(n);
        o.detune.value = detune;
        const v = ctx.createGain();
        v.gain.value = type === "triangle" ? 0.5 : 0.18;
        o.connect(v).connect(lp);
        o.start(t);
        o.stop(t + dur + 1);
      }
    }
  }

  private bass(f: number, t: number, len: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = this.env(t, 0.24, 0.01, len);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = this.env(t, 0.5, 0.003, 0.3);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.35);
  }

  private snare(t: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1700;
    bp.Q.value = 0.8;
    const g = this.env(t, 0.09, 0.002, 0.16);
    src.connect(bp).connect(g);
    g.connect(this.music);
    g.connect(this.reverb);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.2);
  }

  private hat(t: number, peak: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7500;
    const g = this.env(t, peak, 0.001, 0.045);
    src.connect(hp).connect(g).connect(this.music);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);
  }

  private pluck(f: number, t: number, peak: number, decay: number, type: OscillatorType = "triangle", wet = false, echo = false) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = this.env(t, peak, 0.004, decay);
    o.connect(g);
    g.connect(echo ? this.music : this.sfx);
    if (wet) g.connect(this.reverb);
    if (echo) g.connect(this.echo);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}
