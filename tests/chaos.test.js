// The Chaos Run, secret rooms and the Daily Mystery.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSession, resultOf } from '../js/game/session.js';
import { stageOf, offerOf, packRun, readRun, RUN_BOSSES, RUN_LENGTH } from '../js/game/chaos.js';
import { PERKS } from '../js/data/perks.js';
import { MYSTERIES, mysteryFor } from '../js/data/mysteries.js';
import { ROOMS } from '../js/data/rooms.js';
import { LEVELS } from '../js/data/levels.js';
import { PADDLE_Y } from '../js/core/config.js';
import { playBot } from '../js/game/bot.js';
import { Progress } from '../js/meta/progress.js';
import { addDays } from '../js/meta/dates.js';

const DAY = '2027-01-05';
const step = (s, t) => { for (let i = 0; i < t * 120; i++) s.update(1 / 120); };
const run = (perks = {}, seed = 7) => {
  const x = buildSession({ mode: 'chaos', seed });
  Object.assign(x.sim.perks, perks);
  return x;
};
const wipe = s => { for (const b of s.bricks) b.alive = false; s.remaining = 0; };
const mem = () => { const m = {}; const s = new Progress({ getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => delete m[k] }); s.roll(DAY); return s; };

test('a run is twelve different stages with a boss at every third', () => {
  for (const seed of [1, 99]) {
    const stages = Array.from({ length: RUN_LENGTH }, (_, n) => stageOf(seed, n));
    assert.deepEqual(stages.filter(x => x.boss).map(x => x.boss), RUN_BOSSES);
    assert.equal(new Set(stages.filter(x => x.rows && !x.boss).map(x => x.rows.join())).size, 8);
    assert.equal(stageOf(seed, RUN_LENGTH), null);
  }
  assert.notDeepEqual(stageOf(1, 0), stageOf(2, 0));
  assert.deepEqual(stageOf(5, 4), stageOf(5, 4));
});

test('offers are three abilities you can still take, never all of one kind', () => {
  for (let seed = 0; seed < 300; seed++) {
    const held = { chain: 1, midas: 1, broad: 3 };
    const o = offerOf(seed, 1 + (seed % 11), held);
    assert.equal(new Set(o).size, 3);
    for (const k of o) assert.ok((held[k] ?? 0) < PERKS[k].max);
    assert.ok(new Set(o.map(k => PERKS[k].kind)).size > 1);
  }
  for (const p of Object.values(PERKS)) for (const w of p.with) assert.ok(PERKS[w], w);
});

test('play waits between stages for a choice, and only an offered one', () => {
  const { sim } = run();
  sim.action();
  step(sim, 0.2);
  wipe(sim);
  step(sim, 0.1);
  assert.equal(sim.draft.length, 3);
  assert.equal(sim.state, 'play');
  assert.equal(sim.choose('nothing'), false);
  const id = sim.draft[0];
  assert.equal(sim.choose(id), true);
  assert.equal(sim.perks[id], 1);
  assert.equal(sim.boardIndex, 1);
  assert.ok(sim.remaining > 0 && sim.balls.every(b => b.stuck));
  assert.equal(sim.choose(id), false);
});

test('every ability does what its card says', () => {
  const plain = run().sim;
  assert.ok(Math.abs(run({ broad: 1 }).sim.paddleWidth() / plain.paddleWidth() - 1.18) < 1e-9);
  assert.ok(Math.abs(run({ quick: 1 }).sim.swingTime / plain.swingTime - 1.4) < 1e-9);
  assert.ok(Math.abs(run({ sweet: 1 }).sim.sweetSpot / plain.sweetSpot - 1.5) < 1e-9);
  assert.ok(Math.abs(run({ burn: 1 }).sim.comboTime - plain.comboTime - 1.5) < 1e-9);
  assert.ok(Math.abs(run({ mania: 1 }).sim.maniaTime - plain.maniaTime - 2.5) < 1e-9);
  const ball = s => ({ ...s.balls[0], small: false });
  assert.ok(Math.abs(run({ steady: 1 }).sim.speedFor(ball(plain)) / plain.speedFor(ball(plain)) - 0.92) < 0.001);

  const next = perks => { const { sim } = run(perks); sim.offer(1); sim.draft = ['life']; sim.choose('life'); return sim; };
  assert.equal(next({}).lives, 4);
  assert.equal(next({ spare: 2 }).balls.length, 3);
  assert.equal(next({ net: 1 }).shield, 1);
  assert.equal(next({ hot: 1 }).heat, 35);

  // Blasts, arcs and doubled chains, on bricks placed by hand.
  const lab = perks => { const { sim } = run(perks); sim.bricks = []; sim.mods.noDrops = true; sim.perks.net = 0; return sim; };
  const add = (s, x, y, o = {}) => s.addBrick('clay', x, y, o);
  const reach = perks => { const s = lab(perks); const b = add(s, 300 + 80, 300); s.explode(300, 300, 50, 1); return !b.alive; };
  assert.equal(reach({}), false);
  assert.equal(reach({ bang: 2 }), true);
  const s1 = lab({ static: 1 });
  s1.stats.bricks = 7;
  const far = add(s1, 420, 300);
  s1.breakBrick(add(s1, 300, 300), 'ball');
  step(s1, 0.3);
  assert.equal(far.alive, false);
  const worth = perks => { const s = lab(perks); s.combo = 0; s.breakBrick(add(s, 300, 300), 'blast'); return s.score; };
  assert.equal(worth({ chain: 1 }), worth({}) * 2);
  const s2 = lab({ midas: 1, splinter: 1 });
  const near = add(s2, 356, 300);
  s2.gild(add(s2, 300, 300));
  assert.equal(near.gilt, true);
  s2.splinter(near, null, 3);
  assert.equal(s2.glass.length, 3);
});

test('bots finish runs, and every boss in them can be beaten', () => {
  let wins = 0;
  for (const seed of [3, 14, 15]) {
    const { sim } = run({}, seed);
    playBot(sim, { seconds: 1500, skill: 1500, wobble: 6, strike: 0.7 });
    wins += sim.state === 'won';
    if (sim.state === 'won') assert.equal(sim.stats.boards, 12);
  }
  assert.ok(wins >= 2, `${wins} of 3`);
});

test('the Core is shut until its conduits break, then opens and shuts again', () => {
  const { sim } = run();
  sim.offer(5);
  sim.boardIndex = 4;
  sim.choose(sim.draft[0]);
  const { boss } = sim;
  assert.equal(boss.id, 'core');
  sim.action();
  step(sim, 0.1);
  assert.equal(boss.open, false);
  for (const b of sim.bricks) if (b.orbit) b.alive = false;
  step(sim, 0.05);
  assert.equal(boss.open, true);
  boss.guardT = 0.01;
  step(sim, 0.05);
  assert.equal(boss.open, false);
  assert.ok(sim.bricks.some(b => b.orbit && b.alive));
});

test('the Fortress mends its walls and the Fracture moves the room', () => {
  const at = n => { const { sim } = run(); sim.offer(n); sim.boardIndex = n - 1; sim.choose(sim.draft[0]); return sim; };
  const f = at(2);
  const b = f.bricks.find(x => x.type === 'stone');
  b.alive = false;
  f.remaining--;
  f.boss.mend();
  assert.equal(b.alive, true);
  const g = at(8);
  g.action();
  step(g, 0.2);
  const door = g.ents.find(e => e.k === 'portal');
  g.boss.rearrange();
  assert.notEqual(g.ents.find(e => e.k === 'portal'), door);
  assert.equal(g.ents.filter(e => e.k === 'portal').length, 1);
  assert.notEqual(g.boss.spot, 360);
});

test('a run put down between stages comes back the same', () => {
  const { sim } = run({ ember: 1 }, 42);
  Object.assign(sim, { score: 1234, lives: 2 });
  sim.offer(4);
  const text = packRun({ seed: 42, ...sim.snapshot(), n: 4 });
  const back = buildSession({ mode: 'chaos', run: text }).sim;
  assert.deepEqual(back.draft, sim.draft);
  assert.equal(back.score, 1234);
  assert.equal(back.lives, 2);
  assert.equal(back.perks.ember, 1);
  back.choose(back.draft[0]);
  assert.deepEqual(back.board, stageOf(42, 4));
  for (const bad of ['', '{}', '{"seed":1,"n":99,"lives":1,"score":0}', 'null']) assert.equal(readRun(bad), null);
  assert.deepEqual(readRun('{"seed":1,"n":2,"lives":1,"score":0,"perks":{"x":1,"chain":9}}').perks, {});
});

test('a finished run pays for each boss once and clears the saved run', () => {
  const save = mem();
  const go = boards => {
    const x = run();
    x.sim.stats.boards = boards;
    x.sim.state = 'lost';
    save.keepRun({ seed: 1, ...x.sim.snapshot(), n: 3 });
    return save.record(resultOf(x), DAY);
  };
  const info = go(7);
  assert.equal(save.data.run, '');
  assert.deepEqual(RUN_BOSSES.map(b => !!save.data.bosses[b]), [true, true, false, false]);
  assert.equal(info.rewards.filter(r => r.why.startsWith('Defeated')).length, 2);
  assert.ok(info.items.some(i => i.id === 'v-fort'));
  assert.equal(go(7).rewards.filter(r => r.why.startsWith('Defeated')).length, 0);
  assert.equal(save.data.stats.bestStage, 8);
});

test('each room has a door in its stage, costs nothing to fail and pays to clear', () => {
  const rooms = LEVELS.map((l, i) => [l, i]).filter(([l]) => l.room);
  assert.deepEqual(rooms.map(([l]) => l.room).sort(), Object.keys(ROOMS).sort());
  for (const [, level] of rooms) {
    const { sim } = buildSession({ mode: 'classic', level });
    const brick = sim.bricks.find(b => b.type === 'hidden');
    assert.ok(brick, `stage ${level + 1} has a secret brick`);
    sim.action();
    step(sim, 0.1);
    const left = sim.bricks.filter(b => b.alive).length;
    sim.breakBrick(brick, 'ball', sim.balls[0]);
    const door = sim.ents.find(e => e.k === 'door');
    sim.enterRoom(door);
    assert.equal(sim.room.name, ROOMS[sim.board.room ?? LEVELS[level].room].name);
    sim.action();
    step(sim, 0.1);
    sim.balls.length = 0;
    step(sim, 0.05);
    assert.equal(sim.room, null);
    assert.equal(sim.lives, 3);
    assert.equal(sim.bricks.filter(b => b.alive).length, left - 1);
    assert.equal(sim.ents.some(e => e.k === 'door'), false);
    sim.enterRoom(door);
    const before = sim.score;
    wipe(sim);
    step(sim, 0.05);
    assert.equal(sim.stats.roomClears, 1);
    assert.equal(sim.score, before + 3000);
    assert.equal(sim.state, 'play');
  }
});

test('all five rooms cleared is a secret of its own', () => {
  const save = mem();
  const go = level => {
    const x = buildSession({ mode: 'classic', level });
    x.sim.stats.rooms = x.sim.stats.roomClears = 1;
    x.sim.state = 'lost';
    return save.record(resultOf(x), DAY);
  };
  const list = LEVELS.map((l, i) => (l.room ? i : -1)).filter(i => i >= 0);
  const all = list.map(go);
  assert.deepEqual(all.map(i => i.secrets.some(s => s.id === 'rooms')), [false, false, false, false, true]);
  assert.ok(save.data.owned['n-door']);
  assert.ok(!go(list[0]).rewards.some(r => r.why.startsWith('Secret room')));
});

test('mysteries never repeat the day after, the same for everyone', () => {
  for (const start of ['2026-12-28', '2027-03-01']) {
    const week = Array.from({ length: 7 }, (_, i) => mysteryFor(addDays(start, i)));
    assert.ok(new Set(week.map(m => m.id)).size >= 5);
    for (let i = 1; i < 7; i++) assert.notEqual(week[i].id, week[i - 1].id);
    assert.deepEqual(mysteryFor(start), mysteryFor(start));
  }
  for (const m of MYSTERIES) assert.equal(m.hints.length, 3);
});

test('every mystery can be found the way its last hint says', () => {
  const at = id => {
    let key = DAY;
    while (mysteryFor(key).id !== id) key = addDays(key, 1);
    const { sim } = buildSession({ mode: 'mystery', key });
    sim.action();
    step(sim, 0.05);
    return sim;
  };
  const clay = s => s.bricks.filter(b => b.alive && b.type === 'clay');
  const land = (s, off, strike) => {
    const b = s.balls[0];
    Object.assign(b, { x: s.paddle.x + (off * s.paddle.w) / 2, y: PADDLE_Y - 24, vx: 0, vy: 430 });
    if (strike) s.action();
    for (let i = 0; i < 12; i++) s.update(1 / 120);
  };
  const found = {
    mirror(s) { for (let i = 0; i < 3; i++) { const b = clay(s).find(x => x.x < 300 && clay(s).some(o => Math.abs(o.x - (720 - x.x)) < 8 && Math.abs(o.y - x.y) < 8)); s.damage(b, 9, 'ball', s.balls[0]); step(s, 0.2); } },
    colour(s) { for (const b of clay(s).filter(x => x.color === s.mystery.color).slice(0, 4)) s.damage(b, 9, 'ball', s.balls[0]); },
    chime(s) { land(s, 0.5, true); step(s, 0.2); land(s, 0.5, true); step(s, 0.2); land(s, 0.5, true); },
    lap(s) { const b = s.balls[0]; for (const [x, y] of [[2, 500], [718, 500], [360, 2]]) { b.x = x; b.y = y; s.wallBounce(b); } },
    keystone(s) { s.damage(s.bricks.find(b => b.keystone), 9, 'ball', s.balls[0]); },
    still(s) { Object.assign(s.balls[0], { x: 40, y: 600, vx: 0, vy: -200 }); for (let i = 0; i < 300; i++) { s.balls[0].y = 600; s.update(1 / 120); } },
    edge(s) { land(s, 0.97); step(s, 0.1); land(s, 0.97); },
  };
  for (const { id } of MYSTERIES) {
    const s = at(id);
    assert.equal(s.mystery.solved, false);
    found[id](s);
    assert.equal(s.mystery.solved, true, id);
    assert.equal(s.stats.mystery, 1);
  }
});

test('a solved mystery pays once, and hints only cost the third star', () => {
  const save = mem();
  const go = hints => {
    const x = buildSession({ mode: 'mystery', key: DAY });
    x.sim.stats.mystery = 1;
    x.sim.state = 'won';
    x.hints = hints;
    const r = resultOf(x);
    return [r.stars, save.record(r, DAY).rewards.some(p => p.why === 'Mystery solved')];
  };
  assert.deepEqual(go(1), [2, true]);
  assert.deepEqual(go(0), [3, false]);
  save.takeHint(DAY);
  assert.equal(save.data.hints[DAY], 1);
});
