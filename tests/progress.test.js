// Rewards, tasks, events, competitions, levels and duels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Progress, eventOn, eventOrder, questsFor, runFacts } from '../js/meta/progress.js';
import { costOf, levelOf } from '../js/meta/level.js';
import { addDays, dayKey, daysBetween, weekIndex, weekStart } from '../js/meta/dates.js';
import { duelCode, readDuel } from '../js/meta/duel.js';
import { Rivals } from '../js/meta/rivals.js';
import { buildSession, contestOf } from '../js/game/session.js';
import { QUESTS, QUEST_PAY, ALL_DONE_PAY, CALENDAR } from '../js/data/quests.js';
import { EVENTS, EVENT_XP } from '../js/data/events.js';
import { ITEMS, ITEM, SECRETS } from '../js/data/items.js';
import { ACHIEVEMENTS } from '../js/data/rewards.js';
import { BOTS } from '../js/data/weekly.js';
import { store, result } from './helpers.js';

const DAY = '2026-12-29';
const fresh = (day = DAY) => { const s = new Progress(store()); s.roll(day); return s; };

test('a clear unlocks, pays only for new stars, and survives a reload', () => {
  const st = store();
  const s = new Progress(st);
  const a = s.record(result(), DAY);
  assert.equal(s.data.unlocked, 2);
  assert.ok(a.isBest);
  assert.equal(a.rewards.reduce((n, r) => n + r.n, 0), s.data.shards, 'the listed rewards add up to what was paid');
  assert.equal(a.earned, s.data.shards);
  assert.equal(a.rewards.find(r => r.why === 'New stars').n, 20);
  const b = s.record(result({ score: 900, stars: 1 }), DAY);
  assert.equal(b.isBest, false);
  assert.equal(s.data.stars[0], 2);
  assert.equal(b.rewards.find(r => r.why === 'New stars'), undefined);
  assert.deepEqual(new Progress(st).data, s.data);
});

test('a loss records statistics but no best score', () => {
  const s = fresh();
  s.record(result({ won: false, stars: 0 }), DAY);
  assert.deepEqual([s.data.unlocked, s.data.best, s.data.stats.bricks, s.data.tele.wins.classic], [1, {}, 40, 0]);
});

test('daily wall streaks count consecutive days, across a year end', () => {
  const s = new Progress(store());
  for (const [day, n] of [['2026-12-31', 1], ['2027-01-01', 2], ['2027-01-01', 2], ['2027-01-03', 1]]) {
    s.record(result({ spec: { mode: 'daily', key: day } }), day);
    assert.equal(s.data.streak.n, n, day);
  }
  assert.equal(s.data.stats.dailies, 3);
});

test('levels: cost rises, and thresholds are exact', () => {
  let sum = 0;
  for (let n = 1; n < 40; n++) {
    assert.equal(levelOf(sum).level, n);
    assert.ok(costOf(n + 1) > costOf(n));
    sum += costOf(n);
    assert.equal(levelOf(sum - 1).level, n);
  }
});

test('several levels at once are all paid, with their items', () => {
  const s = fresh();
  const g = s.grant({ xp: 6000 });
  assert.deepEqual(g.levels, Array.from({ length: g.to.level - 1 }, (_, i) => i + 2));
  for (const i of ITEMS) if (i.from?.level && i.from.level <= g.to.level) assert.ok(s.data.owned[i.id], i.id);
});

test('tasks: one per category, fixed for the day, varied over a month', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const day = addDays(DAY, i);
    const q = questsFor(day);
    assert.deepEqual(q, questsFor(day));
    assert.deepEqual(q.map(x => x.cat), Object.keys(QUESTS));
    q.forEach(x => seen.add(x.id));
  }
  assert.equal(seen.size, Object.values(QUESTS).flat().length);
});

test('every task and event mission reads a real figure', () => {
  const facts = runFacts(result());
  for (const t of [...Object.values(QUESTS).flat(), ...EVENTS.flatMap(e => e.missions)]) assert.ok(Number.isFinite(facts[t.metric]), `${t.id}: ${t.metric}`);
});

test('tasks are claimed once, only when finished, and reset with the day', () => {
  const s = fresh();
  const [q] = s.quests().list;
  assert.equal(s.claimQuest(q.id), null);
  assert.equal(s.claimQuest('nonsense'), null);
  s.data.quests.p[q.id] = q.n;
  assert.equal(s.claimQuest(q.id).shards, QUEST_PAY.shards);
  assert.equal(s.claimQuest(q.id), null);
  assert.equal(s.claimQuest('all'), null);
  for (const x of s.quests().list) s.data.quests.p[x.id] = x.n;
  assert.equal(s.claimQuest('all').shards, ALL_DONE_PAY.shards);
  assert.equal(s.claimQuest('all'), null);
  const before = s.data.stats.quests;
  assert.equal(s.roll(addDays(DAY, 1)), 3, 'the three finished tasks left behind are paid');
  assert.equal(s.data.stats.quests, before + 3);
  assert.ok(s.quests().list.every(x => !x.v && !x.claimed));
  assert.equal(s.roll(addDays(DAY, 1)), 0);
});

test('the shelf opens once a day, forgives gaps and a wrong clock', () => {
  const s = fresh();
  let day = DAY;
  CALENDAR.forEach((_, i) => {
    assert.equal(s.calendar(day).at, i);
    assert.ok(s.claimDay(day));
    assert.equal(s.claimDay(day), null);
    day = addDays(day, i === 3 ? 9 : 1);
  });
  assert.ok(s.data.owned['f-week']);
  assert.equal(s.calendar(day).at, 0);
  s.data.calendar.last = addDays(day, 1);
  assert.equal(s.claimDay(day), null, 'turning the clock back a day pays nothing');
  s.data.calendar.last = '2031-01-01';
  assert.ok(s.claimDay(day), 'a clock that was years ahead does not lock the shelf');
});

test('weeks start on Monday and events follow each other without gaps', () => {
  assert.equal(weekStart(weekIndex(DAY)), '2026-12-28');
  assert.equal(weekIndex('2027-01-03') + 1, weekIndex('2027-01-04'));
  assert.equal(dayKey(new Date(2027, 0, 5)), '2027-01-05');
  let last = eventOn(DAY);
  for (let i = 1; i < 160; i++) {
    const day = addDays(DAY, i);
    const now = eventOn(day);
    if (now.event !== last.event) assert.equal(day, last.ends);
    assert.equal(now.left, daysBetween(day, now.ends));
    assert.ok(now.left >= 1 && now.left <= 14);
    last = now;
  }
  assert.equal(new Set(eventOrder(DAY).map(x => x.event.id)).size, EVENTS.length);
});

test('event stages open in order, pay event XP, and the track pays once', () => {
  const s = fresh();
  const win = (stage, stats) => s.record(result({ spec: { mode: 'event', id: 'frost', stage }, stars: 3, stats }), DAY);
  assert.deepEqual(s.event('frost', DAY).stages.map(x => x.open), [true, false, false, false, false]);
  const a = win(0, { ices: 80, livesLost: 0 });
  assert.equal(a.event.gained, EVENT_XP.clear + 3 * EVENT_XP.star);
  assert.equal(win(0).event.gained, EVENT_XP.repeat);
  assert.deepEqual(s.event('frost', DAY).stages.map(x => x.open), [true, true, false, false, false]);
  assert.equal(s.claimMission('frost', 'ice', DAY).eventXp, EVENT_XP.mission);
  assert.equal(s.claimMission('frost', 'ice', DAY), null);
  assert.equal(s.claimMission('frost', 'win', DAY), null);
  assert.ok(s.claimTrack('frost', 0, DAY));
  assert.equal(s.claimTrack('frost', 0, DAY), null);
  assert.equal(s.claimTrack('frost', 7, DAY), null);
  assert.equal(s.claimTrack('frost', 99, DAY), null);
});

test('one pass through an event nearly fills its track, and it can be finished', () => {
  for (const e of EVENTS) {
    const all = e.stages.length * (EVENT_XP.clear + 3 * EVENT_XP.star) + e.missions.length * EVENT_XP.mission;
    const end = e.track.at(-1).at;
    assert.ok(all >= end * 0.8 && all < end * 1.3, `${e.id}: ${all} of ${end}`);
    for (const t of e.track) if (t.item) assert.ok(ITEM[t.item], t.item);
  }
});

test('the vault opens with relics', () => {
  const s = fresh();
  assert.equal(s.event('hunt', DAY).stages[4].open, false);
  s.data.events.hunt.p.relic = 10;
  assert.equal(s.event('hunt', DAY).stages[4].open, true);
});

test('house bots play every contest; ranking and tiers follow the scores', () => {
  for (let i = 0; i < 5; i++) {
    const week = weekIndex(DAY) + i;
    const s = fresh(weekStart(week));
    const rivals = new Rivals(s);
    for (let n = 0; n < BOTS.length; n++) { let guard = 0; while (!rivals.tick(week, 50)) assert.ok(guard++ < 4000); }
    assert.equal(rivals.tick(week, 50), false, 'nobody plays twice');
    assert.equal(s.standing(week).rank, 0);
    assert.ok(s.tiers(week).every(t => !t.done));
    const c = contestOf(week);
    s.data.weeks[week] = c.low ? 1 : 1e8;
    assert.deepEqual([s.standing(week).rank, s.standing(week).beat], [1, 5]);
    assert.equal(s.claimTier(week, 'all').shards, 120);
    assert.equal(s.claimTier(week, 'all'), null);
    assert.equal(s.roll(weekStart(week + 1)), 2, 'the unclaimed tiers are paid when the week ends');
    assert.equal(s.roll(weekStart(week + 2)), 0);
  }
});

test('a weekly attempt keeps the best value only', () => {
  const week = weekIndex(DAY); // most bricks in 90 seconds
  const s = fresh();
  const go = bricks => s.record(result({ spec: { mode: 'weekly', week }, stats: { bricks } }), DAY).weekly;
  assert.equal(go(20).better, true);
  assert.equal(go(15).better, false);
  assert.equal(go(30).better, true);
  assert.equal(s.data.weeks[week], 30);
  assert.equal(s.data.stats.weeks, 1);
  assert.equal(s.quests().list.find(q => q.metric === 'wins')?.v ?? 0, 0, 'running down the clock is not a win');
});

test('every item can be had, and buying is exact', () => {
  const s = fresh();
  for (const i of ITEMS) assert.ok(i.cost || i.from, i.id);
  for (const i of ITEMS) if (i.from?.secret) assert.ok(SECRETS.some(x => x.id === i.from.secret));
  s.data.shards = 119;
  assert.equal(s.buy('cobalt'), null);
  s.data.shards = 120;
  assert.ok(s.buy('cobalt'));
  assert.equal(s.data.shards, 0);
  assert.equal(s.buy('cobalt'), null);
  assert.equal(s.buy('n-cup'), null, 'event pieces are not for sale');
  assert.equal(s.wear('gold'), false);
  assert.ok(s.wear('cobalt'));
  assert.equal(s.data.look.paddle, 'cobalt');
});

test('achievements pay once and every one can be reached', () => {
  const s = fresh();
  s.record(result(), DAY);
  assert.ok(s.data.got[ACHIEVEMENTS[0].id]);
  const n = Object.keys(s.data.got).length;
  s.grant();
  assert.equal(Object.keys(s.data.got).length, n);
  for (const a of ACHIEVEMENTS) assert.ok(Number.isFinite(a.of(s.summary())), a.id);
});

test('secrets are found once and hand over their piece', () => {
  const s = fresh();
  assert.equal(s.find('code').items.length, 1);
  assert.equal(s.find('code'), null);
  assert.deepEqual(s.record(result({ score: 4777 }), DAY).secrets.map(x => x.id), ['lucky']);
  assert.equal(s.bossOpen('potter'), false);
  assert.deepEqual(s.record(result({ stats: { secrets: 8 } }), DAY).secrets.map(x => x.id), ['potter']);
  assert.ok(s.bossOpen('potter'));
});

test('duel codes round-trip for each mode and catch typing mistakes', () => {
  for (const spec of [{ mode: 'classic', level: 12 }, { mode: 'endless' }, { mode: 'time' }, { mode: 'challenge', id: 'sweep' }, { mode: 'lab', id: 'moon' }, { mode: 'boss', id: 'kiln' }, { mode: 'daily', key: DAY }, { mode: 'event', id: 'neon', stage: 2 }]) {
    const code = duelCode(result({ spec, seed: 4321, score: 5150 }), 'Zoë <b>');
    const d = readDuel(` ${code}\n`);
    assert.equal(d.score, 5150);
    assert.equal(d.name, 'Zoë b');
    assert.equal(d.base.mode, spec.mode);
    if (spec.mode === 'time' || spec.mode === 'endless') assert.equal(d.base.seed, 4321);
    assert.ok(buildSession(d).sim, spec.mode);
    const i = 9;
    assert.equal(readDuel(code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1)), null);
  }
  for (const bad of ['', null, 'BM-', 'BM-zz', '<script>']) assert.equal(readDuel(bad), null);
});
