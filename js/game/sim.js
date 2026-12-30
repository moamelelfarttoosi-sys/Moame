// The whole game simulation. No DOM, canvas, audio or clock access: it is driven
// by update(dt) and three inputs (setTarget, setKeys, action), and reports what
// happened through `events`, which the presentation layer drains each frame.
import {
  W, H, COLS, CELL_W, CELL_H, GRID_X, GRID_Y, PADDLE_Y, PADDLE_W, PADDLE_H, BALL_R,
  BREACH_Y, MAX_BALLS, COMBO_TIME, COMBO_STEP, MAX_MULT, MANIA_TIME, PURE,
  SWING, LATE, WHIFF, PERFECT, EDGE, RUN, MAX_FALL, HAND, KEY_START, KEY_GAIN, KEY_TOP,
} from '../core/config.js';
import { clamp, circleBox, circleCircle, circleRotatedBox, bounce } from '../core/physics.js';
import { makeRng } from '../core/rng.js';
import { BRICKS, parseCode, expandRow } from '../data/bricks.js';
import { POWERUPS, OPPOSITE, rollPowerup } from '../data/powerups.js';
import { makeRow } from '../data/procgen.js';
import { ROOMS, ROOM_TIME } from '../data/rooms.js';
import { PERKS } from '../data/perks.js';
import { createBoss } from './boss.js';
import { makeSurprise, updateSurprises, openTreat, returnLoans, findCorners, checkCorners, checkCannon } from './surprises.js';

const TAU = Math.PI * 2;
// Bricks that hang on their own: they hold nothing up and never fall.
const FREE = new Set(['slider', 'hidden', 'porcelain']);
const BY_HAND = new Set(['ball', 'laser', 'strike']); // anything else is one brick breaking another
let nextId = 1;

export class Sim {
  constructor(cfg) {
    this.cfg = cfg;
    this.mods = { ...cfg.mods };
    this.rng = makeRng(cfg.seed ?? 1);
    this.rowRng = makeRng((cfg.seed ?? 1) + 7919); // endless rows do not depend on how you play
    this.events = [];
    this.state = 'play';
    this.failReason = '';
    this.started = false;
    this.time = 0; // play time, excluding the wait before a launch
    this.clock = 0; // ambient time, always running
    this.endT = 0;

    this.score = 0;
    this.lives = cfg.lives ?? 3;
    this.timeLeft = cfg.time ?? null;
    this.touchesLeft = cfg.touches ?? null;
    this.protectLeft = cfg.protect ?? null;
    this.objective = cfg.objective ?? { type: 'clear' };
    this.combo = 0;
    this.comboT = 0;
    this.heat = 0;
    this.mania = 0;
    this.rally = 0; // ball speed gained from paddle touches
    this.stats = {
      bricks: 0, touches: 0, maxCombo: 0, shards: 0, powerups: 0, manias: 0, livesLost: 0,
      explosions: 0, hoops: 0, secrets: 0, boards: 0, depth: 0,
      pures: 0, crits: 0, specials: 0, ices: 0, arcs: 0, relics: 0, portals: 0, kinds: {},
      swings: 0, strikes: 0, perfects: 0, edges: 0, falls: 0, catches: 0, bestFlight: 0, bestChain: 0, bestRun: 0, rooms: 0, roomClears: 0, mystery: 0, surprises: 0, cats: 0, golds: 0, corners: 0, cannon: 0,
    };

    this.perks = { ...cfg.perks }; // abilities held in a Chaos Run
    this.draft = null; // abilities on offer between stages; play waits for choose()
    this.room = null; // the secret room being played, with the wall it interrupted
    this.hits = 0;
    this.mystery = cfg.mystery ? { id: cfg.mystery, solved: false, n: 0, t: 0 } : null;
    this.guests = []; // passers-by: the cat, balloons, meteors
    this.loans = []; // abilities borrowed for one stage
    this.lift = this.frozen = this.compass = 0;
    this.surprise = cfg.surprises ? makeSurprise(cfg.surprises, makeRng((cfg.seed ?? 1) + 77)) : null;
    const pw = this.paddleWidth();
    this.paddle = { x: W / 2, vx: 0, w: pw, baseW: pw, h: PADDLE_H, cracks: 0, healT: 0, hurtT: 0, chillT: 0, hitT: 9, swingT: 0, whiffT: 0 };
    this.flight = 0; // bricks broken since a ball last left the paddle
    this.chain = { n: 0, t: 0, x: 0, y: 0 }; // bricks broken by other bricks, in one burst
    this.glass = [];
    this.decks = [{ y: PADDLE_Y, dir: -1 }];
    if (this.mods.twin) this.decks.push({ y: H - PADDLE_Y, dir: 1 });
    this.target = W / 2;
    this.keys = 0;
    this.keyV = 0;

    this.balls = [];
    this.pickups = [];
    this.shots = [];
    this.lasers = [];
    this.beams = [];
    this.fx = {};
    this.shield = 0;
    this.laserT = 0;
    this.sinceDrop = 0;
    this.rainT = 3;
    this.snapT = 9;
    this.tide = 1;
    this.tideT = 6;
    this.boardIndex = 0;
    this.loadBoard(cfg.board);
    if (cfg.resume) this.resumeRun(cfg.resume);
    else this.serve();
  }

  perk(id) {
    return this.perks[id] ?? 0;
  }

  paddleWidth() {
    return PADDLE_W * (this.mods.paddle ?? 1) * (1 + 0.18 * this.perk('broad'));
  }

  get swingTime() { return SWING * (1 + 0.4 * this.perk('quick')); }
  get sweetSpot() { return PERFECT * (1 + 0.5 * this.perk('sweet')); }
  get comboTime() { return COMBO_TIME + 1.5 * this.perk('burn'); }
  get maniaTime() { return MANIA_TIME + 2.5 * this.perk('mania'); }

  emit(t, data) {
    if (this.events.length < 600) this.events.push({ t, ...data });
  }

  // ---- Boards -------------------------------------------------------------

  loadBoard(board) {
    this.board = board;
    if (this.cfg.run) this.mods = { ...this.cfg.mods, ...board.mods }; // each stage of a run has its own rules
    this.bricks = [];
    this.scrollY = 0;
    this.queue = [];
    this.sinceBreak = 0;
    this.hoop = null;
    this.hoopT = 14;
    this.boss = null;
    this.rowSerial = 0;
    const top = board.top ?? GRID_Y;
    (board.rows ?? []).forEach((row, r) => {
      [...expandRow(row)].forEach((ch, c) => this.addCode(ch, c, r, top));
    });
    if (this.mods.wheel) this.buildWheel();
    this.ents = (board.ents ?? []).map(e => ({ ...e, x0: e.x, y0: e.y, a: 0, t: 0, hitT: 9 }));
    if (board.boss) this.boss = createBoss(board.boss, this);
    this.descend = this.mods.descend ?? 0;
    this.glass.length = 0;
    this.unsettled = false;
    if (!this.cfg.endless) this.findAnchors();
    if (this.mystery) this.setMystery();
    this.guests.length = 0;
    this.corners = this.cfg.surprises && !this.cfg.endless ? findCorners(this) : null;
    if (this.cfg.endless) this.fillEndless();
    this.total = this.bricks.filter(b => b.need).length;
    this.remaining = this.total;
  }

  addCode(ch, c, r, top = GRID_Y) {
    const p = parseCode(ch);
    if (!p) return null;
    return this.addBrick(p.type, GRID_X + (c + 0.5) * CELL_W, top + (r + 0.5) * CELL_H, { c, r, color: p.color });
  }

  addBrick(type, x, y, extra = {}) {
    const def = BRICKS[type];
    const b = {
      id: nextId++, type, x, y, y0: y - this.scrollY, w: CELL_W, h: CELL_H, hp: def.hp, max: def.hp, pts: def.pts,
      color: 0, c: -1, r: -1, alive: true, ghost: false, need: !def.optional, vx: 0, vy: 0, hitT: 9, bornT: 0, t: 0, ...extra,
    };
    if (type === 'slider') b.vx = 62 * (x < W / 2 ? 1 : -1);
    if (type === 'phase') b.t = (b.r % 2) * 2.1;
    this.bricks.push(b);
    return b;
  }

  buildWheel() {
    const rings = [[52, 4, 1], [112, 10, -0.7], [176, 17, 0.5]];
    const codes = ['P', '12a4E', '1a3E5'];
    rings.forEach(([R, n, speed], i) => {
      for (let k = 0; k < n; k++) {
        const p = parseCode(codes[i][k % codes[i].length]);
        this.addBrick(p.type, 0, 0, { color: p.color, w: 46, h: 24, orbit: { cx: W / 2, cy: 320, R, a: (k / n) * TAU, speed: speed * 0.55 } });
      }
    });
    for (const b of this.bricks) this.moveBrick(b, 0);
  }

  fillEndless() {
    if (!this.bricks.length) {
      for (let r = 6; r >= 0; r--) this.pushEndlessRow(GRID_Y + (r + 0.5) * CELL_H);
      return;
    }
    const y = this.lastRowY0 + this.scrollY;
    if (y > GRID_Y + CELL_H * 1.5) this.pushEndlessRow(y - CELL_H);
  }

  pushEndlessRow(y) {
    const depth = this.rowSerial++;
    [...expandRow(makeRow(this.rowRng, depth))].forEach((ch, c) => {
      const p = parseCode(ch);
      if (p) this.addBrick(p.type, GRID_X + (c + 0.5) * CELL_W, y, { c, r: -depth, color: p.color });
    });
    this.lastRowY0 = y - this.scrollY;
    // Slider rows hold nothing up, so the row below one hangs by itself.
    if (depth % 12 === 10) for (const b of this.bricks) if (b.r === -depth) b.anchor = 'top';
    this.stats.depth = Math.max(0, depth - 6);
    if (depth > 6 && (depth - 6) % 10 === 0) this.emit('milestone', { depth: depth - 6 });
    if (!this.cfg.oneLife && depth > 6 && (depth - 6) % 25 === 0) {
      this.lives++;
      this.emit('life', { x: W / 2, y: 300 });
    }
  }

  // ---- Input --------------------------------------------------------------

  setTarget(x) {
    this.target = this.mods.mirror ? W - x : x;
  }

  setKeys(dir) {
    this.keys = this.mods.mirror ? -dir : dir;
  }

  // One verb: launch a held ball, otherwise spend a full heat gauge.
  action() {
    if (this.state !== 'play') return false;
    const held = this.balls.filter(b => b.stuck);
    if (held.length) {
      for (const b of held) this.release(b);
      this.started = true;
      this.emit('launch', { x: this.paddle.x, y: PADDLE_Y });
      return true;
    }
    const swung = this.swing();
    if (this.heat >= 100 && this.mania <= 0) {
      this.mania = this.maniaTime;
      this.stats.manias++;
      this.emit('mania', { x: this.paddle.x, y: PADDLE_Y });
      return true;
    }
    return swung;
  }

  // A press timed to the bounce is a Strike. Early presses stay live for a
  // moment; a press just after the bounce still counts.
  swing() {
    const p = this.paddle;
    if (p.whiffT > 0 || p.swingT > 0) return false;
    this.stats.swings++;
    const late = this.balls.filter(b => !b.stuck && !b.echo && b.landT < LATE && !b.struck);
    if (late.length) {
      for (const b of late) this.strike(b, b.landOff);
      return true;
    }
    p.swingT = this.swingTime;
    this.emit('swing', { x: p.x, y: PADDLE_Y });
    return true;
  }

  strike(b, off) {
    const p = this.paddle;
    const perfect = Math.abs(off) < this.sweetSpot;
    b.charge = perfect ? 2 : 1;
    b.struck = true;
    p.swingT = 0;
    this.stats.strikes++;
    this.comboT = this.comboTime; // a Strike keeps the combo alive across the empty air
    this.addHeat(perfect ? 6 : 3);
    this.emit('struck', { x: b.x, y: b.y, perfect });
    this.home(b);
    this.clue('strike', b);
    if (!perfect) return;
    this.stats.perfects++;
    if (this.mods.twin) return;
    // The echo leaves from the opposite side of the field and lasts one flight.
    for (let i = 0; i <= this.perk('echo') && this.balls.length < MAX_BALLS; i++) {
      const echo = this.addBall({ ...b, id: nextId++, x: clamp(W - b.x, b.r, W - b.r), vx: -b.vx, spin: -b.spin, charge: 1, crit: false, echo: true, landT: 9 });
      if (Math.abs(b.x - W / 2) < 70) this.turn(echo, b.x < W / 2 ? 0.45 : -0.45);
      if (i) this.turn(echo, i % 2 ? 0.4 : -0.4);
      this.steepen(echo);
      this.emit('echo', { x: echo.x, y: echo.y });
    }
  }

  release(b, angle = null) {
    const a = angle ?? clamp((b.offset / (this.paddle.w / 2)) * 1.05, -1.1, 1.1);
    const s = this.speedFor(b);
    b.stuck = false;
    b.vx = Math.sin(a) * s;
    b.vy = Math.cos(a) * s * this.decks[b.deck ?? 0].dir;
  }

  // ---- Balls --------------------------------------------------------------

  addBall(props) {
    const b = {
      id: nextId++, x: W / 2, y: 0, vx: 0, vy: 0, r: BALL_R, small: false, stuck: false, offset: 0, deck: 0,
      heldT: 0, spin: 0, chill: 0, idle: 0, portT: 0, bossT: 0, lastBlast: 0, charge: 0, landT: 9, landOff: 0, ...props,
    };
    this.balls.push(b);
    return b;
  }

  serve(spare = 0) {
    this.rally = 0;
    const n = this.mods.swarm ?? 1 + spare;
    for (let i = 0; i < n; i++) {
      const offset = n === 1 ? this.paddle.w * 0.12 : (i / (n - 1) - 0.5) * this.paddle.w * 0.9;
      const small = !!this.mods.swarm;
      this.addBall({ stuck: true, small, r: small ? 6 : BALL_R, offset });
    }
    this.holdBalls(0);
  }

  holdBalls(dt) {
    for (const b of this.balls) {
      if (!b.stuck) continue;
      const deck = this.decks[b.deck];
      b.x = clamp(this.paddle.x + b.offset, b.r, W - b.r);
      b.y = deck.y + deck.dir * (PADDLE_H / 2 + b.r);
      b.heldT += dt;
      if (this.started && b.caught && b.heldT > 4) this.release(b);
    }
  }

  speedFor(b) {
    const base = (this.board.speed ?? this.cfg.speed ?? 430) * (this.mods.speed ?? 1) * (1 - 0.08 * this.perk('steady')) + (this.cfg.endless ? Math.min(160, this.time * 0.4) : 0);
    let s = Math.min(base * 1.5, base + this.rally);
    if (this.fx.slow) s *= 0.68;
    if (this.fx.rush) s *= 1.28;
    if (this.mania > 0) s *= 1.12;
    if (b.chill > 0) s *= 0.68;
    if (b.charge) s *= 1.22;
    return clamp(s, 220, 860);
  }

  stepBall(b, dt) {
    if (b.stuck) return;
    b.chill = Math.max(0, b.chill - dt);
    b.portT = Math.max(0, b.portT - dt);
    b.bossT = Math.max(0, b.bossT - dt);
    b.idle += dt;
    b.landT += dt;
    if (b.echo && b.vy > 0 && b.y > PADDLE_Y - 60) return this.endEcho(b);
    const wantR = (b.small ? 6 : BALL_R) * (this.fx.giant ? 2 : 1);
    b.r += clamp(wantR - b.r, -40 * dt, 40 * dt);

    const f = this.fieldAt(b.x, b.y);
    b.vx += f.x * dt;
    b.vy += f.y * dt;
    if (this.fx.magnet && b.vy > 0 && b.y > 520 && !this.mods.twin) b.vx += clamp(this.paddle.x - b.x, -120, 120) * 9 * dt;
    if (b.spin) {
      const a = b.spin * dt;
      const c = Math.cos(a);
      const s = Math.sin(a);
      [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
      b.spin *= Math.exp(-1.6 * dt);
      if (Math.abs(b.spin) < 0.02) b.spin = 0;
    }
    if (this.mods.gravity) {
      b.vy += this.mods.gravity * dt;
      const s = Math.hypot(b.vx, b.vy);
      if (s > 1250) this.setSpeed(b, 1250);
    } else {
      this.setSpeed(b, this.speedFor(b));
    }
    // A ball stuck in a loop, away from the paddle and every brick, gets a nudge.
    if (b.idle > 7) {
      b.idle -= 1.5;
      this.turn(b, this.rng.range(-0.6, 0.6));
    }

    const n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 3));
    const h = dt / n;
    for (let i = 0; i < n && !b.dead && !b.stuck; i++) {
      b.x += b.vx * h;
      b.y += b.vy * h;
      this.hitWalls(b);
      this.hitDecks(b);
      this.hitBricks(b);
      this.hitEnts(b);
      if (this.boss) this.boss.hitBall(b);
    }
  }

  endEcho(b) {
    b.dead = true;
    this.emit('echoEnd', { x: b.x, y: b.y });
  }

  setSpeed(b, s) {
    const v = Math.hypot(b.vx, b.vy);
    if (v < 1e-6) {
      b.vx = 0;
      b.vy = -s;
    } else {
      b.vx *= s / v;
      b.vy *= s / v;
    }
  }

  turn(b, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c];
  }

  // Stop near-horizontal paths, which would take forever to come back.
  steepen(b) {
    if (this.mods.gravity) return;
    const s = Math.hypot(b.vx, b.vy);
    const min = s * 0.22;
    if (Math.abs(b.vy) < min) {
      b.vy = (b.vy < 0 ? -1 : 1) * min;
      b.vx = Math.sign(b.vx || 1) * Math.sqrt(Math.max(0, s * s - min * min));
    }
  }

  fieldAt(x, y) {
    let fx = 0;
    let fy = 0;
    const pull = (px, py, R, power) => {
      const dx = px - x;
      const dy = py - y;
      const d = Math.hypot(dx, dy);
      if (d > R || d < 1) return;
      const k = (power * (1 - d / R)) / d;
      fx += dx * k;
      fy += dy * k;
    };
    for (const br of this.bricks) {
      if (!br.alive) continue;
      if (br.type === 'magnet') pull(br.x, br.y, 170, 900);
      else if (br.type === 'repel') pull(br.x, br.y, 170, -900);
    }
    for (const e of this.ents) {
      if (e.k === 'well') pull(e.x, e.y, e.R, e.power);
      else if (e.k === 'wind' && y > e.y0 && y < e.y1) fx += e.ax;
    }
    if (this.mods.tide) fx += this.tide * this.mods.tide;
    if (this.boss) {
      const p = this.boss.field;
      if (p) pull(this.boss.x, this.boss.y, 420, p);
      if (this.boss.gust) fx += this.boss.gust;
    }
    return { x: fx, y: fy };
  }

  hitWalls(b) {
    if (this.mods.wrap) {
      if (b.x < 0) b.x += W;
      else if (b.x > W) b.x -= W;
    } else if (b.x < b.r) {
      b.x = b.r;
      if (b.vx < 0) {
        b.vx = -b.vx;
        this.wallBounce(b);
      }
    } else if (b.x > W - b.r) {
      b.x = W - b.r;
      if (b.vx > 0) {
        b.vx = -b.vx;
        this.wallBounce(b);
      }
    }
    if (this.mods.twin) {
      if (b.y < -b.r * 2) this.loseBall(b);
    } else if (b.y < b.r) {
      b.y = b.r;
      if (b.vy < 0) {
        b.vy = -b.vy;
        this.wallBounce(b);
      }
    }
    if (this.shield && b.vy > 0 && b.y > H - 22 - b.r) {
      this.shield--;
      b.y = H - 22 - b.r;
      b.vy = -Math.abs(b.vy);
      if (this.mods.gravity) b.vy = -1000;
      b.idle = 0;
      this.emit('shield', { x: b.x, y: H - 22 });
    } else if (b.y > H + b.r * 2) this.loseBall(b);
  }

  wallBounce(b) {
    if (!b.echo) this.clue('wall', b);
    b.spin *= -0.4;
    this.steepen(b);
    this.emit('wall', { x: b.x, y: b.y });
  }

  hitDecks(b) {
    if (b.echo) return;
    const p = this.paddle;
    this.decks.forEach((deck, i) => {
      const toward = b.vy * deck.dir < 0;
      if (!toward) return;
      const hit = circleBox(b.x, b.y, b.r, p.x, deck.y, p.w / 2, PADDLE_H / 2);
      if (!hit || (b.y - deck.y) * deck.dir < -PADDLE_H / 2) return;
      const off = clamp((b.x - p.x) / (p.w / 2), -1, 1);
      b.y = deck.y + deck.dir * (PADDLE_H / 2 + b.r);
      this.stats.touches++;
      b.idle = 0;
      p.hitT = 0;
      // The very middle of the paddle charges the ball: its next hit is critical.
      b.crit = Math.abs(off) < PURE;
      if (b.crit) {
        this.stats.pures++;
        this.emit('pure', { x: b.x, y: deck.y });
      }
      this.rally += 5;
      this.endFlight(b.x, deck.y);
      if (Math.abs(off) > EDGE) {
        this.stats.edges++;
        this.addHeat(4);
        this.addScore(100, b.x, deck.y);
        this.emit('edge', { x: b.x, y: deck.y });
        this.clue('edge');
      }
      if (this.fx.grip) {
        Object.assign(b, { stuck: true, caught: true, heldT: 0, offset: b.x - p.x, deck: i, spin: 0 });
        this.emit('grip', { x: b.x, y: deck.y });
      } else {
        let a = off * 1.06;
        a = this.assist(b, a, deck);
        const s = this.mods.gravity ? 1130 : this.speedFor(b);
        b.vx = Math.sin(a) * s;
        b.vy = Math.cos(a) * s * deck.dir;
        b.spin = clamp(p.vx / 1400, -1, 1) * 0.85 * -deck.dir;
        this.emit('paddle', { x: b.x, y: deck.y, spin: b.spin });
        this.clue('land', b);
        b.charge = Math.abs(off) > EDGE && this.perk('edge') ? 1 : 0;
        b.landT = 0;
        b.landOff = off;
        b.struck = false;
        if (p.swingT > 0) this.strike(b, off);
      }
      if (this.touchesLeft !== null) {
        this.touchesLeft--;
        if (this.touchesLeft < 0) this.lose('You ran out of touches.');
      }
    });
  }

  // With a handful of bricks left, a Strike seeks one out, so finishing is a skill.
  home(b) {
    if (this.objective.type !== 'clear' || this.boss || this.remaining > 6 || this.mods.gravity) return;
    const dir = Math.sign(b.vy);
    const near = this.bricks.filter(o => o.alive && o.need && !o.falling && !o.ghost && (o.y - b.y) * dir > 60)
      .map(o => ({ o, d: Math.abs(Math.atan2(o.x - b.x, Math.abs(o.y - b.y)) - Math.atan2(b.vx, Math.abs(b.vy))) })).sort((p, q) => p.d - q.d)[0];
    if (!near || near.d > 0.6) return;
    const s = Math.hypot(b.vx, b.vy);
    const a = clamp(Math.atan2(near.o.x - b.x, Math.abs(near.o.y - b.y)), -1.2, 1.2);
    b.vx = Math.sin(a) * s;
    b.vy = Math.cos(a) * s * dir;
    b.spin = 0;
  }

  // When only a few bricks remain and the player keeps missing, lean the shot.
  assist(b, a, deck) {
    if (this.objective.type !== 'clear' || this.remaining > 4 || this.sinceBreak < 4 || this.boss) return a;
    let best = null;
    for (const br of this.bricks) {
      if (!br.alive || !br.need) continue;
      const d = Math.abs(br.x - b.x);
      if (!best || d < best.d) best = { d, br };
    }
    if (!best) return a;
    const to = Math.atan2(best.br.x - b.x, Math.abs(best.br.y - deck.y));
    return a + (clamp(to, -1.1, 1.1) - a) * 0.8;
  }

  hitBricks(b) {
    const pierce = this.mania > 0;
    let best = null;
    let bestBrick = null;
    for (const br of this.bricks) {
      if (!br.alive || br.ghost) continue;
      if (Math.abs(b.y - br.y) > br.h / 2 + b.r) continue;
      const hit = circleBox(b.x, b.y, b.r, br.x, br.y, br.w / 2, br.h / 2);
      if (!hit) continue;
      if (pierce) {
        b.idle = 0;
        this.damage(br, 99, 'ball', b);
      } else if (!best || hit.d2 < best.d2 || (hit.d2 === best.d2 && hit.depth < best.depth)) {
        best = hit;
        bestBrick = br;
      }
    }
    if (!best || !bestBrick.alive) return;
    if (!bounce(b, best, bestBrick.vx, bestBrick.vy)) return;
    this.steepen(b);
    b.spin *= 0.5;
    if (this.fx.blast) this.explode(b.x, b.y, 62, 1);
    const ember = this.perk('ember');
    if (ember && ++this.hits % (ember > 1 ? 4 : 7) === 0) this.explode(b.x, b.y, 66, 1);
    let n = this.fx.giant ? 2 : 1;
    if (b.charge && bestBrick.type !== 'steel') {
      n += b.charge;
      if (this.perk('midas')) this.gild(bestBrick);
      if (this.perk('splinter')) this.splinter(bestBrick, b, 3);
      if (bestBrick.type === 'clay') this.glazeRun(bestBrick, RUN[b.charge] + 4 * this.perk('glaze'));
      b.charge = 0;
    }
    if (b.crit && bestBrick.type !== 'steel') {
      b.crit = false;
      n++;
      this.stats.crits++;
      this.addHeat(3);
      this.addScore(75, bestBrick.x, bestBrick.y);
      this.emit('crit', { x: bestBrick.x, y: bestBrick.y });
    }
    if (bestBrick.alive) this.damage(bestBrick, n, 'ball', b);
    if (bestBrick.type !== 'steel') b.idle = 0;
  }

  // Do two bricks share an edge?
  touching(a, b) {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return (dy < 6 && dx < (a.w + b.w) / 2 + 4) || (dx < a.w * 0.6 && dy < (a.h + b.h) / 2 + 4);
  }

  // The hit spreads through touching clay of the same glaze, nearest first.
  glazeRun(from, reach) {
    const found = [from];
    const seen = new Set(found);
    const steps = new Map([[from, 0]]);
    for (let i = 0; i < found.length && found.length <= reach; i++) {
      for (const o of this.bricks) {
        if (found.length > reach) break;
        if (seen.has(o) || !o.alive || o.falling || o.type !== 'clay' || o.color !== from.color || !this.touching(found[i], o)) continue;
        seen.add(o);
        found.push(o);
        steps.set(o, steps.get(found[i]) + 1);
        this.queue.push({ t: steps.get(o) * 0.045, brick: o, n: 1, src: 'run' });
      }
    }
    this.stats.bestRun = Math.max(this.stats.bestRun, found.length);
    if (found.length > 1) this.emit('run', { x: from.x, y: from.y, n: found.length, color: from.color });
  }

  hitEnts(b) {
    for (const e of this.ents) {
      if (e.k === 'rotor') {
        const hit = circleRotatedBox(b.x, b.y, b.r, e.x, e.y, e.len / 2, 7, e.a);
        if (!hit) continue;
        const spin = e.speed * (e.boost ? 2.4 : 1);
        const ox = -spin * (b.y - e.y);
        const oy = spin * (b.x - e.x);
        if (bounce(b, hit, ox, oy)) {
          e.hitT = 0;
          this.steepen(b);
          this.emit('clink', { x: b.x, y: b.y });
        }
      } else if (e.k === 'bumper') {
        const hit = circleCircle(b.x, b.y, b.r, e.x, e.y, e.r);
        if (hit && bounce(b, hit)) {
          e.hitT = 0;
          this.steepen(b);
          this.addScore(10, e.x, e.y, false);
          this.emit('bumper', { x: e.x, y: e.y });
        }
      } else if (e.k === 'portal' && b.portT <= 0) {
        for (const [x, y, tx, ty] of [[e.x, e.y, e.x2, e.y2], [e.x2, e.y2, e.x, e.y]]) {
          if (Math.hypot(b.x - x, b.y - y) < e.r) {
            b.x = tx;
            b.y = ty;
            b.portT = 0.5;
            this.stats.portals++;
            this.emit('portal', { x, y, x2: tx, y2: ty });
            break;
          }
        }
      }
    }
    const door = this.ents.find(e => e.k === 'door');
    if (door && !b.echo && door.t > 0.4 && Math.hypot(b.x - door.x, b.y - door.y) < door.r + b.r) {
      this.enterRoom(door);
      return;
    }
    const h = this.hoop;
    if (h && Math.hypot(b.x - h.x, b.y - h.y) < h.r) {
      this.hoop = null;
      this.hoopT = this.rng.range(18, 28);
      this.stats.hoops++;
      this.addHeat(15);
      this.addScore(500, h.x, h.y);
      for (let i = 0; i < 5; i++) this.dropShard(h.x, h.y);
      this.emit('hoopGet', { x: h.x, y: h.y });
    }
  }

  loseBall(b) {
    b.dead = true;
    this.emit('ballLost', { x: b.x, y: Math.min(b.y, H) });
  }

  // ---- Damage and scoring -------------------------------------------------

  damage(br, n, src, ball) {
    if (!br.alive) return;
    if (br.type === 'steel' && !(src === 'ball' && this.mania > 0)) {
      br.hitT = 0;
      this.emit('clink', { x: br.x, y: br.y });
      return;
    }
    if (br.type === 'porcelain' && (src === 'laser' || src === 'glass' || src === 'fall')) return;
    if (br.type === 'ice') {
      if (ball) ball.chill = 1.1;
      if (src === 'blast') n = 99;
    }
    br.hp -= n;
    br.hitT = 0;
    this.sinceBreak = 0;
    this.comboT = this.comboTime;
    if (br.hp > 0) {
      this.addScore(10, br.x, br.y, false);
      this.emit('hit', { x: br.x, y: br.y, brick: br, combo: this.combo });
      return;
    }
    this.breakBrick(br, src, ball);
  }

  breakBrick(br, src, ball) {
    br.alive = false;
    this.unsettled = true;
    br.hp = 0;
    if (br.need && !br.minion) this.remaining--;
    this.emit('break', { x: br.x, y: br.y, brick: br, combo: this.combo, src });
    if (br.type === 'porcelain') {
      if (this.protectLeft !== null && --this.protectLeft < 0) this.lose('Too much porcelain broken.');
      return;
    }
    if (src === 'phase') return; // cleared by the boss, not by the player
    this.stats.bricks++;
    if (br.type !== 'clay') this.stats.specials++;
    if (br.type === 'ice') this.stats.ices++;
    this.combo++;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    // Each multiplier step is a named milestone; past the top one, every thirtieth brick.
    const top = COMBO_STEP * (MAX_MULT - 1);
    if (this.combo % COMBO_STEP === 0 && (this.combo <= top || (this.combo - top) % 30 === 0)) {
      this.score += 100 * this.mult();
      this.emit('combo', { x: br.x, y: br.y, mult: this.mult(), combo: this.combo, pts: 100 * this.mult() });
    }
    this.flight++;
    if (!BY_HAND.has(src)) Object.assign(this.chain, { n: this.chain.n + 1, t: 0.4, x: br.x, y: Math.min(br.y, 700) });
    this.addHeat(2.4 + this.mult() * 0.3);
    this.addScore((br.again ? br.pts / 2 : br.pts) * (br.gilt ? 3 : 1) * (this.perk('chain') && !BY_HAND.has(src) ? 2 : 1), br.x, br.y);
    this.clue('break', br, src, ball);
    if (br.treat) openTreat(this, br);
    if (this.corners) checkCorners(this, br);
    if (src === 'fall' && this.perk('debris')) this.queue.push({ t: 0.03, x: br.x, y: br.y, r: 62, n: 1 });

    if (br.type === 'powder') this.queue.push({ t: 0.07, x: br.x, y: br.y, r: 82, n: 2 });
    if (br.type === 'fuse') {
      this.emit('fuse', { x: br.x, y: br.y });
      for (const o of this.bricks) {
        if (o.alive && o !== br && Math.abs(o.y - br.y) < 4) this.queue.push({ t: Math.abs(o.x - br.x) * 0.0011, brick: o, n: 2 });
      }
    }
    if (br.type === 'hidden') {
      this.stats.secrets++;
      for (let i = 0; i < 6; i++) this.dropShard(br.x, br.y);
      this.emit('secret', { x: br.x, y: br.y });
      if (this.board.room && !this.room && !this.stats.rooms && !this.ents.some(e => e.k === 'door')) {
        this.ents.push({ k: 'door', x: br.x, y: br.y, x0: br.x, y0: br.y, r: 26, t: 0, hitT: 9 });
        this.emit('door', { x: br.x, y: br.y });
      }
    }
    const jolt = this.perk('static');
    if (br.type === 'energy' || (jolt && src !== 'arc' && this.stats.bricks % (jolt > 1 ? 5 : 8) === 0)) this.arc(br);
    if (br.type === 'prism') {
      this.splinter(br, ball, 5);
      this.emit('prism', { x: br.x, y: br.y });
    }
    if (br.type === 'gilder') this.gild(br);
    if (br.type === 'switch') {
      for (const o of this.bricks) {
        if (!o.alive || o.type !== 'steel') continue;
        Object.assign(o, { type: 'clay', color: 1, pts: BRICKS.clay.pts, bornT: 0 });
        if (o.anchor === 'steel') o.anchor = null;
      }
      this.emit('switch', { x: br.x, y: br.y });
    }
    if (br.type === 'chest') {
      this.pickups.push({ relic: true, x: br.x, y: br.y, vx: 0, vy: 130, t: 0 });
      this.dropShard(br.x, br.y);
    }
    if (br.type === 'heart') for (let i = 0; i < 2; i++) this.dropShard(br.x, br.y);
    if (this.mods.rich ? this.rng.chance(0.55) : this.stats.bricks % 11 === 0) this.dropShard(br.x, br.y);

    this.sinceDrop++;
    if (this.mods.noDrops) return;
    const chance = (0.07 + this.sinceDrop * 0.012) * (1 + this.perk('supply'));
    if (br.type === 'urn' || (this.sinceDrop > 3 && this.rng.chance(chance))) this.dropPower(br.x, br.y, br.type === 'urn');
  }

  dropPower(x, y, good = false) {
    if (this.pickups.filter(p => p.kind).length >= 4) return;
    const skip = [...(this.cfg.ban ?? []), ...(good || this.boss ? ['shrink', 'rush'] : [])];
    if (this.lives === Infinity || this.lives >= 5) skip.push('life');
    if (this.timeLeft === null) skip.push('clock');
    if (this.mods.twin) skip.push('shield', 'magnet', 'laser');
    if (this.mods.gravity) skip.push('slow', 'rush');
    this.sinceDrop = 0;
    this.pickups.push({ kind: rollPowerup(this.rng, skip), x: clamp(x, 34, W - 34), y, vx: 0, vy: 165, t: 0 });
  }

  dropShard(x, y) {
    if (this.pickups.length > 60) return;
    this.pickups.push({ shard: true, x: clamp(x, 12, W - 12), y, vx: this.rng.range(-110, 110), vy: this.rng.range(-190, -40), t: this.rng.next() * 6 });
  }

  arc(br) {
    const near = this.bricks.filter(o => o.alive && !o.ghost && !o.falling && o.type !== 'steel' && o.type !== 'porcelain')
      .map(o => ({ o, d: Math.hypot(o.x - br.x, o.y - br.y) })).filter(o => o.d < 210).sort((a, b) => a.d - b.d).slice(0, 3);
    near.forEach(({ o }, i) => this.queue.push({ t: 0.05 + i * 0.05, brick: o, n: 1, src: 'arc' }));
    this.stats.arcs += near.length;
    this.emit('arc', { x: br.x, y: br.y, to: near.map(({ o }) => [o.x, o.y]) });
  }

  // Glass flies on along the ball's path, or in all directions without a ball.
  splinter(br, ball, n) {
    const a0 = ball ? Math.atan2(-ball.vy, -ball.vx) : this.rng.range(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + (ball ? (i - (n - 1) / 2) * 0.42 : (i / n) * TAU);
      this.glass.push({ x: br.x, y: br.y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, t: 0 });
    }
  }

  gild(br) {
    const near = this.bricks.filter(o => o.alive && !BRICKS[o.type].optional && Math.hypot(o.x - br.x, (o.y - br.y) * 1.6) < 125);
    for (const o of near) o.gilt = true;
    this.emit('gild', { x: br.x, y: br.y, to: near.map(o => [o.x, o.y]) });
  }

  explode(x, y, r, n) {
    r *= 1 + 0.35 * this.perk('bang');
    this.emit('explode', { x, y, r });
    for (const br of this.bricks) {
      if (br.alive && !br.ghost && circleBox(x, y, r, br.x, br.y, br.w / 2, br.h / 2)) this.damage(br, n, 'blast');
    }
    for (const s of this.shots) if (Math.hypot(s.x - x, s.y - y) < r) s.dead = true;
    if (this.boss && Math.hypot(this.boss.x - x, this.boss.y - y) < r + this.boss.reach) this.boss.hurt(1, x, y);
  }

  mult() {
    return Math.min(MAX_MULT, 1 + Math.floor(this.combo / COMBO_STEP));
  }

  addScore(n, x, y, useMult = true) {
    const pts = Math.round(n * (useMult ? this.mult() * (this.mania > 0 ? 2 : 1) : 1));
    this.score += pts;
    if (useMult) this.emit('score', { x, y, pts });
  }

  addHeat(n) {
    if (this.mania > 0) return;
    const before = this.heat;
    this.heat = Math.min(100, this.heat + n);
    if (before < 100 && this.heat >= 100) this.emit('ready', {});
  }

  // Everything broken between two returns pays a growing bonus.
  endFlight(x, y) {
    const n = this.flight;
    this.flight = 0;
    this.stats.bestFlight = Math.max(this.stats.bestFlight, n);
    if (n < 6) return;
    const pts = Math.min(30, n) ** 2 * 5;
    this.score += pts;
    this.emit('flight', { x, y, n, pts });
  }

  updateChain(dt) {
    const c = this.chain;
    if (!c.n || (c.t -= dt) > 0) return;
    this.stats.bestChain = Math.max(this.stats.bestChain, c.n);
    if (c.n >= 6) {
      const pts = c.n * 30;
      this.score += pts;
      this.emit('chain', { x: c.x, y: c.y, n: c.n, pts });
    }
    c.n = 0;
  }

  // ---- Structure ----------------------------------------------------------

  hangs(b) {
    return b.alive && !b.falling && !b.orbit && !FREE.has(b.type);
  }

  // Split the wall into connected pieces.
  pieces() {
    const left = new Set(this.bricks.filter(b => this.hangs(b)));
    const out = [];
    for (const first of left) {
      left.delete(first);
      const piece = [first];
      for (let i = 0; i < piece.length; i++) {
        for (const o of left) {
          if (!this.touching(piece[i], o)) continue;
          left.delete(o);
          piece.push(o);
        }
      }
      out.push(piece);
    }
    return out;
  }

  // Each piece of a new wall hangs from its own top row. Steel is bolted in place.
  findAnchors() {
    for (const piece of this.pieces()) this.settle(piece);
    for (const b of this.bricks) if (b.type === 'steel') b.anchor ??= 'steel';
  }

  settle(piece) {
    const top = Math.min(...piece.map(b => b.y));
    for (const b of piece) if (b.y < top + 4) b.anchor = 'top';
  }

  // Whatever was cut off from its anchors falls.
  dropLoose() {
    if (!this.unsettled) return;
    this.unsettled = false;
    if (this.mods.twin) return;
    for (const piece of this.pieces()) {
      if (piece.some(b => b.anchor || (this.cfg.endless && b.r === 1 - this.rowSerial))) continue;
      if (piece.length > MAX_FALL) this.settle(piece);
      else this.drop(piece);
    }
  }

  drop(piece) {
    let x = 0;
    let y = 0;
    for (const b of piece) {
      x += b.x / piece.length;
      y += b.y / piece.length;
      b.falling = { wait: 0.16 + this.rng.next() * 0.1, vy: 0, a: 0, va: this.rng.range(-1.6, 1.6) };
      b.ghost = false;
    }
    this.sinceBreak = 0;
    this.stats.falls += piece.length;
    this.emit('collapse', { x, y, n: piece.length });
  }

  fallBrick(b, dt) {
    const f = b.falling;
    b.vx = 0;
    if ((f.wait -= dt) > 0) return;
    f.vy = Math.min(900, f.vy + 1150 * dt);
    b.y += f.vy * dt;
    f.a += f.va * dt;
    if (!b.alive || this.state !== 'play') return;
    const p = this.paddle;
    if (b.y + b.h / 2 > PADDLE_Y - PADDLE_H / 2 && b.y < PADDLE_Y + 10 && Math.abs(b.x - p.x) < p.w / 2 + b.w / 2) {
      this.stats.catches++;
      this.addHeat(3);
      this.addScore(100, b.x, PADDLE_Y - 20);
      this.emit('catch', { x: b.x, y: PADDLE_Y - 12 });
      this.breakBrick(b, 'catch');
      return;
    }
    const under = this.bricks.find(o => o.alive && !o.falling && !o.ghost && !FREE.has(o.type) && Math.abs(o.x - b.x) < (o.w + b.w) / 2 - 8 && b.y < o.y && b.y + b.h / 2 > o.y - o.h / 2);
    if (under) {
      this.damage(under, 1, 'fall');
      this.breakBrick(b, 'fall');
    } else if (b.y > H - 14) this.breakBrick(b, 'floor');
  }

  updateGlass(dt) {
    for (const s of this.glass) {
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 0 || s.x > W) s.vx *= -1;
      if (s.y < 0 || s.y > PADDLE_Y || s.t > 1.2) s.dead = true;
      const hit = !s.dead && s.t > 0.03 && this.bricks.find(b => b.alive && !b.ghost && b.type !== 'porcelain' && Math.abs(b.x - s.x) < b.w / 2 && Math.abs(b.y - s.y) < b.h / 2);
      if (hit) {
        s.dead = true;
        this.damage(hit, 1, 'glass');
      } else if (this.boss?.contains(s.x, s.y)) {
        s.dead = true;
        this.boss.hurt(0.34, s.x, s.y);
      }
    }
    this.glass = this.glass.filter(s => !s.dead);
  }

  // ---- Power-ups ----------------------------------------------------------

  power(kind) {
    this.stats.powerups++;
    this.stats.kinds[kind] = (this.stats.kinds[kind] ?? 0) + 1;
    const def = POWERUPS[kind];
    const opposite = OPPOSITE[kind];
    if (opposite && this.fx[opposite]) {
      delete this.fx[opposite];
      return;
    }
    if (def.time) this.fx[kind] = def.time;
    if (kind === 'giant' || kind === 'blast') checkCannon(this);
    if (kind === 'laser') this.laserT = 0;
    if (kind === 'shield') this.shield = Math.min(2, this.shield + 1);
    if (kind === 'life') this.lives++;
    if (kind === 'clock' && this.timeLeft !== null) this.timeLeft += 8;
    if (kind === 'stoke') this.addHeat(35);
    if (kind === 'split') {
      for (const b of this.balls.filter(o => !o.echo)) {
        for (const a of [-0.38, 0.38]) {
          if (this.balls.length >= MAX_BALLS) break;
          const copy = this.addBall({ ...b, id: nextId++, stuck: false, caught: false, spin: 0 });
          if (b.stuck) this.release(copy, a);
          else this.turn(copy, a);
          this.steepen(copy);
        }
      }
    }
  }

  updatePower(dt) {
    for (const k of Object.keys(this.fx)) {
      this.fx[k] -= dt;
      if (this.fx[k] <= 0) {
        delete this.fx[k];
        this.emit('expire', { kind: k });
        if (k === 'grip') for (const b of this.balls) if (b.stuck && b.caught) this.release(b);
      }
    }
    if (this.mania > 0) {
      this.mania -= dt;
      this.heat = Math.max(0, (this.mania / this.maniaTime) * 100);
      if (this.mania <= 0) {
        this.mania = 0;
        this.heat = 0;
        this.emit('maniaEnd', {});
      }
    }
    const p = this.paddle;
    let w = p.baseW;
    if (this.fx.wide) w *= 1.5;
    if (this.fx.shrink) w *= 0.62;
    p.w += clamp(w - p.w, -500 * dt, 500 * dt);
    if (this.fx.laser && this.started) {
      this.laserT -= dt;
      if (this.laserT <= 0) {
        this.laserT = 0.34;
        for (const s of [-1, 1]) this.lasers.push({ x: p.x + s * (p.w / 2 - 10), y: PADDLE_Y - 14 });
        this.emit('laser', { x: p.x, y: PADDLE_Y });
      }
    }
  }

  updateLasers(dt) {
    for (const l of this.lasers) {
      for (let i = 0; i < 3 && !l.dead; i++) {
        l.y -= 300 * dt;
        for (const br of this.bricks) {
          if (br.alive && !br.ghost && Math.abs(br.x - l.x) < br.w / 2 && Math.abs(br.y - l.y) < br.h / 2) {
            this.damage(br, 1, 'laser');
            l.dead = true;
            break;
          }
        }
        if (!l.dead && this.boss?.contains(l.x, l.y)) {
          this.boss.hurt(0.34, l.x, l.y);
          l.dead = true;
        }
      }
      if (l.y < -20) l.dead = true;
    }
    this.lasers = this.lasers.filter(l => !l.dead);
  }

  updatePickups(dt) {
    const p = this.paddle;
    for (const k of this.pickups) {
      k.t += dt;
      if (k.shard) {
        k.vy = Math.min(300, k.vy + 330 * dt);
        k.vx *= Math.exp(-0.8 * dt);
      }
      const reach = this.fx.magnet ? 420 : k.shard ? 110 : 0;
      const dx = p.x - k.x;
      if (reach && Math.hypot(dx, PADDLE_Y - k.y) < reach) k.x += clamp(dx, -340 * dt, 340 * dt);
      k.x += k.vx * dt;
      if (k.x < 10 || k.x > W - 10) k.vx *= -1;
      k.x = clamp(k.x, 10, W - 10);
      k.y += k.vy * dt;
      const pad = k.shard ? 16 : 26;
      if (Math.abs(k.x - p.x) < p.w / 2 + pad && Math.abs(k.y - PADDLE_Y) < PADDLE_H / 2 + 14) {
        k.dead = true;
        if (k.shard) {
          this.stats.shards++;
          this.addScore(25, k.x, k.y, false);
          this.emit('shard', { x: k.x, y: k.y });
        } else if (k.relic) {
          this.stats.relics++;
          this.addScore(300, k.x, k.y);
          this.emit('relic', { x: k.x, y: k.y });
        } else {
          this.emit('power', { kind: k.kind, x: k.x, y: k.y });
          this.power(k.kind);
          this.addScore(100, k.x, k.y, false);
        }
      } else if (k.y > H + 30) k.dead = true;
    }
    this.pickups = this.pickups.filter(k => !k.dead);
  }

  // ---- Hazards ------------------------------------------------------------

  shoot(x, y, vx, vy, kind = 'rock') {
    if (this.shots.length < 40) this.shots.push({ x, y, vx, vy, kind, r: kind === 'rock' ? 13 : 9, a: 0 });
  }

  updateShots(dt) {
    const p = this.paddle;
    for (const s of this.shots) {
      s.a += dt * 4;
      if (s.kind === 'rock') s.vy = Math.min(360, s.vy + 260 * dt);
      if (s.kind === 'bolt') s.vx += clamp(p.x - s.x, -90, 90) * 1.6 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < s.r || s.x > W - s.r) {
        s.vx *= -1;
        s.x = clamp(s.x, s.r, W - s.r);
      }
      for (const b of this.balls) {
        if (!b.stuck && !s.dead && Math.hypot(b.x - s.x, b.y - s.y) < b.r + s.r) {
          s.dead = true;
          this.addHeat(3);
          this.addScore(60, s.x, s.y);
          this.emit('shotDown', { x: s.x, y: s.y, kind: s.kind });
        }
      }
      if (!s.dead && circleBox(s.x, s.y, s.r, p.x, PADDLE_Y, p.w / 2, PADDLE_H / 2)) {
        s.dead = true;
        this.crack(s.x, s.kind);
      }
      if (s.y > H + 30) s.dead = true;
    }
    this.shots = this.shots.filter(s => !s.dead);

    for (const m of this.beams) {
      m.t += dt;
      if (!m.fired && m.t >= m.warn) {
        m.fired = true;
        this.emit('beam', { x: m.x, w: m.w });
      }
      if (m.fired && Math.abs(p.x - m.x) < m.w / 2 + p.w / 2 - 6) this.crack(p.x, 'beam');
    }
    this.beams = this.beams.filter(m => m.t < m.warn + m.hold);

    if (this.mods.rain && this.started) {
      this.rainT -= dt;
      if (this.rainT <= 0) {
        this.rainT = this.mods.rain * this.rng.range(0.7, 1.3);
        const x = this.rng.chance(0.4) ? p.x + this.rng.range(-60, 60) : this.rng.range(30, W - 30);
        this.shoot(clamp(x, 30, W - 30), 20, 0, 90);
      }
    }
  }

  crack(x, kind) {
    const p = this.paddle;
    if (p.hurtT > 0) return;
    p.hurtT = 1.1;
    p.cracks++;
    p.healT = 0;
    if (kind === 'ice') p.chillT = 2.2;
    this.emit('crack', { x, y: PADDLE_Y, cracks: p.cracks });
    if (p.cracks >= 3) {
      this.emit('shatter', { x: p.x, y: PADDLE_Y, w: p.w });
      this.balls.length = 0;
      this.loseLife('Your paddle shattered.');
    }
  }

  // ---- World --------------------------------------------------------------

  moveBrick(br, dt) {
    if (br.orbit) {
      const o = br.orbit;
      if (o.boss) {
        o.cx = this.boss.x;
        o.cy = this.boss.y;
      }
      o.a += o.speed * dt;
      const x = o.cx + Math.cos(o.a) * o.R;
      const y = o.cy + Math.sin(o.a) * o.R;
      br.vx = -Math.sin(o.a) * o.R * o.speed;
      br.vy = Math.cos(o.a) * o.R * o.speed;
      br.x = x;
      br.y = y;
      return;
    }
    if (br.falling) {
      this.fallBrick(br, dt);
      return;
    }
    br.y = br.y0 + this.scrollY;
    if (br.type === 'slider') {
      const next = br.x + br.vx * dt;
      const half = br.w / 2;
      let blocked = next < GRID_X + half - 1 || next > W - GRID_X - half + 1;
      for (const o of this.bricks) {
        if (blocked) break;
        if (o !== br && o.alive && Math.abs(o.y - br.y) < CELL_H - 2 && Math.abs(o.x - next) < half + o.w / 2 - 1 && (o.x - br.x) * br.vx > 0) blocked = true;
      }
      if (blocked) br.vx = -br.vx;
      else br.x = next;
    }
  }

  updateBricks(dt) {
    if (this.started && this.descend) this.scrollY += this.descend * dt;
    if (this.cfg.endless && this.started) {
      // Endless tightens on every front: descent, paddle width, then rubble.
      this.descend = Math.min(60, 3 + this.time * 0.06);
      this.paddle.baseW = PADDLE_W * Math.max(0.55, 1 - this.time * 0.0013);
      if (this.stats.depth > 60) this.mods.rain = Math.max(0.6, 5 - this.stats.depth * 0.02);
    }
    let breach = false;
    for (const br of this.bricks) {
      br.hitT += dt;
      br.bornT += dt;
      this.moveBrick(br, dt);
      if (!br.alive) continue;
      br.t += dt;
      if (br.type === 'phase') {
        const ghost = br.t % 4.2 > 2.6;
        if (ghost !== br.ghost) {
          const blocked = !ghost && this.balls.some(b => circleBox(b.x, b.y, b.r + 2, br.x, br.y, br.w / 2, br.h / 2));
          if (!blocked) br.ghost = ghost;
        }
      } else if (br.type === 'heart' && !br.falling && this.started && br.t > 6) {
        br.t = 0;
        this.refire(br);
      }
      if (br.need && !br.orbit && !br.falling && br.y + br.h / 2 > BREACH_Y) breach = true;
    }
    if (breach) this.breach();
    if (this.bricks.length > 260) this.bricks = this.bricks.filter(b => b.alive || b.y < BREACH_Y);
    if (this.cfg.endless) this.fillEndless();
  }

  refire(heart) {
    const near = this.bricks.filter(b => !b.alive && b.need && !b.orbit && b.type !== 'heart' && b.type !== 'slider'
      && Math.abs(b.x - heart.x) < CELL_W * 1.5 && Math.abs(b.y0 - heart.y0) < CELL_H * 1.5
      && !this.balls.some(o => circleBox(o.x, o.y, o.r + 4, b.x, b.y0 + this.scrollY, b.w / 2, b.h / 2)));
    if (!near.length) return;
    const b = this.rng.pick(near);
    Object.assign(b, { alive: true, hp: b.max, again: true, bornT: 0, hitT: 9, ghost: false, falling: null, y: b.y0 + this.scrollY });
    this.remaining++;
    this.emit('regrow', { x: b.x, y: b.y, fx: heart.x, fy: heart.y });
  }

  breach() {
    for (const br of this.bricks) {
      if (br.alive && !br.orbit && !br.falling && br.y > BREACH_Y - 230) {
        br.alive = false;
        if (br.need) this.remaining--;
        this.emit('break', { x: br.x, y: br.y, brick: br, combo: 0, src: 'breach' });
      }
    }
    this.emit('breach', {});
    this.balls.length = 0;
    this.loseLife('The wall crossed the line.');
  }

  updateEnts(dt) {
    for (const e of this.ents) {
      e.t += dt;
      e.hitT += dt;
      if (e.move) {
        const a = (e.t / e.move.period + (e.move.phase ?? 0)) * TAU;
        e.x = e.x0 + Math.sin(a) * e.move.ax;
        e.y = e.y0 + Math.sin(a * 2) * (e.move.ay ?? 0);
      }
      if (e.k === 'rotor') {
        e.boost = Math.max(0, (e.boost ?? 0) - dt);
        e.a += e.speed * (e.boost ? 2.4 : 1) * dt;
      }
    }
    if (!this.started) return;
    // Gold hoops appear now and then in open space.
    if (this.hoop) {
      this.hoop.t -= dt;
      if (this.hoop.t <= 0) {
        this.hoop = null;
        this.hoopT = this.rng.range(16, 26);
      }
    } else if ((this.hoopT -= dt) <= 0) {
      const x = this.rng.range(80, W - 80);
      const y = this.rng.range(380, 720);
      const clear = !this.bricks.some(b => b.alive && circleBox(x, y, 44, b.x, b.y, b.w / 2, b.h / 2))
        && !this.ents.some(e => e.k !== 'wind' && Math.hypot(e.x - x, e.y - y) < 120);
      if (clear) {
        this.hoop = { x, y, r: 32, t: 9 };
        this.emit('hoop', { x, y });
      } else this.hoopT = 1;
    }
  }

  // Event weather: cold snaps re-frost clay, tides push the ball side to side.
  updateWeather(dt) {
    if (!this.started) return;
    if (this.mods.snap && (this.snapT -= dt) <= 0) {
      this.snapT = this.mods.snap;
      const clay = this.bricks.filter(b => b.alive && b.type === 'clay');
      for (let i = 0; i < 3 && clay.length; i++) {
        const [b] = clay.splice(this.rng.int(clay.length), 1);
        Object.assign(b, { type: 'ice', hp: 2, max: 2, pts: BRICKS.ice.pts, bornT: 0 });
        this.emit('snap', { x: b.x, y: b.y });
      }
    }
    if (this.mods.tide && (this.tideT -= dt) <= 0) {
      this.tideT = 6;
      this.tide = -this.tide;
      this.emit('gust', { dir: this.tide });
    }
  }

  updatePaddle(dt) {
    const p = this.paddle;
    p.hitT += dt;
    p.whiffT = Math.max(0, p.whiffT - dt);
    if (p.swingT > 0 && (p.swingT -= dt) <= 0) {
      p.swingT = 0;
      p.whiffT = WHIFF;
    }
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.chillT = Math.max(0, p.chillT - dt);
    if (p.cracks && (p.healT += dt) > 12) {
      p.healT = 0;
      p.cracks--;
      this.emit('heal', { x: p.x, y: PADDLE_Y });
    }
    this.steer(dt);
    // Averaged over about a tenth of a second, so the spin of a ball does not
    // depend on where between two touch reports it happened to land.
    p.vx += ((p.x - (p.from ?? p.x)) / dt - p.vx) * 0.09;
    p.from = p.x;
  }

  // Take the paddle where the player wants it. The page also calls this for
  // the time a slow-motion moment or a held picture kept back from `update`:
  // the world may slow down, the hand never does.
  steer(dt) {
    const p = this.paddle;
    const half = p.w / 2;
    const { slippery } = this.mods;
    if (this.keys) {
      // Moves at once, then gathers speed: a tap is a small step, a hold crosses the field.
      if (this.keyV * this.keys < KEY_START) this.keyV = this.keys * KEY_START;
      this.keyV = clamp(this.keyV + this.keys * KEY_GAIN * dt, -KEY_TOP, KEY_TOP);
      this.target = clamp(p.x + (slippery ? clamp(this.keyV, -980, 980) * 9 : this.keyV) * dt, half, W - half);
    } else this.keyV = 0;
    const goal = clamp(this.target, half, W - half);
    if (slippery) {
      const max = p.chillT > 0 ? 1040 : 2600;
      p.glide = (p.glide ?? 0) + ((goal - p.x) * 95 - (p.glide ?? 0) * 9) * dt;
      p.x += clamp(p.glide, -max, max) * dt;
    } else {
      const max = (p.chillT > 0 ? 830 : HAND) * dt;
      p.x += clamp(goal - p.x, -max, max);
    }
    const x = clamp(p.x, half, W - half);
    if (x !== p.x) p.glide = 0;
    p.x = x;
    for (const b of this.balls) if (b.stuck) b.x = x + b.offset;
  }

  updateQueue(dt) {
    const due = [];
    this.queue = this.queue.filter(q => (q.t -= dt) > 0 || (due.push(q), false));
    for (const q of due) {
      if (q.brick) this.damage(q.brick, q.n, q.src ?? 'blast');
      else {
        this.stats.explosions++;
        this.explode(q.x, q.y, q.r, q.n);
      }
    }
  }

  // An extra ball for one flight, leaving upwards at an angle to `b`.
  guestBall(b, a) {
    const e = this.addBall({ ...b, id: nextId++, vy: -Math.abs(b.vy), charge: 1, crit: false, echo: true, landT: 9 });
    this.turn(e, a);
    this.steepen(e);
  }

  // ---- Chaos Run ------------------------------------------------------------

  // Between stages: put abilities on offer and wait.
  offer(n) {
    returnLoans(this);
    this.draft = this.cfg.run.offer(n, this.perks);
    this.endT = 0;
    this.balls.length = this.shots.length = this.beams.length = this.lasers.length = this.glass.length = 0;
    this.queue.length = 0;
    this.emit('draft', { n });
  }

  choose(id) {
    if (!this.draft?.includes(id)) return false;
    this.draft = null;
    this.endT = 0;
    this.perks[id] = this.perk(id) + 1;
    if (id === 'life') this.lives++;
    this.boardIndex++;
    this.loadBoard(this.cfg.nextBoard(this.boardIndex, this));
    this.paddle.baseW = this.paddleWidth();
    this.paddle.cracks = 0;
    this.begin();
    this.emit('board', { n: this.boardIndex + 1 });
    return true;
  }

  // What abilities add at the start of a stage. It waits for the launch.
  begin() {
    this.started = false;
    this.addHeat(35 * this.perk('hot'));
    this.shield = Math.min(2, this.shield + this.perk('net'));
    this.serve(this.perk('spare'));
  }

  // Everything needed to carry on later, from the same choice.
  snapshot() {
    return { n: this.boardIndex + 1, lives: this.lives, score: this.score, heat: Math.round(this.heat), time: Math.round(this.time), perks: this.perks, stats: this.stats };
  }

  resumeRun(r) {
    Object.assign(this, { boardIndex: r.n - 1, lives: r.lives, score: r.score, heat: r.heat, time: r.time, perks: { ...r.perks } });
    for (const k of Object.keys(this.stats)) if (typeof this.stats[k] === 'number' && Number.isFinite(r.stats[k])) this.stats[k] = r.stats[k];
    this.bricks = [];
    this.offer(r.n);
  }

  // ---- Secret rooms ---------------------------------------------------------

  enterRoom(door) {
    const wall = {};
    for (const k of ['board', 'bricks', 'ents', 'scrollY', 'total', 'remaining', 'descend', 'hoop', 'hoopT', 'mods', 'corners']) wall[k] = this[k];
    wall.ents = wall.ents.filter(e => e !== door);
    this.stats.rooms++;
    this.shots.length = this.lasers.length = 0;
    this.balls.length = 0;
    this.mods = {}; // the weather stays outside
    this.loadBoard(ROOMS[this.board.room]);
    this.descend = 0;
    this.room = { t: ROOM_TIME, wall, name: this.board.name };
    this.serve();
    this.emit('room', { x: door.x, y: door.y, name: this.board.name });
  }

  leaveRoom(cleared) {
    if (cleared) {
      this.stats.roomClears++;
      this.score += 3000;
    }
    this.emit('roomEnd', { cleared });
    this.queue.length = this.glass.length = this.balls.length = 0;
    this.pickups = this.pickups.filter(p => p.shard);
    Object.assign(this, this.room.wall, { room: null, sinceBreak: 0 });
    this.serve();
  }

  updateRoom(dt) {
    if (this.balls.some(b => !b.stuck)) this.room.t -= dt;
    if (this.remaining <= 0) this.leaveRoom(true);
    else if (this.room.t <= 0 || !this.balls.some(b => !b.echo)) this.leaveRoom(false);
  }

  // ---- Daily Mystery --------------------------------------------------------

  setMystery() {
    const clay = this.bricks.filter(b => b.type === 'clay');
    if (!clay.length) return;
    if (this.mystery.id === 'colour') {
      const count = Array(6).fill(0);
      for (const b of clay) count[b.color]++;
      this.mystery.color = count.indexOf(Math.max(...count));
    }
    if (this.mystery.id === 'keystone') this.rng.pick(clay).keystone = true;
  }

  solve(x = W / 2, y = 400) {
    const m = this.mystery;
    if (m.solved) return;
    m.solved = true;
    this.stats.mystery = 1;
    this.score += 2500;
    this.emit('solved', { x, y, id: m.id });
  }

  // Something the hidden rule may be waiting for.
  clue(what, a, src, ball) {
    const m = this.mystery;
    if (!m) return;
    if (ball) m.ball = ball; // glaze runs belong to the ball that began them
    if (what === 'land') {
      // Counted per ball, so a second ball never spoils the first one's trip.
      if (!a.struck) a.knocks = 0; // the return before this one was not a Strike
      a.walls = a.matches = 0;
    } else if (m.id === 'mirror' && what === 'break' && src === 'ball') {
      const o = this.bricks.find(b => b.alive && b !== a && Math.abs(b.x - (W - a.x)) < 8 && Math.abs(b.y - a.y) < 8);
      if (o) {
        this.queue.push({ t: 0.12, brick: o, n: 99, src: 'mirror' });
        this.emit('mirror', { x: a.x, y: a.y, x2: o.x, y2: o.y });
        if (++m.n >= 3) this.solve(o.x, o.y);
      }
    } else if (m.id === 'colour' && what === 'break' && !m.solved && a.type === 'clay' && a.color === m.color && m.ball && ['ball', 'strike'].includes(src)) {
      ball = m.ball;
      ball.matches = (ball.matches ?? 0) + 1;
      if (ball.matches >= 4) {
        this.solve(a.x, a.y);
        this.bricks.filter(b => b.alive && b.type === 'clay' && b.color === m.color).forEach((b, i) => this.queue.push({ t: 0.1 + i * 0.04, brick: b, n: 9, src: 'mystery' }));
      }
    } else if (m.id === 'chime' && what === 'strike' && !m.solved && (a.knocks = (a.knocks ?? 0) + 1) === 3) {
      this.solve();
      for (const b of this.bricks) if (b.alive && !BRICKS[b.type].optional) b.gilt = true;
    } else if (m.id === 'lap' && what === 'wall') {
      a.walls |= a.y <= a.r + 1 ? 4 : a.x < W / 2 ? 1 : 2;
      if (a.walls === 7) {
        a.walls = 8; // once a trip
        for (const x of m.solved ? [360] : [180, 360, 540]) this.dropPower(x, 120, true);
        this.solve(360, 200);
      }
    } else if (m.id === 'keystone' && what === 'break' && a.keystone) {
      this.solve(a.x, a.y);
      this.drop(this.bricks.filter(b => this.hangs(b) && b.type !== 'steel'));
    } else if (m.id === 'edge' && what === 'edge' && ++m.n % 2 === 0) {
      const y = Math.max(...this.bricks.filter(b => this.hangs(b)).map(b => b.y));
      const row = this.bricks.filter(b => this.hangs(b) && Math.abs(b.y - y) < 4);
      if (row.length) this.drop(row);
      this.solve();
    }
  }

  updateMystery(dt) {
    const m = this.mystery;
    if (m?.id !== 'still' || !this.started) return;
    const away = this.balls.some(b => !b.stuck) && Math.abs(this.paddle.vx) < 6;
    m.t = away ? m.t + dt : 0;
    if (m.t > 2) {
      m.t = -4;
      this.fx.slow = 4;
      this.solve(this.paddle.x, 700);
    }
  }

  // ---- Flow ---------------------------------------------------------------

  loseLife(reason) {
    this.stats.livesLost++;
    this.combo = 0;
    this.flight = 0;
    this.fx = {};
    this.lasers.length = 0;
    this.shots.length = 0;
    this.beams.length = 0;
    this.pickups = this.pickups.filter(p => p.shard || p.relic);
    this.paddle.cracks = 0;
    this.paddle.chillT = 0;
    if (this.mania > 0) this.emit('maniaEnd', {});
    this.mania = 0;
    this.heat = this.heat >= 100 ? 60 : this.heat * 0.5;
    this.lives--;
    this.emit('lose', { x: this.paddle.x, y: PADDLE_Y, lives: this.lives });
    if (this.cfg.lossCost && this.timeLeft !== null) this.timeLeft = Math.max(0, this.timeLeft - this.cfg.lossCost);
    if (this.lives <= 0) this.lose(reason);
    else this.serve();
  }

  lose(reason) {
    if (this.state !== 'play') return;
    this.state = 'lost';
    this.failReason = reason;
    this.emit('lost', {});
  }

  win() {
    if (this.state !== 'play') return;
    this.endFlight(this.paddle.x, PADDLE_Y);
    this.state = 'won';
    this.mania = 0;
    this.emit('won', {});
  }

  nextBoard() {
    this.endFlight(W / 2, 640);
    this.stats.boards++;
    if (this.cfg.run) {
      if (this.boss) {
        this.lives++;
        this.emit('life', { x: W / 2, y: 300 });
      }
      if (!this.cfg.nextBoard(this.boardIndex + 1, this)) return false;
      this.offer(this.boardIndex + 1);
      return true;
    }
    const next = this.cfg.nextBoard?.(++this.boardIndex, this);
    if (!next) return false;
    if (this.timeLeft !== null && this.cfg.boardTime) this.timeLeft += this.cfg.boardTime;
    this.balls.length = 0;
    this.shots.length = 0;
    this.beams.length = 0;
    this.lasers.length = 0;
    this.loadBoard(next);
    this.serve();
    this.emit('board', { n: this.boardIndex + 1 });
    return true;
  }

  // 0..1 for the HUD's progress bar.
  progress() {
    const o = this.objective;
    if (this.boss) return 1 - Math.max(0, this.boss.hp) / this.boss.maxHp;
    if (o.type === 'combo') return Math.min(1, this.stats.maxCombo / o.n);
    if (o.type === 'shards') return Math.min(1, this.stats.shards / o.n);
    if (o.type === 'survive') return Math.min(1, this.time / o.n);
    if (o.type === 'score') return Math.min(1, this.score / o.n);
    if (o.type === 'mania') return Math.min(1, this.stats.manias / o.n);
    if (this.cfg.endless) return (this.stats.depth % 25) / 25;
    return this.total ? clamp(1 - this.remaining / this.total, 0, 1) : 0;
  }

  // The wall is as good as down: what is left of it is already in the air.
  lastFalling() {
    return !this.boss && !this.room && !this.cfg.endless && this.objective.type === 'clear' && this.bricks.every(b => !b.alive || !b.need || b.falling);
  }

  checkFlow(dt) {
    if (this.state !== 'play' || this.draft) return;
    if (this.room) return this.updateRoom(dt);
    const o = this.objective;
    const met = { combo: () => this.stats.maxCombo >= o.n, shards: () => this.stats.shards >= o.n, survive: () => this.time >= o.n, mania: () => this.stats.manias >= o.n, score: () => this.score >= o.n }[o.type];
    if (met?.()) return this.win();
    if (this.boss) {
      if (this.boss.gone && !this.nextBoard()) this.win();
    } else if (!this.cfg.endless && this.remaining <= 0) {
      if (o.type !== 'clear') this.loadBoard(this.board); // keep feeding goal-based missions
      else if (!this.nextBoard()) return this.win();
    }
    if (this.timeLeft !== null && this.started) {
      if (!(this.frozen > 0)) this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        if (this.cfg.timeIsWin) this.win();
        else this.lose('Time ran out.');
      }
    }
    // Nobody should chase the last brick for ever: it works loose and falls.
    if (o.type === 'clear' && !this.boss && !this.cfg.endless && this.sinceBreak > (this.remaining <= 6 ? 9 : 24)) {
      const left = this.bricks.filter(b => b.alive && b.need);
      if (left.length) {
        const b = this.rng.pick(left);
        if (this.hangs(b) && !this.mods.twin) {
          this.drop([b]);
          this.sinceBreak = this.remaining <= 6 ? 5 : 20;
        } else if (!b.falling) {
          this.emit('strike', { x: b.x, y: b.y });
          this.damage(b, 1, 'strike');
          this.sinceBreak = this.remaining <= 6 ? 4 : 20;
        }
      }
    }
  }

  update(dt) {
    this.clock += dt;
    if (this.state !== 'play' || this.draft) {
      this.endT += dt;
      this.updatePaddle(dt);
      this.updatePickups(dt);
      return;
    }
    this.updatePaddle(dt);
    this.updateEnts(dt);
    this.updateBricks(dt);
    this.updateWeather(dt);
    const flying = this.balls.some(b => !b.stuck);
    if (this.started) this.time += dt;
    if (flying) {
      this.sinceBreak += dt;
      if (this.combo && (this.comboT -= dt) <= 0) this.combo = 0;
    }
    if (this.boss && this.state === 'play') this.boss.update(dt, this.started);
    this.updateQueue(dt);
    this.updatePower(dt);
    this.holdBalls(dt);
    for (const b of [...this.balls]) this.stepBall(b, dt);
    this.updateLasers(dt);
    this.updateGlass(dt);
    this.dropLoose();
    this.updateChain(dt);
    this.updateMystery(dt);
    if (this.started && !this.room) updateSurprises(this, dt);
    this.updatePickups(dt);
    this.updateShots(dt);
    if (this.state === 'play') {
      this.balls = this.balls.filter(b => !b.dead);
      const done = this.boss ? this.boss.hp <= 0 : !this.cfg.endless && this.remaining <= 0;
      if (!done && !this.room && !this.balls.some(b => !b.echo) && !this.lastFalling()) {
        this.balls.length = 0;
        this.loseLife('No balls left.');
      }
    }
    this.checkFlow(dt);
  }
}
