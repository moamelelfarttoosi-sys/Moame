// All sound is synthesised: struck-pottery effects tuned to the music's scale,
// and a step sequencer whose layers follow the intensity of play.
const SCALES = { minorPent: [0, 3, 5, 7, 10], majorPent: [0, 2, 4, 7, 9], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 4, 5, 7, 8, 10] };
const TRACKS = {
  menu: { bpm: 92, root: 50, scale: 'majorPent', chords: [0, 9, 5, 7], swing: 0.12 },
  0: { bpm: 112, root: 50, scale: 'minorPent', chords: [0, 0, 5, 3], swing: 0.1 },
  1: { bpm: 100, root: 52, scale: 'majorPent', chords: [0, 9, 4, 7], swing: 0 },
  2: { bpm: 118, root: 48, scale: 'dorian', chords: [0, 3, 10, 5], swing: 0.16 },
  3: { bpm: 96, root: 45, scale: 'dorian', chords: [0, 8, 3, 7], swing: 0.2 },
  4: { bpm: 126, root: 47, scale: 'phryg', chords: [0, 1, 0, 8], swing: 0 },
  5: { bpm: 104, root: 53, scale: 'majorPent', chords: [0, 5, 9, 7], swing: 0.14 },
  6: { bpm: 128, root: 45, scale: 'minorPent', chords: [0, 8, 3, 10], swing: 0 },
  7: { bpm: 108, root: 50, scale: 'phryg', chords: [0, 1, 5, 0], swing: 0.18 },
  8: { bpm: 90, root: 48, scale: 'dorian', chords: [0, 5, 10, 3], swing: 0 },
  9: { bpm: 132, root: 52, scale: 'majorPent', chords: [0, 5, 7, 0], swing: 0.06 },
  // The universes. `lead` is the instrument of the tune, `beat` a sound of the place.
  ascent: { bpm: 94, root: 50, scale: 'majorPent', chords: [0, 7, 9, 5], swing: 0, lead: 'flute' },
  clockwork: { bpm: 120, root: 48, scale: 'dorian', chords: [0, 0, 5, 7], swing: 0, lead: 'chime', beat: 'tick' },
  carnival: { bpm: 138, root: 50, scale: 'dorian', chords: [0, 7, 0, 5], swing: 0.22, lead: 'organ', beat: 'oompah' },
  office: { bpm: 106, root: 53, scale: 'majorPent', chords: [0, 4, 9, 7], swing: 0.24, lead: 'pluck', beat: 'pencil' },
  phosphor: { bpm: 124, root: 45, scale: 'minorPent', chords: [0, 0, 3, 10], swing: 0, lead: 'square', beat: 'scan' },
  glasshouse: { bpm: 84, root: 52, scale: 'majorPent', chords: [0, 9, 5, 7], swing: 0, lead: 'chime' },
  tent: { bpm: 88, root: 47, scale: 'phryg', chords: [0, 1, 0, 10], swing: 0.16, lead: 'harp' },
  boss: { bpm: 134, root: 45, scale: 'phryg', chords: [0, 0, 1, 5], swing: 0 },
};
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.vol = { music: 0.55, sfx: 0.8 };
    this.last = {};
    this.voices = 0;
    this.intensity = 0;
    this.track = null;
    this.step = 0;
    this.nextT = 0;
    this.rate = 1; // hurries when the clock runs low
    this.voice = 'glaze'; // what plain bricks are made of
    this.timer = null;
  }

  // Browsers only allow sound after a gesture, so this is called from one.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 5;
      comp.connect(c.destination);
      this.sfx = c.createGain();
      this.music = c.createGain();
      this.sfx.connect(comp);
      this.duck = c.createGain();
      this.music.connect(this.duck).connect(comp);
      this.echo = c.createDelay(1);
      this.echo.delayTime.value = 0.27;
      const fb = c.createGain();
      fb.gain.value = 0.28;
      const wet = c.createGain();
      wet.gain.value = 0.3;
      this.echo.connect(fb).connect(this.echo);
      this.echo.connect(wet).connect(this.music);
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.setVolume(this.vol);
      this.timer = setInterval(() => this.schedule(), 40);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }

  setVolume(v) {
    this.vol = { ...this.vol, ...v };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(this.vol.sfx ** 1.5, t, 0.02);
    this.music.gain.setTargetAtTime(this.vol.music ** 1.5 * 0.75, t, 0.05);
  }

  sleep(on) {
    if (!this.ctx) return;
    (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
  }

  hush(on) { // lower the music under the pause menu
    if (this.ctx) this.duck.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, 0.12);
  }

  play(name) {
    if (this.track === name) return;
    this.track = name;
    this.step = 0;
    this.nextT = 0;
  }

  // ---- Voices ----
  tone(freq, dur, { type = 'sine', gain = 0.2, to, at = 0, attack = 0.002, out, lp } = {}) {
    const c = this.ctx;
    if (this.voices > 48) return;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.min(freq, 16000), t); // long combos climb past hearing
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    let node = o;
    if (lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      node = o.connect(f);
    }
    node.connect(g).connect(out ?? this.sfx);
    this.voices++;
    o.onended = () => {
      this.voices--;
      g.disconnect();
    };
    o.start(t);
    o.stop(t + attack + dur + 0.02);
    return g;
  }

  noise(dur, { freq = 2000, q = 1, gain = 0.2, to, at = 0, type = 'bandpass', out } = {}) {
    const c = this.ctx;
    if (this.voices > 48) return;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out ?? this.sfx);
    this.voices++;
    s.onended = () => {
      this.voices--;
      g.disconnect();
    };
    s.start(t, Math.random() * 0.8);
    s.stop(t + dur + 0.02);
  }

  // A struck ceramic: a fundamental and two inharmonic partials.
  ping(freq, gain = 0.2, dur = 0.22, at = 0, out) {
    this.tone(freq, dur, { gain, at, out });
    this.tone(freq * 2.76, dur * 0.4, { gain: gain * 0.35, at, out });
    this.tone(freq * 5.4, dur * 0.18, { gain: gain * 0.16, at, out });
  }

  note(i, octave = 0) {
    const t = TRACKS[this.track] ?? TRACKS[0];
    const s = SCALES[t.scale];
    return hz(t.root + 24 + octave * 12 + s[((i % s.length) + s.length) % s.length] + 12 * Math.floor(i / s.length));
  }

  // The tune's instruments.
  lead(kind, f, gain, at, out) {
    if (kind === 'flute') { this.tone(f, 0.34, { gain: gain * 1.5, attack: 0.05, at, out }); this.noise(0.12, { freq: f * 2, q: 6, gain: gain * 0.5, at, out }); }
    else if (kind === 'chime') { this.tone(f * 2, 0.7, { gain: gain * 0.8, at, out }); this.tone(f * 5.43, 0.22, { gain: gain * 0.24, at, out }); }
    else if (kind === 'organ') for (const k of [1, 2, 3]) this.tone(f * k, 0.16, { type: 'triangle', gain: (gain * 0.9) / k, attack: 0.012, at, out });
    else if (kind === 'pluck') this.tone(f, 0.16, { type: 'triangle', gain: gain * 1.9, at, out, lp: 2200 });
    else if (kind === 'square') this.tone(f, 0.12, { type: 'square', gain: gain * 0.5, at, out, lp: 3200 });
    else if (kind === 'harp') { this.tone(f, 0.6, { type: 'triangle', gain: gain * 1.4, at, out }); this.tone(f * 2, 0.3, { gain: gain * 0.4, at: at + 0.01, out }); }
    else this.ping(f, gain, 0.2, at, out);
  }

  // Breaking the material this universe is built from. The tune still climbs
  // with the combo; only the instrument changes.
  smash(f) {
    ({
      glaze: () => { this.ping(f, 0.15, 0.24); this.noise(0.11, { freq: 2600, to: 1300, q: 0.8, gain: 0.13 }); },
      stone: () => { this.tone(f / 2, 0.2, { type: 'triangle', gain: 0.24 }); this.noise(0.18, { type: 'lowpass', freq: 1100, to: 260, gain: 0.26 }); },
      brass: () => { this.tone(f, 0.5, { gain: 0.13 }); this.tone(f * 1.52, 0.34, { gain: 0.07 }); this.tone(f * 4.1, 0.14, { gain: 0.05 }); this.noise(0.03, { freq: 5200, gain: 0.12 }); },
      paper: () => { this.noise(0.13, { freq: 4800, to: 2200, q: 0.6, gain: 0.24 }); this.tone(f, 0.12, { type: 'triangle', gain: 0.2 }); },
      onyx: () => { this.tone(f / 4, 0.24, { type: 'triangle', to: f / 6, gain: 0.3 }); this.ping(f * 1.5, 0.08, 0.3); this.noise(0.12, { freq: 1500, to: 500, gain: 0.18 }); },
      pencil: () => { this.noise(0.08, { freq: 3400, to: 5200, q: 3, gain: 0.24 }); this.tone(f, 0.14, { type: 'triangle', gain: 0.17, lp: 2400 }); },
      blip: () => { this.tone(f, 0.1, { type: 'square', to: f * 1.5, gain: 0.07, lp: 4200 }); this.tone(f * 2, 0.05, { type: 'square', gain: 0.03, at: 0.05, lp: 4200 }); },
      glass: () => { this.ping(f * 2, 0.11, 0.5); this.tone(f * 3, 0.3, { gain: 0.04, at: 0.03 }); this.noise(0.09, { freq: 6400, to: 3600, q: 1.4, gain: 0.11 }); },
      harp: () => { this.tone(f, 0.55, { type: 'triangle', gain: 0.2 }); this.tone(f * 2.01, 0.4, { gain: 0.08, at: 0.02 }); },
    })[this.voice]?.();
  }

  // ---- Effects ----
  sound(name, e = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.vol.sfx <= 0) return;
    const now = this.ctx.currentTime;
    const gap = { break: 0.028, explode: 0.05, laser: 0.08, wall: 0.03, hit: 0.03, clink: 0.04, shard: 0.04, pure: 0.1, crit: 0.06, arc: 0.06, snap: 0.2, catch: 0.05, collapse: 0.12 }[name] ?? 0.02;
    if (now - (this.last[name] ?? -1) < gap) return;
    this.last[name] = now;
    const vary = 1 + (Math.random() - 0.5) * 0.03;
    const run = (notes, gapT, gain = 0.16, dur = 0.25) => notes.forEach((n, i) => this.ping(this.note(n), gain, dur, i * gapT));
    ({
      wall: () => this.ping(520 * vary, 0.045, 0.06),
      paddle: () => {
        this.tone(190 * vary, 0.11, { type: 'triangle', to: 120, gain: 0.3 });
        this.ping(this.note(0, -1) * vary, 0.07, 0.12);
      },
      grip: () => this.tone(240, 0.12, { type: 'triangle', to: 160, gain: 0.2 }),
      launch: () => { this.tone(220, 0.16, { type: 'triangle', to: 520, gain: 0.2 }); },
      surprise: () => { this.noise(0.4, { type: 'lowpass', freq: 500, to: 5200, gain: 0.1 }); run([4, 9, 7, 12], 0.08, 0.14, 0.5); },
      treat: () => run([7, 9, 12, 14, 16], 0.05, 0.16, 0.5),
      borrow: () => run([0, 5, 2, 9, 7, 14], 0.06, 0.15, 0.5),
      met: () => { if (e.k === 'cat') { this.tone(520, 0.3, { type: 'triangle', to: 780, gain: 0.16, attack: 0.05 }); this.tone(780, 0.26, { type: 'triangle', to: 480, gain: 0.14, attack: 0.04, at: 0.24 }); } else { this.noise(0.08, { freq: 2600, gain: 0.3 }); run([5, 9], 0.06, 0.14, 0.4); } },
      corners: () => run([0, 4, 7, 12, 16, 19], 0.09, 0.18, 0.9),
      cannon: () => { this.noise(1, { type: 'lowpass', freq: 2200, to: 50, gain: 0.5 }); this.tone(90, 0.9, { to: 28, gain: 0.5 }); },
      lit: () => this.ping(this.note(9), 0.12, 0.35),
      epic: () => run([0, 4, 7, 11, 12], 0.05, 0.14, 0.5),
      legendary: () => { run([0, 4, 7, 9, 12, 16, 19], 0.07, 0.17, 0.9); this.tone(this.note(0, -2), 1.4, { type: 'sawtooth', gain: 0.1, lp: 900, attack: 0.05 }); },
      bossIn: () => { this.tone(70, 0.9, { type: 'sawtooth', to: 48, gain: 0.2, lp: 500 }); this.noise(0.6, { type: 'lowpass', freq: 600, to: 70, gain: 0.45, at: 0.7 }); },
      hit: () => { this.ping(this.note(2) * vary, 0.1, 0.1); this.noise(0.05, { freq: 3200, gain: 0.07 }); },
      break: () => {
        // Notes climb with the combo, folding back after two octaves.
        const n = (e.combo ?? 0) % 12;
        this.smash(this.note(n) * vary);
      },
      clink: () => this.ping(1500 * vary, 0.06, 0.16),
      pure: () => this.ping(this.note(7), 0.09, 0.2),
      crit: () => { this.ping(this.note(7), 0.16, 0.3); this.tone(300, 0.12, { type: 'square', to: 900, gain: 0.05, lp: 3000 }); },
      arc: () => { this.tone(1400 * vary, 0.14, { type: 'sawtooth', to: 260, gain: 0.07, lp: 4200 }); this.noise(0.12, { freq: 5200, q: 3, gain: 0.1 }); },
      swing: () => this.noise(0.09, { freq: 900, to: 2600, q: 1.2, gain: 0.07 }),
      struck: () => {
        this.tone(150, 0.16, { type: 'triangle', to: 70, gain: 0.4 });
        this.noise(0.07, { freq: 3400, gain: 0.16 });
        this.ping(this.note(e.perfect ? 9 : 5), 0.2, e.perfect ? 0.5 : 0.28);
        if (e.perfect) this.ping(this.note(12), 0.14, 0.5, 0.05);
      },
      echo: () => this.tone(this.note(4), 0.4, { to: this.note(9), gain: 0.07, at: 0.05 }),
      run: () => { for (let i = 0; i < Math.min(12, e.n); i++) this.ping(this.note(i + 2), 0.1, 0.2, i * 0.045); },
      edge: () => run([7, 5, 9], 0.05, 0.1, 0.2),
      collapse: () => {
        this.noise(0.35, { type: 'lowpass', freq: 700, to: 120, gain: 0.12 + Math.min(0.2, e.n * 0.02) });
        if (e.n >= 3) this.tone(this.note(7), 0.5, { type: 'triangle', to: this.note(0), gain: 0.1 });
      },
      catch: () => { this.tone(210 * vary, 0.1, { type: 'triangle', to: 150, gain: 0.2 }); this.ping(this.note(6), 0.13, 0.2); },
      prism: () => { for (let i = 0; i < 5; i++) this.ping(1500 + i * 420, 0.08, 0.22, i * 0.018); },
      gild: () => run([9, 11, 14], 0.04, 0.1, 0.5),
      draft: () => run([0, 4, 7, 11, 14], 0.09, 0.16, 0.6),
      door: () => run([2, 7, 9, 14], 0.1, 0.15, 0.7),
      room: () => { this.noise(0.6, { type: 'lowpass', freq: 300, to: 4000, gain: 0.16 }); run([0, 5, 9, 12], 0.08, 0.15, 0.6); },
      roomEnd: () => run(e.cleared ? [4, 7, 9, 12, 16] : [5, 2], 0.08, 0.15, 0.5),
      solved: () => run([0, 4, 7, 9, 12, 16], 0.08, 0.17, 0.7),
      mirror: () => this.ping(1800 * vary, 0.06, 0.2),
      guardDown: () => { run([4, 7, 11], 0.06, 0.15, 0.4); this.noise(0.3, { freq: 2400, to: 500, gain: 0.15 }); },
      guardUp: () => this.tone(180, 0.35, { type: 'square', to: 90, gain: 0.1, lp: 900 }),
      surge: () => this.tone(120, 0.6, { type: 'sawtooth', to: 700, gain: 0.1, lp: 1800 }),
      shift: () => { this.noise(0.5, { freq: 1800, to: 300, gain: 0.25 }); this.tone(500, 0.4, { to: 160, gain: 0.12 }); },
      switch: () => { this.ping(620, 0.2, 0.08); this.noise(0.5, { type: 'lowpass', freq: 300, to: 2400, gain: 0.2 }); run([0, 4, 7], 0.09, 0.14, 0.5); },
      flight: () => run([4, 6, 8, 11].slice(0, 2 + (e.n >= 10) + (e.n >= 18)), 0.05, 0.13, 0.35),
      chain: () => run([2, 5, 7, 9, 12].slice(0, 3 + (e.n >= 12) + (e.n >= 20)), 0.06, 0.13, 0.4),
      relic: () => run([0, 4, 7, 9], 0.06, 0.16, 0.5),
      milestone: () => run([4, 7, 9], 0.09, 0.14, 0.4),
      snap: () => { this.noise(0.25, { freq: 6000, to: 3000, q: 2, gain: 0.08 }); this.ping(this.note(8), 0.07, 0.3); },
      claim: () => run([2, 5, 7], 0.05, 0.15, 0.35),
      reveal: () => { this.noise(0.5, { type: 'lowpass', freq: 300, to: 5000, gain: 0.1 }); run([0, 4, 5, 7, 9, 12], 0.07, 0.15, 0.6); },
      level: () => run([0, 2, 4, 7, 9, 11, 14], 0.075, 0.18, 0.7),
      explode: () => {
        this.noise(0.5, { type: 'lowpass', freq: 1800, to: 90, gain: 0.42 });
        this.tone(130, 0.42, { to: 36, gain: 0.42 });
      },
      fuse: () => this.noise(0.4, { freq: 5200, to: 2400, q: 2, gain: 0.12 }),
      power: () => run([0, 2, 4], 0.06),
      bad: () => run([4, 1, -2], 0.08, 0.13),
      expire: () => this.tone(420, 0.16, { type: 'triangle', to: 260, gain: 0.08 }),
      shard: () => this.ping(this.note(9 + Math.floor(Math.random() * 3)), 0.07, 0.14),
      combo: () => { // each step is longer and higher than the last
        const m = e.mult ?? 2;
        run(Array.from({ length: 2 + (m >> 1) }, (_, i) => m + i * 2), 0.05, 0.12, 0.25 + m * 0.05);
        if (m >= 6) this.tone(this.note(0, -1), 0.7, { type: 'sawtooth', gain: 0.07, lp: 1600 });
      },
      ready: () => run([4, 7, 4, 7], 0.09, 0.12),
      mania: () => {
        this.tone(90, 0.7, { type: 'sawtooth', to: 900, gain: 0.16, lp: 2400 });
        this.noise(0.8, { type: 'lowpass', freq: 400, to: 6000, gain: 0.2 });
        run([0, 2, 4, 5, 7], 0.07, 0.16, 0.5);
      },
      maniaEnd: () => this.tone(500, 0.5, { type: 'sawtooth', to: 110, gain: 0.08, lp: 1400 }),
      laser: () => this.tone(1250, 0.09, { type: 'sawtooth', to: 380, gain: 0.05, lp: 3200 }),
      shield: () => { this.ping(this.note(5), 0.2, 0.5); this.ping(this.note(7), 0.14, 0.6, 0.04); },
      bumper: () => { this.tone(330 * vary, 0.12, { type: 'square', to: 620, gain: 0.06, lp: 2400 }); this.ping(880, 0.07, 0.1); },
      portal: () => this.tone(300, 0.24, { to: 1300, gain: 0.13 }),
      hoop: () => run([7, 9], 0.1, 0.06, 0.4),
      hoopGet: () => run([4, 5, 7, 9, 12], 0.05, 0.14, 0.4),
      secret: () => run([0, 4, 7, 11], 0.07, 0.14, 0.5),
      life: () => run([0, 2, 4, 7], 0.08, 0.16, 0.4),
      regrow: () => this.tone(160, 0.22, { type: 'triangle', to: 320, gain: 0.12 }),
      strike: () => { this.noise(0.35, { freq: 4000, to: 500, q: 0.6, gain: 0.3 }); this.tone(900, 0.2, { type: 'sawtooth', to: 70, gain: 0.12 }); },
      crack: () => { this.noise(0.16, { freq: 1500, gain: 0.35 }); this.tone(170, 0.2, { type: 'square', to: 70, gain: 0.13, lp: 900 }); },
      heal: () => run([2, 4], 0.08, 0.08),
      shatter: () => { for (let i = 0; i < 6; i++) this.ping(500 + Math.random() * 1700, 0.09, 0.2, i * 0.035); this.noise(0.4, { freq: 2400, gain: 0.3 }); },
      shotDown: () => { this.ping(this.note(3), 0.1, 0.12); this.noise(0.08, { freq: 1800, gain: 0.12 }); },
      shoot: () => this.tone(150, 0.2, { type: 'triangle', to: 300, gain: 0.16 }),
      lay: () => this.ping(240, 0.14, 0.12),
      flip: () => this.tone(e.pull ? 420 : 140, 0.4, { to: e.pull ? 140 : 420, gain: 0.14 }),
      gust: () => this.noise(1.2, { freq: 500, to: 1100, q: 1.4, gain: 0.16 }),
      beamWarn: () => { for (let i = 0; i < 4; i++) this.ping(1100, 0.06, 0.08, i * 0.24); },
      beam: () => { this.noise(0.35, { freq: 900, gain: 0.25 }); this.tone(660, 0.35, { type: 'sawtooth', to: 220, gain: 0.12, lp: 2600 }); },
      bossHit: () => { this.tone(210 * vary, 0.16, { type: 'square', to: 90, gain: 0.13, lp: 1400 }); this.ping(this.note(1), 0.12, 0.2); },
      bossPhase: () => { this.noise(0.7, { type: 'lowpass', freq: 1200, to: 80, gain: 0.4 }); run([7, 5, 4, 1], 0.09, 0.14); },
      bossDown: () => { for (let i = 0; i < 5; i++) this.noise(0.5, { type: 'lowpass', freq: 1600, to: 70, gain: 0.35, at: i * 0.2 }); this.tone(120, 1.2, { to: 30, gain: 0.4 }); },
      breach: () => { this.noise(0.8, { type: 'lowpass', freq: 900, to: 60, gain: 0.45 }); },
      lose: () => { [4, 2, 0].forEach((n, i) => this.tone(this.note(n, -1), 0.26, { type: 'triangle', gain: 0.18, at: i * 0.13 })); },
      won: () => run([0, 2, 4, 5, 7, 9, 12], 0.09, 0.2, 0.7),
      lost: () => [5, 4, 2, 0, -3].forEach((n, i) => this.tone(this.note(n, -1), 0.5, { type: 'triangle', gain: 0.2, at: i * 0.19 })),
      star: () => run([(e.i ?? 0) * 2 + 4, (e.i ?? 0) * 2 + 7], 0.05, 0.18, 0.5),
      board: () => run([0, 4, 7], 0.08, 0.14, 0.4),
      click: () => this.ping(640, 0.09, 0.08),
      back: () => this.ping(420, 0.09, 0.08),
      buy: () => run([4, 7, 9, 12], 0.06, 0.14, 0.4),
      deny: () => this.tone(150, 0.14, { type: 'square', gain: 0.07, lp: 700 }),
      time: () => this.ping(980, 0.08, 0.06),
    })[name]?.();
  }

  // ---- Music ----
  schedule() {
    const c = this.ctx;
    const track = TRACKS[this.track];
    if (!track || c.state !== 'running') return;
    if (this.vol.music <= 0) {
      this.nextT = 0;
      return;
    }
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.06;
    const len = 60 / (track.bpm * this.rate) / 4;
    while (this.nextT < c.currentTime + 0.16) {
      const swing = this.step % 2 ? track.swing * len : 0;
      this.playStep(track, this.step, this.nextT + swing - c.currentTime, len);
      this.step++;
      this.nextT += len;
    }
  }

  playStep(t, step, at, len) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const chord = t.chords[Math.floor(bar / 2) % t.chords.length];
    const x = this.intensity;
    const out = this.music;
    const scale = SCALES[t.scale];
    // The phrase is reshuffled every eight bars, so it recurs without looping.
    const phrase = Math.floor(bar / 8);
    const h = (n, m) => ((Math.imul(n * 131 + phrase * 977 + t.root * 31, 2654435761) >>> 12) % m);
    if (s === 0 && bar % 2 === 0) {
      for (const n of [0, 7, scale.includes(4) ? 16 : 15]) this.tone(hz(t.root + chord + 12 + n), len * 30, { type: 'sawtooth', gain: 0.022, attack: len * 5, at, out, lp: 520 + x * 900 });
    }
    if ([0, 3, 6, 10, 12].includes(s) && (s === 0 || h(s, 4) > 0)) {
      this.tone(hz(t.root + chord - 12 + (h(s + 40, 5) === 0 ? 12 : 0)), len * 2.4, { type: 'triangle', gain: 0.2, at, out, lp: 700 });
    }
    if (h(s + (bar % 2) * 16, 10) < 3 + x * 4 && (s % 2 === 0 || x > 0.5)) {
      const deg = h(s * 3 + (bar % 2) * 48 + 7, scale.length + 2);
      const m = t.root + 24 + scale[deg % scale.length] + 12 * Math.floor(deg / scale.length);
      this.lead(t.lead, hz(m), 0.05 + 0.02 * x, at, out);
      this.tone(hz(m), 0.16, { gain: 0.03, at, out: this.echo });
    }
    if (t.beat === 'tick' && s % 2 === 0) this.tone(s % 4 ? 1900 : 2500, 0.025, { type: 'square', gain: 0.022, at, out, lp: 5000 });
    if (t.beat === 'oompah' && s % 4 === 2) for (const n of [0, 7]) this.tone(hz(t.root + chord + 12 + n), 0.07, { type: 'triangle', gain: 0.07, at, out });
    if (t.beat === 'pencil' && [2, 3, 6, 10, 11, 14].includes(s)) this.noise(0.05, { freq: 5200, q: 2, gain: 0.03, at, out });
    if (t.beat === 'scan' && s === 0 && bar % 2) this.tone(200, len * 14, { type: 'sawtooth', to: 1400, gain: 0.014, at, out, lp: 1500 });
    if (x > 0.15) {
      if (s % 8 === 0 || (x > 0.75 && s % 4 === 0)) this.tone(120, 0.16, { to: 42, gain: 0.34, at, out });
      if (s === 4 || s === 12) this.noise(0.12, { freq: 1700, q: 0.7, gain: 0.08 + 0.05 * x, at, out });
    }
    if (x > 0.35 && (s % 4 === 2 || x > 0.7)) this.noise(0.035, { type: 'highpass', freq: 7500, gain: 0.03 + (s % 4 === 2 ? 0.03 : 0), at, out });
    if (x > 0.9 && s % 2 === 0) this.tone(hz(t.root + 12 + chord + (s % 4 ? 12 : 0)), len * 1.2, { type: 'sawtooth', gain: 0.04, at, out, lp: 1800 });
  }
}
