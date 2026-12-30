// Versioned save data in localStorage. Anything missing, malformed or blocked
// falls back to defaults, so the game always starts. What the figures mean and
// how they change is in js/meta/progress.js.
import { LEVELS } from '../data/levels.js';
import { EVENTS } from '../data/events.js';
import { ITEM, KINDS, DEFAULT_LOOK } from '../data/items.js';
import { pack, unpack, cleanName } from '../meta/duel.js';

const KEY = 'brickmania.save';
export const VERSION = 3;

const starters = Object.fromEntries(Object.values(ITEM).filter(i => i.from?.start).map(i => [i.id, 1]));
export const defaults = () => ({
  v: VERSION,
  settings: { music: 0.55, sfx: 0.8, shake: true, calm: false, sens: 1.8 },
  name: '',
  xp: 0,
  shards: 0,
  unlocked: 1, // campaign stages open
  stars: {}, // level index -> stars
  best: {}, // bestKey -> score
  done: {}, // bestKey -> 1 once won
  bosses: {},
  stats: {
    runs: 0, time: 0, bricks: 0, touches: 0, shards: 0, powerups: 0, manias: 0, livesLost: 0, explosions: 0, hoops: 0, secrets: 0,
    crits: 0, relics: 0, strikes: 0, swings: 0, perfects: 0, edges: 0, falls: 0, catches: 0, bestFlight: 0, bestChain: 0, bestRun: 0, maxCombo: 0, bestScore: 0, bestDepth: 0, bestBoards: 0, bestStage: 0, chaosWins: 0, roomClears: 0, mysteries: 0, cats: 0, golds: 0, surprises: 0, dailies: 0, quests: 0, weeks: 0, weekWins: 0, duels: 0, eventWins: 0,
  },
  owned: { ...starters },
  fresh: {}, // owned but not yet looked at
  look: { ...DEFAULT_LOOK },
  run: '', // a Chaos Run waiting between stages, see js/game/chaos.js
  rooms: {}, // level index -> 1 once found, 2 once cleared
  hints: {}, // day -> hints taken for its mystery
  solved: {}, // day -> 1 once its mystery was found out
  got: {}, // achievements
  secrets: {},
  streak: { last: '', n: 0 },
  quests: { day: '', wins: 0, p: {}, claimed: {} },
  calendar: { last: '', n: 0 },
  weeks: {}, // week index -> best value posted
  weekPaid: {}, // `${week}:${tier}`
  house: {}, // `${week}:${bot}` -> value, -1 for no finish
  events: Object.fromEntries(EVENTS.map(e => [e.id, { xp: 0, p: {}, claimed: {}, stages: {}, track: {} }])),
  tele: { runs: {}, wins: {}, time: {}, score: {}, quits: {}, powers: {} }, // play data for balancing, never sent anywhere
  log: [], // recent activity, newest first: { d: day, t: text }
});

// These start with entries but may grow new keys.
const OPEN = new Set(['owned']);

// Copy only known keys with the right type from stored data.
function merge(base, from) {
  if (!from || typeof from !== 'object') return base;
  for (const k of Object.keys(base)) {
    const a = base[k];
    const b = from[k];
    if (b === undefined || b === null || typeof a !== typeof b) continue;
    if (Array.isArray(a)) {
      if (Array.isArray(b)) base[k] = b.filter(x => typeof x?.d === 'string' && typeof x?.t === 'string').slice(0, 12).map(({ d, t }) => ({ d: d.slice(0, 10), t: t.slice(0, 80) }));
    } else if (typeof a === 'object') {
      if (Object.keys(a).length && !OPEN.has(k)) merge(a, b);
      else for (const [kk, vv] of Object.entries(b)) if (typeof vv === 'number' && Number.isFinite(vv)) a[kk] = vv;
    } else if (typeof a !== 'number' || Number.isFinite(b)) base[k] = b;
  }
  return base;
}

// Version 1 kept two cosmetics at the top level and had no experience. Up to
// version 2 the paddle was slower to a drag; a value the player chose is kept.
function migrate(raw) {
  if (!raw || typeof raw !== 'object' || raw.v >= VERSION) return raw;
  if (raw.settings?.sens === 1.4) raw = { ...raw, settings: { ...raw.settings, sens: defaults().settings.sens } };
  if (raw.v >= 2) return raw;
  const count = o => Object.keys(o && typeof o === 'object' ? o : {}).length;
  const stars = Object.values(raw.stars ?? {}).reduce((n, s) => n + (Number(s) || 0), 0);
  return { ...raw, v: VERSION, xp: stars * 40 + count(raw.done) * 60 + count(raw.got) * 30, look: { paddle: raw.paddle, trail: raw.trail } };
}

function tidy(d) {
  d.v = VERSION;
  d.unlocked = Math.min(LEVELS.length, Math.max(1, Math.floor(d.unlocked)));
  d.xp = Math.min(1e7, Math.max(0, Math.floor(d.xp)));
  d.shards = Math.max(0, Math.floor(d.shards));
  d.name = cleanName(d.name);
  for (const id of Object.keys(d.owned)) if (!ITEM[id]) delete d.owned[id];
  for (const k of Object.keys(KINDS)) if (ITEM[d.look[k]]?.kind !== k || !d.owned[d.look[k]]) d.look[k] = DEFAULT_LOOK[k];
  return d;
}

export class Save {
  constructor(store) {
    this.store = store;
    this.recovered = false; // an unreadable save was set aside
    let text = null;
    try {
      text = store?.getItem(KEY) ?? null;
      this.data = tidy(merge(defaults(), migrate(JSON.parse(text ?? 'null'))));
    } catch {
      this.data = defaults();
      if (text) {
        this.recovered = true;
        try { store.setItem(`${KEY}.unreadable`, text); } catch { /* nothing more to do */ }
      }
    }
  }

  write() {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.data));
    } catch { /* storage full or blocked: keep playing */ }
  }

  reset() {
    const { settings } = this.data;
    this.data = { ...defaults(), settings };
    this.write();
  }

  // A code that moves progress to another browser.
  exportCode() {
    return `BMSAVE-${pack(JSON.stringify(this.data))}`;
  }

  importCode(text) {
    try {
      const raw = JSON.parse(unpack(String(text).replace(/\s/g, '').replace(/^BMSAVE-/, '')));
      if (!raw?.stats || !raw.settings) return false;
      this.data = tidy(merge(defaults(), migrate(raw)));
      this.write();
      return true;
    } catch {
      return false;
    }
  }
}
