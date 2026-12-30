// Storage: old saves, broken saves, backups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Save, defaults, VERSION } from '../js/core/save.js';
import { Progress } from '../js/meta/progress.js';
import { store } from './helpers.js';

test('bad saves fall back to defaults', () => {
  for (const bad of ['{', 'null', '[]', '"x"', '{"v":2,"unlocked":"9","stats":5,"settings":null,"look":{"paddle":"nope"},"events":[]}', '{"v":2,"unlocked":1e999}']) assert.deepEqual(new Save(store(bad)).data, defaults(), bad);
  assert.deepEqual(new Save(null).data, defaults());
  new Save({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }).write();
});

test('an unreadable save is set aside, not lost', () => {
  const st = store('{"v":2,"shards":');
  const s = new Save(st);
  assert.ok(s.recovered);
  assert.equal(st.getItem('brickmania.save.unreadable'), '{"v":2,"shards":');
  assert.equal(new Save(store()).recovered, false);
});

test('a version 1 save keeps everything it had', () => {
  const old = {
    v: 1, settings: { music: 0.2, sfx: 0.8, shake: false, calm: false, sens: 1.4 }, unlocked: 12, stars: { 0: 3, 1: 2 }, best: { c0: 5000 }, done: { c0: 1, c1: 1 },
    bosses: { mason: 1 }, shards: 340, stats: { runs: 20, bricks: 900 }, owned: { cream: 1, cobalt: 1, ember: 1 }, paddle: 'cobalt', trail: 'ember', got: {}, streak: { last: '2026-12-28', n: 4 },
  };
  const d = new Progress(store(JSON.stringify(old))).data;
  assert.equal(d.v, VERSION);
  assert.deepEqual([d.unlocked, d.shards, d.stats.bricks, d.settings.music, d.settings.shake, d.streak.n, d.best.c0, d.look.paddle], [12, 340, 900, 0.2, false, 4, 5000, 'cobalt']);
  assert.ok(d.xp > 0, 'earlier play counts towards the level');
  assert.ok(d.owned.cobalt);
});

test('a version 2 save gets the quicker drag, unless the player set their own', () => {
  const sens = v => new Save(store(JSON.stringify({ v: 2, settings: { sens: v } }))).data.settings.sens;
  assert.equal(sens(1.4), 1.8);
  assert.equal(sens(2.1), 2.1);
  assert.equal(new Save(store(JSON.stringify({ v: VERSION, settings: { sens: 1.4 } }))).data.settings.sens, 1.4);
});

test('a backup code restores progress and rejects nonsense', () => {
  const a = new Progress(store());
  a.grant({ shards: 900, xp: 2000 });
  a.data.name = 'Zoë';
  a.buy('cobalt');
  const b = new Progress(store());
  for (const bad of ['', 'hello', 'BMSAVE-', 'BMSAVE-e30', a.exportCode().slice(0, -40)]) {
    assert.equal(b.importCode(bad), false, bad.slice(0, 12));
    assert.deepEqual(b.data, new Progress(store()).data);
  }
  assert.ok(b.importCode(`  ${a.exportCode().replace(/(.{60})/g, '$1\n')} `));
  assert.deepEqual(b.data, a.data);
});

test('a reset keeps the settings only', () => {
  const s = new Progress(store());
  s.grant({ shards: 700 });
  s.data.settings.music = 0.1;
  s.reset();
  assert.deepEqual(s.data, { ...defaults(), settings: { ...defaults().settings, music: 0.1 } });
});
