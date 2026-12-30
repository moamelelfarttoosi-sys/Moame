// Strike, Perfect and echo, glaze runs, undercutting, and the bricks built for chains.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/game/sim.js';
import { playBot } from '../js/game/bot.js';
import { buildSession } from '../js/game/session.js';
import { adviceFor, marksOf, timing } from '../js/meta/coach.js';
import { STEP, W, PADDLE_Y, SWING, WHIFF } from '../js/core/config.js';

const make = (rows, cfg = {}) => new Sim({ board: { rows, ...cfg.board }, speed: 450, seed: 3, mods: { noDrops: true }, ...cfg });
const run = (sim, seconds) => { for (let i = 0; i < seconds / STEP; i++) sim.update(STEP); };
const seen = (s, t) => s.events.filter(e => e.t === t);
// Launch, and drop the ball towards the paddle from `up` units above it.
const drop = (s, { x = 360, up = 60 } = {}) => {
  s.action();
  const b = s.balls[0];
  Object.assign(b, { x, y: PADDLE_Y - 20 - up, vx: 0, vy: 450 });
  s.paddle.x = s.target = 360;
  return b;
};
// A sim whose ball hovers out of the way.
const calm = (rows, cfg) => {
  const s = make(rows, cfg);
  s.action();
  Object.assign(s.balls[0], { x: 360, y: 700 });
  s.stepBall = () => {};
  return s;
};
const at = (s, c, r) => s.bricks.find(b => b.c === c && b.r === r);
const hit = (s, c, r, src = 'laser') => s.damage(at(s, c, r), 9, src);

test('a press timed to the bounce is a Strike, early or slightly late', () => {
  for (const [press, want] of [[0.3, 0], [0.1, 1], [-0.05, 1], [-0.12, 0]]) { // seconds before the bounce
    const s = make(['222222']);
    const b = drop(s, { x: 390, up: 200 });
    let pressed = false;
    let landed = 0;
    for (let i = 0; i < 100; i++) {
      const eta = b.vy > 0 ? (PADDLE_Y - 18 - b.y) / b.vy : -b.landT;
      if (!pressed && eta <= press) {
        s.action();
        pressed = true;
      }
      s.update(STEP);
      landed = s.stats.touches;
    }
    assert.ok(pressed && landed === 1);
    assert.equal(s.stats.strikes, want, `pressed ${press}s before the bounce`);
  }
});

test('a press that meets nothing pauses the next one, so mashing does not pay', () => {
  const s = calm(['222222']);
  assert.equal(s.action(), true);
  assert.equal(s.action(), false);
  run(s, SWING + 0.02);
  assert.equal(s.action(), false);
  run(s, WHIFF + 0.02);
  assert.equal(s.action(), true);
  assert.equal(s.stats.strikes, 0);
});

test('a Strike runs through touching clay of one colour and no further', () => {
  const s = calm(['222222', '111111', '222222']);
  s.glazeRun(at(s, 0, 1), 5);
  s.damage(at(s, 0, 1), 2, 'ball', s.balls[0]);
  run(s, 0.5);
  assert.equal(s.stats.bestRun, 6);
  assert.deepEqual(s.bricks.filter(b => !b.alive).map(b => b.c), [0, 1, 2, 3, 4, 5]);
  assert.ok(s.bricks.every(b => b.alive || b.r === 1));
});

test('a Perfect sends an echo from the opposite side that cannot cost a life', () => {
  const s = make(['222222']);
  const b = drop(s, { x: 366 });
  s.paddle.x = s.target = 366;
  run(s, 0.05);
  s.action();
  run(s, 0.12);
  assert.equal(s.stats.perfects, 1);
  const echo = s.balls.find(o => o.echo);
  assert.ok(echo && Math.abs(echo.vx) > 50, 'it does not retrace the first ball');
  Object.assign(echo, { x: 60, y: 700, vx: 0, vy: 450 });
  run(s, 0.6);
  assert.ok(!s.balls.some(o => o.echo), 'the echo fades before the paddle');
  assert.equal(s.stats.livesLost, 0);
  // Losing the real ball costs a life even while an echo is still flying.
  s.addBall({ x: 200, y: 600, vx: 0, vy: -100, echo: true });
  Object.assign(b, { x: 40, y: 1000, vx: 0, vy: 450 });
  run(s, 0.05);
  assert.equal(s.stats.livesLost, 1);
});

test('returning off the tip of the paddle is an edge save', () => {
  const s = make(['222222']);
  drop(s, { x: 360 + 58 });
  run(s, 0.3);
  assert.equal(s.stats.edges, 1);
  assert.equal(s.score, 100);
});

test('a piece cut off from the top of the wall falls and counts as broken', () => {
  const s = calm(['1.....', '1.....', '1.....']);
  hit(s, 0, 0);
  run(s, STEP * 2);
  assert.equal(s.bricks.filter(b => b.falling && b.alive).length, 2);
  assert.equal(seen(s, 'collapse')[0].n, 2);
  assert.equal(s.remaining, 6 - 1);
  run(s, 2);
  assert.equal(s.remaining, 3, 'the far side still hangs');
  assert.equal(s.stats.bricks, 3);
});

test('nothing falls while it is still attached, and steel holds things up', () => {
  const a = calm(['111111', '1.....']);
  hit(a, 0, 0);
  hit(a, 5, 0);
  run(a, 0.5);
  assert.equal(a.stats.falls, 1, 'only the brick under the gap');
  const b = calm(['111111', 'X.....', '1.....']);
  hit(b, 0, 0);
  run(b, 0.5);
  assert.equal(b.stats.falls, 0);
});

test('a falling brick breaks what it lands on, and pays when caught', () => {
  const s = calm(['1.....', '2.....', '......', '3.....', '4.....']);
  hit(s, 0, 0);
  run(s, 1);
  assert.ok(!at(s, 0, 3).alive);
  const c = calm(['1.....', '2.....']);
  c.paddle.x = c.target = 0;
  hit(c, 0, 0);
  run(c, 2);
  assert.equal(c.stats.catches, 1);
});

test('a wall whose last pieces are falling cannot be lost', () => {
  const s = make(['1.....', '1.....'], { lives: 1 });
  s.action();
  for (const c of [0, 11]) hit(s, c, 0);
  s.update(STEP);
  s.balls[0].y = 1000;
  run(s, 2);
  assert.equal(s.state, 'won');
});

test('a large severed piece settles instead of emptying the wall', () => {
  const s = calm(['1.....', '222222', '222222', '222222']);
  hit(s, 0, 0);
  hit(s, 11, 0);
  run(s, 1);
  assert.equal(s.stats.falls, 0);
});

test('an endless wall is held up by its top row', () => {
  const s = new Sim({ board: { rows: [] }, endless: true, speed: 450, seed: 9 });
  s.action();
  s.stepBall = () => {};
  const low = s.bricks.find(b => b.alive && b.r === 0);
  s.damage(low, 9, 'laser');
  run(s, 0.1);
  assert.ok(s.stats.falls <= 18);
  assert.ok(s.bricks.filter(b => b.alive && !b.falling).length > 30);
});

test('a kiln heart puts a fallen neighbour back where it was', () => {
  const s = calm(['111111', '1H1111', '1.....']);
  hit(s, 0, 1);
  run(s, 2);
  const b = at(s, 0, 2);
  assert.ok(!b.alive);
  for (let i = 0; i < 6; i++) { const h = at(s, 1, 1); h.t = 7; s.update(STEP); }
  assert.ok(b.alive && !b.falling);
  assert.ok(Math.abs(b.y - b.y0) < 1);
});

test('prism, gilder and switch do what the guide says', () => {
  const p = calm(['222222', '......', '.....C']);
  p.balls[0].vx = 0;
  p.balls[0].vy = 450; // already bounced, so it came from below
  p.damage(at(p, 5, 2), 1, 'ball', p.balls[0]);
  assert.equal(p.glass.length, 5);
  run(p, 0.6);
  assert.ok(p.stats.bricks >= 4, `${p.stats.bricks} broken`);

  const g = calm(['.....1', '.....D']);
  hit(g, 5, 1);
  const before = g.score;
  hit(g, 5, 0);
  assert.equal(g.score - before, 150);

  const s = calm(['X.....', '1.....', '.....S']);
  hit(s, 5, 2);
  assert.ok(s.bricks.every(b => b.type !== 'steel'));
  s.damage(at(s, 0, 0), 1, 'ball', s.balls[0]);
  assert.ok(!at(s, 0, 0).alive);
  run(s, 0.1);
  assert.ok(at(s, 0, 1).falling);
});

test('one trip and one chain pay once, by size', () => {
  const s = calm(['222222']);
  s.bricks.slice(0, 8).forEach(b => s.damage(b, 1, 'laser'));
  const before = s.score;
  s.endFlight(360, PADDLE_Y);
  assert.equal(s.score - before, 320);
  s.endFlight(360, PADDLE_Y);
  assert.equal(s.score - before, 320);
  assert.equal(s.stats.bestFlight, 8);
  const c = calm(['1E11E1', '1E11E1', '111111']);
  hit(c, 1, 0);
  run(c, 1.5);
  assert.equal(seen(c, 'chain').length, 1);
  assert.equal(c.stats.bestChain, seen(c, 'chain')[0].n);
});

test('timing presses well pays: same bot, more score, faster clears', () => {
  const play = strike => {
    let score = 0;
    let time = 0;
    for (const level of [0, 2, 8, 16]) {
      const { sim } = buildSession({ mode: 'classic', level });
      playBot(sim, { seconds: 300, strike });
      assert.equal(sim.state, 'won');
      score += sim.score;
      time += sim.time;
    }
    return { score, time };
  };
  const [plain, skilled] = [play(0), play(0.8)];
  assert.ok(skilled.score > plain.score && skilled.time < plain.time, JSON.stringify({ plain, skilled }));
});

test('advice and personal marks are drawn from the run', () => {
  const { stats } = make(['222222']);
  const spec = { mode: 'classic', level: 3 };
  assert.equal(timing({ swings: 3, strikes: 1 }), null);
  assert.equal(timing({ swings: 10, strikes: 7 }), 70);
  assert.match(adviceFor({ stats, won: true, spec }, { strikes: 0 }), /Strike/);
  assert.match(adviceFor({ stats: { ...stats, swings: 10, strikes: 2 }, won: true, spec }, { strikes: 9 }), /20%/);
  assert.deepEqual(marksOf({ ...stats, maxCombo: 30 }, { runs: 0 }), []);
  assert.deepEqual(marksOf({ ...stats, maxCombo: 30, bestChain: 7 }, { runs: 2, maxCombo: 20, bestChain: 9 }).map(m => [m.n, m.was]), [[30, 20]]);
});
