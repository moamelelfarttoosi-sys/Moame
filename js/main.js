// Application shell: owns the loop, screen navigation, layout and the current run.
import { W, H, STEP } from './core/config.js';
import { Save } from './core/save.js';
import { buildSession, resultOf, dayKey } from './game/session.js';
import { PADDLES, TRAILS } from './data/rewards.js';
import { POWERUPS } from './data/powerups.js';
import { LEVELS, worldOf } from './data/levels.js';
import { Renderer } from './render/renderer.js';
import { TitleWall } from './render/title.js';
import { paintScene, paintFrame } from './render/scene.js';
import { AudioEngine } from './audio/audio.js';
import { SCREENS, paintArt, fmt } from './ui/screens.js';
import { Hud } from './ui/hud.js';
import { Input } from './ui/input.js';

const $ = id => document.getElementById(id);

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

class App {
  constructor() {
    const store = storage();
    this.save = new Save(store);
    if (this.save.data.stats.runs === 0 && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      Object.assign(this.save.data.settings, { shake: false, calm: true });
    }
    this.audio = new AudioEngine();
    this.renderer = new Renderer($('field'));
    this.hud = new Hud();
    this.layout = {};
    this.state = 'menu'; // menu | play | pause | result
    this.screen = '';
    this.session = null;
    this.title = null;
    this.acc = 0;
    this.last = 0;
    this.applySettings();
    this.input = new Input($('stage'), this);
    this.bind();
    this.resize();
    this.audio.play('menu');
    this.go('home');
    requestAnimationFrame(t => this.frame(t));
  }

  get sim() { return this.session?.sim; }
  get playing() { return this.state === 'play' && this.sim.state === 'play'; }

  applySettings() {
    const { settings, paddle, trail } = this.save.data;
    this.audio.setVolume(settings);
    this.renderer.setOptions(settings);
    this.renderer.setCosmetics(paddle, trail);
  }

  // ---- Navigation ----
  go(name, extra = {}) {
    const from = this.state === 'pause' ? 'pause' : '';
    this.screen = name;
    const root = $('screen');
    const ctx = { today: dayKey(), save: this.save, from, title: this.session?.title, ...extra };
    root.innerHTML = name ? SCREENS[name](this.save.data, ctx) : '';
    root.className = name && name !== 'home' ? 'dim' : '';
    root.scrollTop = 0;
    this.title = null;
    if (name === 'home') {
      this.title = new TitleWall($('title'));
      const c = $('title');
      c.addEventListener('pointermove', e => { if (this.title) this.title.pointer = e.clientX - c.getBoundingClientRect().left; });
      c.addEventListener('pointerleave', () => { if (this.title) this.title.pointer = null; });
      this.resizeTitle();
    }
    paintArt(root);
    const primary = root.querySelector('.go') ?? root.querySelector('button:not(:disabled)');
    clearTimeout(this.focusT);
    // A short wait stops a held Space from pressing the new screen's button.
    if (name) this.focusT = setTimeout(() => primary?.focus({ preventScroll: true, focusVisible: false }), name === 'result' ? 700 : 60);
  }

  start(spec) {
    this.session = buildSession(spec);
    this.state = 'play';
    this.acc = 0;
    this.endClock = 0;
    this.ease = 1;
    this.lowTime = null;
    this.input.cancel();
    $('stage').hidden = false;
    this.renderer.reset(this.session.world);
    this.hud.reset(this.session);
    this.go('');
    this.audio.hush(false);
    this.audio.play(this.sim.boss ? 'boss' : this.session.world);
    this.resize();
    this.showIntro();
    document.activeElement?.blur?.();
  }

  showIntro() {
    const el = $('intro');
    const [b, s, p, em] = el.children;
    b.textContent = this.session.title;
    s.textContent = this.session.sub;
    p.textContent = this.session.tip;
    em.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to move, tap to launch' : 'Click or press Space to launch';
    el.hidden = false;
  }

  act() {
    this.audio.unlock();
    if (!this.playing) return;
    if (this.sim.action()) $('intro').hidden = true;
  }

  nudge(d) {
    const sim = this.sim;
    const dir = sim.mods.mirror ? -1 : 1;
    const half = sim.paddle.w / 2;
    sim.target = Math.max(half, Math.min(W - half, sim.target + d * dir));
  }

  pause() {
    if (!this.playing) return;
    this.state = 'pause';
    this.input.cancel();
    this.audio.hush(true);
    $('stage').classList.add('idle');
    this.go('pause');
  }

  resume() {
    if (this.state !== 'pause') return;
    this.go('');
    this.state = 'play';
    this.ease = 0.15; // ramps back to full speed in the loop
    this.last = 0;
    this.audio.hush(false);
    $('stage').classList.remove('idle');
  }

  escape(code) {
    if (this.state === 'play') this.pause();
    else if (this.state === 'pause') this.screen === 'pause' ? this.resume() : this.go('pause');
    else if (this.state === 'menu' && this.screen !== 'home' && code === 'Escape') $('screen').querySelector('.top [data-go]')?.click();
  }

  quit() {
    this.state = 'menu';
    this.session = null;
    $('stage').hidden = true;
    $('stage').classList.remove('idle');
    this.audio.hush(false);
    this.audio.play('menu');
    this.resize();
    this.go('home');
  }

  finish() {
    this.state = 'result';
    const result = resultOf(this.session);
    const info = this.save.record(result, dayKey());
    $('stage').classList.add('idle');
    this.go('result', { result, info });
    this.countUp($('r-score'), result.score);
    if (result.won || result.spec.mode === 'time' || result.spec.mode === 'endless') for (let i = 0; i < result.stars; i++) setTimeout(() => this.audio.sound('star', { i }), 470 + i * 220);
    if (info.unlocked.length) setTimeout(() => this.audio.sound('secret'), 1300);
  }

  countUp(el, to) {
    const t0 = performance.now();
    const tick = now => {
      if (!el.isConnected) return;
      const f = Math.min(1, Math.max(0, now - t0) / 900);
      el.textContent = fmt(to * (1 - (1 - f) ** 3));
      if (f < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  toast(title, about) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><div><b></b><span></span></div>';
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = about;
    $('toasts').append(el);
    setTimeout(() => el.remove(), 3600);
  }

  // ---- Wiring ----
  bind() {
    const root = $('screen');
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      this.audio.unlock();
      const { go, play, act, buy, flip } = b.dataset;
      if (buy) return this.buy(...buy.split(':'));
      this.audio.sound(b.classList.contains('icon') ? 'back' : 'click');
      if (go) this.go(go);
      else if (play) this.start(JSON.parse(play));
      else if (flip) {
        const s = this.save.data.settings;
        s[flip] = !s[flip];
        b.setAttribute('aria-checked', s[flip]);
        this.applySettings();
        this.save.write();
      } else if (act === 'resume') this.resume();
      else if (act === 'restart') this.start(this.session.spec);
      else if (act === 'quit') this.quit();
      else if (act === 'fullscreen') this.fullscreen();
      else if (act === 'reset') this.reset(b);
    });
    root.addEventListener('input', e => {
      const id = e.target.dataset.set;
      if (!id) return;
      const { min, max, value } = e.target;
      e.target.style.setProperty('--v', `${((value - min) / (max - min)) * 100}%`);
      this.save.data.settings[id] = +value;
      this.applySettings();
      this.save.write();
    });
    root.addEventListener('change', e => { if (e.target.dataset.set === 'sfx') this.audio.sound('power'); });
    $('pause').addEventListener('click', () => { this.audio.unlock(); this.pause(); });
    $('heat').addEventListener('click', () => { this.act(); $('heat').blur(); });
    window.addEventListener('pointerdown', () => this.audio.unlock());
    window.addEventListener('keydown', () => this.audio.unlock());
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      this.audio.sleep(document.hidden);
      this.last = 0;
    });
    document.fonts?.ready.then(() => this.renderer.sprites.cache.clear());
  }

  reset(b) {
    if (!b.dataset.sure) {
      b.dataset.sure = 1;
      b.textContent = 'Erase it all';
      b.classList.add('go');
      $('reset-note').textContent = 'This cannot be undone. Press again to confirm.';
      return;
    }
    this.save.reset();
    this.applySettings();
    this.go('home');
    this.toast('Progress reset', 'Your settings were kept.');
  }

  buy(kind, id) {
    const d = this.save.data;
    const item = (kind === 'paddle' ? PADDLES : TRAILS).find(p => p.id === id);
    if (!d.owned[id] && !this.save.buy(item)) {
      this.audio.sound('deny');
      this.toast('Not enough shards', `${item.name} costs ${item.cost}. You have ${d.shards}.`);
      return;
    }
    d[kind] = id;
    this.save.write();
    this.applySettings();
    this.audio.sound('buy');
    const y = $('screen').scrollTop;
    this.go('workshop');
    $('screen').scrollTop = y;
  }

  fullscreen() {
    const p = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
    if (p) p.catch(() => this.toast('Full screen is blocked', 'This browser or page does not allow it.'));
    else if (!document.fullscreenEnabled) this.toast('Full screen is unavailable', 'This browser does not support it.');
  }

  // ---- Layout ----
  resize() {
    const vw = innerWidth;
    const vh = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const world = this.session ? this.session.world : worldOf(Math.min(LEVELS.length, this.save.data.unlocked) - 1);
    const wideH = vh - 32;
    const wide = (vw - wideH * (W / H)) / 2 >= 170;
    let fh = wide ? wideH : Math.min(vh - 84 - 104, (vw - 20) * (H / W));
    const fw = Math.floor(fh * (W / H));
    fh = Math.floor(fh);
    const fx = Math.floor((vw - fw) / 2);
    const fy = wide ? 16 : 84;
    this.layout = { fx, fy, fw, fh };
    document.body.className = wide ? 'wide' : 'tall';
    for (const [k, v] of Object.entries(this.layout)) document.body.style.setProperty(`--${k}`, `${v}px`);

    const scene = $('scene');
    scene.width = Math.round(vw * dpr);
    scene.height = Math.round(vh * dpr);
    const g = scene.getContext('2d');
    g.scale(dpr, dpr);
    paintScene(g, vw, vh, world);
    if (this.session) {
      paintFrame(g, { x: fx, y: fy, w: fw, h: fh }, world);
      this.renderer.resize(fw, fh, dpr);
    }
    this.resizeTitle();
  }

  resizeTitle() {
    if (!this.title) return;
    const r = $('title').getBoundingClientRect();
    this.title.resize(r.width, r.height, Math.min(2, devicePixelRatio || 1));
  }

  // ---- Loop ----
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    const dt = this.last ? Math.min(0.05, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    if (this.title) {
      this.title.update(dt);
      this.title.draw(this.save.data.paddle, this.save.data.trail);
    }
    const { sim, renderer } = this;
    if (!sim) return;
    if (this.state === 'play' || this.state === 'result') {
      const over = sim.state !== 'play';
      if (over) this.endClock += dt;
      // The last hit plays out in slow motion.
      this.ease = Math.min(1, this.ease + dt * 0.9);
      this.acc += dt * (over && this.endClock < 0.7 ? 0.35 : this.ease);
      while (this.acc >= STEP) {
        sim.update(STEP);
        this.acc -= STEP;
      }
      this.drain(sim);
      renderer.update(dt);
      this.hud.update(sim, dt);
      this.audio.intensity = sim.mania > 0 ? 1 : Math.min(0.85, (sim.boss ? 0.6 : 0.3) + sim.combo / 40);
      if (sim.timeLeft !== null && sim.started && sim.timeLeft <= 10 && Math.ceil(sim.timeLeft) !== this.lowTime) {
        this.lowTime = Math.ceil(sim.timeLeft);
        if (this.lowTime > 0) this.audio.sound('time');
      }
      if (this.state === 'play' && over && this.endClock > 1.7) this.finish();
    }
    renderer.draw(sim, this.state === 'play' ? this.acc : 0);
  }

  drain(sim) {
    for (const e of sim.events) {
      this.renderer.handle(e, sim);
      this.audio.sound(e.t === 'power' && POWERUPS[e.kind].bad ? 'bad' : e.t === 'hoop' ? 'hoop' : e.t, e);
      if (e.t === 'won' || e.t === 'lost') this.input.cancel();
    }
    sim.events.length = 0;
  }
}

window.brickmania = new App(); // exposed for the end-to-end tests
