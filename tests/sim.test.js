import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/game/sim.js';
import { STEP, W, H, PADDLE_Y, MANIA_TIME } from '../js/core/config.js';
import { POWERUPS } from '../js/data/powerups.js';

const make = (rows, cfg = {}) => new Sim({ board: { rows, ...cfg.board }, speed: 450, seed: 3, ...cfg });
const run = (sim, seconds) => { for (let i = 0; i < seconds / STEP; i++) sim.update(STEP); };
const FAR = ['222222', '222222'];
// Launch, then keep one ball hovering harmlessly in open space.
const idle = sim => {
  sim.action();
  const b = sim.balls[0];
  Object.assign(b, { x: 360, y: 600, vx: 0, vy: 0 });
  sim.stepBall = () => {};
  return b;
};

test('the ball stays on the paddle until launched', () => {
  const s = make(FAR);
  s.setTarget(200);
  run(s, 0.5);
  assert.ok(Math.abs(s.paddle.x - 200) < 1);
  assert.ok(s.balls[0].stuck && Math.abs(s.balls[0].x - s.paddle.x) < 62);
  assert.equal(s.action(), true);
  assert.ok(!s.balls[0].stuck && s.balls[0].vy < 0);
});

test('a ball never escapes the walls or moves off its set speed', () => {
  const s = make(['X.X.X.', '.X.X.X', 'XXX..X']);
  s.action();
  s.shield = 1e9;
  for (let i = 0; i < 60 / STEP; i++) {
    s.shield = 1e9;
    s.update(STEP);
    const b = s.balls[0];
    assert.ok(b.x >= b.r - 0.01 && b.x <= W - b.r + 0.01 && b.y >= b.r - 0.01 && b.y < H, `at ${b.x},${b.y}`);
    assert.ok(Math.hypot(b.vx, b.vy) < 900);
  }
});

test('durability: clay 1, stoneware 2, iron 3, steel only under Mania', () => {
  for (const [code, hits] of [['1', 1], ['a', 2], ['b', 3], ['I', 2]]) {
    const s = make([`${code}.....`]);
    for (let i = 0; i < hits; i++) {
      assert.ok(s.bricks[0].alive, code);
      s.damage(s.bricks[0], 1, 'ball', s.balls[0]);
    }
    assert.ok(!s.bricks[0].alive, code);
  }
  const s = make(['X1....']);
  const steel = s.bricks[0];
  s.damage(steel, 99, 'ball', s.balls[0]);
  s.damage(steel, 99, 'blast');
  assert.ok(steel.alive);
  s.mania = 1;
  s.damage(steel, 99, 'ball', s.balls[0]);
  assert.ok(!steel.alive);
});

test('steel, secrets and porcelain are not needed to clear', () => {
  const s = make(['X?O1..']);
  assert.equal(s.remaining, 2);
  idle(s);
  for (const b of s.bricks) if (b.type === 'clay') s.damage(b, 1, 'laser');
  s.update(STEP);
  assert.equal(s.state, 'won');
});

test('powder chains, and a fuse burns its row only', () => {
  let s = make(['EEEEEE', '222222']);
  idle(s);
  s.damage(s.bricks[0], 1, 'laser');
  run(s, 2.5);
  assert.equal(s.remaining, 0);
  s = make(['1L1111', '222222']);
  idle(s);
  s.damage(s.bricks.find(b => b.type === 'fuse'), 1, 'laser');
  run(s, 1.5);
  assert.ok(s.bricks.filter(b => b.r === 0).every(b => !b.alive));
  assert.ok(s.bricks.filter(b => b.r === 1).every(b => b.alive));
});

test('score follows the combo multiplier exactly', () => {
  const s = make(['222222']);
  idle(s);
  let want = 0;
  s.bricks.forEach((b, i) => {
    const mult = 1 + Math.floor((i + 1) / 6);
    want += 50 * mult + ((i + 1) % 6 ? 0 : 100 * mult); // each step up pays once
    s.damage(b, 1, 'laser');
  });
  assert.equal(s.score, want);
  assert.equal(s.stats.maxCombo, 12);
});

test('a combo lapses without hits', () => {
  const s = make(['222222', '222222']);
  idle(s);
  s.damage(s.bricks[0], 1, 'laser');
  run(s, 3.4);
  assert.equal(s.combo, 1);
  run(s, 0.4);
  assert.equal(s.combo, 0);
});

test('Mania needs full heat, lasts its time, and empties the gauge', () => {
  const s = make(FAR);
  idle(s);
  s.heat = 99;
  s.action();
  assert.equal(s.mania, 0);
  s.heat = 100;
  assert.equal(s.action(), true);
  run(s, MANIA_TIME - 0.1);
  assert.ok(s.mania > 0);
  run(s, 0.2);
  assert.equal(s.mania, 0);
  assert.equal(s.heat, 0);
});

test('every timed power-up starts and expires on time', () => {
  for (const [kind, def] of Object.entries(POWERUPS).filter(([, d]) => d.time)) {
    const s = make(FAR, { lives: 9 });
    idle(s);
    s.stepBall = () => {};
    s.power(kind);
    run(s, def.time - 0.05);
    assert.ok(s.fx[kind] > 0, `${kind} ended early`);
    run(s, 0.1);
    assert.equal(s.fx[kind], undefined, `${kind} did not end`);
    run(s, 0.5);
    assert.ok(Math.abs(s.paddle.w - s.paddle.baseW) < 0.01);
  }
});

test('instant power-ups and opposites', () => {
  const s = make(FAR);
  idle(s);
  s.power('split');
  assert.equal(s.balls.length, 3);
  assert.equal(new Set(s.balls.map(b => b.id)).size, 3);
  for (let i = 0; i < 6; i++) s.power('split');
  assert.equal(s.balls.length, 24);
  s.power('life');
  assert.equal(s.lives, 4);
  s.power('shield'); s.power('shield'); s.power('shield');
  assert.equal(s.shield, 2);
  s.power('wide'); s.power('shrink');
  assert.deepEqual(s.fx, {});
});

test('the shield saves one ball, then a life is lost', () => {
  const s = make(FAR);
  s.action();
  s.power('shield');
  const drop = () => Object.assign(s.balls[0], { x: 60, y: 900, vx: 0, vy: 450 });
  s.setTarget(600);
  run(s, 0.3);
  drop();
  run(s, 0.3);
  assert.equal(s.lives, 3);
  assert.equal(s.shield, 0);
  drop();
  run(s, 0.4);
  assert.equal(s.lives, 2);
  assert.ok(s.balls.length === 1 && s.balls[0].stuck);
});

test('losing one of several balls costs nothing', () => {
  const s = make(FAR);
  s.action();
  s.power('split');
  Object.assign(s.balls[0], { x: 40, y: H + 40, vy: 450 });
  s.update(STEP);
  assert.equal(s.balls.length, 2);
  assert.equal(s.lives, 3);
});

test('the run ends at zero lives and stays ended', () => {
  const s = make(FAR, { lives: 1 });
  s.action();
  s.balls[0].y = H + 60;
  s.update(STEP);
  assert.equal(s.state, 'lost');
  assert.equal(s.action(), false);
  run(s, 1);
  assert.equal(s.state, 'lost');
});

test('three cracks shatter the paddle; time heals them', () => {
  const s = make(FAR);
  idle(s);
  s.crack(0, 'rock');
  s.crack(0, 'rock');
  assert.equal(s.paddle.cracks, 1, 'brief protection after a hit');
  run(s, 12.1);
  assert.equal(s.paddle.cracks, 0);
  for (let i = 0; i < 3; i++) { s.paddle.hurtT = 0; s.crack(0, 'rock'); }
  assert.equal(s.lives, 2);
  assert.equal(s.paddle.cracks, 0);
});

test('limits: touches, time and porcelain', () => {
  let s = make(FAR, { touches: 0 });
  s.action();
  Object.assign(s.balls[0], { x: s.paddle.x, y: PADDLE_Y - 30, vx: 0, vy: 450 });
  run(s, 0.2);
  assert.equal(s.failReason, 'You ran out of touches.');
  s = make(FAR, { time: 1 });
  run(s, 2);
  assert.equal(s.state, 'play', 'the clock waits for the launch');
  idle(s);
  run(s, 1.1);
  assert.equal(s.failReason, 'Time ran out.');
  s = make(['O1....'], { protect: 1 });
  s.damage(s.bricks[0], 1, 'ball');
  assert.equal(s.state, 'play');
  s.damage(s.bricks[1], 1, 'ball');
  s.damage(s.bricks.filter(b => b.type === 'porcelain').find(b => b.alive) ?? s.bricks[0], 1, 'ball');
  assert.equal(s.state, 'lost');
});

test('kiln hearts re-fire neighbours and the count follows', () => {
  const s = make(['.1H1..']);
  idle(s);
  const b = s.bricks[0];
  s.damage(b, 1, 'laser');
  assert.equal(s.remaining, 5);
  run(s, 6.2);
  assert.ok(b.alive);
  assert.equal(s.remaining, 6);
});

test('phantoms only collide while solid', () => {
  const s = make(['GGGGGG', '......', '111111']);
  idle(s);
  const seen = new Set();
  for (let i = 0; i < 5 / STEP; i++) { s.update(STEP); seen.add(s.bricks[0].ghost); }
  assert.equal(seen.size, 2);
});

test('mirror reverses input', () => {
  const s = make(FAR, { mods: { mirror: true } });
  s.setTarget(200);
  run(s, 0.4);
  assert.ok(Math.abs(s.paddle.x - (W - 200)) < 1);
});

test('keyboard movement stops at the walls', () => {
  for (const mods of [{}, { slippery: true }]) {
    const s = make(FAR, { mods });
    s.setKeys(-1);
    run(s, 2);
    assert.ok(Math.abs(s.paddle.x - s.paddle.w / 2) < 1);
    s.setKeys(1);
    run(s, 2.5);
    assert.ok(Math.abs(s.paddle.x - (W - s.paddle.w / 2)) < 1);
  }
});

test('the paddle is where the hand is, out and back', () => {
  const s = make(FAR);
  // Each reversal is followed in the very next step, with nothing left over.
  for (const x of [200, 520, 300, 420, 90]) {
    s.setTarget(x);
    s.update(STEP);
    s.update(STEP);
    s.update(STEP);
    assert.equal(s.paddle.x, x);
  }
  // Past the wall and back: the way back starts at once.
  s.setTarget(-400);
  run(s, 0.1);
  s.setTarget(s.paddle.w / 2 + 5);
  s.update(STEP);
  assert.equal(s.paddle.x, s.paddle.w / 2 + 5);
});

test('the paddle and a held ball move while the world is stopped', () => {
  const s = make(FAR);
  s.update(STEP);
  const { time } = s;
  s.setTarget(300);
  s.steer(0.05);
  assert.equal(s.paddle.x, 300);
  assert.equal(s.balls[0].x, 300 + s.balls[0].offset);
  assert.equal(s.time, time);
});

test('keys answer at once, run fast and stop dead', () => {
  const s = make(FAR);
  const from = s.paddle.x;
  s.setKeys(1);
  s.update(STEP);
  assert.ok(s.paddle.x - from >= 4, 'moves in the first step');
  run(s, 0.3);
  assert.ok(s.paddle.x - from > 280);
  s.setKeys(-1);
  const turn = s.paddle.x;
  s.update(STEP);
  assert.ok(s.paddle.x < turn, 'turns in one step');
  s.setKeys(0);
  const stop = s.paddle.x;
  run(s, 0.2);
  assert.equal(s.paddle.x, stop);
});

test('a hit from the very middle of the paddle is critical once', () => {
  const s = make(['b.....']);
  s.action();
  const b = s.balls[0];
  Object.assign(b, { x: s.paddle.x, y: PADDLE_Y - 30, vx: 0, vy: 450 });
  run(s, 0.1);
  assert.ok(b.crit && s.stats.pures === 1);
  const iron = s.bricks[0];
  Object.assign(b, { x: iron.x, y: iron.y + 60, vx: 0, vy: -450 });
  run(s, 0.15);
  assert.equal(s.stats.crits, 1);
  assert.ok(!b.crit);
  assert.ok(!iron.alive || iron.hp <= 1, 'iron takes more than one point');
  // Off centre, nothing happens.
  Object.assign(b, { x: s.paddle.x + 40, y: PADDLE_Y - 30, vx: 0, vy: 450 });
  run(s, 0.1);
  assert.ok(!b.crit);
});

test('event bricks: charge jumps to three neighbours, chests drop relics', () => {
  const s = make(['1111Z1', '......', '......', 'T.....']);
  idle(s);
  s.damage(s.bricks.find(b => b.type === 'energy'), 1, 'ball', s.balls[0]);
  run(s, 0.4);
  assert.ok(s.stats.arcs >= 3);
  const chest = s.bricks.find(b => b.type === 'chest' && b.alive);
  while (chest.alive) s.damage(chest, 1, 'laser');
  assert.ok(s.pickups.some(p => p.relic));
  s.setTarget(chest.x);
  run(s, 9);
  assert.equal(s.stats.relics, 1);
});

test('a score objective refills the wall and wins at the target', () => {
  const s = make(['1.....'], { objective: { type: 'score', n: 3000 }, time: 60 });
  idle(s);
  let guard = 0;
  while (s.state === 'play' && guard++ < 400) {
    for (const b of s.bricks) if (b.alive) s.damage(b, 9, 'laser');
    run(s, 0.1);
  }
  assert.equal(s.state, 'won');
  assert.ok(s.score >= 3000);
});
