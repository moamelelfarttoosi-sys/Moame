// Turns "what the player chose" into a Sim configuration, and a finished Sim
// into a result. Specs are plain objects, so a retry is just the same spec again.
import { Sim } from './sim.js';
import { BOSSES, BOSS_ORDER } from './boss.js';
import { LEVELS, WORLDS, worldOf } from '../data/levels.js';
import { MISSIONS, EXPERIMENTS, DAILY_TWISTS } from '../data/modes.js';
import { BRICKS, parseCode, expandRow } from '../data/bricks.js';
import { PARS } from '../data/pars.js';
import { makeBoard } from '../data/procgen.js';
import { makeRng, hashString } from '../core/rng.js';

export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dailyFor(key) {
  const rng = makeRng(hashString(`brickmania:${key}`));
  const twists = [];
  while (twists.length < 2) {
    const t = rng.pick(DAILY_TWISTS);
    if (!twists.includes(t)) twists.push(t);
  }
  return { key, twists, rows: makeBoard(rng, 0.45), world: rng.int(5), seed: rng.int(1e9) };
}

// Score needed for the third star on a generated wall. Campaign stages use the
// measured values in data/pars.js.
export function parFor(level) {
  let sum = 0;
  for (const row of level.rows) {
    for (const ch of expandRow(row)) {
      const p = parseCode(ch);
      if (p && !BRICKS[p.type].optional) sum += BRICKS[p.type].pts;
    }
  }
  return Math.round((sum * 2.1) / 500) * 500;
}

const BUILD = {
  classic({ level }) {
    const L = LEVELS[level];
    const world = worldOf(level);
    return {
      title: L.name, sub: `${WORLDS[world].name}, stage ${(level % 8) + 1}`, label: String(level + 1), world, tip: L.tip, par: PARS[level],
      cfg: { board: L, mods: { ...L.mods }, lives: 3, speed: L.boss ? 430 + world * 14 : 470 + level * 3, seed: 1000 + level },
    };
  },
  endless() {
    return {
      title: 'Endless', sub: 'The wall never stops coming', label: 'Row', world: 0, tip: 'Keep the wall above the line. Every 25 rows earns a life.',
      cfg: { board: { rows: [] }, endless: true, lives: 3, speed: 480 },
    };
  },
  challenge({ id }) {
    const i = MISSIONS.findIndex(m => m.id === id);
    const m = MISSIONS[i];
    return {
      title: m.name, sub: `Mission ${i + 1}`, label: String(i + 1), world: m.world, tip: m.goal,
      cfg: { board: m, mods: { ...m.mods }, lives: m.lives ?? 3, time: m.time, touches: m.touches, protect: m.protect, objective: m.objective, speed: 450, seed: 50 + i },
    };
  },
  time() {
    return {
      title: 'Time attack', sub: 'Two minutes on the clock', label: 'Wall', world: 2, tip: 'Each wall you clear adds 15 seconds. A lost ball costs 5.',
      cfg: {
        board: { rows: makeBoard(makeRng(Math.floor(Math.random() * 1e9)), 0.05) }, lives: Infinity, time: 120, timeIsWin: true, boardTime: 15, lossCost: 5, speed: 490,
        nextBoard: (n, sim) => ({ rows: makeBoard(sim.rng, Math.min(1, 0.05 + n * 0.09)) }),
      },
    };
  },
  boss({ id }) {
    if (id === 'gauntlet') {
      return {
        title: 'The gauntlet', sub: 'Five bosses, five lives', label: 'Boss', world: 4, tip: 'All five, back to back.',
        cfg: { board: { boss: BOSS_ORDER[0] }, lives: 5, speed: 480, nextBoard: n => (BOSS_ORDER[n] ? { boss: BOSS_ORDER[n] } : null) },
      };
    }
    const b = BOSSES[id];
    const i = BOSS_ORDER.indexOf(id);
    return {
      title: b.name, sub: `Boss ${i + 1}`, label: String(i + 1), world: b.world, tip: LEVELS[i * 8 + 7].tip, par: PARS[i * 8 + 7],
      cfg: { board: { boss: id }, lives: 3, speed: 430 + i * 14 },
    };
  },
  lab({ id }) {
    const i = EXPERIMENTS.findIndex(e => e.id === id);
    const e = EXPERIMENTS[i];
    return {
      title: e.name, sub: `Experiment ${i + 1}`, label: String(i + 1), world: e.world, tip: e.about,
      cfg: { board: e, mods: { ...e.mods }, lives: 3, speed: 450 },
    };
  },
  daily({ key }) {
    const d = dailyFor(key);
    return {
      title: 'Daily challenge', sub: d.twists.map(t => t.name).join(' + '), label: 'Day', world: d.world, tip: d.twists.map(t => t.name).join(' and ') + '.', par: parFor(d),
      cfg: { board: { rows: d.rows }, mods: Object.assign({}, ...d.twists.map(t => t.mods)), lives: 3, speed: 460, seed: d.seed },
    };
  },
};

export function buildSession(spec) {
  const s = BUILD[spec.mode](spec);
  s.spec = spec;
  s.cfg.seed ??= Math.floor(Math.random() * 1e9);
  s.sim = new Sim(s.cfg);
  return s;
}

// Three goals per run; each one met is a star.
export function resultOf(session) {
  const { sim, spec, par } = session;
  const won = sim.state === 'won';
  const s = sim.stats;
  let bonus = 0;
  if (won && Number.isFinite(sim.lives)) bonus = sim.lives * 500 + Math.ceil(sim.timeLeft ?? 0) * 50;
  const score = sim.score + bonus;
  let goals;
  if (spec.mode === 'time') {
    goals = [['Clear 1 wall', s.boards >= 1], ['Clear 3 walls', s.boards >= 3], ['Clear 6 walls', s.boards >= 6]];
  } else if (spec.mode === 'endless') {
    goals = [['Reach row 10', s.depth >= 10], ['Reach row 30', s.depth >= 30], ['Reach row 60', s.depth >= 60]];
  } else {
    goals = [
      [sim.boss ? 'Defeat the boss' : spec.mode === 'challenge' ? 'Complete the mission' : 'Clear the wall', won],
      ['Lose no lives', won && s.livesLost === 0],
      par ? [`Score ${par.toLocaleString('en')}`, won && score >= par] : ['Trigger Mania', won && s.manias > 0],
    ];
  }
  return { spec, won, score, bonus, goals, stars: goals.filter(g => g[1]).length, stats: s, time: sim.time, reason: sim.failReason };
}

export const bestKey = spec =>
  ({ classic: `c${spec.level}`, endless: 'endless', time: 'time', challenge: `m-${spec.id}`, boss: `b-${spec.id}`, lab: `x-${spec.id}`, daily: `d-${spec.key}` })[spec.mode];

export function nextSpec(spec) {
  const after = (list, id) => list[list.indexOf(id) + 1];
  if (spec.mode === 'classic') return spec.level + 1 < LEVELS.length ? { mode: 'classic', level: spec.level + 1 } : null;
  let id;
  if (spec.mode === 'challenge') id = after(MISSIONS.map(m => m.id), spec.id);
  if (spec.mode === 'lab') id = after(EXPERIMENTS.map(m => m.id), spec.id);
  if (spec.mode === 'boss' && spec.id !== 'gauntlet') id = after([...BOSS_ORDER, 'gauntlet'], spec.id);
  return id ? { mode: spec.mode, id } : null;
}
