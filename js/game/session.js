// Turns "what the player chose" into a Sim configuration, and a finished Sim
// into a result. Specs are plain objects, so a retry is just the same spec again.
import { Sim } from './sim.js';
import { BOSSES, BOSS_ORDER } from './boss.js';
import { LEVELS, WORLDS, worldOf } from '../data/levels.js';
import { MISSIONS, EXPERIMENTS, DAILY_TWISTS, HIDDEN_STAGE } from '../data/modes.js';
import { BRICKS, parseCode, expandRow } from '../data/bricks.js';
import { PARS } from '../data/pars.js';
import { EVENTS } from '../data/events.js';
import { CONTESTS } from '../data/weekly.js';
import { weekIndex, mod } from '../meta/dates.js';
import { makeBoard } from '../data/procgen.js';
import { mysteryFor } from '../data/mysteries.js';
import { POOLS } from './surprises.js';
import { universeOf } from '../data/universes.js';
import { makeRng, hashString } from '../core/rng.js';
import { stageOf, offerOf, readRun, RUN_LENGTH, START_LIVES } from './chaos.js';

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
  endless({ seed }) {
    return {
      title: 'Endless', sub: 'The wall never stops coming', label: 'Row', world: 0, tip: 'Keep the wall above the line. Every 25 rows earns a life.',
      cfg: { board: { rows: [] }, endless: true, lives: 3, speed: 480, seed },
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
  time({ seed = randomSeed() }) {
    return {
      title: 'Time attack', sub: 'Two minutes on the clock', label: 'Wall', world: 2, tip: 'Each wall you clear adds 15 seconds. A lost ball costs 5.',
      cfg: {
        seed, board: { rows: makeBoard(makeRng(seed), 0.05) }, lives: Infinity, time: 120, timeIsWin: true, boardTime: 15, lossCost: 5, speed: 490,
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
    if (b.secret) return { title: b.name, sub: 'Hidden boss', label: '?', world: b.world, tip: 'The one who built the town. Hearts first.', cfg: { board: { boss: id }, lives: 3, speed: 470 } };
    return {
      title: b.name, sub: `Boss ${i + 1}`, label: String(i + 1), world: b.world, tip: LEVELS[i * 8 + 7].tip, par: PARS[i * 8 + 7],
      cfg: { board: { boss: id }, lives: 3, speed: 430 + i * 14 },
    };
  },
  lab({ id, seed }) {
    const i = EXPERIMENTS.findIndex(e => e.id === id);
    const e = EXPERIMENTS[i];
    return {
      title: e.name, sub: `Experiment ${i + 1}`, label: String(i + 1), world: e.world, tip: e.about,
      cfg: { board: e, mods: { ...e.mods }, lives: 3, speed: 450, seed },
    };
  },
  daily({ key }) {
    const d = dailyFor(key);
    return {
      title: 'Daily challenge', sub: d.twists.map(t => t.name).join(' + '), label: 'Day', world: d.world, tip: d.twists.map(t => t.name).join(' and ') + '.', par: parFor(d),
      cfg: { board: { rows: d.rows }, mods: Object.assign({}, ...d.twists.map(t => t.mods)), lives: 3, speed: 460, seed: d.seed },
    };
  },
  event({ id, stage }) {
    const e = EVENTS.find(x => x.id === id);
    const s = e.stages[stage];
    return {
      title: s.name, sub: `${e.name}, stage ${stage + 1}`, label: String(stage + 1), world: e.world, tip: s.target ? `Score ${s.target.toLocaleString('en')} in ${s.time} seconds.` : e.about, par: s.target ? 0 : parFor(s),
      cfg: { board: s, mods: { ...e.mods, ...s.mods }, lives: 3, time: s.time, objective: s.target ? { type: 'score', n: s.target } : undefined, speed: 455 + stage * 8, seed: 300 + e.world * 10 + stage },
    };
  },
  weekly({ week }) {
    const c = contestOf(week);
    const seed = hashString(`brickmania:week:${week}`);
    const base = { title: c.name, sub: 'Weekly competition', label: 'Week', world: mod(week, 5), tip: `${c.about}.` };
    const walls = makeRng(seed + 1); // its own stream, so wall order never depends on play
    const wall = d => ({ rows: makeBoard(walls, d) });
    const timed = time => ({ board: wall(0.1), lives: Infinity, time, timeIsWin: true, lossCost: 5, speed: 490, ban: ['clock', 'life'], seed, nextBoard: n => wall(Math.min(1, 0.1 + n * 0.08)) });
    const cfg = {
      score: () => ({ board: wall(0.45), lives: 3, speed: 470, seed, ban: ['life'] }),
      bricks: () => timed(90),
      combo: () => timed(120),
      survive: () => ({ board: { rows: [] }, endless: true, oneLife: true, lives: 1, speed: 490, seed, ban: ['life'] }),
      fast: () => ({ board: wall(0.3), lives: 3, speed: 480, seed, ban: ['life'] }),
    }[c.id]();
    return { ...base, cfg };
  },
  chaos({ seed = randomSeed(), run }) {
    const resume = run ? readRun(run) : null;
    if (resume) seed = resume.seed;
    const first = resume ? stageOf(seed, resume.n - 1) : null;
    return {
      title: 'Chaos Run', sub: `Stage 1 of ${RUN_LENGTH}`, label: 'Stage', world: first?.act ?? 0, tip: 'Clear a stage, choose an ability, and see how far it goes.',
      cfg: { seed, board: resume ? { rows: [] } : stageOf(seed, 0), lives: START_LIVES, speed: 440, resume, run: { offer: (n, held) => offerOf(seed, n, held) }, nextBoard: n => stageOf(seed, n) },
    };
  },
  mystery({ key }) {
    const m = mysteryFor(key);
    return {
      title: 'Daily Mystery', sub: 'One rule is not written down', label: 'Day', world: m.world, tip: 'Something here is not as it seems. Play around until it gives itself away.',
      cfg: { board: { rows: m.rows }, mystery: m.id, lives: 4, speed: 450, seed: m.seed },
    };
  },
  secret() {
    const s = HIDDEN_STAGE;
    return { title: s.name, sub: 'Hidden stage', label: '?', world: s.world, tip: s.tip, par: parFor(s), cfg: { board: s, lives: 3, speed: 480, seed: 77 } };
  },
  duel({ base, score, name }) {
    return { ...BUILD[base.mode](base), sub: `Duel with ${name}`, tip: `Beat ${score.toLocaleString('en')} points.`, par: 0 };
  },
};
const randomSeed = () => Math.floor(Math.random() * 1e9);
export const contestOf = week => CONTESTS[mod(week, CONTESTS.length)];
export const thisWeek = today => weekIndex(today);

export function buildSession(spec) {
  const s = BUILD[spec.mode](spec);
  const mode = spec.mode === 'duel' ? spec.base.mode : spec.mode;
  // Competitions, missions with a special goal and mysteries keep to the wall.
  if (POOLS[mode] && !(mode === 'challenge' && s.cfg.objective && s.cfg.objective.type !== 'clear')) s.cfg.surprises = mode;
  s.universe = universeOf(mode, s.world);
  s.spec = spec;
  s.cfg.seed ??= randomSeed();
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
  let duel = null;
  if (spec.mode === 'duel') {
    duel = { name: spec.name, target: spec.score, won: score > spec.score };
    goals = [[`Beat ${spec.name}: ${spec.score.toLocaleString('en')}`, duel.won]];
  } else if (spec.mode === 'weekly') {
    goals = [];
  } else if (sim.objective.type === 'score') {
    goals = [[`Score ${sim.objective.n.toLocaleString('en')}`, won], ['Lose no lives', won && s.livesLost === 0], ['Finish with 20 seconds left', won && sim.timeLeft >= 20]];
  } else if (spec.mode === 'time') {
    goals = [['Clear 1 wall', s.boards >= 1], ['Clear 3 walls', s.boards >= 3], ['Clear 6 walls', s.boards >= 6]];
  } else if (spec.mode === 'endless') {
    goals = [['Reach row 10', s.depth >= 10], ['Reach row 30', s.depth >= 30], ['Reach row 60', s.depth >= 60]];
  } else if (spec.mode === 'chaos') {
    goals = [['Defeat the Fortress', s.boards >= 3], ['Defeat the Fracture', s.boards >= 9], ['Defeat the Overlord', won]];
  } else if (spec.mode === 'mystery') {
    goals = [['Clear the wall', won], ['Find the secret', !!s.mystery], ['Find it without a hint', !!s.mystery && !session.hints]];
  } else {
    goals = [
      [sim.boss ? 'Defeat the boss' : spec.mode === 'challenge' ? 'Complete the mission' : 'Clear the wall', won],
      ['Lose no lives', won && s.livesLost === 0],
      par ? [`Score ${par.toLocaleString('en')}`, won && score >= par] : ['Trigger Mania', won && s.manias > 0],
    ];
  }
  return { spec, seed: session.cfg.seed, duel, won, score, bonus, goals, stars: goals.filter(g => g[1]).length, stats: s, time: sim.time, reason: sim.failReason, mystery: sim.mystery?.id, hints: session.hints ?? 0, perks: sim.perks };
}

export const bestKey = spec =>
  ({ classic: `c${spec.level}`, endless: 'endless', time: 'time', challenge: `m-${spec.id}`, boss: `b-${spec.id}`, lab: `x-${spec.id}`, daily: `d-${spec.key}`,
    event: `e-${spec.id}-${spec.stage}`, weekly: `w-${spec.week}`, secret: `s-${spec.id}`, chaos: 'chaos', mystery: `y-${spec.key}`, duel: 'duel' })[spec.mode];

export function nextSpec(spec) {
  const after = (list, id) => list[list.indexOf(id) + 1];
  if (spec.mode === 'classic') return spec.level + 1 < LEVELS.length ? { mode: 'classic', level: spec.level + 1 } : null;
  if (spec.mode === 'event') return spec.stage < 3 ? { ...spec, stage: spec.stage + 1 } : null; // the fifth stage may be locked
  let id;
  if (spec.mode === 'challenge') id = after(MISSIONS.map(m => m.id), spec.id);
  if (spec.mode === 'lab') id = after(EXPERIMENTS.map(m => m.id), spec.id);
  if (spec.mode === 'boss' && BOSS_ORDER.includes(spec.id)) id = after([...BOSS_ORDER, 'gauntlet'], spec.id);
  return id ? { mode: spec.mode, id } : null;
}
