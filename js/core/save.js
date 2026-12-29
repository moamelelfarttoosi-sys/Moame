// Versioned save data in localStorage. Anything missing, malformed or blocked
// falls back to defaults, so the game always starts.
import { ACHIEVEMENTS, PADDLES, TRAILS } from '../data/rewards.js';
import { LEVELS } from '../data/levels.js';
import { MISSIONS, EXPERIMENTS, missionUnlocked } from '../data/modes.js';
import { BOSS_ORDER } from '../game/boss.js';
import { bestKey } from '../game/session.js';

const KEY = 'brickmania.save';

export const defaults = () => ({
  v: 1,
  settings: { music: 0.55, sfx: 0.8, shake: true, calm: false, sens: 1.4 },
  unlocked: 1, // campaign stages open
  stars: {}, // level index -> stars
  best: {}, // bestKey -> score
  done: {}, // bestKey -> 1 once won
  bosses: {},
  stats: {
    runs: 0, time: 0, bricks: 0, touches: 0, shards: 0, powerups: 0, manias: 0, livesLost: 0, explosions: 0, hoops: 0, secrets: 0,
    maxCombo: 0, bestScore: 0, bestDepth: 0, bestBoards: 0, dailies: 0,
  },
  shards: 0,
  owned: { cream: 1, ember: 1 },
  paddle: 'cream',
  trail: 'ember',
  got: {}, // achievements
  streak: { last: '', n: 0 },
});

// Copy only known keys with the right type from stored data.
function merge(base, from) {
  if (!from || typeof from !== 'object') return base;
  for (const k of Object.keys(base)) {
    const a = base[k];
    const b = from[k];
    if (b === undefined || b === null || typeof a !== typeof b) continue;
    if (typeof a === 'object') {
      if (Object.keys(a).length && k !== 'owned') merge(a, b);
      else for (const [kk, vv] of Object.entries(b)) if (typeof vv === 'number' && Number.isFinite(vv)) a[kk] = vv;
    } else if (typeof a !== 'number' || Number.isFinite(b)) base[k] = b;
  }
  return base;
}

export class Save {
  constructor(store) {
    this.store = store;
    this.data = defaults();
    try {
      this.data = merge(defaults(), JSON.parse(store?.getItem(KEY) ?? 'null'));
    } catch { /* unreadable save: start fresh */ }
    this.data.unlocked = Math.min(LEVELS.length, Math.max(1, Math.floor(this.data.unlocked)));
    if (!PADDLES.some(p => p.id === this.data.paddle)) this.data.paddle = 'cream';
    if (!TRAILS.some(p => p.id === this.data.trail)) this.data.trail = 'ember';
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

  // Figures the achievements read.
  summary() {
    const d = this.data;
    return {
      stats: d.stats,
      bosses: d.bosses,
      cleared: Object.keys(d.stars).length,
      stars: Object.values(d.stars).reduce((a, b) => a + b, 0),
      missions: MISSIONS.filter(m => d.done[`m-${m.id}`]).length,
      labs: EXPERIMENTS.filter(m => d.done[`x-${m.id}`]).length,
    };
  }

  missionOpen(i) {
    return missionUnlocked(i, this.summary().missions);
  }

  bossOpen(id) {
    if (id === 'gauntlet') return BOSS_ORDER.every(b => this.data.bosses[b]);
    const i = BOSS_ORDER.indexOf(id);
    return i === 0 || !!this.data.bosses[id] || !!this.data.bosses[BOSS_ORDER[i - 1]];
  }

  // Record a finished run. Returns what to show on the results screen.
  record(result, today) {
    const d = this.data;
    const { spec, stats: s } = result;
    const key = bestKey(spec);
    const prevBest = d.best[key] ?? 0;
    const rewards = [];
    const pay = (n, why) => {
      if (n > 0) {
        d.shards += n;
        rewards.push({ n, why });
      }
    };

    const t = d.stats;
    t.runs++;
    t.time += result.time;
    for (const k of ['bricks', 'touches', 'shards', 'powerups', 'manias', 'livesLost', 'explosions', 'hoops', 'secrets']) t[k] += s[k];
    t.maxCombo = Math.max(t.maxCombo, s.maxCombo);
    t.bestScore = Math.max(t.bestScore, result.score);
    if (spec.mode === 'endless') t.bestDepth = Math.max(t.bestDepth, s.depth);
    if (spec.mode === 'time') t.bestBoards = Math.max(t.bestBoards, s.boards);
    pay(s.shards, 'Shards caught');

    const counts = result.won || spec.mode === 'endless';
    if (counts && result.score > prevBest) d.best[key] = result.score;
    if (result.won) {
      const first = !d.done[key];
      d.done[key] = 1;
      if (spec.mode === 'classic') {
        const had = d.stars[spec.level] ?? 0;
        pay(Math.max(0, result.stars - had) * 10, 'New stars');
        d.stars[spec.level] = Math.max(had, result.stars);
        d.unlocked = Math.min(LEVELS.length, Math.max(d.unlocked, spec.level + 2));
        const boss = LEVELS[spec.level].boss;
        if (boss) d.bosses[boss] = 1;
      } else if (first && spec.mode === 'challenge') pay(25, 'Mission complete');
      else if (first && spec.mode === 'lab') pay(25, 'Experiment complete');
      else if (first && spec.mode === 'boss') pay(30, 'Boss defeated');
      else if (first && spec.mode === 'daily') {
        const y = new Date(`${today}T12:00`);
        y.setDate(y.getDate() - 1);
        const p = n => String(n).padStart(2, '0');
        const yesterday = `${y.getFullYear()}-${p(y.getMonth() + 1)}-${p(y.getDate())}`;
        d.streak.n = d.streak.last === yesterday ? d.streak.n + 1 : 1;
        d.streak.last = today;
        t.dailies++;
        pay(20 + Math.min(7, d.streak.n) * 5, `Daily, streak of ${d.streak.n}`);
      }
      if (spec.mode === 'boss') d.bosses[spec.id] = 1;
    }

    const unlocked = [];
    const sum = this.summary();
    for (const a of ACHIEVEMENTS) {
      if (!d.got[a.id] && a.of(sum) >= a.n) {
        d.got[a.id] = 1;
        unlocked.push(a);
        pay(a.pay, `Achievement: ${a.name}`);
      }
    }
    this.write();
    return { prevBest, isBest: counts && result.score > prevBest, rewards, unlocked };
  }

  buy(item) {
    const d = this.data;
    if (d.owned[item.id] || d.shards < item.cost) return false;
    d.shards -= item.cost;
    d.owned[item.id] = 1;
    this.write();
    return true;
  }
}
