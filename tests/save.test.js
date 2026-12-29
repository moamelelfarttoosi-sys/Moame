import test from 'node:test';
import assert from 'node:assert/strict';
import { Save, defaults } from '../js/core/save.js';

const store = (init = null) => { let v = init; return { getItem: () => v, setItem: (_, x) => { v = x; }, get value() { return v; } }; };
const result = (over = {}) => ({
  spec: { mode: 'classic', level: 0 }, won: true, score: 1000, stars: 2, time: 60,
  stats: { bricks: 40, touches: 9, maxCombo: 5, shards: 3, powerups: 1, manias: 0, livesLost: 0, explosions: 0, hoops: 0, secrets: 0, boards: 1, depth: 0 }, ...over,
});

test('bad saves fall back to defaults', () => {
  for (const bad of ['{', 'null', '[]', '"x"', '{"unlocked":"9","stats":5,"settings":null,"paddle":"nope"}', '{"unlocked":1e999}']) assert.deepEqual(new Save(store(bad)).data, defaults());
  assert.deepEqual(new Save(null).data, defaults());
  new Save({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }).write();
});

test('a clear unlocks, pays only for new stars, and survives a reload', () => {
  const st = store();
  const s = new Save(st);
  const a = s.record(result(), '2026-12-29');
  assert.equal(s.data.unlocked, 2);
  assert.equal(s.data.shards, 3 + 20 + 10); // caught, two stars, first achievement
  assert.ok(a.isBest);
  const b = s.record(result({ score: 900, stars: 1 }), '2026-12-29');
  assert.equal(b.isBest, false);
  assert.equal(s.data.stars[0], 2);
  assert.equal(s.data.shards, 36);
  assert.deepEqual(new Save(st).data, s.data);
});

test('a loss records statistics but no best score', () => {
  const s = new Save(store());
  s.record(result({ won: false, stars: 0 }), '2026-12-29');
  assert.deepEqual([s.data.unlocked, s.data.best, s.data.stats.bricks], [1, {}, 40]);
});

test('daily streaks count consecutive days, across a year end', () => {
  const s = new Save(store());
  for (const [day, n] of [['2026-12-31', 1], ['2027-01-01', 2], ['2027-01-01', 2], ['2027-01-03', 1]]) {
    s.record(result({ spec: { mode: 'daily', key: day } }), day);
    assert.equal(s.data.streak.n, n, day);
  }
  assert.equal(s.data.stats.dailies, 3);
});

test('buying needs enough shards and reset keeps settings', () => {
  const s = new Save(store());
  assert.equal(s.buy({ id: 'gold', cost: 600 }), false);
  s.data.shards = 700;
  assert.ok(s.buy({ id: 'gold', cost: 600 }));
  assert.equal(s.data.shards, 100);
  s.data.settings.music = 0.1;
  s.reset();
  assert.equal(s.data.shards, 0);
  assert.equal(s.data.settings.music, 0.1);
});
