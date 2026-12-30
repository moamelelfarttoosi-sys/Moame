// Duel codes: a finished run packed into a short string that another player
// can type in to face the same wall. There is no server, so a code is a
// friendly claim, not proof: the checksum only catches typing mistakes.
import { MISSIONS, EXPERIMENTS } from '../data/modes.js';
import { LEVELS } from '../data/levels.js';
import { EVENTS } from '../data/events.js';
import { BOSS_ORDER } from '../game/boss.js';
import { hashString } from '../core/rng.js';
import { isDay } from './dates.js';

const bosses = [...BOSS_ORDER, 'gauntlet'];
const pick = (list, i) => list[i]?.id ?? null;
const FORMS = {
  c: { mode: 'classic', pack: s => s.level, open: a => (Number.isInteger(+a) && LEVELS[a] ? { level: +a } : null) },
  n: { mode: 'endless', pack: () => 0, open: () => ({}), seeded: true },
  t: { mode: 'time', pack: () => 0, open: () => ({}), seeded: true },
  r: { mode: 'chaos', pack: () => 0, open: () => ({}), seeded: true },
  m: { mode: 'challenge', pack: s => MISSIONS.findIndex(m => m.id === s.id), open: a => (pick(MISSIONS, a) ? { id: pick(MISSIONS, a) } : null) },
  x: { mode: 'lab', pack: s => EXPERIMENTS.findIndex(m => m.id === s.id), open: a => (pick(EXPERIMENTS, a) ? { id: pick(EXPERIMENTS, a) } : null), seeded: true },
  b: { mode: 'boss', pack: s => bosses.indexOf(s.id), open: a => (bosses[a] ? { id: bosses[a] } : null) },
  d: { mode: 'daily', pack: s => s.key, open: a => (isDay(a) ? { key: a } : null) },
  e: { mode: 'event', pack: s => `${EVENTS.findIndex(e => e.id === s.id)}.${s.stage}`, open: a => { const [i, stage] = a.split('.').map(Number); return EVENTS[i]?.stages[stage] ? { id: EVENTS[i].id, stage } : null; } },
};

export const cleanName = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
const check = s => (hashString(s) % 1296).toString(36).padStart(2, '0');
export const pack = text => btoa(Array.from(new TextEncoder().encode(text), c => String.fromCharCode(c)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
export const unpack = code => new TextDecoder().decode(Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));

export function duelCode(result, name) {
  const spec = result.spec.mode === 'duel' ? result.spec.base : result.spec;
  const form = Object.entries(FORMS).find(([, f]) => f.mode === spec.mode);
  if (!form || result.score <= 0 || spec.id === 'potter') return null;
  const [letter, f] = form;
  const body = pack([letter, f.pack(spec), f.seeded ? result.seed : 0, result.score, cleanName(name) || 'A friend'].join('|'));
  return `BM-${body}${check(body)}`;
}

export function readDuel(text) {
  try {
    const code = String(text).trim().replace(/^BM-/i, '');
    const body = code.slice(0, -2);
    if (!body || check(body) !== code.slice(-2)) return null;
    const [letter, arg, seed, score, name] = unpack(body).split('|');
    const f = FORMS[letter];
    const where = f?.open(arg);
    if (!where || !(+score > 0 && +score < 1e9) || !(+seed >= 0 && +seed < 1e10)) return null;
    return { mode: 'duel', base: { mode: f.mode, ...where, ...(f.seeded ? { seed: +seed } : {}) }, score: Math.floor(+score), name: cleanName(name) || 'A friend' };
  } catch {
    return null;
  }
}
