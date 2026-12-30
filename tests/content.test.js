// Plays every stage, mission, experiment, boss and mode with the bot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, resultOf, nextSpec, dailyFor } from '../js/game/session.js';
import { LEVELS } from '../js/data/levels.js';
import { PARS } from '../js/data/pars.js';
import { MISSIONS, EXPERIMENTS, HIDDEN_STAGE } from '../js/data/modes.js';
import { EVENTS } from '../js/data/events.js';
import { BOSS_ORDER } from '../js/game/boss.js';
import { makeRng } from '../js/core/rng.js';
import { playBot } from '../js/game/bot.js';

function wins(spec, tries) {
  for (let i = 0; i < tries; i++) {
    const s = buildSession(spec);
    s.sim.rng = makeRng(i * 77 + 5);
    playBot(s.sim, {
      seconds: 400,
      each(sim, n) {
        if (n % 60) return;
        for (const b of sim.balls) assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy), 'ball state is finite');
        assert.ok(Number.isFinite(sim.score) && sim.remaining >= 0);
        if (!sim.boss) assert.equal(sim.remaining, sim.bricks.filter(b => b.alive && b.need && !b.minion).length, 'brick count matches');
      },
    });
    if (s.sim.state === 'won') return resultOf(s);
  }
  return null;
}

test('layouts are well formed', () => {
  assert.equal(LEVELS.length, 40);
  assert.equal(PARS.length, 40);
  for (const L of [...LEVELS, ...MISSIONS, ...EXPERIMENTS, HIDDEN_STAGE, ...EVENTS.flatMap(e => e.stages)]) {
    assert.ok(L.boss || L.rows, L.name);
    for (const r of L.rows ?? []) assert.ok(r.length === 6 || r.length === 12, `${L.name}: "${r}"`);
  }
});

for (let w = 0; w < 5; w++) {
  test(`world ${w + 1}: every stage can be cleared`, () => {
    for (let level = w * 8; level < w * 8 + 8; level++) {
      const r = wins({ mode: 'classic', level }, 12);
      assert.ok(r, `${LEVELS[level].name} was never cleared`);
      assert.ok(r.stars >= 1 && r.stars <= 3);
    }
  });
}
test('every mission can be completed', () => { for (const m of MISSIONS) assert.ok(wins({ mode: 'challenge', id: m.id }, 14), m.name); });
test('every experiment can be cleared', () => { for (const m of EXPERIMENTS) assert.ok(wins({ mode: 'lab', id: m.id }, 6), m.name); });
test('every boss can be beaten', () => { for (const id of BOSS_ORDER) assert.ok(wins({ mode: 'boss', id }, 14), id); });

for (const e of EVENTS) {
  test(`${e.name}: every stage can be cleared`, () => {
    e.stages.forEach((x, stage) => assert.ok(wins({ mode: 'event', id: e.id, stage }, 14), x.name));
  });
}
test('the hidden stage and the hidden boss can be beaten', () => {
  assert.ok(wins({ mode: 'secret', id: 'kiln' }, 14), 'stage');
  assert.ok(wins({ mode: 'boss', id: 'potter' }, 14), 'boss');
});

test('the gauntlet runs through all five bosses', () => {
  const s = buildSession({ mode: 'boss', id: 'gauntlet' });
  const met = [];
  for (let i = 0; i < 5; i++) {
    met.push(s.sim.boss.id);
    s.sim.started = true;
    while (s.sim.boss.hp > 0) { s.sim.boss.open = true; s.sim.boss.hurt(1, 0, 0); }
    s.sim.stepBall = () => {};
    for (let k = 0; k < 240; k++) s.sim.update(1 / 120);
  }
  assert.deepEqual(met, BOSS_ORDER);
  assert.equal(s.sim.state, 'won');
});

test('time attack adds walls and ends on the clock', () => {
  const s = buildSession({ mode: 'time' });
  playBot(s.sim, { seconds: 600 });
  assert.equal(s.sim.state, 'won');
  assert.equal(s.sim.timeLeft, 0);
});

test('endless gets harder until it ends', () => {
  const s = buildSession({ mode: 'endless', seed: 1 });
  s.sim.rng = makeRng(9);
  playBot(s.sim, { seconds: 900 });
  assert.equal(s.sim.state, 'lost');
  assert.ok(s.sim.stats.depth > 10);
  assert.ok(s.sim.bricks.length < 700, 'old bricks are dropped');
});

test('two weeks of dailies are stable, distinct and winnable', () => {
  const seen = new Set();
  for (let d = 1; d <= 14; d++) {
    const key = `2027-01-${String(d).padStart(2, '0')}`;
    assert.deepEqual(dailyFor(key), dailyFor(key));
    seen.add(JSON.stringify(dailyFor(key).rows));
    assert.ok(wins({ mode: 'daily', key }, 14), key);
  }
  assert.equal(seen.size, 14);
});

test('a retry starts clean', () => {
  const spec = { mode: 'classic', level: 5 };
  const snap = s => JSON.stringify({ ...s.sim, events: 0, cfg: 0, board: 0, bricks: s.sim.bricks.map(b => ({ ...b, id: 0 })), balls: s.sim.balls.map(b => ({ ...b, id: 0 })), rng: 0 });
  const first = buildSession(spec);
  const clean = snap(first);
  playBot(first.sim, { seconds: 20 });
  assert.equal(snap(buildSession(spec)), clean);
});

test('next steps through each mode and stops', () => {
  assert.deepEqual(nextSpec({ mode: 'classic', level: 0 }), { mode: 'classic', level: 1 });
  assert.equal(nextSpec({ mode: 'classic', level: 39 }), null);
  assert.deepEqual(nextSpec({ mode: 'boss', id: 'kiln' }), { mode: 'boss', id: 'gauntlet' });
  assert.equal(nextSpec({ mode: 'boss', id: 'gauntlet' }), null);
  assert.equal(nextSpec({ mode: 'boss', id: 'potter' }), null, 'the hidden boss leads nowhere');
});
