// Surprises: each has a trigger and an outcome, none of them costs the player
// anything, and the hidden combinations work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, resultOf } from '../js/game/session.js';
import { SURPRISES, POOLS, surprise } from '../js/game/surprises.js';
import { UNIVERSES, universeOf, LAYERS, layerAt } from '../js/data/universes.js';
import { QUIPS } from '../js/data/quips.js';
import { BOSSES } from '../js/game/boss.js';
import { MISSIONS } from '../js/data/modes.js';
import { playBot } from '../js/game/bot.js';
import { Progress } from '../js/meta/progress.js';

const SPECS = { classic: { mode: 'classic', level: 4 }, endless: { mode: 'endless', seed: 3 }, time: { mode: 'time', seed: 5 }, chaos: { mode: 'chaos', seed: 9 }, boss: { mode: 'boss', id: 'mason' }, challenge: { mode: 'challenge', id: MISSIONS[0].id }, lab: { mode: 'lab', id: 'moon', seed: 2 }, daily: { mode: 'daily', key: '2027-01-05' }, event: { mode: 'event', id: 'neon', stage: 0 } };
const step = (s, t, each) => { for (let i = 0; i < t * 120; i++) { s.update(1 / 120); each?.(); } };
// A run with a ball in flight that is kept clear of everything.
const play = (mode, spec = SPECS[mode]) => {
  const s = buildSession(spec).sim;
  s.action();
  step(s, 0.2);
  s.surprise.t = 1e9;
  s.events.length = 0;
  return s;
};
const park = s => { for (const b of s.balls) Object.assign(b, { x: 360, y: 700, vx: 0, vy: 0.01, idle: 0 }); };
const has = (s, t) => s.events.some(e => e.t === t);
const treated = (s, id) => { surprise(s, id); return s.bricks.find(b => b.treat); };

test('every pool names real surprises, and every surprise is in a pool', () => {
  assert.deepEqual(new Set(Object.values(POOLS).flat()), new Set(Object.keys(SURPRISES)));
  for (const s of Object.values(SURPRISES)) assert.ok(s.name && s.about.length < 48);
});

test('runs of every kind bring surprises, spaced out and never twice in a row', () => {
  for (const [mode, spec] of Object.entries(SPECS)) {
    const s = buildSession(spec).sim;
    const seen = [];
    for (const b of s.bricks) if (b.type === 'clay') b.hp = b.max = 60; // a wall that lasts
    if (s.boss) s.boss.hp = 999;
    s.lives = 99;
    if (s.timeLeft !== null) s.timeLeft = 80;
    s.action();
    step(s, 95, () => {
      for (const b of s.balls) if (!b.stuck && b.y > 780) b.vy = -Math.abs(b.vy);
      if (s.balls.some(b => b.stuck)) s.action();
      if (s.timeLeft !== null) s.timeLeft = Math.max(s.timeLeft, 60);
      for (const e of s.events) if (e.t === 'surprise') seen.push([e.id, s.time]);
      s.events.length = 0;
    });
    assert.ok(seen.length >= 2 && seen.length <= 5, `${mode}: ${seen.length}`);
    assert.ok(seen[0][1] >= 11.9, 'not straight away');
    for (let i = 1; i < seen.length; i++) {
      assert.notEqual(seen[i][0], seen[i - 1][0], mode);
      assert.ok(seen[i][1] - seen[i - 1][1] >= 23.9, mode);
    }
  }
});

test('competitions, mysteries and special missions stay free of them', () => {
  assert.equal(buildSession({ mode: 'weekly', week: 3 }).sim.surprise, null);
  assert.equal(buildSession({ mode: 'mystery', key: '2027-01-05' }).sim.surprise, null);
  for (const m of MISSIONS) assert.equal(!!buildSession({ mode: 'challenge', id: m.id }).sim.surprise, !m.objective || m.objective.type === 'clear');
});

test('a golden brick pays, a clock brick adds time, and both fade if left', () => {
  const s = play('classic');
  const b = treated(s, 'golden');
  s.breakBrick(b, 'ball');
  assert.ok(has(s, 'treat') && s.stats.golds === 1 && s.pickups.filter(p => p.shard).length >= 6 && s.bricks.some(o => o.gilt));
  const t = play('time');
  const c = treated(t, 'hour');
  const before = t.timeLeft;
  t.breakBrick(c, 'ball');
  assert.ok(Math.abs(t.timeLeft - before - 5) < 0.01);
  const late = play('classic');
  const g = treated(late, 'golden');
  step(late, 12.2, () => park(late));
  assert.equal(g.treat, null);
  assert.ok(g.alive, 'missing it costs nothing');
});

test('guests: the cat drops a power-up, a balloon gives a shield, meteors break bricks', () => {
  const s = play('classic');
  surprise(s, 'cat');
  const cat = s.guests[0];
  step(s, 1.5, () => park(s));
  const drops = s.pickups.length;
  Object.assign(s.balls[0], { x: cat.x, y: cat.y });
  step(s, 0.02);
  assert.ok(cat.met && s.stats.cats === 1 && s.pickups.length === drops + 1);
  assert.ok(!['shrink', 'rush'].includes(s.pickups.at(-1).kind), 'only something good');
  const e = play('endless');
  surprise(e, 'balloon');
  step(e, 1, () => park(e));
  Object.assign(e.balls[0], { x: e.guests[0].x, y: e.guests[0].y });
  step(e, 0.02);
  assert.equal(e.shield, 1);
  const m = play('endless');
  const n = m.stats.bricks;
  surprise(m, 'meteors');
  step(m, 4, () => park(m));
  assert.ok(m.stats.bricks > n && !m.guests.length, 'they land and are gone');
});

test('the field: updraft, stopped clock, moonrise, spotlight, compass and slow light', () => {
  const e = play('endless');
  e.scrollY += 260;
  step(e, 0.05, () => park(e));
  const y = e.bricks[0].y;
  assert.ok(SURPRISES.updraft.fits(e));
  surprise(e, 'updraft');
  step(e, 1.6, () => park(e));
  assert.ok(e.bricks[0].y < y - 60);
  const t = play('time');
  surprise(t, 'freeze');
  const left = t.timeLeft;
  step(t, 4.5, () => park(t));
  assert.equal(t.timeLeft, left);
  step(t, 1.5, () => park(t));
  assert.ok(t.timeLeft < left, 'and it starts again');
  const c = play('chaos');
  surprise(c, 'moon');
  assert.ok(c.ents.some(o => o.moon));
  step(c, 8.2, () => park(c));
  assert.ok(!c.ents.some(o => o.moon));
  const d = play('daily');
  surprise(d, 'spotlight');
  const spot = d.ents.find(o => o.k === 'spot');
  Object.assign(d.balls[0], { x: spot.x, y: spot.y, charge: 0 });
  step(d, 0.01);
  assert.ok(has(d, 'lit') && d.balls[0].charge === 1);
  const o = play('challenge');
  surprise(o, 'draft');
  assert.ok(o.compass > 0);
  const l = play('lab');
  if (SURPRISES.slowlight.fits(l)) surprise(l, 'slowlight'); // not where the ball has weight
  assert.equal(!!l.fx.slow, !l.mods.gravity);
});

test('Chaos Run: one colour, extra balls, and an ability on loan until the stage ends', () => {
  const s = play('chaos');
  surprise(s, 'mono');
  assert.equal(new Set(s.bricks.filter(b => b.alive && b.type === 'clay').map(b => b.color)).size, 1);
  surprise(s, 'troupe');
  assert.equal(s.balls.filter(b => b.echo).length, 4);
  const w = treated(s, 'wild');
  s.breakBrick(w, 'ball');
  const [id] = s.loans;
  assert.ok(s.perk(id) >= 1 && has(s, 'borrow'));
  for (const b of s.bricks) b.alive = false;
  s.remaining = 0;
  step(s, 0.1);
  assert.ok(s.draft);
  assert.equal(s.perk(id), 0, 'handed back');
});

test('the crowd, the cuckoo and the surge help', () => {
  const b = play('boss');
  surprise(b, 'roses');
  assert.equal(b.pickups.filter(p => p.kind).length, 2);
  for (const [mode, id] of [['time', 'cuckoo'], ['lab', 'surge']]) {
    const s = play(mode);
    const n = s.stats.bricks;
    surprise(s, id);
    step(s, 2.6, () => park(s));
    assert.ok(s.stats.bricks > n, id);
  }
});

test('hidden: four corners early turn the wall to gold, late they do not', () => {
  const s = play('classic', { mode: 'classic', level: 0 });
  assert.equal(s.corners.size, 4);
  for (const b of [...s.corners]) { b.hp = 1; s.breakBrick(b, 'ball'); }
  assert.ok(s.stats.corners && has(s, 'corners') && s.bricks.some(b => b.gilt));
  const late = play('classic', { mode: 'classic', level: 0 });
  const four = [...late.corners];
  late.remaining = Math.floor(late.total * 0.4);
  for (const b of four) late.breakBrick(b, 'ball');
  assert.equal(late.stats.corners, 0);
});

test('hidden: a giant powder ball goes off once', () => {
  const s = play('classic');
  s.power('giant');
  assert.equal(s.stats.cannon, 0);
  s.power('blast');
  assert.ok(s.stats.cannon === 1 && has(s, 'cannon'));
  s.events.length = 0;
  s.power('blast');
  assert.ok(!has(s, 'cannon'));
});

test('the cat, the corners and the cannon are kept as secrets, once', () => {
  const m = {};
  const p = new Progress({ getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => delete m[k] });
  p.roll('2027-01-05');
  const session = buildSession(SPECS.classic);
  Object.assign(session.sim.stats, { cats: 1, corners: 1, cannon: 1 });
  session.sim.state = 'lost';
  const info = p.record(resultOf(session), '2027-01-05');
  assert.deepEqual(info.secrets.map(x => x.id).sort(), ['cannon', 'cat', 'corners']);
  assert.ok(p.data.owned['v-cat'] && p.data.owned['t-gold']);
  assert.equal(p.record(resultOf(session), '2027-01-05').secrets.length, 0);
});

test('every mode has a place, and the bosses have their lines', () => {
  for (const mode of ['classic', 'endless', 'time', 'chaos', 'boss', 'challenge', 'lab', 'daily', 'mystery', 'weekly', 'event']) assert.ok(UNIVERSES[universeOf(mode)]);
  const places = Object.values(UNIVERSES);
  for (const k of ['brick', 'burst', 'voice', 'wipe']) assert.equal(new Set(places.map(u => u[k])).size, places.length, `${k} is shared`);
  assert.deepEqual(Object.keys(QUIPS).sort(), Object.keys(BOSSES).sort());
  assert.equal(LAYERS[layerAt(0)][1], 'Above the roofs');
  assert.equal(LAYERS[layerAt(500)][1], 'Beyond the map');
});

test('a bot still finishes stages with surprises on', () => {
  for (const level of [0, 9, 20]) {
    const s = buildSession({ mode: 'classic', level }).sim;
    s.lives = 9;
    playBot(s, { seconds: 400 });
    assert.equal(s.state, 'won', `stage ${level + 1}`);
  }
});
