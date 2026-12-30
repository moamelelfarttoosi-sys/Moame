// Application shell: owns the loop, screen navigation, layout and the current run.
import { W, H, STEP } from './core/config.js';
import { Progress, eventOn } from './meta/progress.js';
import { Rivals } from './meta/rivals.js';
import { duelCode, readDuel, cleanName } from './meta/duel.js';
import { dayKey, weekIndex } from './meta/dates.js';
import { buildSession, resultOf } from './game/session.js';
import { MYSTERIES } from './data/mysteries.js';
import { describe, stageOf } from './game/chaos.js';
import { ITEM, ITEMS } from './data/items.js';
import { POWERUPS } from './data/powerups.js';
import { LEVELS, worldOf } from './data/levels.js';
import { Renderer } from './render/renderer.js';
import { Monument } from './render/monument.js';
import { paintFrame } from './render/scene.js';
import { Living } from './render/universes.js';
import { UNIVERSES, universeOf } from './data/universes.js';
import { AudioEngine } from './audio/audio.js';
import { SCREENS, DIALOGS } from './ui/screens.js';
import { chrome, fmt, plural, TAB_OF } from './ui/kit.js';
import { paintArt } from './ui/art.js';
import { Preview } from './ui/preview.js';
import { shareCard } from './ui/share.js';
import { Hud } from './ui/hud.js';
import { Input } from './ui/input.js';

const $ = id => document.getElementById(id);
const pictureBlob = url => new Blob([Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0))], { type: 'image/png' });
const SECRET_KEYS = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'];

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
    this.save = new Progress(store);
    this.rivals = new Rivals(this.save);
    if (this.save.data.stats.runs === 0 && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      Object.assign(this.save.data.settings, { shake: false, calm: true });
    }
    this.audio = new AudioEngine();
    this.renderer = new Renderer($('field'));
    this.living = new Living($('scene'));
    this.title = new Monument($('monument'));
    this.title.onRally = n => { if (n === 10) this.discover('kiln'); };
    this.title.onHit = n => { if (n) this.audio.sound('hit'); }; // only the player's own strikes are heard
    this.owed = 0; // time the tower has not been told about yet
    this.count = 0;
    this.cards = []; // small living backdrops on the page
    this.hud = new Hud();
    this.layout = {};
    this.state = 'menu'; // menu | play | pause | result
    this.screen = '';
    this.session = null;
    this.acc = 0;
    this.late = 0; // how far the hand is ahead of a slowed world
    this.last = 0;
    this.applySettings();
    this.input = new Input($('stage'), this);
    this.bind();
    this.resize();
    this.audio.play('menu');
    this.go('home');
    this.title.enter();
    $('screen').classList.add('arriving');
    $('boot').remove();
    window.claude?.use?.('downloads').then(d => { this.saver = d; }, () => {});
    if (this.save.recovered) this.toast('Saved progress could not be read', 'Starting fresh. The old data was set aside.', 'bad');
    requestAnimationFrame(t => this.frame(t));
  }

  get sim() { return this.session?.sim; }
  get playing() { return this.state === 'play' && this.sim.state === 'play'; }

  applySettings() {
    const { settings, look } = this.save.data;
    this.audio.setVolume(settings);
    this.renderer.setOptions(settings);
    this.renderer.setCosmetics(look);
    this.living.calm = this.hud.calm = settings.calm;
    this.title.calm = settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // ---- Places ----
  // Where we are: the run's universe, or the one the open page belongs to.
  // A boss always has the theatre, dressed in the light of its district.
  get place() {
    const { session, sim, screen } = this;
    if (session) {
      if (sim.boss) return ['theatre', sim.boss.def.world, 1];
      return [session.universe, session.world, session.universe === 'carnival' ? (session.cfg.seed % 9973) + sim.boardIndex : (session.cfg.seed ?? 1) % 9973];
    }
    const id = { chaos: 'carnival', daily: 'glasshouse', missions: 'office', bosses: 'theatre', lab: 'phosphor' }[screen] ?? 'town';
    const today = this.save.today ?? dayKey();
    return [id, screen === 'events' ? eventOn(today).event.world : worldOf(Math.min(LEVELS.length, this.save.data.unlocked) - 1), weekIndex(today) + 1];
  }

  scenery() {
    const [id, world, seed] = this.place;
    this.living.set(id, world, seed);
    document.body.dataset.place = id;
    this.living.draw();
    this.cards = [...$('screen').querySelectorAll('[data-live]')].map((c, i) => {
      const card = new Living(c);
      card.calm = this.living.calm;
      card.set(c.dataset.live, world, 11 + i);
      Object.assign(card.s, { left: 0.7, done: 0.5, t: i * 3.1, depth: 14 });
      card.resize(c.offsetWidth, c.offsetHeight, Math.min(1.5, devicePixelRatio || 1));
      card.draw();
      return card;
    });
    this.turn = 0;
  }

  // The field, its border and its ground, over the scenery.
  paintField() {
    const { fx, fy, fw, fh } = this.layout;
    const c = $('frame');
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = Math.round(innerWidth * dpr);
    c.height = Math.round(innerHeight * dpr);
    if (!this.session) return;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const [id, world] = this.place;
    const deep = this.living.vista.on;
    paintFrame(g, { x: fx, y: fy, w: fw, h: fh }, world, ITEM[this.save.data.look.arena], UNIVERSES[id], deep ? 0.6 : 0.82, deep);
  }

  // Dress everything for the place we are in, and let its curtain sweep away.
  arrive(wipe = true) {
    const [id, world] = this.place;
    this.renderer.reset(this.sim ? this.session.world : world, id);
    this.audio.voice = UNIVERSES[id].voice;
    this.audio.rate = 1;
    this.audio.play(this.sim?.boss ? 'boss' : UNIVERSES[id].field ? id : world);
    this.scenery();
    this.paintField();
    if (wipe) this.wipe(id);
  }

  wipe(id) {
    const el = $('wipe');
    el.className = '';
    void el.offsetWidth; // restarts the animation
    el.lastElementChild.textContent = id === 'town' ? '' : UNIVERSES[id].name;
    el.className = `w-${UNIVERSES[id].wipe}`;
  }

  // ---- Navigation ----
  go(name, extra = {}) {
    this.shut();
    const today = dayKey();
    const late = this.save.roll(today);
    if (late) this.toast('Welcome back', `${plural(late, 'finished reward')} from before ${late > 1 ? 'were' : 'was'} added for you.`);
    const menu = this.state === 'menu' && !!name;
    const from = this.state === 'pause' ? 'pause' : '';
    const was = this.screen;
    this.screen = name;
    this.extra = extra;
    const root = $('screen');
    const ctx = { today, save: this.save, from, title: this.session?.title, sub: this.session?.sub, perks: this.sim?.perks, mode: this.session?.spec.mode, ...extra };
    root.innerHTML = name ? SCREENS[name](this.save.data, ctx) : '';
    root.className = menu && name === 'home' ? '' : 'dim';
    root.scrollTop = 0;
    document.body.classList.toggle('menus', menu);
    this.paintHead(was);
    this.sink();
    this.title.gild(this.save.data.stars);
    this.title.go(TAB_OF[name] ?? 'home');
    paintArt(root);
    this.scenery();
    const primary = root.querySelector('.go') ?? root.querySelector('[data-back]') ?? root.querySelector('button:not(:disabled)');
    clearTimeout(this.focusT);
    // A short wait stops a held Space from pressing the new screen's button.
    if (name) this.focusT = setTimeout(() => { if (!$('dialog').open) primary?.focus({ preventScroll: true, focusVisible: false }); }, name === 'result' ? 700 : 60);
  }

  // The tower dims as the page is scrolled over it.
  sink() {
    const root = $('screen');
    const deep = this.screen === 'home' ? Math.min(1, root.scrollTop / (innerHeight * 0.55)) : 0;
    $('monument').style.opacity = 1 - deep * 0.82;
    $('head').style.setProperty('--deep', this.screen === 'home' ? deep : 1);
  }

  paintHead(was) {
    const head = $('head');
    head.hidden = !document.body.classList.contains('menus');
    if (head.hidden) return;
    this.alerts = this.save.alerts(dayKey());
    head.innerHTML = chrome(this.save.data, this.screen, this.alerts, was);
    paintArt(head);
  }

  // Redraw the current page in place, keeping the scroll position and focus.
  refresh() {
    const root = $('screen');
    const y = root.scrollTop;
    const x = root.querySelector('.track-scroll')?.scrollLeft;
    this.go(this.screen, this.extra);
    root.classList.add('still');
    root.scrollTop = y;
    if (x) root.querySelector('.track-scroll').scrollLeft = x;
  }

  // ---- Dialogs ----
  open(name, ctx = {}) {
    const el = $('dialog');
    this.shut();
    el.innerHTML = DIALOGS[name](this.save.data, ctx);
    el.dataset.kind = name;
    el.setAttribute('aria-label', el.querySelector('h2').textContent);
    el.showModal();
    paintArt(el);
    const c = el.querySelector('[data-preview]');
    this.preview = c ? new Preview(c, this.save.data.look, c.dataset.preview) : null;
    (el.querySelector('input:not([readonly])') ?? el.querySelector('.go:not(:disabled)') ?? el.querySelector('button'))?.focus({ focusVisible: false });
  }

  shut() {
    this.preview = null;
    document.body.append($('toasts'));
    if ($('dialog').open) $('dialog').close();
  }

  // Report something handed over. Small sums get a line, anything more a dialog.
  award(got, title, { always = false, note, kind = 'gift', day } = {}) {
    if (!got) return;
    this.refresh();
    const big = always || got.items.length || got.levels.length || got.unlocked.length;
    // A whole kind of piece collected is worth its own moment.
    const full = got.items.find(i => ITEMS.filter(o => o.kind === i.kind).every(o => this.save.data.owned[o.id]));
    if (full) kind = 'set';
    else if (got.levels.length && kind === 'gift') kind = 'level';
    this.audio.sound(full || got.items.some(i => i.rarity === 'legend') ? 'legendary' : got.levels.length ? 'level' : big ? 'reveal' : 'claim');
    if (big) this.open('reveal', { title: full ? 'Set complete' : title, note, got, kind, day });
    else this.toast(title, [got.shards && `${got.shards} shards`, got.xp && `${got.xp} XP`, got.eventXp && `${got.eventXp} event XP`].filter(Boolean).join(', '));
  }

  discover(id) {
    const got = this.save.find(id);
    if (!got) return;
    this.refresh();
    this.audio.sound('secret');
    this.open('reveal', { title: got.secret.name, note: got.secret.about, got, kind: 'secret' });
  }

  start(spec) {
    if (this.state === 'menu') this.origin = TAB_OF[this.screen] ? this.screen : 'home';
    this.shut();
    this.session = buildSession(spec);
    this.state = 'play';
    this.acc = 0;
    this.endClock = 0;
    this.ease = 1;
    this.lowTime = null;
    this.input.cancel();
    $('stage').hidden = false;
    delete $('stage').dataset.end;
    this.hud.reset(this.session);
    this.go('');
    this.audio.hush(false);
    this.resize();
    this.arrive();
    if (this.sim.boss) this.audio.sound('bossIn');
    if (this.sim.draft) return this.draft(); // a run picked up where it was left
    this.showIntro();
    document.activeElement?.blur?.();
  }

  // A Chaos Run waits here until an ability is chosen.
  draft() {
    const { sim, session } = this;
    const n = sim.boardIndex + 1;
    const kept = session.spec.mode === 'chaos';
    if (kept) this.save.keepRun({ seed: session.cfg.seed, ...sim.snapshot() });
    this.state = 'draft';
    this.input.cancel();
    $('intro').hidden = true;
    $('stage').classList.add('idle');
    this.go('draft', { offer: sim.draft, held: sim.perks, next: describe(stageOf(session.cfg.seed, n)), n, lives: sim.lives, score: sim.score, kept });
  }

  choose(id) {
    const { sim, session } = this;
    if (!sim.choose(id)) return;
    const { title, tip } = describe(sim.board);
    session.intro = { title, sub: `Stage ${sim.boardIndex + 1} of 12`, tip };
    session.world = sim.board.act;
    session.sub = session.intro.sub;
    this.state = 'play';
    this.acc = 0;
    this.last = 0;
    $('stage').classList.remove('idle');
    this.go('');
    sim.events.length = 0; // the card already says what comes next
    this.audio.sound('power');
    this.resize();
    this.arrive();
    if (sim.boss) this.audio.sound('bossIn');
    this.showIntro();
    document.activeElement?.blur?.();
  }

  showIntro() {
    const el = $('intro');
    const [b, s, p, em] = el.children;
    const { title, sub, tip } = this.session.intro ?? this.session;
    b.textContent = title;
    s.textContent = sub;
    p.textContent = tip;
    const touch = matchMedia('(pointer: coarse)').matches;
    const first = this.session.spec.mode === 'classic' && this.session.spec.level === 0;
    em.textContent = touch ? (first ? 'Drag to move, tap to launch' : 'Tap to launch. Strike: flick up, or tap with a second finger') : 'Click or press Space to launch';
    el.dataset.kind = this.sim.boss ? 'boss' : '';
    this.renderer.teach = !first && this.save.data.stats.strikes < 3;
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
    if ($('dialog').open) return; // the dialog closes itself
    if (this.state === 'play') this.pause();
    else if (this.state === 'pause') this.screen === 'pause' ? this.resume() : this.go('pause');
    else if (this.state === 'menu' && this.screen !== 'home' && code === 'Escape') ($('screen').querySelector('[data-back]') ?? $('head').querySelector('[data-go=home]')).click();
  }

  // The phone's Back button, in the Android app.
  back() {
    if ($('dialog').open) this.shut();
    else if (this.state === 'menu' && this.screen === 'home') window.BrickApp?.leave();
    else if (this.state === 'result' || this.state === 'draft') this.quit();
    else this.escape('Escape');
  }

  quit() {
    this.leave();
    this.state = 'menu';
    this.session = null;
    $('stage').hidden = true;
    $('stage').classList.remove('idle');
    this.audio.hush(false);
    this.audio.play('menu');
    this.audio.rate = 1;
    delete $('stage').dataset.end;
    this.resize();
    this.go(this.origin ?? 'home');
    this.paintField();
    this.wipe('town');
  }

  // Note a run given up part-way, for the statistics.
  leave() {
    if (this.state !== 'draft' && this.sim?.state === 'play' && this.sim.started) this.save.abandon(this.session.spec);
  }

  finish() {
    this.state = 'result';
    this.session.hints = this.save.data.hints[this.session.spec.key] ?? 0;
    const result = resultOf(this.session);
    const info = this.save.record(result, dayKey());
    $('stage').classList.add('idle');
    this.result = result;
    this.go('result', { result, info });
    if ($('r-score')) this.countUp($('r-score'), result.score);
    if (result.won || result.spec.mode === 'time' || result.spec.mode === 'endless') for (let i = 0; i < result.stars; i++) setTimeout(() => this.audio.sound('star', { i }), 470 + i * 220);
    if (info.levels.length) setTimeout(() => this.audio.sound('level'), 1300);
    else if (info.unlocked.length || info.secrets.length) setTimeout(() => this.audio.sound('secret'), 1300);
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

  toast(title, about, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = '<div><b></b><span></span></div>';
    el.querySelector('b').textContent = title;
    el.querySelector('span').textContent = about;
    const box = $('dialog').open ? $('dialog') : document.body; // dialogs sit above everything else
    box.append($('toasts'));
    $('toasts').append(el);
    while ($('toasts').childElementCount > 3) $('toasts').firstChild.remove();
    setTimeout(() => el.remove(), 3600);
  }

  // ---- Wiring ----
  // Home only: drag to turn the tower, tap a brick to send the ball at it.
  touchTower(root) {
    let grip = null;
    const { title } = this;
    root.addEventListener('pointerdown', e => {
      if (e.target.closest('.play')) return title.charge();
      if (this.screen === 'home' && e.target.closest('.hero') && !e.target.closest('button')) grip = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    root.addEventListener('pointermove', e => {
      if (this.screen !== 'home') return;
      const play = e.target.closest('.play');
      if (play) {
        const r = play.getBoundingClientRect();
        play.style.setProperty('--mx', `${e.clientX - r.left}px`);
        play.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      if (e.pointerType === 'mouse') title.aim = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
      if (!grip) return;
      const dx = e.clientX - grip.x;
      grip.x = e.clientX;
      grip.moved += Math.abs(dx) + Math.abs(e.clientY - grip.y) * 0.1;
      title.turnBy(-dx * 0.008);
    });
    root.addEventListener('pointerup', e => {
      if (grip && grip.moved < 8) title.tap(e.clientX, e.clientY);
      grip = null;
    });
    root.addEventListener('pointercancel', () => { grip = null; });
  }

  bind() {
    for (const id of ['head', 'screen', 'dialog']) $(id).addEventListener('click', e => this.click(e));
    $('dialog').addEventListener('click', e => { if (e.target === $('dialog')) this.shut(); }); // the backdrop
    $('dialog').addEventListener('close', () => { this.preview = null; document.body.append($('toasts')); });
    document.addEventListener('submit', e => { e.preventDefault(); this.submit(e.target); });
    const root = $('screen');
    root.addEventListener('input', e => {
      const id = e.target.dataset.set;
      if (!id) return;
      const { min, max, value } = e.target;
      e.target.style.setProperty('--v', `${((value - min) / (max - min)) * 100}%`);
      this.save.data.settings[id] = +value;
      this.applySettings();
      this.save.write();
    });
    root.addEventListener('scroll', () => this.sink(), { passive: true });
    this.touchTower(root);
    root.addEventListener('change', e => { if (e.target.dataset.set === 'sfx') this.audio.sound('power'); });
    $('pause').addEventListener('click', () => { this.audio.unlock(); this.pause(); });
    $('heat').addEventListener('click', () => { this.act(); $('heat').blur(); });
    window.addEventListener('pointerdown', () => this.audio.unlock());
    let typed = [];
    window.addEventListener('keydown', e => {
      this.audio.unlock();
      if (this.screen !== 'home' || $('dialog').open) return;
      typed = [...typed, e.code].slice(-SECRET_KEYS.length);
      if (typed.join() === SECRET_KEYS.join()) this.discover('code');
    });
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else if (this.state === 'menu' && !$('dialog').open && this.save.today !== dayKey()) this.go(this.screen, this.extra);
      this.audio.sleep(document.hidden);
      this.last = 0;
    });
    document.fonts?.ready.then(() => this.renderer.sprites.cache.clear());
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    this.audio.unlock();
    const { go, play, act, arg, flip, claim, scroll } = b.dataset;
    if (claim) return this.claim(claim);
    this.audio.sound(b.classList.contains('icon') ? 'back' : 'click');
    if (go) {
      const here = scroll && go === this.screen;
      if (!here) this.go(go);
      if (scroll) $('screen').querySelector(scroll)?.scrollIntoView({ block: 'center', behavior: here && !this.title.calm ? 'smooth' : 'auto' });
    } else if (play) this.start(JSON.parse(play));
    else if (flip) {
      const s = this.save.data.settings;
      s[flip] = !s[flip];
      b.setAttribute('aria-checked', s[flip]);
      this.applySettings();
      this.save.write();
    } else if (act) this.acts[act].call(this, arg);
  }

  acts = {
    resume() { this.resume(); },
    restart() { this.leave(); this.start(this.session.spec.mode === 'chaos' ? { mode: 'chaos' } : this.session.spec); },
    choose(id) { this.choose(id); },
    'resume-run'() { this.start({ mode: 'chaos', run: this.save.data.run }); },
    hint() { this.save.takeHint(dayKey()); this.refresh(); },
    quit() { this.quit(); },
    close() { this.shut(); },
    fullscreen() { this.fullscreen(); },
    alerts() { this.open('alerts', { alerts: this.alerts }); },
    rename() { this.open('rename'); },
    backup() { this.open('backup', { code: this.save.exportCode() }); },
    'ask-reset'() { this.open('reset'); },
    reset() {
      this.save.reset();
      this.applySettings();
      this.go('home');
      this.toast('Progress erased', 'Your settings were kept.');
    },
    kind(kind) { this.go('collection', { kind }); },
    item(id) {
      if (this.save.data.fresh[id]) {
        delete this.save.data.fresh[id];
        this.save.write();
        this.refresh();
      }
      this.open('item', { id });
    },
    wear(id) {
      this.save.wear(id);
      this.applySettings();
      this.audio.sound('buy');
      this.refresh();
      this.toast(ITEM[id].name, 'In use now.');
    },
    buy(id) {
      const got = this.save.buy(id);
      if (!got) return this.audio.sound('deny');
      this.award(got, 'New piece', { always: true });
    },
    share() {
      const { session, result } = this;
      this.card = shareCard({ result, title: session.title, world: session.world, data: this.save.data });
      this.open('share', { image: this.card, code: duelCode(result, this.save.data.name), canShare: !!(navigator.share || window.BrickApp) });
    },
    async save() {
      const byHand = () => this.toast('Saving is blocked here', 'Press and hold the picture, or right-click it, to save it.', 'bad');
      if (window.BrickApp) return window.BrickApp.save(this.card.split(',')[1]) ? this.toast('Picture saved', 'Look in your gallery, under BrickMania.') : byHand();
      if (!window.claude?.use) {
        const a = document.createElement('a');
        a.href = this.card;
        a.download = 'brickmania.png';
        a.click();
        return this.toast('Picture saved', 'Look in your downloads.');
      }
      // Inside a Claude artifact, plain download links do nothing.
      if (!this.saver) return byHand();
      try {
        await this.saver.save({ filename: 'brickmania.png', data: pictureBlob(this.card) });
        this.toast('Picture saved', 'Look in your downloads.');
      } catch (e) {
        if (e?.code !== 'declined') byHand();
      }
    },
    async send() {
      const code = $('s-code')?.value;
      const data = { title: 'BrickMania', text: `I scored ${fmt(this.result.score)} in BrickMania.${code ? ` Beat it with this duel code: ${code}` : ''}` };
      if (window.BrickApp) return window.BrickApp.share(data.text, this.card.split(',')[1]);
      try {
        const file = new File([pictureBlob(this.card)], 'brickmania.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) data.files = [file];
      } catch { /* share the text alone */ }
      navigator.share(data).catch(() => {}); // the player closed the share sheet
    },
    async copy(id) {
      const el = $(id);
      el.select();
      try {
        if (window.BrickApp) window.BrickApp.copy(el.value);
        else await navigator.clipboard.writeText(el.value);
        this.toast('Copied', 'Paste it wherever you like.');
      } catch {
        this.toast('Copying is blocked here', 'The code is selected: copy it by hand.', 'bad');
      }
    },
  };

  claim(what) {
    const today = dayKey();
    const [kind, id] = what.split(':');
    const { save } = this;
    save.roll(today);
    const { event } = eventOn(today);
    if (kind === 'quest') this.award(save.claimQuest(id), id === 'all' ? 'All four tasks done' : 'Task claimed', { kind: 'chest' });
    if (kind === 'day') {
      const day = save.calendar(today).at;
      this.award(save.claimDay(today), 'From the shelf', { always: true, kind: 'pot', day });
    }
    if (kind === 'mission') this.award(save.claimMission(event.id, id, today), 'Mission claimed');
    if (kind === 'track') this.award(save.claimTrack(event.id, +id, today), event.name, { kind: 'chest' });
    if (kind === 'tier') this.award(save.claimTier(weekIndex(today), id), 'Competition reward', { kind: 'chest' });
  }

  submit(form) {
    const value = Object.values(Object.fromEntries(new FormData(form)))[0] ?? '';
    if (form.dataset.form === 'name') {
      this.save.data.name = cleanName(value);
      this.save.write();
      this.refresh();
    }
    if (form.dataset.form === 'duel') {
      const duel = readDuel(value);
      $('code-note').textContent = duel ? '' : value.trim() ? 'That code does not work. Check for missing characters.' : 'Enter a code first.';
      if (duel) this.open('duel', { duel, title: buildSession(duel).title });
      else this.audio.sound('deny');
    }
    if (form.dataset.form === 'restore') {
      if (!this.save.importCode(value)) {
        $('b-note').textContent = 'That code could not be read. Nothing was changed.';
        return this.audio.sound('deny');
      }
      this.save.sync();
      this.applySettings();
      this.go('profile');
      this.toast('Progress restored', 'Everything from the code is here.');
    }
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
    const pad = getComputedStyle($('stage'));
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(pad[`padding${k}`]));
    const side = Math.max(left, right);
    const wideH = vh - 32;
    const wide = (vw - wideH * (W / H)) / 2 - side >= 170;
    let fh = wide ? wideH : Math.min(vh - 84 - 104 - top - bottom, (vw - 20) * (H / W));
    const fw = Math.floor(fh * (W / H));
    fh = Math.floor(fh);
    const fx = Math.floor((vw - fw) / 2);
    const fy = wide ? 16 : 84 + top;
    this.layout = { fx, fy, fw, fh };
    document.body.classList.toggle('wide', wide);
    document.body.classList.toggle('tall', !wide);
    for (const [k, v] of Object.entries(this.layout)) document.body.style.setProperty(`--${k}`, `${v}px`);

    document.body.style.setProperty('--inset-x', `${side}px`);

    this.living.resize(vw, vh, dpr);
    if (this.session) this.renderer.resize(fw, fh, dpr);
    this.scenery();
    this.paintField();
  }

  // ---- Loop ----
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    const dt = this.last ? Math.min(0.05, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    // The tower stands behind every page that has no place of its own. It runs
    // at full rate on Home and at half elsewhere, where a page covers it.
    const { title } = this;
    if (this.state === 'menu' && document.body.dataset.place === 'town') {
      title.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1));
      const front = this.screen === 'home' && !$('dialog').open;
      if (front) title.judge(dt);
      this.owed += dt;
      if (++this.count % (front ? title.every : 2 * title.every) === 0) {
        title.update(Math.min(0.1, this.owed));
        title.draw();
        this.owed = 0;
      }
    } else this.living.frame(dt);
    this.preview?.frame(dt);
    for (const c of this.cards) c.s.t += dt * (c.calm ? 0.35 : 1);
    // One small backdrop is redrawn each frame, in turn, and only if on show.
    const card = this.cards.length ? this.cards[++this.turn % this.cards.length] : null;
    if (card) {
      const r = card.canvas.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) card.draw();
    }
    // House bots play their weekly runs in the gaps while a menu is open.
    if (this.state === 'menu' && now > 1500 && this.rivals.tick(weekIndex(this.save.today), 5) && this.screen === 'ranks' && !$('dialog').open) this.refresh();
    const { sim, renderer } = this;
    if (!sim) return;
    if (this.state === 'play' || this.state === 'result') {
      const over = sim.state !== 'play';
      if (over) this.endClock += dt;
      // The last hit plays out in slow motion.
      this.ease = Math.min(1, this.ease + dt * 0.9);
      if (renderer.stop > 0) renderer.stop -= dt; // a heavy hit holds the picture for a moment
      else this.acc += dt * (over && this.endClock < 0.7 ? 0.35 : renderer.slow > 0 ? 0.4 : this.ease);
      if (renderer.slow > 0) renderer.slow -= dt;
      this.late += dt;
      while (this.acc >= STEP) {
        sim.update(STEP);
        this.acc -= STEP;
        this.late -= STEP;
      }
      // Slow motion and held pictures are for the ball, not for the hand.
      if (this.late > 0) {
        if (sim.state === 'play') sim.steer(this.late);
        this.late = 0;
      }
      this.drain(sim);
      renderer.update(dt);
      this.hud.update(sim, dt);
      const { fx: x, fy: y, fw: w, fh: h } = this.layout;
      this.living.watch(sim, { x, y, w, h });
      if (sim.cfg.timeIsWin) this.audio.rate = sim.timeLeft < 20 ? 1.12 : 1; // the music hurries with the clock
      this.audio.intensity = sim.mania > 0 ? 1 : Math.min(0.85, (sim.boss ? 0.6 : 0.3) + sim.combo / 40);
      if (sim.timeLeft !== null && sim.started && sim.timeLeft <= 10 && Math.ceil(sim.timeLeft) !== this.lowTime) {
        this.lowTime = Math.ceil(sim.timeLeft);
        if (this.lowTime > 0) this.audio.sound('time');
      }
      if (this.state === 'play' && over && this.endClock > 1.7) this.finish();
      else if (this.state === 'play' && sim.draft && sim.endT > 1.1) this.draft();
    }
    renderer.draw(sim, this.state === 'play' ? this.acc : 0);
  }

  drain(sim) {
    const { fx: x, fy: y, fw: w, fh: h } = this.layout;
    for (const e of sim.events) {
      this.renderer.handle(e, sim);
      this.living.react(e, { x, y, w, h });
      this.audio.sound(e.t === 'power' && POWERUPS[e.kind].bad ? 'bad' : e.t === 'hoop' ? 'hoop' : e.t, e);
      if (e.t === 'solved') this.toast('You found it', MYSTERIES.find(m => m.id === e.id).says);
      if ((e.t === 'combo' && e.mult === 8) || (e.t === 'chain' && e.n >= 20)) this.audio.sound('legendary');
      else if ((e.t === 'combo' && e.mult === 6) || (e.t === 'chain' && e.n >= 12)) this.audio.sound('epic');
      if (e.t === 'won' || e.t === 'lost') {
        this.input.cancel();
        $('stage').dataset.end = e.t;
      }
      if (e.t === 'board' && !sim.draft && this.session.spec.id === 'gauntlet') { // the next boss brings its own light
        this.scenery();
        this.paintField();
        this.audio.sound('bossIn');
      }
    }
    sim.events.length = 0;
  }
}

window.brickmania = new App(); // exposed for the end-to-end tests
