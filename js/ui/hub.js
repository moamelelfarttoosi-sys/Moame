// The hub pages: home, events, competition and profile.
import { LEVELS, WORLDS } from '../data/levels.js';
import { EVENTS, EVENT_XP } from '../data/events.js';
import { QUEST_LABEL, QUEST_PAY, ALL_DONE_PAY, CALENDAR } from '../data/quests.js';
import { ACHIEVEMENTS, CATEGORIES } from '../data/rewards.js';
import { ITEMS, ITEM, KINDS, SECRETS } from '../data/items.js';
import { SNAKE_AT } from './art.js';
import { ROOMS } from '../data/rooms.js';
import { HIDDEN_STAGE } from '../data/modes.js';
import { MISSIONS, EXPERIMENTS } from '../data/modes.js';
import { POWERUPS } from '../data/powerups.js';
import { BOSS_ORDER, BOSSES } from '../game/boss.js';
import { dailyFor, contestOf } from '../game/session.js';
import { eventOn, eventOrder } from '../meta/progress.js';
import { levelOf } from '../meta/level.js';
import { timing } from '../meta/coach.js';
import { weekIndex, weekStart, daysBetween, shortDate, left } from '../meta/dates.js';
import { fmt, esc, plural, clockTime, icon, star, stars, gems, xpTag, pay, art, portal, artFill, portrait, spec, claim, meter, tag, empty, top, tabs, task, rarity, sourceOf } from './kit.js';
import { wordmark } from './wordmark.js';

const untilMidnight = () => {
  const now = new Date();
  const m = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 6e4);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

// The single most useful thing to do next.
export function heroFor(d, save, today) {
  const level = d.unlocked - 1;
  const stage = { spec: { mode: 'classic', level }, verb: d.stats.runs ? 'Continue' : 'Play', name: LEVELS[level].name, note: LEVELS[level].boss ? `Boss, stage ${level + 1}` : `Stage ${level + 1} of ${LEVELS.length}` };
  if (!d.stats.runs) return stage;
  const finished = d.stars[LEVELS.length - 1] !== undefined;
  if (!finished && !d.quests.wins) return stage;
  if (!d.done[`d-${today}`]) return { spec: { mode: 'daily', key: today }, verb: 'Play', name: "Today's wall", note: dailyFor(today).twists.map(t => t.name).join(' + ') };
  const { event, left: n } = eventOn(today);
  const i = save.event(event.id, today).stages.findIndex(s => s.open && !s.done);
  if (i >= 0) return { spec: { mode: 'event', id: event.id, stage: i }, verb: 'Play', name: event.stages[i].name, note: `${event.name}, ${left(n).toLowerCase()}` };
  const week = weekIndex(today);
  if (d.weeks[week] === undefined) return { spec: { mode: 'weekly', week }, verb: 'Compete', name: contestOf(week).name, note: 'This week’s competition' };
  return finished ? { spec: { mode: 'endless' }, verb: 'Play', name: 'Endless', note: d.stats.bestDepth ? `Best: row ${d.stats.bestDepth}` : 'How long can you hold?' } : stage;
}

// Every mode, with the one thing worth knowing about it right now.
const modeRail = (d, today, run) => [
  ['classic', 'Classic', 'data-go="stages"', `${Math.min(LEVELS.length, d.unlocked)} of ${LEVELS.length} stages`],
  ['chaos', 'Chaos Run', 'data-go="chaos"', run ? 'Run waiting' : '12 random walls'],
  ['daily', 'Daily', 'data-go="daily"', d.solved[today] ? 'Mystery solved' : 'New today'],
  ['endless', 'Endless', spec({ mode: 'endless' }), d.stats.bestDepth ? `Best: row ${d.stats.bestDepth}` : 'Hold the line'],
  ['time', 'Time attack', spec({ mode: 'time' }), d.best.time ? `Best ${fmt(d.best.time)}` : 'Two minutes'],
  ['challenge', 'Challenge', 'data-go="missions"', `${MISSIONS.filter(m => d.done[`m-${m.id}`]).length} of 12 missions`],
  ['boss', 'Boss', 'data-go="bosses"', `${BOSS_ORDER.filter(b => d.bosses[b]).length} of 5 beaten`],
  ['lab', 'Experimental', 'data-go="lab"', `${EXPERIMENTS.filter(m => d.done[`x-${m.id}`]).length} of 6 walls`],
].map(([id, name, attr, note], k) => portal(id, attr, `<b>${name}</b><small>${note}</small>`, { k })).join('');

const shelf = (save, today) => {
  const { open, at } = save.calendar(today);
  const past = open ? at : (at || CALENDAR.length) - 1; // index of today's pot
  return `<section class="shelf panel" aria-label="Reward shelf"><header><h3>Reward shelf</h3><p>${open ? 'Take today’s pot.' : 'Next pot tomorrow.'} Missing a day never sets you back.</p></header><ol>${CALENDAR.map((r, i) => {
    const state = i < past || (i === past && !open) ? 'done' : i === past ? 'now' : 'next';
    const label = r.item ? `${fmt(r.shards)} shards and ${ITEM[r.item].name}` : r.shards ? `${r.shards} shards` : `${r.xp} XP`;
    const inner = `${art('pot', `${i}/${state}`, 44, 52)}<span class="pot-pay">${r.shards ? gems(r.shards) : xpTag(r.xp)}</span><small>${state === 'done' ? 'Taken' : state === 'now' ? 'Take' : `Day ${i + 1}`}</small>`;
    return `<li class="${state}">${state === 'now' ? `<button data-claim="day" aria-label="Take day ${i + 1}: ${label}">${inner}</button>` : `<div title="Day ${i + 1}: ${label}">${inner}</div>`}</li>`;
  }).join('')}</ol></section>`;
};

const eventBanner = (save, today) => {
  const { event, left: n } = eventOn(today);
  const ev = save.event(event.id, today);
  const goal = ev.track.find(t => !t.done) ?? ev.track[ev.track.length - 1];
  return `<button class="banner e-${event.id}" data-go="events">${artFill('banner', event.id)}<span class="banner-text">${tag(left(n))}<b>${event.name}</b><span>${event.line}</span>${meter(ev.xp, goal.at, `Event XP: ${fmt(ev.xp)} of ${fmt(goal.at)}`)}<small>${fmt(ev.xp)} of ${fmt(goal.at)} event XP to the next reward</small></span></button>`;
};

const weekTime = today => left(daysBetween(today, weekStart(weekIndex(today) + 1)));
const worth = (c, v) => (v === null ? 'No finish' : c.unit === 'seconds' ? (c.low ? `${v.toFixed(1)} s` : clockTime(v)) : `${fmt(v)}${c.unit === 'points' ? '' : ` ${c.unit}`}`);

const RANK_TABS = [['ranks', 'This week'], ['duels', 'Duels'], ['records', 'Your records']];
const ME_TABS = d => [['profile', 'Overview'], ['achievements', 'Achievements'], ['collection', 'Collection', Object.keys(d.fresh).length], ['stats', 'Statistics']];

// A district on the map. Its picture fills in as its stages are cleared.
const region = (d, w, i) => {
  const list = LEVELS.slice(i * 8, i * 8 + 8);
  const done = list.filter((_, k) => d.stars[i * 8 + k] !== undefined).length;
  const got = list.reduce((n, _, k) => n + (d.stars[i * 8 + k] ?? 0), 0);
  const locked = d.unlocked <= i * 8;
  const at = i * 8 + list.findIndex(L => L.room);
  const room = ROOMS[LEVELS[at].room];
  const seen = d.rooms[at] ?? 0;
  const note = seen === 2 ? `Secret room cleared: ${room.name}` : seen ? `Secret room found: ${room.name}. Clear it for 40 shards` : done === 8 ? 'There is a secret room behind one of these walls' : '';
  return `<section class="region c${[0, 2, 4, 3, 1][i]}"><header><h3>${w.name}</h3><b>${got} of 24 stars</b><p>${done === 8 ? w.lit : w.dark}</p></header>
    <div class="land">${artFill('region', `${i}/${done}/${+locked}`)}<ol>${list.map((L, k) => {
      const n = i * 8 + k;
      const open = n < d.unlocked;
      const now = n === d.unlocked - 1 && d.stars[n] === undefined;
      return `<li style="left:${SNAKE_AT[k][0]}%;top:${SNAKE_AT[k][1]}%"><button ${open ? spec({ mode: 'classic', level: n }) : 'disabled'} class="${now ? 'now' : ''}${d.stars[n] === undefined ? '' : ' won'}${n === at && seen ? ' room' : ''}" aria-label="Stage ${n + 1}, ${L.name}${open ? '' : ', locked'}${n === at && seen ? ', has a secret room' : ''}" title="${L.name}">${open ? `<b>${L.boss ? 'Boss' : n + 1}</b>${stars(d.stars[n] ?? 0)}` : icon('lock')}</button></li>`;
    }).join('')}</ol></div>${note ? `<p class="door-note">${note}</p>` : ''}</section>`;
};

export const HUB = {
  stages(d) {
    const hidden = d.secrets.kiln ? `<section class="world c5"><header><h3>${HIDDEN_STAGE.name}</h3><p>${HIDDEN_STAGE.about}</p></header><button class="btn go" ${spec({ mode: 'secret', id: 'kiln' })}>${d.done['s-kiln'] ? 'Play again' : 'Light it'}</button></section>` : '';
    return `<div class="page map">${top('The town', 'modes')}${WORLDS.map((w, i) => region(d, w, i)).join('')}${hidden}</div>`;
  },

  home(d, { save, today }) {
    const h = heroFor(d, save, today);
    const q = save.quests();
    const wall = d.done[`d-${today}`];
    const recent = ACHIEVEMENTS.filter(a => d.got[a.id]).slice(-1)[0];
    const facts = [['Bricks broken', fmt(d.stats.bricks)], ['Personal best', fmt(d.stats.bestScore)], ['Longest combo', fmt(d.stats.maxCombo)], ['Achievements', `${Object.keys(d.got).length} of ${ACHIEVEMENTS.length}`]];
    const gilt = Object.values(d.stars).reduce((a, b) => a + b, 0);
    const { event, left: n } = eventOn(today);
    const pot = save.calendar(today);
    const owed = q.list.some(x => x.done && !x.claimed);
    const dial = (what, name, note, due) => `<button ${what} class="${due ? 'due' : ''}"><b>${name}</b><span>${note}</span></button>`;
    return `<div class="page home">
      <section class="hero"><h1 class="wordmark">${wordmark()}</h1>
        <button class="gilded" data-go="stages"><i></i><span><b>${gilt}</b> of 120 bricks gilded</span></button>
        <div class="launch"><button class="go play" ${spec(h.spec)}><i class="socket"></i><b>${h.verb}</b><span class="where"><strong>${h.name}</strong><small>${h.note}</small></span></button>
          <div class="dials">${dial('data-go="daily"', 'Daily wall', wall ? 'Cleared' : 'New today', !wall)}${dial('data-go="events"', event.name, left(n), false)}${pot.open ? dial('data-go="home" data-scroll=".shelf"', `Day ${pot.at + 1} pot`, 'Ready to take', true) : dial('data-go="home" data-scroll=".today"', 'Tasks', owed ? 'Reward ready' : `${q.list.filter(x => x.done).length} of 4 done`, owed)}</div></div></section>
      <div class="below">
      <section class="modes-rail" aria-label="Game modes"><div class="head-line"><h3>Eight ways to play</h3><button class="link" data-go="modes">See all</button></div><div class="rail">${modeRail(d, today, save.run)}</div></section>
      <section class="today panel" aria-label="Today"><header><h3>Today</h3><p>${icon('clock')}New tasks in ${untilMidnight()}</p></header>
        <ul>${q.list.map(x => task(x, `quest:${x.id}`, pay(QUEST_PAY), `<span class="sr">${QUEST_LABEL[x.cat]} task</span>`)).join('')}</ul>
        <div class="bonus">${q.claimed ? `<span class="done">${icon('tick')}All done for today</span>` : `<span>All four: ${pay(ALL_DONE_PAY)}</span>${q.all ? claim('quest:all', 'all four tasks') : `<b>${q.list.filter(x => x.done).length} of 4</b>`}`}</div>
        <button class="btn teal wide" data-go="daily">${wall ? `Wall cleared${d.streak.n > 1 ? `, streak ${d.streak.n}` : ''}. ${d.solved[today] ? 'Mystery solved' : 'Try the mystery'}` : 'Daily wall and mystery'}</button></section>
      ${shelf(save, today)}
      ${eventBanner(save, today)}
      <section class="glance panel" aria-label="Your progress">${facts.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}<p>${recent ? `Latest achievement: <b>${recent.name}</b>` : 'Clear a stage to earn your first achievement.'}</p></section>
      </div></div>`;
  },

  events(d, { save, today }) {
    const { event, left: n, ends } = eventOn(today);
    const ev = save.event(event.id, today);
    const n8 = ev.track.length;
    const end = ev.track[n8 - 1].at;
    // Rewards are evenly spaced, so the bar fills in steps between them.
    const at = ev.track.findIndex(t => ev.xp < t.at);
    const prev = at > 0 ? ev.track[at - 1].at : 0;
    const filled = at < 0 ? 100 : ((Math.max(0, at - 0.5) + ((ev.xp - prev) / (ev.track[at].at - prev)) * (at ? 1 : 0.5)) / n8) * 100;
    return `<div class="page events e-${event.id}">
      <header class="event-head">${artFill('banner', event.id)}<div>${tag(`${left(n)}, until ${shortDate(ends)}`)}<h2>${event.name}</h2><p>${event.about}</p></div></header>
      <section><h3 class="sub">Stages</h3><ol class="route">${ev.stages.map((s, i) => `<li><button class="stop ${s.done ? 'cleared' : ''}" ${s.open ? spec({ mode: 'event', id: event.id, stage: i }) : 'disabled'}><i>${s.open ? i + 1 : icon('lock')}</i><b>${s.name}</b>${s.open ? (s.done ? stars(s.stars) : `<small>+${EVENT_XP.clear} event XP</small>`) : `<small>${s.relics ? `${ev.relics} of ${s.relics} relics` : 'Clear the stage before'}</small>`}</button></li>`).join('')}</ol></section>
      <section><h3 class="sub">Reward track</h3><div class="panel"><p class="track-now"><b>${fmt(ev.xp)}</b> event XP</p><div class="track-scroll" tabindex="0" role="group" aria-label="Reward track"><div class="track">${meter(filled, 100, `${fmt(ev.xp)} of ${fmt(end)} event XP`)}<ol>${ev.track.map((t, i) => `<li class="${t.claimed ? 'claimed' : t.done ? 'ready' : ''}"><small>${fmt(t.at)}</small>${t.item ? art('item', t.item, 84, 46) : `<span class="track-gem">${gems(t.shards)}</span>`}<b>${t.item ? ITEM[t.item].name : 'Shards'}</b>${t.claimed ? `<span class="done">${icon('tick')}Claimed</span>` : t.done ? claim(`track:${i}`, t.item ? ITEM[t.item].name : `${t.shards} shards`) : ''}</li>`).join('')}</ol></div></div><p class="note">Everything here is earned by playing. If the event ends first, your progress waits for it to come round again.</p></div></section>
      <section><h3 class="sub">Missions</h3><ul class="panel tasks">${ev.missions.map(m => task(m, `mission:${m.id}`, `<span class="xp">${EVENT_XP.mission} event XP</span>`)).join('')}</ul></section>
      <section><h3 class="sub">Coming up</h3><ul class="upcoming">${eventOrder(today).slice(1).map(({ event: e, starts }) => `<li class="e-${e.id}"><b>${e.name}</b><span>${e.line}</span><small>From ${shortDate(starts)}${d.events[e.id].xp ? `, ${fmt(d.events[e.id].xp)} XP kept` : ''}</small></li>`).join('')}</ul></section>
    </div>`;
  },

  ranks(d, { save, today }) {
    const week = weekIndex(today);
    const s = save.standing(week);
    const c = s.contest;
    return `<div class="page">${top('Compete')}${tabs('ranks', RANK_TABS)}
      <div class="split"><section class="contest c3"><div>${tag(weekTime(today))}<h3>${c.name}</h3><p>${c.about}.</p></div><ul class="rules">${c.rules.map(r => `<li>${r}</li>`).join('')}</ul>
        <p class="yours">${s.mine === null ? 'No attempt yet' : `Your best: <b>${worth(c, s.mine)}</b>${s.ready ? `, ranked ${s.rank} of ${s.rows.length}` : ''}`}</p>
        <button class="btn go" ${spec({ mode: 'weekly', week })}>${s.mine === null ? 'Enter' : 'Try again'}</button></section>
      <section class="panel board"><header><h3>Standings</h3></header>${s.ready ? `<ol>${s.rows.map((r, i) => `<li class="${r.you ? 'you' : ''}"><i>${i + 1}</i>${r.you ? portrait(d.look, 36) : '<span class="bot" aria-hidden="true"></span>'}<b>${r.you ? esc(d.name || 'You') : r.name}</b>${r.you ? '' : tag('Bot', 'dim')}<span>${worth(c, r.value)}</span></li>`).join('')}</ol>` : `<div class="loading" role="status"><p>The house bots are playing their runs.</p>${'<i class="bone"></i>'.repeat(5)}</div>`}
        <p class="note">The five rivals are bots that play this same wall on your device. BrickMania has no server, so there is no ranking against other people.</p></section></div>
      <h3 class="sub">Rewards</h3><ul class="tiers">${save.tiers(week).map(t => `<li class="panel ${t.claimed ? 'claimed' : t.done ? 'ready' : ''}"><b>${t.name}</b>${pay(t)}${t.claimed ? `<span class="done">${icon('tick')}Claimed</span>` : t.done ? claim(`tier:${t.id}`, t.name) : ''}</li>`).join('')}</ul>
      <p class="note">Next week: ${contestOf(week + 1).name}. ${contestOf(week + 1).about}.</p></div>`;
  },

  duels() {
    return `<div class="page">${top('Compete')}${tabs('duels', RANK_TABS)}
      <div class="split"><section class="panel duel"><h3>Accept a duel</h3><p>Type or paste a code from a friend. You get the same wall and their score to beat.</p>
        <form data-form="duel"><label for="code">Duel code</label><input id="code" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="BM-…" aria-describedby="code-note"><p id="code-note" class="error" role="alert"></p><button class="btn go">Check the code</button></form></section>
      <section class="panel duel"><h3>Send a duel</h3><p>Finish any run, then choose Share on the results. You get a code to send however you like, and a picture of the score.</p><p class="note">Codes work without an account or a connection. They hold the wall, the score and your player name. Nothing checks that a score is honest, so duel people you trust.</p></section></div></div>`;
  },

  records(d) {
    const group = (name, rows) => [name, rows.filter(r => r[1])];
    const groups = [
      group('Open modes', [['Endless', d.best.endless], ['Time attack', d.best.time], ['The gauntlet', d.best['b-gauntlet']]]),
      group('Classic', LEVELS.map((L, i) => [`${i + 1}. ${L.name}`, d.best[`c${i}`]])),
      group('Challenge', MISSIONS.map(m => [m.name, d.best[`m-${m.id}`]])),
      group('Boss', BOSS_ORDER.map(b => [BOSSES[b].name, d.best[`b-${b}`]])),
      group('Experimental', EXPERIMENTS.map(m => [m.name, d.best[`x-${m.id}`]])),
    ].filter(g => g[1].length);
    return `<div class="page">${top('Compete')}${tabs('records', RANK_TABS)}${groups.length ? groups.map(([n, rows]) => `<h3 class="sub">${n}</h3><ol class="records">${rows.map(([k, v]) => `<li><span>${k}</span><b>${fmt(v)}</b></li>`).join('')}</ol>`).join('') : empty('No records yet', 'Clear a stage and your best score will be kept here.', `<button class="btn go" ${spec({ mode: 'classic', level: 0 })}>Play stage 1</button>`)}</div>`;
  },

  profile(d) {
    const l = levelOf(d.xp);
    const next = ITEMS.filter(i => i.from?.level > l.level).sort((a, b) => a.from.level - b.from.level)[0];
    const s = d.stats;
    const cells = [['Games played', s.runs], ['Bricks broken', s.bricks], ['Highest score', s.bestScore], ['Best combo', s.maxCombo], ['Stages cleared', `${Object.keys(d.stars).length} of 40`], ['Collection', `${Object.keys(d.owned).length} of ${ITEMS.length}`]];
    const got = ACHIEVEMENTS.filter(a => d.got[a.id]).slice(-4).reverse();
    return `<div class="page">${top('Profile')}${tabs('profile', ME_TABS(d))}
      <section class="me panel">${portrait(d.look, 128)}<div><h3>${esc(d.name || 'Player')}<button class="icon plain" data-act="rename" aria-label="Change name">${icon('edit')}</button></h3><p class="my-title">${ITEM[d.look.title].name}</p><p class="my-level"><b>Level ${l.level}</b><span>${fmt(l.into)} of ${fmt(l.need)} XP</span></p>${meter(l.into, l.need, 'Experience')}<p class="note">${next ? `Level ${next.from.level} unlocks ${next.name}.` : 'Every level reward is yours.'}</p></div></section>
      <div class="nums">${cells.map(([k, v]) => `<div><b>${typeof v === 'number' ? fmt(v) : v}</b><span>${k}</span></div>`).join('')}</div>
      <div class="split"><section><h3 class="sub">Latest achievements</h3>${got.length ? `<ul class="plain-list">${got.map(a => `<li>${icon('tick')}<b>${a.name}</b><span>${a.about}</span></li>`).join('')}</ul>` : empty('None yet', 'Your first is one cleared stage away.')}</section>
      <section><h3 class="sub">Recent activity</h3>${d.log.length ? `<ul class="plain-list">${d.log.slice(0, 6).map(x => `<li><b>${esc(x.t)}</b><span>${/^\d{4}-\d\d-\d\d$/.test(x.d) ? shortDate(x.d) : ''}</span></li>`).join('')}</ul>` : empty('Nothing yet', 'Clears, levels and discoveries appear here.')}</section></div></div>`;
  },

  achievements(d, { save }) {
    const s = save.summary();
    const n = ACHIEVEMENTS.filter(a => d.got[a.id]).length;
    const row = a => {
      const got = d.got[a.id];
      const v = Math.min(a.n, a.of(s));
      return `<div class="item ${got ? 'got' : ''}"><span class="badge">${got ? icon('tick') : icon('lock')}</span><div><b>${a.name}</b><p>${a.about}</p></div>${pay({ shards: a.pay, xp: a.pay })}${got ? '' : meter(v, a.n, `${fmt(v)} of ${fmt(a.n)}`)}</div>`;
    };
    return `<div class="page">${top('Profile')}${tabs('achievements', ME_TABS(d))}<p class="lead">${n} of ${ACHIEVEMENTS.length} earned</p>
      ${Object.entries(CATEGORIES).map(([c, name]) => { const list = ACHIEVEMENTS.filter(a => a.cat === c); return `<h3 class="sub">${name}<small>${list.filter(a => d.got[a.id]).length} of ${list.length}</small></h3><div class="list">${list.map(row).join('')}</div>`; }).join('')}
      <h3 class="sub">Hidden things<small>${s.secrets} of ${SECRETS.length}</small></h3><div class="list">${SECRETS.map(x => { const f = d.secrets[x.id]; return `<div class="item ${f ? 'got' : ''}"><span class="badge">${f ? star(true) : '?'}</span><div><b>${f ? x.name : 'Not found yet'}</b><p>${f ? x.about : x.hint}</p></div></div>`; }).join('')}</div></div>`;
  },

  collection(d, { kind = 'paddle' }) {
    const list = ITEMS.filter(i => i.kind === kind);
    return `<div class="page">${top('Profile')}${tabs('collection', ME_TABS(d))}
      <div class="chips" role="group" aria-label="Kind of piece">${Object.entries(KINDS).map(([k, name]) => `<button data-act="kind" data-arg="${k}" aria-pressed="${k === kind}">${name}${ITEMS.some(i => i.kind === k && d.fresh[i.id]) ? '<i class="dot"></i>' : ''}</button>`).join('')}</div>
      <p class="lead">${list.filter(i => d.owned[i.id]).length} of ${list.length} owned. These change how things look, never how they play.</p>
      <div class="pieces">${list.map(i => {
        const own = d.owned[i.id];
        const on = d.look[kind] === i.id;
        const hush = i.from?.secret && !own;
        return `<button class="piece-card ${own ? '' : 'locked'} ${on ? 'on' : ''}" data-act="item" data-arg="${i.id}">${hush ? '<span class="mystery" aria-hidden="true">?</span>' : art('item', i.id, 120, 62)}<b>${hush ? 'Unknown piece' : i.name}</b>${rarity(i.rarity)}<small>${on ? 'In use' : own ? (d.fresh[i.id] ? 'New' : 'Owned') : i.cost ? gems(i.cost) : `${icon('lock')}${sourceOf(i)}`}</small></button>`;
      }).join('')}</div></div>`;
  },

  stats(d) {
    const s = d.stats;
    const h = Math.floor(s.time / 3600);
    const cells = [
      ['Time played', `${h ? `${h}h ` : ''}${Math.floor((s.time % 3600) / 60)}m`], ['Runs', s.runs], ['Paddle touches', s.touches], ['Strikes', s.strikes], ['Perfects', s.perfects], ['Strike timing', timing(s) === null ? '–' : `${timing(s)}%`], ['Most bricks in one trip', s.bestFlight], ['Longest chain', s.bestChain], ['Longest combo', s.maxCombo], ['Bricks undercut', s.falls], ['Falling bricks caught', s.catches], ['Edge saves', s.edges], ['Critical hits', s.crits], ['Mania triggered', s.manias], ['Power-ups caught', s.powerups],
      ['Shards caught', s.shards], ['Explosions', s.explosions], ['Gold hoops', s.hoops], ['Secret bricks', s.secrets], ['Relics', s.relics], ['Lives lost', s.livesLost],
      ['Deepest endless row', s.bestDepth], ['Most walls, time attack', s.bestBoards], ['Daily walls', s.dailies], ['Daily tasks', s.quests], ['Weeks entered', s.weeks], ['Duels won', s.duels],
    ];
    const { runs, wins, time, score, quits, powers } = d.tele;
    const NAMES = { classic: 'Classic', endless: 'Endless', time: 'Time attack', challenge: 'Challenge', boss: 'Boss', lab: 'Experimental', daily: 'Daily wall', event: 'Events', weekly: 'Competition', duel: 'Duels', secret: 'Hidden stage' };
    const modes = Object.keys(NAMES).filter(k => runs[k]).sort((a, b) => runs[b] - runs[a]);
    const hard = LEVELS.map((L, i) => ({ name: `${i + 1}. ${L.name}`, n: runs[`c${i}`] ?? 0, w: wins[`c${i}`] ?? 0 })).filter(x => x.n >= 3 && x.w < x.n).sort((a, b) => a.w / a.n - b.w / b.n).slice(0, 5);
    const fav = Object.entries(powers).filter(([k]) => POWERUPS[k]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return `<div class="page">${top('Profile')}${tabs('stats', ME_TABS(d))}<div class="nums">${cells.map(([k, v]) => `<div><b>${typeof v === 'number' ? fmt(v) : v}</b><span>${k}</span></div>`).join('')}</div>
      <h3 class="sub">How your runs go</h3>${modes.length ? `<div class="table"><table><thead><tr><th>Mode</th><th>Runs</th><th>Won</th><th>Left early</th><th>Average time</th><th>Average score</th></tr></thead><tbody>${modes.map(k => `<tr><th>${NAMES[k]}</th><td>${runs[k]}</td><td>${['endless', 'weekly'].includes(k) ? '–' : `${Math.round((100 * wins[k]) / runs[k])}%`}</td><td>${quits[k] ?? 0}</td><td>${clockTime(time[k] / runs[k])}</td><td>${fmt(score[k] / runs[k])}</td></tr>`).join('')}</tbody></table></div>` : empty('No runs yet', 'Play a few and the pattern shows here.')}
      ${hard.length ? `<h3 class="sub">Stages giving you trouble</h3><ol class="records">${hard.map(x => `<li><span>${x.name}</span><b>${x.w} of ${plural(x.n, 'run')} won</b></li>`).join('')}</ol>` : ''}
      ${fav.length ? `<h3 class="sub">Power-ups you catch most</h3><ol class="records">${fav.map(([k, n]) => `<li><span>${POWERUPS[k].name}</span><b>${fmt(n)}</b></li>`).join('')}</ol>` : ''}
      <p class="note">These figures stay in this browser and are never sent anywhere.</p></div>`;
  },
};
