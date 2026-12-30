// Boss encounters. Each definition lists its phases; a phase runs a set of
// attacks on independent timers. Phase changes happen at even fractions of hp.
import { W, CELL_W } from '../core/config.js';
import { clamp, circleBox, circleCircle, bounce } from '../core/physics.js';

const TAU = Math.PI * 2;

export const BOSSES = {
  mason: {
    name: 'The Mason', hp: 16, shape: 'box', w: 190, h: 92, y: 170, world: 0, pts: 3000,
    phases: [
      { sway: [190, 7], attacks: { lay: 7, rubble: 3.4 } },
      { sway: [220, 5.4], attacks: { lay: 6, rubble: 2.3 } },
    ],
  },
  rime: {
    name: 'Rimefang', hp: 20, shape: 'box', w: 150, h: 104, y: 200, world: 1, pts: 4000,
    phases: [
      { sway: [150, 8], orbit: ['ice', 6, 142, 0.7], attacks: { shards: 3.4 } },
      { sway: [180, 6.4], orbit: ['ice', 8, 146, -0.9], attacks: { shards: 2.8, blizzard: 8 } },
      { sway: [200, 5], attacks: { shards: 2, blizzard: 6 } },
    ],
  },
  lodestar: {
    name: 'Lodestar', hp: 18, shape: 'circle', r: 62, y: 230, world: 2, pts: 5000,
    phases: [
      { sway: [120, 9], orbit: ['steel', 2, 128, 1.1], attacks: { flip: 5, bolt: 3.6 } },
      { sway: [170, 7], orbit: ['iron', 4, 132, -1.3], attacks: { flip: 4, bolt: 3 } },
      { sway: [200, 5.6], orbit: ['powder', 6, 128, 1.6], attacks: { flip: 3.4, bolt: 2.7 } },
    ],
  },
  watch: {
    name: 'The Nightwatch', hp: 15, shape: 'circle', r: 66, y: 220, world: 3, pts: 6000, eye: true, dark: true,
    phases: [
      { sway: [140, 8], attacks: { beam: 4.6 } },
      { sway: [120, 6], attacks: { beam: 4, blink: 7 } },
      { sway: [170, 5], attacks: { beam: 3.4, blink: 6, rubble: 5 } },
    ],
  },
  kiln: {
    name: 'The Kilnmaster', hp: 28, shape: 'box', w: 210, h: 120, y: 190, world: 4, pts: 10000,
    phases: [
      { sway: [160, 8], attacks: { lay: 7, rubble: 3 } },
      { sway: [180, 7], orbit: ['iron', 6, 164, 0.8], attacks: { beam: 4.4, shards: 4 } },
      { sway: [150, 6], orbit: ['powder', 6, 164, -1.1], attacks: { flip: 4, bolt: 3.6 } },
      { sway: [220, 4.4], attacks: { beam: 4, rubble: 3.2 } },
    ],
  },
  // The four below belong to the Chaos Run.
  fortress: { // stands still behind its walls and keeps mending them
    name: 'The Fortress', hp: 8, shape: 'box', w: 190, h: 72, y: 210, still: true, world: 0, pts: 4000,
    phases: [
      { sway: [0, 9], attacks: { mend: 5.4, rubble: 10 } },
      { sway: [0, 9], attacks: { mend: 4.2, rubble: 7.5 } },
    ],
  },
  core: { // closed until its conduits are broken, then open for a few seconds
    name: 'The Core', hp: 10, shape: 'circle', r: 56, y: 220, world: 2, pts: 5000,
    phases: [
      { sway: [60, 9], orbit: ['energy', 3, 116, 0.9], guard: 11, attacks: { surge: 9 } },
      { sway: [90, 9], orbit: ['energy', 3, 122, -1.1], guard: 11, attacks: { surge: 8 } },
      { sway: [120, 8], orbit: ['energy', 4, 124, 1.2], guard: 10, attacks: { surge: 7, bolt: 7 } },
    ],
  },
  fracture: { // breaks the room apart and puts it back differently
    name: 'The Fracture', hp: 15, shape: 'circle', r: 58, y: 210, world: 3, pts: 6000,
    phases: [
      { sway: [0, 9], spots: true, attacks: { shift: 7, lay: 6 } },
      { sway: [0, 9], spots: true, orbit: ['stone', 4, 124, 1.2], attacks: { shift: 6, shards: 4.5 } },
      { sway: [0, 9], spots: true, attacks: { shift: 4.6, lay: 6, bolt: 4.4 } },
    ],
  },
  overlord: { // a turn of everything before it
    name: 'The Overlord', hp: 26, shape: 'box', w: 210, h: 116, y: 195, world: 4, pts: 12000,
    phases: [
      { sway: [120, 8], orbit: ['iron', 6, 166, 0.8], attacks: { rubble: 3.6 } },
      { sway: [80, 8], orbit: ['energy', 4, 160, -1.1], guard: 11, attacks: { surge: 7, bolt: 6 } },
      { sway: [0, 9], spots: true, attacks: { shift: 6, shards: 4 } },
      { sway: [200, 5], orbit: ['heart', 2, 164, 1], attacks: { beam: 4.4, lay: 6 } },
    ],
  },
  potter: {
    name: 'The First Potter', hp: 30, shape: 'circle', r: 70, y: 220, world: 0, pts: 15000, secret: true,
    phases: [
      { sway: [120, 8], orbit: ['stone', 6, 140, 0.9], attacks: { lay: 7, bolt: 4 } },
      { sway: [180, 6], orbit: ['heart', 2, 140, -1], attacks: { shards: 3.6, flip: 5 } },
      { sway: [200, 5], orbit: ['powder', 8, 146, 1.4], attacks: { rubble: 3.4, beam: 5 } },
    ],
  },
};
export const BOSS_ORDER = ['mason', 'rime', 'lodestar', 'watch', 'kiln'];

export function createBoss(id, sim) {
  return new Boss(id, BOSSES[id], sim);
}

class Boss {
  constructor(id, def, sim) {
    Object.assign(this, { id, def, sim, hp: def.hp, maxHp: def.hp, x: W / 2, y: def.y, r: def.r ?? 0, w: def.w ?? 0, h: def.h ?? 0 });
    this.reach = def.r ?? def.h / 2;
    this.phase = -1;
    this.t = 0;
    this.swayT = 0;
    this.hitT = 9;
    this.field = 0;
    this.gust = 0;
    this.gustT = 0;
    this.blinkT = 0;
    this.hits = 0;
    this.dyingT = 0;
    this.gone = false;
    this.spot = W / 2;
    this.shiftT = 0;
    this.guardT = 0; // time left before a broken guard returns
    this.open = true;
    this.look = 0;
    this.enter(0);
  }

  enter(n) {
    this.phase = n;
    const p = this.def.phases[n];
    this.timers = Object.fromEntries(Object.entries(p.attacks).map(([k, t], i) => [k, t * (0.5 + i * 0.25)]));
    this.field = 0;
    this.gust = 0;
    this.swayT = 0;
    this.fromX = this.x;
    for (const b of this.sim.bricks) if (b.orbit && b.alive) this.sim.breakBrick(b, 'phase');
    this.open = !p.guard;
    this.guardT = p.guard ?? 0;
    this.ring(p);
    if (n > 0) this.sim.emit('bossPhase', { x: this.x, y: this.y, n });
  }

  ring(p) {
    if (p.orbit) {
      const [type, count, R, speed] = p.orbit;
      for (let i = 0; i < count; i++) {
        this.sim.addBrick(type, this.x, this.y, { minion: true, orbit: { boss: true, cx: this.x, cy: this.y, R, a: (i / count) * TAU, speed } });
      }
    }
  }

  update(dt, active) {
    this.t += dt;
    this.hitT += dt;
    if (this.hp <= 0) {
      this.dyingT += dt;
      if (this.dyingT > 1.6) this.gone = true;
      return;
    }
    if (!active) return;
    const p = this.def.phases[this.phase];
    this.swayT += dt;
    this.look = clamp((this.sim.paddle.x - this.x) / 300, -1, 1);
    const goal = p.spots ? this.spot : W / 2 + Math.sin((this.swayT / p.sway[1]) * TAU) * p.sway[0];
    this.x += (goal - this.x) * Math.min(1, dt * 3);
    this.y = this.def.y + (this.def.still ? 0 : Math.sin(this.t * 1.3) * 8);
    if (p.guard) this.updateGuard(dt, p);
    if (this.shiftT > 0 && (this.shiftT -= dt) <= 0) this.rearrange();
    if (this.def.eye) this.open = this.blinkT <= 0 && this.t % 5.6 < 4.3;
    this.blinkT = Math.max(0, this.blinkT - dt);
    if (this.gustT > 0 && (this.gustT -= dt) <= 0) this.gust = 0;
    for (const k of Object.keys(p.attacks)) {
      this.timers[k] -= dt;
      if (this.timers[k] <= 0) {
        this.timers[k] = p.attacks[k] * this.sim.rng.range(0.85, 1.15);
        this[k]();
      }
    }
  }

  // The guard drops when the last conduit breaks, and comes back after a while.
  updateGuard(dt, p) {
    const up = this.sim.bricks.some(b => b.alive && b.orbit);
    if (up === this.open) {
      this.open = !up;
      if (this.open) {
        this.guardT = p.guard;
        this.sim.emit('guardDown', { x: this.x, y: this.y });
      }
    }
    if (this.open && (this.guardT -= dt) <= 0) {
      this.ring(p);
      this.open = false;
      this.sim.emit('guardUp', { x: this.x, y: this.y });
    }
  }

  // ---- Attacks ----
  mend() {
    const { sim } = this;
    const gone = sim.bricks.filter(b => !b.alive && !b.orbit && !b.minion && b.r >= 0
      && !sim.balls.some(o => circleBox(o.x, o.y, o.r + 6, b.x, b.y0, b.w / 2, b.h / 2)));
    if (!gone.length) return;
    const b = sim.rng.pick(gone);
    Object.assign(b, { alive: true, hp: b.max, again: true, bornT: 0, hitT: 9, ghost: false, falling: null, y: b.y0, anchor: 'top' });
    sim.remaining++;
    sim.emit('regrow', { x: b.x, y: b.y, fx: this.x, fy: this.y });
  }

  // Every rotor spins up for a while and throws sparks.
  surge() {
    const { sim } = this;
    for (const e of sim.ents) if (e.k === 'rotor') e.boost = 2.6;
    for (const e of sim.ents.filter(o => o.k === 'rotor')) sim.shoot(e.x, e.y + 20, 0, 170, 'bolt');
    if (!sim.ents.some(e => e.k === 'rotor')) sim.shoot(this.x, this.y + this.reach, 0, 190, 'bolt');
    sim.emit('surge', { x: this.x, y: this.y });
  }

  shift() {
    this.shiftT = 0.9; // long enough to see it coming
    this.sim.emit('beamWarn', {});
  }

  rearrange() {
    const { sim } = this;
    this.spot = sim.rng.pick([170, 360, 550].filter(x => Math.abs(x - this.spot) > 60));
    const [x, y, x2, y2] = sim.rng.pick([[90, 620, 630, 330], [630, 620, 90, 330], [360, 640, 60, 200], [360, 640, 660, 200]]);
    sim.ents = [...sim.ents.filter(e => e.k !== 'portal'), { k: 'portal', x, y, x2, y2, x0: x, y0: y, r: 26, a: 0, t: 0, hitT: 9 }];
    sim.emit('shift', { x: this.x, y: this.y });
  }

  lay() {
    const { sim } = this;
    if (sim.bricks.filter(b => b.alive && b.minion && !b.orbit).length > 9) return;
    const row = sim.rng.int(2);
    const y = 356 + row * 30;
    const start = clamp(Math.round((this.x - 24) / CELL_W) - 2, 0, 7);
    for (let i = 0; i < 5; i++) {
      const x = 24 + (start + i + 0.5) * CELL_W;
      const busy = sim.bricks.some(b => b.alive && Math.abs(b.x - x) < CELL_W - 2 && Math.abs(b.y - y) < 26)
        || sim.balls.some(b => circleBox(b.x, b.y, b.r + 4, x, y, CELL_W / 2, 14));
      if (!busy) sim.addBrick(i === 2 ? 'powder' : 'clay', x, y, { minion: true, need: false, color: (this.phase * 2 + row) % 6 });
    }
    sim.emit('lay', { x: this.x, y });
  }

  rubble() {
    const { sim } = this;
    for (let i = 0; i < 2 + Math.min(1, this.phase); i++) {
      sim.shoot(clamp(this.x + sim.rng.range(-200, 200), 24, W - 24), this.y + this.reach, sim.rng.range(-40, 40), sim.rng.range(20, 100));
    }
    sim.emit('shoot', { x: this.x, y: this.y });
  }

  shards() {
    const { sim } = this;
    const a = Math.atan2(sim.paddle.x - this.x, 640);
    for (const d of [-0.28, 0, 0.28]) sim.shoot(this.x, this.y + this.reach, Math.sin(a + d) * 300, Math.cos(a + d) * 300, 'ice');
    sim.emit('shoot', { x: this.x, y: this.y });
  }

  bolt() {
    for (const s of [-1, 1]) this.sim.shoot(this.x + s * 40, this.y + this.reach, s * 90, 190, 'bolt');
    this.sim.emit('shoot', { x: this.x, y: this.y });
  }

  blizzard() {
    this.gust = this.sim.rng.chance(0.5) ? 340 : -340;
    this.gustT = 2.6;
    this.sim.emit('gust', { dir: Math.sign(this.gust) });
  }

  flip() {
    this.field = this.field > 0 ? -1100 : 1000;
    this.sim.emit('flip', { x: this.x, y: this.y, pull: this.field > 0 });
  }

  blink() {
    this.blinkT = 0.5;
    this.swayT += this.def.phases[this.phase].sway[1] * this.sim.rng.range(0.3, 0.7);
    this.x = W / 2 + Math.sin((this.swayT / this.def.phases[this.phase].sway[1]) * TAU) * this.def.phases[this.phase].sway[0];
    this.sim.emit('portal', { x: this.x, y: this.y, x2: this.x, y2: this.y });
  }

  beam() {
    this.sim.beams.push({ x: clamp(this.sim.paddle.x, 40, W - 40), w: 74, t: 0, warn: 1.05, hold: 0.4, fired: false });
    this.sim.emit('beamWarn', {});
  }

  // ---- Damage ----
  contains(x, y) {
    if (this.hp <= 0) return false;
    return this.r ? Math.hypot(x - this.x, y - this.y) < this.r : Math.abs(x - this.x) < this.w / 2 && Math.abs(y - this.y) < this.h / 2;
  }

  hitBall(b) {
    if (this.hp <= 0) return;
    const hit = this.r ? circleCircle(b.x, b.y, b.r, this.x, this.y, this.r) : circleBox(b.x, b.y, b.r, this.x, this.y, this.w / 2, this.h / 2);
    if (!hit || !bounce(b, hit)) return;
    this.sim.steepen(b);
    b.idle = 0;
    if (b.bossT > 0) return;
    b.bossT = 0.12;
    if (this.sim.fx.blast) this.sim.explode(b.x, b.y, 62, 1);
    this.hurt((this.sim.mania > 0 || this.sim.fx.giant ? 2 : 1) + b.charge, b.x, b.y);
    if (this.open) b.charge = 0;
  }

  hurt(n, x, y) {
    if (this.hp <= 0) return;
    const { sim } = this;
    if (!this.open) {
      sim.emit('clink', { x, y });
      return;
    }
    this.hp -= n;
    this.hitT = 0;
    sim.sinceBreak = 0;
    sim.comboT = sim.comboTime;
    sim.combo++;
    sim.stats.maxCombo = Math.max(sim.stats.maxCombo, sim.combo);
    sim.addHeat(4 * n);
    sim.addScore(150 * n, x, y);
    sim.emit('bossHit', { x, y });
    this.hits += n;
    if (this.hits >= 4) {
      this.hits = 0;
      sim.dropPower(this.x, this.y + this.reach, true);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.field = this.gust = 0;
      sim.shots.length = 0;
      sim.beams.length = 0;
      for (const b of sim.bricks) if (b.alive) sim.breakBrick(b, 'phase');
      sim.addScore(this.def.pts, this.x, this.y);
      for (let i = 0; i < 12; i++) sim.dropShard(this.x, this.y);
      sim.emit('bossDown', { x: this.x, y: this.y });
      return;
    }
    const count = this.def.phases.length;
    const phase = Math.min(count - 1, Math.floor((1 - this.hp / this.maxHp) * count));
    if (phase > this.phase) this.enter(phase);
  }
}
