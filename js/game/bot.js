// An automatic player, used by the tests and as the house bots in weekly
// competitions: follows the most urgent falling ball, varies its aim,
// and has a limited hand speed so it can miss. `strike` is the share of returns
// it tries to time.
import { H, PADDLE_Y, STEP, W } from '../core/config.js';

// Returns a function that decides and steps the sim once.
export function makeBot(sim, { skill = 1500, wobble = 0, strike = 0 } = {}) {
  let aim = 0.3;
  let touches = 0;
  let tried = -1;
  let x = W / 2;
  return () => {
    if (sim.draft) sim.choose(sim.draft[touches % sim.draft.length]);
    if (sim.balls.some(b => b.stuck) || sim.heat >= 100) sim.action();
    let want = W / 2;
    let soon = Infinity;
    for (const b of sim.balls) {
      const deck = b.vy > 0 ? PADDLE_Y : H - PADDLE_Y;
      if (b.stuck || b.echo || (b.vy <= 0 && !sim.mods.twin)) continue;
      const t = (deck - b.y) / b.vy;
      if (t > -0.05 && t < soon) {
        soon = t;
        let px = b.x + b.vx * Math.min(t, 0.5);
        if (sim.mods.wrap) px = (px + W) % W;
        else if (px < 0) px = -px;
        else if (px > W) px = 2 * W - px;
        want = px - aim * (sim.paddle.w / 2) * 0.8 + Math.sin(touches * 5.3) * wobble;
      }
    }
    if (strike && soon < 0.09 && tried !== touches) {
      tried = touches;
      if (Math.abs(Math.sin(touches * 7.7)) < strike * 1.2) sim.action();
    }
    // Step aside for falling hazards unless a ball needs catching right now.
    if (soon > 0.3) {
      const reach = sim.paddle.w / 2 + 26;
      for (const s of sim.shots) {
        const t = (PADDLE_Y - s.y) / Math.max(60, s.vy);
        const sx = s.x + s.vx * t;
        if (t < 0.7 && Math.abs(sx - want) < reach) want = sx + (sx > W / 2 ? -reach : reach);
      }
    }
    for (const m of sim.beams) if (soon > 0.35 && m.t > m.warn - 0.4 && Math.abs(m.x - want) < 110) want = m.x + (m.x > W / 2 ? -130 : 130);
    if (sim.stats.touches !== touches) {
      touches = sim.stats.touches;
      aim = Math.sin(touches * 2.4) * 0.8;
    }
    x += Math.max(-skill * STEP, Math.min(skill * STEP, want - x));
    sim.setTarget(sim.mods.mirror ? W - x : x);
    sim.update(STEP);
  };
}

export function playBot(sim, { seconds = 600, each, ...options } = {}) {
  const step = makeBot(sim, options);
  const steps = seconds / STEP;
  let i = 0;
  for (; i < steps && sim.state === 'play'; i++) {
    step();
    each?.(sim, i);
    sim.events.length = 0;
  }
  return i * STEP;
}
