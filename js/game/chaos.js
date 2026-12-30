// The Chaos Run: twelve stages, every third one a boss, and a choice of three
// abilities after each. Everything here follows from the seed, so a shared or
// resumed run meets the same walls.
import { makeRng } from '../core/rng.js';
import { makeBoard } from '../data/procgen.js';
import { PERKS } from '../data/perks.js';
import { BOSSES } from './boss.js';

export const RUN_LENGTH = 12;
export const RUN_BOSSES = ['fortress', 'core', 'fracture', 'overlord'];
export const START_LIVES = 3;

const rotor = (x, y, len, speed) => ({ k: 'rotor', x, y, len, speed });
const bumper = (x, y, r) => ({ k: 'bumper', x, y, r });
// What sets one wall apart from the next. Named to the player before it starts.
export const TWISTS = [
  { id: 'bumpers', name: 'Bumpers', about: 'Three bumpers kick the ball around', ents: [bumper(170, 500, 24), bumper(360, 580, 28), bumper(550, 500, 24)] },
  { id: 'rotors', name: 'Turnstiles', about: 'Two rotors guard the way up', ents: [rotor(190, 530, 150, 1.6), rotor(530, 530, 150, -1.6)] },
  { id: 'wind', name: 'Crosswind', about: 'Wind pushes the ball to the right', ents: [{ k: 'wind', y0: 460, y1: 740, ax: 300 }] },
  { id: 'doors', name: 'Side doors', about: 'Portals join the floor to the ceiling', ents: [{ k: 'portal', x: 70, y: 600, x2: 360, y2: 56, r: 26 }, { k: 'portal', x: 650, y: 600, x2: 70, y2: 56, r: 26 }] },
  { id: 'well', name: 'Gravity well', about: 'A well bends every shot', ents: [{ k: 'well', x: 360, y: 570, R: 240, power: 1400 }] },
  { id: 'dark', name: 'Lights out', about: 'The ball is your lantern', mods: { dark: true } },
  { id: 'slick', name: 'Slick floor', about: 'The paddle keeps sliding', mods: { slippery: true } },
  { id: 'sink', name: 'Sinking wall', about: 'The wall creeps down', mods: { descend: 3.2 } },
  { id: 'rich', name: 'Shard rain', about: 'Most bricks drop a shard', mods: { rich: true } },
];

const BOSS_BOARD = {
  fortress: { top: 84, rows: ['......', '..aaaa', '..abbb', '..ab..', '..ab..', '..ab..', '..abbb', '..aEaa'] },
  core: { ents: [rotor(150, 480, 130, 1.4), rotor(570, 480, 130, -1.4)] },
  fracture: { ents: [{ k: 'portal', x: 90, y: 620, x2: 630, y2: 330, r: 26 }] },
  overlord: {},
};

export function stageOf(seed, n) {
  if (n >= RUN_LENGTH) return null;
  const speed = 440 + n * 10;
  if (n % 3 === 2) {
    const boss = RUN_BOSSES[(n - 2) / 3];
    return { boss, speed, ...BOSS_BOARD[boss], act: (n - 2) / 3 };
  }
  const deck = makeRng(seed + 31);
  const order = TWISTS.map(t => [deck.next(), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
  const wall = n - Math.floor(n / 3);
  const twist = n ? order[wall % order.length] : null; // the first wall is plain
  return { rows: makeBoard(makeRng(seed + n * 977 + 1), 0.06 + n * 0.08, true), speed, twist, mods: twist?.mods, ents: twist?.ents, act: Math.floor(n / 3) };
}

const FIGHT = {
  fortress: 'It never moves. Break in faster than it mends its walls.',
  core: 'Closed until every conduit around it is broken. Then hurry.',
  fracture: 'It takes the room apart. Two blinks, and everything moves.',
  overlord: 'Everything you have met on this run, one after another.',
};
// What the player is told before a stage.
export function describe(board) {
  if (board.boss) return { boss: board.boss, title: BOSSES[board.boss].name, tip: FIGHT[board.boss] };
  return board.twist ? { title: board.twist.name, tip: `${board.twist.about}.` } : { title: 'Plain wall', tip: 'Nothing up its sleeve.' };
}

// Three abilities that can still be taken, of at least two kinds.
export function offerOf(seed, n, held) {
  const rng = makeRng(seed + n * 1319 + 7);
  const pool = Object.keys(PERKS).filter(k => (held[k] ?? 0) < PERKS[k].max);
  const out = [];
  while (out.length < 3 && pool.length) {
    const [k] = pool.splice(rng.int(pool.length), 1);
    if (out.length === 2 && out.every(o => PERKS[o].kind === PERKS[k].kind) && pool.some(o => PERKS[o].kind !== PERKS[k].kind)) continue;
    out.push(k);
  }
  return out;
}

// A run put down between stages, as text for the save file.
export const packRun = run => JSON.stringify(run);
export function readRun(text) {
  try {
    const r = JSON.parse(text);
    const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (!whole(r.seed, 0, 2 ** 32) || !whole(r.n, 1, RUN_LENGTH - 1) || !whole(r.lives, 1, 99) || !whole(r.score, 0, 1e9)) return null;
    const perks = {};
    for (const [k, v] of Object.entries(r.perks ?? {})) if (PERKS[k] && whole(v, 1, PERKS[k].max)) perks[k] = v;
    const num = v => (Number.isFinite(v) && v >= 0 ? v : 0);
    return { seed: r.seed, n: r.n, lives: r.lives, score: r.score, heat: Math.min(100, num(r.heat)), time: num(r.time), perks, stats: r.stats && typeof r.stats === 'object' ? r.stats : {} };
  } catch {
    return null;
  }
}
