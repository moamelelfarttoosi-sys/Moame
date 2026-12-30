// Things that happen without being asked for. Each mode draws from its own
// pool. The rules that keep them fair: nothing here ever takes something from
// the player, everything is announced or visible before it matters, the same
// one never comes twice running, and what happens and when is drawn from its own
// random stream. Weekly competitions have none, so everyone gets the same run.
import { W, H, PADDLE_Y, MAX_BALLS } from '../core/config.js';
import { clamp } from '../core/physics.js';
import { BRICKS } from '../data/bricks.js';
import { PERKS } from '../data/perks.js';

const clay = sim => sim.bricks.filter(b => b.alive && b.type === 'clay' && !b.falling && !b.treat);
const flying = sim => sim.balls.filter(b => !b.stuck && !b.echo);
const treat = (sim, s, kind, t) => {
  const b = s.rng.pick(clay(sim));
  Object.assign(b, { treat: kind, treatT: t, treatFor: t });
  return { x: b.x, y: b.y };
};
const timed = sim => sim.timeLeft !== null;

// `fits` says when one may happen, `go` makes it happen and returns where.
export const SURPRISES = {
  golden: { name: 'Golden brick', about: 'Break it before the shine fades', fits: s => clay(s).length > 3, go: (sim, s) => treat(sim, s, 'gold', 12) },
  cat: { name: 'The kiln cat', about: 'It drops something if the ball says hello', fits: s => !s.guests.length && !s.boss, go(sim, s) {
    const dir = s.rng.chance(0.5) ? 1 : -1;
    const low = Math.max(300, ...sim.bricks.filter(b => b.alive).map(b => b.y));
    const y = clamp(low + 110, 420, 700);
    sim.guests.push({ k: 'cat', x: W / 2 - dir * (W / 2 + 30), y, vx: dir * 66, vy: 0, r: 34, t: 0, met: false });
    return { x: W / 2, y };
  } },
  // The Ascent
  meteors: { name: 'Meteor shower', about: 'Help from above', fits: s => clay(s).length > 8, go(sim, s) {
    for (let i = 0; i < 4; i++) {
      const b = s.rng.pick(clay(sim));
      sim.guests.push({ k: 'meteor', x: b.x + 260, y: b.y - 420 - i * 90, tx: b.x, ty: b.y, vx: -260, vy: 420, r: 0, t: 0, wait: i * 0.35 });
    }
    return { x: W / 2, y: 200 };
  } },
  updraft: { name: 'Updraft', about: 'The wall is lifted back up', fits: s => s.cfg.endless && s.bricks.some(b => b.alive && b.y > 420), go(sim) { sim.lift = 84; return { x: W / 2, y: 500 }; } },
  balloon: { name: 'Balloon', about: 'Touch it for a shield', fits: s => !s.guests.length, go(sim, s) {
    const dir = s.rng.chance(0.5) ? 1 : -1;
    sim.guests.push({ k: 'balloon', x: W / 2 - dir * 330, y: 700, vx: dir * 48, vy: -24, r: 36, t: 0 });
    return { x: W / 2, y: 640 };
  } },
  // The Clockwork
  freeze: { name: 'Time stands still', about: 'The clock stops for five seconds', fits: s => timed(s) && s.timeLeft < 90, go(sim) { sim.frozen = 5; return { x: W / 2, y: 400 }; } },
  hour: { name: 'Golden hour', about: 'The clock-faced brick is worth five seconds', fits: s => timed(s) && clay(s).length > 3, go: (sim, s) => treat(sim, s, 'clock', 14) },
  cuckoo: { name: 'Cuckoo!', about: 'It strikes the hour on the wall', fits: s => clay(s).length > 10, go(sim, s) {
    const list = clay(sim);
    for (let i = 0; i < 7; i++) sim.queue.push({ t: 0.5 + i * 0.22, brick: s.rng.pick(list), n: 1, src: 'cuckoo' });
    sim.guests.push({ k: 'cuckoo', x: W / 2, y: 0, vx: 0, vy: 0, r: 0, t: 0 });
    return { x: W / 2, y: 120 };
  } },
  // The Paper Carnival
  mono: { name: 'One colour', about: 'Every plain brick matches. Strike!', fits: s => clay(s).length > 12, go(sim, s) {
    const color = s.rng.int(6);
    for (const b of clay(sim)) b.color = color;
    return { x: W / 2, y: 260 };
  } },
  wild: { name: 'Wild card', about: 'Break it to borrow an ability for this stage', fits: s => !!s.cfg.run && clay(s).length > 3, go: (sim, s) => treat(sim, s, 'wild', 16) },
  troupe: { name: 'The troupe arrives', about: 'Four extra balls, one flight only', fits: s => flying(s).length > 0 && s.balls.length + 4 <= MAX_BALLS && !s.mods.twin && !s.mods.gravity, go(sim) {
    const b = flying(sim)[0];
    for (const a of [-0.9, -0.45, 0.45, 0.9]) {
      sim.guestBall(b, a);
    }
    return { x: b.x, y: b.y };
  } },
  moon: { name: 'Moonrise', about: 'Shots bend towards the wall', fits: s => !s.mods.gravity && !s.boss && !s.ents.some(e => e.k === 'well'), go(sim) {
    const y = clamp(Math.min(...sim.bricks.filter(b => b.alive).map(b => b.y)) + 60, 120, 400);
    sim.ents.push({ k: 'well', moon: true, x: W / 2, y, x0: W / 2, y0: y, R: 460, power: 900, a: 0, t: 0, hitT: 9, ends: 8 });
    return { x: W / 2, y };
  } },
  // The Theatre
  roses: { name: 'The crowd is with you', about: 'They throw what they have', fits: s => !!s.boss, go(sim, s) {
    for (const x of [200, 520]) sim.dropPower(x + s.rng.range(-60, 60), 60, true);
    return { x: W / 2, y: 100 };
  } },
  spotlight: { name: 'Spotlight', about: 'A ball that crosses the light comes out charged', fits: s => !s.ents.some(e => e.k === 'spot'), go(sim, s) {
    const phase = s.rng.next();
    sim.ents.push({ k: 'spot', x: W / 2 + Math.sin(phase * Math.PI * 2) * 210, y: 560, x0: W / 2, y0: 560, w: 120, a: 0, t: 0, hitT: 9, ends: 12, move: { ax: 210, period: 6, phase } });
    return { x: W / 2, y: 560 };
  } },
  // The Drawing Office and the Phosphor Lab
  draft: { name: 'Projected path', about: 'The next bounces are drawn for you', fits: s => !s.mods.gravity, go(sim) { sim.compass = 12; return { x: W / 2, y: 600 }; } },
  surge: { name: 'Power surge', about: 'The wall arcs to itself', fits: s => clay(s).length > 8, go(sim, s) {
    const list = clay(sim);
    for (let i = 0; i < 3; i++) sim.arc(s.rng.pick(list));
    return { x: W / 2, y: 260 };
  } },
  slowlight: { name: 'Slow light', about: 'Everything takes its time', fits: s => !s.mods.gravity, go(sim) { sim.fx.slow = Math.max(sim.fx.slow ?? 0, 5); return { x: W / 2, y: 480 }; } },
};

export const POOLS = {
  classic: ['golden', 'cat', 'roses'],
  endless: ['meteors', 'updraft', 'balloon', 'golden', 'cat'],
  time: ['freeze', 'hour', 'cuckoo'],
  chaos: ['mono', 'wild', 'troupe', 'moon', 'golden', 'cat', 'roses'],
  boss: ['roses', 'spotlight'],
  challenge: ['draft', 'cat'],
  lab: ['surge', 'golden', 'draft', 'slowlight'],
  daily: ['spotlight', 'golden', 'mono'],
  event: ['golden', 'cat', 'balloon'],
};

export const makeSurprise = (pool, rng) => ({ pool: POOLS[pool], rng, t: rng.range(12, 20), last: '', n: 0 });

export function updateSurprises(sim, dt) {
  updateGuests(sim, dt);
  for (const b of sim.bricks) if (b.treat && (b.treatT -= dt) <= 0) b.treat = null;
  for (const e of sim.ents) if (e.ends && e.t > e.ends) e.over = true;
  if (sim.ents.some(e => e.over)) sim.ents = sim.ents.filter(e => !e.over);
  for (const e of sim.ents) if (e.k === 'spot') for (const b of sim.balls) if (!b.stuck && !b.charge && Math.abs(b.x - e.x) < e.w / 2 && Math.abs(b.y - e.y) < 60) { b.charge = 1; sim.emit('lit', { x: b.x, y: b.y }); }
  if (sim.lift > 0) {
    const d = Math.min(sim.lift, dt * 60);
    sim.lift -= d;
    sim.scrollY -= d;
  }
  if (sim.frozen > 0) sim.frozen -= dt;
  if (sim.compass > 0) sim.compass -= dt;
  const s = sim.surprise;
  if (!s || !flying(sim).length) return;
  if ((s.t -= dt) > 0) return;
  const can = s.pool.filter(k => k !== s.last && SURPRISES[k].fits(sim));
  if (!can.length) {
    s.t = 2;
    return;
  }
  surprise(sim, s.rng.pick(can));
  s.t = s.rng.range(24, 38);
}

export function surprise(sim, id) {
  const s = sim.surprise;
  s.last = id;
  s.n++;
  sim.stats.surprises++;
  const at = SURPRISES[id].go(sim, s);
  sim.emit('surprise', { id, ...at });
}

function updateGuests(sim, dt) {
  for (const o of sim.guests) {
    o.t += dt;
    if (o.wait > 0) {
      o.wait -= dt;
      continue;
    }
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (o.k === 'meteor' && o.y >= o.ty) {
      o.gone = true;
      sim.explode(o.tx, o.ty, 58, 1);
    }
    if (o.k === 'cuckoo' && o.t > 2.4) o.gone = true;
    if (o.x < -60 || o.x > W + 340 || o.y > H || o.y < -900) o.gone = true;
    if (!o.r || o.met) continue;
    if (sim.balls.some(b => !b.stuck && Math.hypot(b.x - o.x, b.y - o.y) < o.r + b.r)) {
      o.met = true;
      if (o.k === 'cat') {
        sim.stats.cats++;
        o.vx *= 2.4;
        sim.dropPower(o.x, o.y, true);
      } else {
        o.gone = true;
        sim.shield = Math.min(2, sim.shield + 1);
        for (let i = 0; i < 4; i++) sim.dropShard(o.x, o.y);
      }
      sim.emit('met', { x: o.x, y: o.y, k: o.k });
    }
  }
  if (sim.guests.some(o => o.gone)) sim.guests = sim.guests.filter(o => !o.gone);
}

// A treated brick has been broken in time.
export function openTreat(sim, br) {
  const kind = br.treat;
  br.treat = null;
  if (kind === 'gold') {
    sim.stats.golds++;
    for (let i = 0; i < 6; i++) sim.dropShard(br.x, br.y);
    sim.gild(br);
  } else if (kind === 'clock') {
    if (sim.timeLeft !== null) sim.timeLeft += 5;
  } else if (kind === 'wild') {
    const pool = Object.keys(PERKS).filter(k => !['life', 'spare', 'net', 'hot', 'supply'].includes(k) && sim.perk(k) < PERKS[k].max);
    const id = sim.surprise.rng.pick(pool);
    sim.perks[id] = sim.perk(id) + 1;
    sim.loans.push(id);
    sim.paddle.baseW = sim.paddleWidth();
    sim.emit('borrow', { x: br.x, y: br.y, id });
    return;
  }
  sim.emit('treat', { x: br.x, y: br.y, kind });
}

// Borrowed abilities go back when the stage ends.
export function returnLoans(sim) {
  for (const id of sim.loans) if (!--sim.perks[id]) delete sim.perks[id];
  sim.loans.length = 0;
}

// ---- Hidden combinations, never explained in the game ----

// The four bricks at the corners of the wall.
export function findCorners(sim) {
  const list = sim.bricks.filter(b => b.need && !b.minion);
  if (list.length < 16) return null;
  const ys = list.map(b => b.y);
  const ends = y => { const row = list.filter(b => b.y === y).sort((a, b) => a.x - b.x); return [row[0], row[row.length - 1]]; };
  const set = new Set([...ends(Math.min(...ys)), ...ends(Math.max(...ys))]);
  return set.size === 4 ? set : null;
}

export function checkCorners(sim, br) {
  const c = sim.corners;
  if (!c?.delete(br)) return;
  if (sim.remaining < sim.total * 0.5) sim.corners = null;
  else if (!c.size) {
    sim.corners = null;
    sim.stats.corners = 1;
    for (const b of sim.bricks) if (b.alive && !BRICKS[b.type].optional) b.gilt = true;
    sim.emit('corners', { x: W / 2, y: 260 });
  }
}

// A giant ball that is also explosive.
export function checkCannon(sim) {
  if (sim.stats.cannon || !sim.fx.giant || !sim.fx.blast) return;
  sim.stats.cannon = 1;
  const b = flying(sim)[0] ?? { x: sim.paddle.x, y: PADDLE_Y - 200 };
  sim.explode(b.x, b.y, 190, 2);
  sim.emit('cannon', { x: b.x, y: b.y });
}
