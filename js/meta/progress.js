// The player's progress: what a run is worth, what can be claimed, what is
// unlocked. All rules live here; the screens only read and call.
import { Save } from '../core/save.js';
import { ACHIEVEMENTS } from '../data/rewards.js';
import { LEVELS } from '../data/levels.js';
import { MISSIONS, EXPERIMENTS, missionUnlocked } from '../data/modes.js';
import { QUESTS, QUEST_PAY, ALL_DONE_PAY, CALENDAR } from '../data/quests.js';
import { EVENTS, EVENT_WEEKS, EVENT_XP } from '../data/events.js';
import { ITEMS, ITEM, SECRETS } from '../data/items.js';
import { BOTS, TIERS } from '../data/weekly.js';
import { BOSS_ORDER, BOSSES } from '../game/boss.js';
import { RUN_BOSSES, packRun, readRun } from '../game/chaos.js';
import { ROOMS } from '../data/rooms.js';
import { bestKey, contestOf } from '../game/session.js';
import { makeRng, hashString } from '../core/rng.js';
import { addDays, daysBetween, weekIndex, weekStart, mod } from './dates.js';
import { levelOf, levelPay } from './level.js';
import { MARKS, marksOf } from './coach.js';

// Every figure a task or mission can ask about, from one finished run.
export function runFacts(r) {
  const { spec, stats: s } = r;
  const timed = spec.mode === 'time' || spec.mode === 'weekly';
  const won = r.won && (!timed || (spec.mode === 'time' && s.boards > 0)); // running down the clock is not a win
  return {
    won, wins: +won, flawless: +(won && !s.livesLost), quick: +(won && !timed && r.time < 90), perTouch: won && !timed ? s.bricks / Math.max(1, s.touches) : 0,
    classicWin: +(won && spec.mode === 'classic'), dailyWin: +(won && spec.mode === 'daily'), stars: won ? r.stars : 0, timeBoards: spec.mode === 'time' ? s.boards : 0,
    score: r.score, combo: s.maxCombo, bricks: s.bricks, shards: s.shards, powerups: s.powerups, manias: s.manias, hoops: s.hoops, crits: s.crits,
    specials: s.specials, explosions: s.explosions, secrets: s.secrets, ices: s.ices, arcs: s.arcs, relics: s.relics, portals: s.portals,
  };
}
const advance = (p, tasks, facts) => {
  for (const t of tasks) p[t.id] = t.how === 'max' ? Math.max(p[t.id] ?? 0, facts[t.metric]) : (p[t.id] ?? 0) + facts[t.metric];
};

export function questsFor(day) {
  const rng = makeRng(hashString(`brickmania:tasks:${day}`));
  return Object.entries(QUESTS).map(([cat, list]) => ({ ...rng.pick(list), cat }));
}

export function eventOn(today) {
  const block = Math.floor(weekIndex(today) / EVENT_WEEKS);
  const ends = weekStart((block + 1) * EVENT_WEEKS);
  return { event: EVENTS[mod(block, EVENTS.length)], ends, left: daysBetween(today, ends) };
}
// When each event next starts, soonest first, the current one leading.
export function eventOrder(today) {
  const block = Math.floor(weekIndex(today) / EVENT_WEEKS);
  return EVENTS.map((_, i) => ({ event: EVENTS[mod(block + i, EVENTS.length)], starts: weekStart((block + i) * EVENT_WEEKS) }));
}

export class Progress extends Save {
  constructor(store) {
    super(store);
    this.sync(); // hand over anything an older save has already earned
  }

  // ---- Reading ----
  summary() {
    const d = this.data;
    return {
      stats: d.stats, bosses: d.bosses,
      cleared: Object.keys(d.stars).length,
      stars: Object.values(d.stars).reduce((a, b) => a + b, 0),
      missions: MISSIONS.filter(m => d.done[`m-${m.id}`]).length,
      labs: EXPERIMENTS.filter(m => d.done[`x-${m.id}`]).length,
      level: levelOf(d.xp).level,
      items: Object.keys(d.owned).length,
      secrets: Object.keys(d.secrets).length,
      tracks: EVENTS.filter(e => d.events[e.id].track[e.track.length - 1]).length,
    };
  }

  missionOpen(i) {
    return missionUnlocked(i, this.summary().missions);
  }

  bossOpen(id) {
    const { bosses, secrets } = this.data;
    if (id === 'potter') return !!secrets.potter;
    if (id === 'gauntlet') return BOSS_ORDER.every(b => bosses[b]);
    const i = BOSS_ORDER.indexOf(id);
    return i === 0 || !!bosses[id] || !!bosses[BOSS_ORDER[i - 1]];
  }

  quests() {
    const { p, claimed, day } = this.data.quests;
    const list = questsFor(day).map(q => ({ ...q, v: Math.min(q.n, p[q.id] ?? 0), done: (p[q.id] ?? 0) >= q.n, claimed: !!claimed[q.id] }));
    return { list, all: list.every(q => q.done), claimed: !!claimed.all };
  }

  calendar(today) {
    const { last, n } = this.data.calendar;
    // A date far ahead means the device clock was wrong once; do not lock the shelf.
    return { open: last !== today && (last < today || daysBetween(today, last) > 1), at: n % CALENDAR.length };
  }

  event(id, today) {
    const e = EVENTS.find(x => x.id === id);
    const s = this.data.events[id];
    return {
      e, xp: s.xp, relics: s.p.relic ?? 0,
      on: eventOn(today).event.id === id,
      stages: e.stages.map((x, i) => ({ ...x, stars: s.stages[i] ?? 0, done: s.stages[i] !== undefined, open: x.relics ? (s.p.relic ?? 0) >= x.relics : i === 0 || s.stages[i - 1] !== undefined })),
      missions: e.missions.map(m => ({ ...m, v: Math.min(m.n, s.p[m.id] ?? 0), done: (s.p[m.id] ?? 0) >= m.n, claimed: !!s.claimed[m.id] })),
      track: e.track.map((t, i) => ({ ...t, done: s.xp >= t.at, claimed: !!s.track[i] })),
    };
  }

  standing(week) {
    const d = this.data;
    const c = contestOf(week);
    const mine = d.weeks[week] ?? null;
    const ready = BOTS.every((_, i) => d.house[`${week}:${i}`] !== undefined);
    const rows = BOTS.map((b, i) => { const v = d.house[`${week}:${i}`]; return { name: b.name, value: v === undefined || v < 0 ? null : v }; });
    if (mine !== null) rows.push({ you: true, value: mine });
    const key = r => (r.value === null ? Infinity : c.low ? r.value : -r.value);
    rows.sort((a, b) => key(a) - key(b) || !!b.you - !!a.you);
    const rank = rows.findIndex(r => r.you) + 1;
    return { contest: c, mine, ready, rows, rank, beat: rank ? rows.length - rank : 0 };
  }

  tiers(week) {
    const s = this.standing(week);
    return TIERS.map(t => ({ ...t, done: s.mine !== null && (t.beat === 0 || (s.ready && s.beat >= t.beat)), claimed: !!this.data.weekPaid[`${week}:${t.id}`] }));
  }

  // What is waiting for the player, for the bell and the navigation dots.
  alerts(today) {
    const d = this.data;
    const out = [];
    const { event } = eventOn(today);
    const ev = this.event(event.id, today);
    const q = this.quests();
    const n = q.list.filter(x => x.done && !x.claimed).length + (q.all && !q.claimed);
    if (this.calendar(today).open) out.push({ id: 'calendar', tab: 'home', text: "Today's shelf reward is ready" });
    if (n) out.push({ id: 'quests', tab: 'home', text: `${n} daily ${n > 1 ? 'rewards' : 'reward'} to claim` });
    const e = ev.missions.filter(x => x.done && !x.claimed).length + ev.track.filter(x => x.done && !x.claimed).length;
    if (e) out.push({ id: 'events', tab: 'events', text: `${e} ${event.name} ${e > 1 ? 'rewards' : 'reward'} to claim` });
    const w = this.tiers(weekIndex(today)).filter(x => x.done && !x.claimed).length;
    if (w) out.push({ id: 'ranks', tab: 'ranks', text: `${w} weekly competition ${w > 1 ? 'rewards' : 'reward'} to claim` });
    const f = Object.keys(d.fresh).length;
    if (f) out.push({ id: 'collection', tab: 'profile', text: `${f} new ${f > 1 ? 'pieces' : 'piece'} in your collection` });
    return out;
  }

  // ---- Paying out ----
  // Adds shards, experience and items, then whatever those unlock in turn.
  grant({ shards = 0, xp = 0, item } = {}) {
    const d = this.data;
    const out = { shards, xp, items: [], from: levelOf(d.xp), unlocked: [], levels: [] };
    d.shards += shards;
    d.xp += xp;
    if (item && this.own(item)) out.items.push(ITEM[item]);
    this.settle(out);
    this.write();
    return out;
  }

  own(id) {
    const d = this.data;
    if (d.owned[id]) return false;
    d.owned[id] = 1;
    d.fresh[id] = 1;
    return true;
  }

  // Levels can unlock items, items achievements, achievements levels: repeat until quiet.
  settle(out) {
    const d = this.data;
    let level = out.from.level;
    for (let busy = true; busy;) {
      busy = false;
      for (const now = levelOf(d.xp).level; level < now;) {
        level++;
        d.shards += levelPay(level);
        out.levels.push(level);
        this.note(`Reached level ${level}`);
        busy = true;
      }
      const items = this.sync();
      out.items.push(...items);
      const sum = this.summary();
      for (const a of ACHIEVEMENTS) {
        if (d.got[a.id] || a.of(sum) < a.n) continue;
        d.got[a.id] = 1;
        d.shards += a.pay;
        d.xp += a.pay;
        out.unlocked.push(a);
        this.note(`Earned ${a.name}`);
        busy = true;
      }
    }
    out.to = levelOf(d.xp);
  }

  // Items that follow from progress rather than from a claim.
  sync() {
    const d = this.data;
    const { level } = levelOf(d.xp);
    const due = ITEMS.filter(({ from }) => from && ((from.level && level >= from.level) || (from.boss && d.bosses[from.boss]) || (from.secret && d.secrets[from.secret])));
    return due.filter(i => this.own(i.id));
  }

  note(t) {
    this.data.log = [{ d: this.today ?? '', t }, ...this.data.log].slice(0, 12);
  }

  find(id) {
    if (this.data.secrets[id]) return null;
    this.data.secrets[id] = 1;
    const s = SECRETS.find(x => x.id === id);
    this.note(`Discovered: ${s.name}`);
    return { secret: s, ...this.grant() };
  }

  // Start a new day or week. Finished but unclaimed rewards are paid, not lost.
  roll(today) {
    this.today = today;
    const d = this.data;
    let late = 0;
    const pay = r => { this.grant(r); late++; };
    if (d.quests.day !== today) {
      if (d.quests.day) {
        const q = this.quests();
        for (const x of q.list) if (x.done && !x.claimed) { d.stats.quests++; pay(QUEST_PAY); }
        if (q.all && !q.claimed) pay(ALL_DONE_PAY);
      }
      d.quests = { day: today, wins: 0, p: {}, claimed: {} };
      this.write();
    }
    const week = weekIndex(today);
    for (const w of Object.keys(d.weeks).map(Number)) {
      if (w >= week) continue;
      for (const t of this.tiers(w)) if (t.done && !t.claimed) { this.payTier(w, t); late++; }
    }
    for (const k of Object.keys(d.house)) if (parseInt(k, 10) < week - 1) delete d.house[k];
    return late;
  }

  claimQuest(id) {
    const { list, all, claimed } = this.quests();
    const q = list.find(x => x.id === id);
    if (id === 'all' ? !all || claimed : !q?.done || q.claimed) return null;
    this.data.quests.claimed[id] = 1;
    if (q) this.data.stats.quests++;
    return this.grant(q ? QUEST_PAY : ALL_DONE_PAY);
  }

  claimDay(today) {
    const { open, at } = this.calendar(today);
    if (!open) return null;
    this.data.calendar = { last: today, n: this.data.calendar.n + 1 };
    return this.grant(CALENDAR[at]);
  }

  claimMission(id, m, today) {
    const ev = this.event(id, today);
    const x = ev.missions.find(y => y.id === m);
    if (!x?.done || x.claimed) return null;
    const s = this.data.events[id];
    s.claimed[m] = 1;
    s.xp += EVENT_XP.mission;
    return { ...this.grant({ xp: 60 }), eventXp: EVENT_XP.mission };
  }

  claimTrack(id, i, today) {
    const t = this.event(id, today).track[i];
    if (!t?.done || t.claimed) return null;
    this.data.events[id].track[i] = 1;
    return this.grant({ shards: t.shards, item: t.item, xp: 40 });
  }

  payTier(week, t) {
    this.data.weekPaid[`${week}:${t.id}`] = 1;
    if (t.id === 'all') this.data.stats.weekWins++;
    return this.grant(t);
  }

  claimTier(week, id) {
    const t = this.tiers(week).find(x => x.id === id);
    return t?.done && !t.claimed ? this.payTier(week, { shards: t.shards, xp: t.xp, id }) : null;
  }

  buy(id) {
    const d = this.data;
    const item = ITEM[id];
    if (!item || d.owned[id] || !item.cost || d.shards < item.cost) return null;
    d.shards -= item.cost;
    return this.grant({ item: id });
  }

  wear(id) {
    const item = ITEM[id];
    if (!this.data.owned[id]) return false;
    this.data.look[item.kind] = id;
    delete this.data.fresh[id];
    this.write();
    return true;
  }

  // ---- Runs ----
  // A Chaos Run is kept from each choice until it ends, so closing the page
  // costs at most the stage being played.
  keepRun(run) {
    this.data.run = run ? packRun(run) : '';
    this.write();
  }

  get run() { return this.data.run ? readRun(this.data.run) : null; }

  takeHint(day) {
    const { hints } = this.data;
    hints[day] = Math.min(3, (hints[day] ?? 0) + 1);
    this.write();
  }

  abandon(spec) {
    const { quits } = this.data.tele;
    quits[spec.mode] = (quits[spec.mode] ?? 0) + 1;
    this.write();
  }

  // Record a finished run. Returns what to show on the results screen.
  record(result, today) {
    this.roll(today);
    const d = this.data;
    const { spec, stats: s } = result;
    const facts = runFacts(result);
    const key = bestKey(spec);
    const prevBest = d.best[key] ?? 0;
    const rewards = [];
    const had = d.shards;
    let shards = 0;
    let xp = 0;
    const pay = (n, why) => {
      if (n > 0) {
        shards += n;
        rewards.push({ n, why });
      }
    };

    const t = d.stats;
    const marks = marksOf(s, t);
    t.runs++;
    t.time += result.time;
    for (const k of ['bricks', 'touches', 'shards', 'powerups', 'manias', 'livesLost', 'explosions', 'hoops', 'secrets', 'crits', 'relics', 'strikes', 'swings', 'perfects', 'edges', 'falls', 'catches', 'cats', 'golds', 'surprises']) t[k] += s[k];
    for (const [k] of MARKS) t[k] = Math.max(t[k], s[k]);
    t.bestScore = Math.max(t.bestScore, result.score);
    if (spec.mode === 'endless') t.bestDepth = Math.max(t.bestDepth, s.depth);
    if (spec.mode === 'chaos') {
      t.bestStage = Math.max(t.bestStage, Math.min(12, s.boards + 1));
      t.chaosWins += +result.won;
    }
    if (spec.mode === 'time') t.bestBoards = Math.max(t.bestBoards, s.boards);
    for (const k of new Set([spec.mode, key.startsWith('c') ? key : spec.mode])) {
      const add = (o, n) => { o[k] = (o[k] ?? 0) + n; };
      add(d.tele.runs, 1);
      add(d.tele.wins, facts.wins);
      add(d.tele.time, Math.round(result.time));
      add(d.tele.score, result.score);
    }
    for (const [k, n] of Object.entries(s.kinds)) d.tele.powers[k] = (d.tele.powers[k] ?? 0) + n;

    pay(s.shards, 'Shards caught');
    xp += Math.floor(Math.min(400, s.bricks) / 2) + (facts.won ? 50 + facts.stars * 15 : 0);
    if (facts.won) d.quests.wins++;

    const before = this.quests().list;
    advance(d.quests.p, before, facts);
    const quests = this.quests().list.filter((q, i) => q.v > before[i].v);

    const counts = (result.won || spec.mode === 'endless' || spec.mode === 'chaos') && spec.mode !== 'weekly' && spec.mode !== 'duel';
    if (counts && result.score > prevBest) d.best[key] = result.score;
    let event = null;
    if (result.won) {
      const first = counts && !d.done[key];
      if (counts) d.done[key] = 1;
      if (first) xp += 50;
      if (spec.mode === 'classic') {
        const old = d.stars[spec.level] ?? 0;
        pay(Math.max(0, result.stars - old) * 10, 'New stars');
        d.stars[spec.level] = Math.max(old, result.stars);
        d.unlocked = Math.min(LEVELS.length, Math.max(d.unlocked, spec.level + 2));
        const { boss } = LEVELS[spec.level];
        if (boss) d.bosses[boss] = 1;
        if (first) this.note(`Cleared stage ${spec.level + 1}, ${LEVELS[spec.level].name}`);
      } else if (first && spec.mode === 'chaos') pay(100, 'First Chaos Run finished');
      else if (first && spec.mode === 'mystery') pay(20, 'Mystery wall cleared');
      else if (first && spec.mode === 'challenge') pay(25, 'Mission complete');
      else if (first && spec.mode === 'lab') pay(25, 'Experiment complete');
      else if (first && spec.mode === 'boss') pay(30, 'Boss defeated');
      else if (first && spec.mode === 'secret') pay(100, 'Hidden stage cleared');
      else if (first && spec.mode === 'daily' && [today, addDays(today, -1)].includes(spec.key)) { // yesterday's, if midnight passed mid-run
        d.streak.n = d.streak.last === addDays(spec.key, -1) ? d.streak.n + 1 : 1;
        d.streak.last = spec.key;
        t.dailies++;
        pay(20 + Math.min(7, d.streak.n) * 5, `Daily wall, streak of ${d.streak.n}`);
      }
      if (spec.mode === 'boss') d.bosses[spec.id] = 1;
    }
    // These count even when the run is lost afterwards.
    if (spec.mode === 'chaos') {
      d.run = '';
      for (const id of RUN_BOSSES.slice(0, Math.floor(s.boards / 3))) {
        if (d.bosses[id]) continue;
        d.bosses[id] = 1;
        pay(30, `Defeated ${BOSSES[id].name.replace(/^The/, 'the')}`);
        this.note(`Defeated ${BOSSES[id].name}`);
      }
    }
    if (spec.mode === 'mystery' && s.mystery && !d.solved[spec.key]) {
      d.solved[spec.key] = 1;
      t.mysteries++;
      pay(30, 'Mystery solved');
    }
    const secrets = [];
    const found = id => { if (!d.secrets[id]) { d.secrets[id] = 1; const x = SECRETS.find(y => y.id === id); secrets.push(x); this.note(`Discovered: ${x.name}`); } };
    if (spec.mode === 'classic' && s.rooms) {
      const { name } = ROOMS[LEVELS[spec.level].room];
      const now = s.roomClears ? 2 : 1;
      if (now > (d.rooms[spec.level] ?? 0)) {
        if (now === 2) {
          t.roomClears++;
          pay(40, `Secret room: ${name}`);
        }
        d.rooms[spec.level] = now;
        this.note(`${now === 2 ? 'Cleared' : 'Found'} a secret room, ${name}`);
      }
      if (Object.values(d.rooms).filter(v => v === 2).length === Object.keys(ROOMS).length) found('rooms');
    }
    if (spec.mode === 'event') {
      const ev = d.events[spec.id];
      const from = ev.xp;
      const e = EVENTS.find(x => x.id === spec.id);
      advance(ev.p, e.missions, facts);
      if (facts.won) {
        const old = ev.stages[spec.stage];
        ev.xp += (old === undefined ? EVENT_XP.clear : EVENT_XP.repeat) + Math.max(0, result.stars - (old ?? 0)) * EVENT_XP.star;
        ev.stages[spec.stage] = Math.max(old ?? 0, result.stars);
        t.eventWins++;
      }
      event = { name: e.name, gained: ev.xp - from, ready: e.track.filter((x, i) => ev.xp >= x.at && !ev.track[i]).length };
    }
    let weekly = null;
    if (spec.mode === 'weekly') {
      const c = contestOf(spec.week);
      const value = c.value(result);
      const old = d.weeks[spec.week];
      const better = value !== null && (old === undefined || (c.low ? value < old : value > old));
      if (better) {
        if (old === undefined) t.weeks++;
        d.weeks[spec.week] = value;
      }
      weekly = { value, better, ...this.standing(spec.week) };
    }
    if (result.duel?.won) {
      t.duels++;
      this.note(`Won a duel with ${result.duel.name}`);
    }
    if (t.secrets >= 8) found('potter');
    if (s.cats) found('cat');
    if (s.corners) found('corners');
    if (s.cannon) found('cannon');
    if (['770', '777'].includes(String(result.score).slice(-3))) found('lucky');

    const g = this.grant({ shards, xp });
    for (const l of g.levels) rewards.push({ n: levelPay(l), why: `Level ${l} bonus` });
    for (const a of g.unlocked) rewards.push({ n: a.pay, why: `Achievement: ${a.name}` });
    return { ...g, prevBest, isBest: counts && result.score > prevBest, rewards, earned: d.shards - had, quests, event, weekly, secrets, marks };
  }
}
