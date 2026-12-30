// Menu screens as pure functions of the save data. This file has the play and
// system pages; the hub pages are in hub.js and the components in kit.js.
import { MISSIONS, EXPERIMENTS } from '../data/modes.js';
import { PERKS, KIND_NAME } from '../data/perks.js';
import { mysteryFor } from '../data/mysteries.js';
import { RUN_BOSSES } from '../game/chaos.js';
import { BRICKS } from '../data/bricks.js';
import { POWERUPS } from '../data/powerups.js';
import { ITEM, ITEMS, RARITY } from '../data/items.js';
import { BOSSES, BOSS_ORDER } from '../game/boss.js';
import { dailyFor, nextSpec } from '../game/session.js';
import { levelOf } from '../meta/level.js';
import { adviceFor, timing } from '../meta/coach.js';
import { shortDate } from '../meta/dates.js';
import { HUB } from './hub.js';
import { fmt, plural, clockTime, icon, star, stars, gems, pay, art, diorama, spec, rarity, sourceOf, top } from './kit.js';
import { universeOf } from '../data/universes.js';

const best = n => (n ? `Best ${fmt(n)}` : 'Not played yet');
const pips = n => `<span class="pips" role="img" aria-label="Difficulty ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const modeCard = (c, attr, id, name, about, hard, reward, foot) => `<button class="card ${c}" ${attr}>${diorama(universeOf(id), id, 250, 120)}<h3>${name}</h3><p>${about}</p><dl><div><dt>Difficulty</dt><dd>${pips(hard)}</dd></div><div><dt>Rewards</dt><dd>${reward}</dd></div></dl><span class="foot">${foot}</span></button>`;

const build = held => { const list = Object.entries(held); return list.length ? `<ul class="build" aria-label="Your abilities">${list.map(([id, n]) => `<li class="k-${PERKS[id].kind}" title="${PERKS[id].about}">${PERKS[id].name}${n > 1 ? ` ×${n}` : ''}</li>`).join('')}</ul>` : ''; };

export const SCREENS = {
  ...HUB,

  modes(d, { save, today }) {
    const sum = Object.values(d.stars).reduce((a, b) => a + b, 0);
    const missions = MISSIONS.filter(m => d.done[`m-${m.id}`]).length;
    const labs = EXPERIMENTS.filter(m => d.done[`x-${m.id}`]).length;
    const bosses = BOSS_ORDER.filter(b => d.bosses[b]).length;
    return `<div class="page">${top('Play', null, `<button class="btn small" data-go="guide">${icon('book')}Field guide</button>`)}<div class="cards">
      ${modeCard('c0', 'data-go="stages"', 'classic', 'Classic', 'Forty stages across the five districts of the town, each guarded by a boss.', 2, '10 shards a star', `${sum} of 120 stars`)}
      ${modeCard('c4', 'data-go="chaos"', 'chaos', 'Chaos Run', 'Twelve random walls and four bosses. Choose an ability after each stage and see what it turns into.', 4, 'Portraits, shards and a title', save.run ? `Stage ${save.run.n + 1}, waiting for you` : d.stats.bestStage ? `Furthest: stage ${d.stats.bestStage} of 12` : 'Not played yet')}
      ${modeCard('c2', 'data-go="daily"', 'daily', 'Daily', 'One shared wall, and one mystery with a rule nobody tells you.', 3, 'Shards every day', d.solved[today] ? 'Today’s mystery solved' : 'New today')}
      ${modeCard('c2', spec({ mode: 'endless' }), 'endless', 'Endless', 'The wall keeps sinking. Hold it above the line for as long as you can.', 3, 'XP for every brick', d.best.endless ? `Best ${fmt(d.best.endless)}, row ${d.stats.bestDepth}` : 'Not played yet')}
      ${modeCard('c1', spec({ mode: 'time' }), 'time', 'Time attack', 'Two minutes. Every wall you clear buys fifteen seconds more.', 3, 'Up to three medals', best(d.best.time))}
      ${modeCard('c3', 'data-go="missions"', 'challenge', 'Challenge', 'Twelve missions, each with its own rule to beat.', 4, '25 shards a mission', `${missions} of 12 complete`)}
      ${modeCard('c1', 'data-go="bosses"', 'boss', 'Boss', 'Face the five bosses one at a time, or all of them in the gauntlet.', 5, 'Portraits and 30 shards', `${bosses} of 5 defeated`)}
      ${modeCard('c5', 'data-go="lab"', 'lab', 'Experimental', 'Six walls where the physics have been tampered with.', 3, '25 shards a wall', `${labs} of 6 cleared`)}
    </div></div>`;
  },

  chaos(d, { save }) {
    const run = save.run;
    const met = RUN_BOSSES.filter(b => d.bosses[b]).length;
    return `<div class="page">${top('Chaos Run', 'modes')}<div class="split">
      <section class="sheet"><p>Twelve walls, no two runs alike. After each one you choose an ability, and they add up. Every third stage is a boss. You have three lives, and each boss you beat gives you another.</p>
        ${run ? `<div class="held"><h3>Waiting for you</h3><p>${run.n} of 12 stages cleared, ${plural(run.lives, 'life', 'lives')}, ${fmt(run.score)} points</p>${build(run.perks)}</div>` : ''}
        <div class="stack">${run ? `<button class="btn go" data-act="resume-run">Carry on</button><button class="btn" ${spec({ mode: 'chaos' })}>Start a new run instead</button>` : `<button class="btn go" ${spec({ mode: 'chaos' })}>Start a run</button>`}</div>
        <p class="bit">${d.stats.bestStage ? `Furthest: ${d.stats.chaosWins ? `finished ${plural(d.stats.chaosWins, 'time')}` : `stage ${d.stats.bestStage} of 12`}. ${best(d.best.chaos)}` : 'Not played yet'}</p></section>
      <section class="sheet"><h3>Bosses<small> ${met} of 4 defeated</small></h3><ul class="foes">${RUN_BOSSES.map((id, i) => `<li>${art(d.bosses[id] ? 'boss' : 'shadow', id, 150, 116)}<b>${d.bosses[id] ? BOSSES[id].name : 'Not beaten yet'}</b><small>Stage ${i * 3 + 3}</small></li>`).join('')}</ul></section></div></div>`;
  },

  // Between the stages of a run.
  draft(d, { offer, held, next, n, lives, score, kept }) {
    return `<div class="modal"><div class="sheet draft"><h2>Choose one</h2><p>${n} of 12 cleared, ${plural(lives, 'life', 'lives')}, ${fmt(score)} points</p>
      <div class="perks">${offer.map(id => {
        const p = PERKS[id];
        const pair = p.with.find(x => held[x]) ?? Object.keys(held).find(x => PERKS[x].with.includes(id));
        return `<button class="perk k-${p.kind}" data-act="choose" data-arg="${id}"><small>${KIND_NAME[p.kind]}${held[id] ? `, you have ${held[id]}` : ''}</small><b>${p.name}</b><span>${p.about}</span>${pair ? `<em>Works with ${PERKS[pair].name}</em>` : ''}</button>`;
      }).join('')}</div>
      ${build(held)}
      <div class="up-next">${next.boss ? art('boss', next.boss, 92, 78) : ''}<p><b>Next: ${next.title}</b>${next.tip}</p></div>
      ${kept ? '<button class="btn quiet" data-act="quit">Save and leave</button>' : ''}</div></div>`;
  },

  missions(d, { save }) {
    return `<div class="page">${top('Challenge', 'modes')}<div class="cards">${MISSIONS.map((m, i) => {
      const open = save.missionOpen(i);
      const done = d.done[`m-${m.id}`];
      return `<button class="card ${done ? 'c2' : 'c3'}" ${open ? spec({ mode: 'challenge', id: m.id }) : 'disabled'}><h3>${m.name}</h3><p>${m.goal}.</p><span class="foot">${open ? (done ? `${icon('tick')}${best(d.best[`m-${m.id}`])}` : `First clear ${gems(25)}`) : `${icon('lock')}Complete ${Math.floor(i / 4) * 3} missions to open`}</span></button>`;
    }).join('')}</div></div>`;
  },

  bosses(d, { save }) {
    const cards = BOSS_ORDER.map((id, i) => {
      const open = save.bossOpen(id);
      return `<button class="card c${[0, 2, 4, 3, 1][i]}" ${open ? spec({ mode: 'boss', id }) : 'disabled'}>${art(open ? 'boss' : 'shadow', id, 250, 170)}<h3>${open ? BOSSES[id].name : 'Unknown'}</h3><span class="foot">${open ? (d.done[`b-${id}`] ? best(d.best[`b-${id}`]) : 'Not beaten here yet') : `${icon('lock')}Defeat the boss before it`}</span></button>`;
    }).join('');
    const open = save.bossOpen('gauntlet');
    const potter = save.bossOpen('potter') ? `<button class="card c0" ${spec({ mode: 'boss', id: 'potter' })}>${art('boss', 'potter', 250, 170)}<h3>${BOSSES.potter.name}</h3><span class="foot">${d.done['b-potter'] ? best(d.best['b-potter']) : 'Been waiting a long time'}</span></button>` : '';
    return `<div class="page">${top('Boss', 'modes')}<div class="cards">${potter}${cards}<button class="card c5" ${open ? spec({ mode: 'boss', id: 'gauntlet' }) : 'disabled'}>${art('gauntlet', 'all', 250, 170)}<h3>The gauntlet</h3><span class="foot">${open ? (d.done['b-gauntlet'] ? best(d.best['b-gauntlet']) : 'Five bosses, five lives') : `${icon('lock')}Defeat all five to open`}</span></button></div></div>`;
  },

  lab(d) {
    return `<div class="page">${top('Experimental', 'modes')}<div class="cards">${EXPERIMENTS.map((e, i) => `<button class="card c${(i + 5) % 6}" ${spec({ mode: 'lab', id: e.id })}><h3>${e.name}</h3><p>${e.about}</p><span class="foot">${d.done[`x-${e.id}`] ? `${icon('tick')}${best(d.best[`x-${e.id}`])}` : `First clear ${gems(25)}`}</span></button>`).join('')}</div></div>`;
  },

  daily(d, { today }) {
    const day = dailyFor(today);
    const key = `d-${today}`;
    const m = mysteryFor(today);
    const took = d.hints[today] ?? 0;
    const solved = d.solved[today];
    return `<div class="page">${top('Daily', 'home', `<span class="bit">${shortDate(today)}</span>`)}<div class="split">
      <section class="sheet center"><h3>Daily wall</h3>${art('board', today, 280, 150)}
        <p><b>${day.twists.map(t => t.name).join(' and ')}</b><br>The same wall for everyone today.</p>
        <button class="btn go" ${spec({ mode: 'daily', key: today })}>${d.done[key] ? 'Play again' : 'Start'}</button>
        <p class="bit">${d.done[key] ? `Cleared. ${best(d.best[key])}` : `Reward: ${20 + Math.min(7, d.streak.n + 1) * 5} shards, and more for each day in a row`}</p></section>
      <section class="sheet center"><h3>Daily mystery</h3>${solved ? `<p class="answer"><b>${m.name}</b>${m.says}</p>` : `${art('board', `mystery:${today}`, 280, 150)}<p>One rule on this wall is not written down. Play around until it gives itself away.</p>`}
        <button class="btn teal" ${spec({ mode: 'mystery', key: today })}>${solved ? 'Play it knowing' : d.done[`y-${today}`] ? 'Look again' : 'Look into it'}</button>
        ${solved ? '' : `<div class="hints">${m.hints.slice(0, took).map((h, i) => `<p><b>Hint ${i + 1}</b>${h}</p>`).join('')}${took < 3 ? `<button class="btn small" data-act="hint">${took ? 'Another hint' : 'Give me a hint'}</button>` : ''}</div>`}
        <p class="bit">${solved ? `Solved${took ? ` with ${plural(took, 'hint')}` : ' without a hint'}. ${best(d.best[`y-${today}`])}` : 'Reward: 30 shards for the secret, 20 for the wall. Hints cost nothing but the third star'}</p></section>
    </div></div>`;
  },

  settings(d, { from }) {
    const s = d.settings;
    const range = (id, label, note, min, max, step) => `<div class="set"><label for="${id}">${label}<small>${note}</small></label><input type="range" id="${id}" data-set="${id}" min="${min}" max="${max}" step="${step}" value="${s[id]}" style="--v:${((s[id] - min) / (max - min)) * 100}%"></div>`;
    const flip = (id, label, note) => `<div class="set"><span id="l-${id}">${label}<small>${note}</small></span><button class="switch" role="switch" id="${id}" data-flip="${id}" aria-checked="${s[id]}" aria-labelledby="l-${id}"></button></div>`;
    const inRun = from === 'pause';
    return `<div class="page narrow">${top('Settings', inRun ? 'pause' : 'home')}<h3 class="sub">Sound</h3><div class="sheet">${range('music', 'Music', 'Volume', 0, 1, 0.05)}${range('sfx', 'Sound effects', 'Volume', 0, 1, 0.05)}</div>
      <h3 class="sub">Play</h3><div class="sheet">${range('sens', 'Touch sensitivity', 'How far the paddle moves as you drag', 0.8, 2.4, 0.1)}${flip('shake', 'Screen shake', 'On impacts and explosions')}${flip('calm', 'Calm effects', 'Fewer particles, no flashes')}${window.BrickApp ? '' : `
      <div class="set"><span>Full screen<small>Where the browser allows it</small></span><button class="btn small" data-act="fullscreen">Toggle</button></div>`}</div>
      ${inRun ? '' : `<h3 class="sub">Your data</h3><div class="sheet"><div class="set"><span>Move or back up progress<small>Progress lives on this device only</small></span><button class="btn small" data-act="backup">Open</button></div>
      <div class="set"><span>Erase progress<small>Stars, scores, levels and collection</small></span><button class="btn small" data-act="ask-reset">Erase</button></div></div>`}
    </div>`;
  },

  guide() {
    const row = (a, name, about) => `<div class="item">${a}<div><b>${name}</b><p>${about}</p></div></div>`;
    const moves = [['Move', 'Mouse, drag a finger anywhere, or the arrow keys'], ['Launch', 'Click, tap or press Space'], ['Mania', 'The same button, once the heat gauge is full. The ball burns through everything, even steel, for double points'], ['Strike', 'Press as the ball lands, while the paddle’s rim is lit: click, Space, a second finger, or a quick flick up. The next hit runs through touching bricks of the same colour. A press that misses costs you a moment'], ['Perfect', 'A Strike from the middle of the paddle runs twice as far and sends an echo ball from the opposite side for one flight'], ['Undercut', 'Cut a piece of the wall off from its top row and it falls, breaking what it lands on. Catch falling bricks on the paddle for extra points'], ['Edge save', 'A return off the very tip of the paddle earns points and heat'], ['One trip', 'Break six or more bricks between two returns for a bonus that grows with the square of the count'], ['Combo', 'Every six bricks raises the multiplier, to ×8. It cools after three seconds without a hit, but a Strike keeps it alive'], ['Critical hits', 'Land the ball on the very middle of the paddle and its next hit does double damage'], ['Spin', 'Move the paddle as the ball lands and the shot will curve'], ['Pause', 'The pause button, P or Escape']];
    return `<div class="page">${top('Field guide', 'modes')}
      <h3 class="sub">Controls</h3><div class="list">${moves.map(([a, b]) => `<div class="item one"><div><b>${a}</b><p>${b}.</p></div></div>`).join('')}</div>
      <h3 class="sub">Bricks</h3><div class="list">${Object.entries(BRICKS).filter(([k]) => k !== 'hidden').map(([k, b]) => row(art('brick', k, 74, 38), b.name, b.about)).join('')}</div>
      <h3 class="sub">Power-ups</h3><div class="list">${Object.entries(POWERUPS).map(([k, p]) => row(art('power', k, 74, 44), p.name, `${p.about}.`)).join('')}</div></div>`;
  },

  pause(d, { title, sub, perks = {}, mode }) {
    return `<div class="modal"><div class="sheet"><h2>Paused</h2><p>${title}<br><small>${sub}</small></p>${build(perks)}${mode === 'chaos' && d.run ? '<p class="bit">Leave now and the run waits at your last choice</p>' : ''}<div class="stack"><button class="btn go" data-act="resume">Resume</button><button class="btn" data-act="restart">${mode === 'chaos' ? 'New run' : 'Restart'}</button><button class="btn" data-go="settings">Settings</button><button class="btn" data-act="quit">Leave the run</button></div></div></div>`;
  },

  result(d, { result: r, info, title }) {
    const { mode } = r.spec;
    const next = r.won ? nextSpec(r.spec) : null;
    const s = r.stats;
    const open = ['endless', 'chaos', 'mystery', 'time', 'weekly', 'duel'].includes(mode); // runs without a plain pass or fail
    const head = r.duel ? (r.duel.won ? 'Duel won' : 'Duel lost') : mode === 'weekly' ? (info.weekly.better ? 'Posted' : 'Run over') : mode === 'time' ? 'Time' : r.won ? (mode === 'chaos' ? 'Run complete' : mode === 'boss' ? 'Defeated' : 'Cleared') : mode === 'chaos' ? `Stage ${s.boards + 1} of 12` : 'Game over';
    const line = info.isBest ? (info.prevBest ? `New best, up from ${fmt(info.prevBest)}` : 'First score on the board') : info.prevBest ? `Best ${fmt(info.prevBest)}, ${fmt(Math.max(1, info.prevBest - r.score))} away` : '';
    const w = info.weekly;
    const hit = timing(s);
    const was = Object.fromEntries(info.marks.map(m => [m.key, m.was]));
    const facts = [['Combo', fmt(s.maxCombo), 'maxCombo'], ['Best trip', fmt(s.bestFlight), 'bestFlight'], ['Chain', fmt(s.bestChain), 'bestChain'], ['Glaze run', fmt(s.bestRun), 'bestRun'],
      ['Strikes', `${s.strikes}${hit === null ? '' : ` <small>${hit}%</small>`}`], ['Undercut', fmt(s.falls)], mode === 'endless' ? ['Row', s.depth] : mode === 'time' ? ['Walls', s.boards] : ['Bricks', fmt(s.bricks)], ['Time', clockTime(r.time)]];
    const { from, to } = info;
    const medals = r.goals.length > 1 && (r.won || open);
    return `<div class="modal"><div class="sheet result"><h2>${head}</h2><p>${title}${r.won || open ? '' : `. ${r.reason}`}</p>
      ${medals ? `<div class="medals" role="img" aria-label="${r.stars} of 3 stars">${[1, 2, 3].map(i => star(r.stars >= i).replace('<svg', `<svg style="animation-delay:${0.25 + i * 0.22}s"`)).join('')}</div>` : ''}
      ${w && w.contest.id !== 'score' ? `<div class="big">${w.value === null ? 'No time' : fmt(w.value)}</div><p class="best">${w.value === null ? '' : w.contest.unit}</p>` : `<div class="big" id="r-score">${fmt(r.score)}</div><p class="best">${line}</p>`}
      ${w ? `<p class="best">${w.value === null ? 'Only cleared walls count this week' : w.ready && w.rank ? `Rank ${w.rank} of ${w.rows.length} this week` : 'Entered this week’s competition'}</p>` : ''}
      ${mode === 'mystery' && s.mystery ? `<p class="answer"><b>${mysteryFor(r.spec.key).name}</b>${mysteryFor(r.spec.key).says}</p>` : ''}${mode === 'chaos' ? build(r.perks) : ''}
      ${r.goals.length ? `<ul class="goals">${r.goals.map(([g, on]) => `<li class="${on ? 'on' : ''}">${star(on)}${g}</li>`).join('')}</ul>` : ''}
      <div class="facts">${facts.map(([k, v, key]) => `<div class="${key in was ? 'best-yet' : ''}"><b>${v}</b>${k}${key in was ? `<em>Best, was ${fmt(was[key])}</em>` : ''}</div>`).join('')}</div>
      <p class="coach">${adviceFor(r, d.stats)}</p>
      <div class="gain ${info.levels.length ? 'up' : ''}"><p><b>${info.levels.length ? `Level ${to.level} reached` : `Level ${to.level}`}</b><span>+${fmt(info.xp)} XP</span></p><div class="bar"><i style="--from:${info.levels.length ? 0 : (from.into / from.need) * 100}%;width:${(to.into / to.need) * 100}%"></i></div></div>
      ${info.items.length ? `<div class="won-items">${info.items.map(i => `<div>${art('item', i.id, 100, 54)}<b>${i.name}</b><small>New piece</small></div>`).join('')}</div>` : ''}
      ${info.secrets.map(x => `<p class="secret"><b>${x.name}</b>${x.about}</p>`).join('')}
      ${info.quests.length || info.event?.gained ? `<ul class="moved">${info.quests.map(q => `<li class="${q.done ? 'on' : ''}"><span>${q.done ? icon('tick') : ''}${q.name}</span><b>${q.done ? 'Ready to claim' : `${fmt(Math.floor(q.v))} of ${fmt(q.n)}`}</b></li>`).join('')}${info.event?.gained ? `<li><span>${info.event.name}</span><b>+${info.event.gained} event XP</b></li>` : ''}</ul>` : ''}
      ${info.rewards.length ? `<ul class="pays">${info.rewards.map(p => `<li>${p.why}${gems(p.n)}</li>`).join('')}</ul>` : ''}
      ${r.score > 0 ? `<button class="btn quiet" data-act="share">${icon('share')}Share or challenge a friend</button>` : ''}
      <div class="stack foot">${next ? `<button class="btn go" ${spec(next)}>${mode === 'classic' ? 'Next stage' : 'Next'}</button>` : ''}
        <div class="pair"><button class="btn ${next ? '' : 'go'}" data-act="restart">${mode === 'chaos' ? 'New run' : r.won ? 'Play again' : 'Retry'}</button><button class="btn" data-act="quit">Done</button></div></div>
    </div></div>`;
  },
};

// ---- Dialogs, shown over a page ----
export const DIALOGS = {
  // Something was handed over: shards, experience, a piece, a level.
  // Each kind of reward opens in its own way; the rarest piece sets the grade.
  reveal(d, { title, note = '', got, kind = 'gift', day = 0 }) {
    const items = got.items ?? [];
    const grade = ['legend', 'epic', 'rare', 'common'].find(r => items.some(i => i.rarity === r)) ?? 'common';
    const pieces = n => Array.from({ length: n }, (_, i) => `<i class="bit" style="--a:${Math.round((i / n) * 360)}deg;--d:${70 + ((i * 37) % 60)}px;--h:var(--c${i % 6})"></i>`).join('');
    const act = {
      pot: () => `<span class="half l">${art('pot', `${day}/now`, 88, 104)}</span><span class="half r">${art('pot', `${day}/now`, 88, 104)}</span>${pieces(12)}`,
      chest: () => `<span class="chest"><i class="lid"></i><i class="box"></i></span>${pieces(9)}`,
      level: () => `<span class="medal"><b>${got.to?.level ?? ''}</b></span>${pieces(14)}`,
      secret: () => '<span class="peep"><i></i></span>',
      set: () => `<span class="set">${ITEMS.filter(i => i.kind === items[0]?.kind).slice(0, 7).map((i, k) => `<span style="--k:${k}">${art('item', i.id, 88, 45)}</span>`).join('')}</span>`,
      gift: () => pieces(8),
    }[kind];
    return `<div class="show s-${kind} ${grade}" aria-hidden="true">${act()}</div><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}<div class="loot">${items.map((i, k) => `<div class="loot-item ${i.rarity}" style="animation-delay:${0.15 + k * 0.12}s">${art('item', i.id, 180, 92)}<b>${i.name}</b><small>${RARITY[i.rarity]}</small></div>`).join('')}</div>
      <p class="loot-pay">${pay(got)}</p>${got.levels?.length ? `<p class="secret"><b>Level ${got.to.level}</b>You have ${plural(levelOf(d.xp).into, 'XP', 'XP')} towards the next.</p>` : ''}${(got.unlocked ?? []).slice(0, 2).map(a => `<p class="secret"><b>${a.name}</b>${a.about}. ${a.pay} shards.</p>`).join('')}${got.unlocked?.length > 2 ? `<p class="note">And ${plural(got.unlocked.length - 2, 'more achievement')}, listed on your profile.</p>` : ''}
      <div class="stack">${items.length ? `<button class="btn go" data-act="wear" data-arg="${items[0].id}">Use ${ITEM[items[0].id].name}</button>` : ''}<button class="btn ${items.length ? '' : 'go'}" data-act="close">Close</button></div>`;
  },
  item(d, { id }) {
    const it = ITEM[id];
    const own = d.owned[id];
    if (it.from?.secret && !own) return `<h2>Unknown piece</h2><p>${rarity(it.rarity)}</p><p>Nobody will say where this one is. The hints under Achievements might help.</p><div class="stack"><button class="btn" data-act="close">Close</button></div>`;
    const on = d.look[it.kind] === id;
    const live = ['paddle', 'trail', 'effect', 'arena'].includes(it.kind);
    const short = it.cost - d.shards;
    return `<h2>${it.name}</h2><p>${rarity(it.rarity)}</p>${live ? `<canvas id="preview" data-preview="${id}" aria-label="Preview of ${it.name} in play" role="img"></canvas>` : `<div class="specimen">${art('item', id, 200, 150)}</div>`}
      <p>${on ? 'In use now.' : own ? 'In your collection.' : `How to get it: ${sourceOf(it)}.`}</p>
      <div class="stack">${on ? '' : own ? `<button class="btn go" data-act="wear" data-arg="${id}">Use it</button>` : it.cost ? `<button class="btn go" data-act="buy" data-arg="${id}" ${short > 0 ? 'disabled' : ''}>${short > 0 ? `${fmt(short)} more shards needed` : `Buy for ${gems(it.cost)}`}</button>` : ''}<button class="btn" data-act="close">Close</button></div>`;
  },
  alerts(d, { alerts }) {
    return `<h2>Notifications</h2>${alerts.length ? `<ul class="alerts">${alerts.map(a => `<li><button data-go="${{ calendar: 'home', quests: 'home' }[a.id] ?? a.id}" data-scroll="${{ calendar: '.shelf', quests: '.today' }[a.id] ?? ''}"><span>${a.text}</span>${icon('back')}</button></li>`).join('')}</ul>` : '<p>Nothing waiting. Finished tasks and rewards show up here.</p>'}<div class="stack"><button class="btn" data-act="close">Close</button></div>`;
  },
  rename(d) {
    return `<h2>Your name</h2><p>Shown on your profile, and in duel codes and pictures you choose to share.</p><form data-form="name"><label for="name">Name, up to 14 characters</label><input id="name" name="name" maxlength="14" autocomplete="off" value="${d.name}"><div class="pair"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn go">Save</button></div></form>`;
  },
  reset() {
    return `<h2>Erase everything?</h2><p>Stars, scores, level, shards and collection will be gone for good. Settings are kept.</p><div class="stack pair"><button class="btn go" data-act="close">Keep it</button><button class="btn" data-act="reset">Erase it all</button></div>`;
  },
  backup(d, { code }) {
    return `<h2>Move progress</h2><p>Copy this code and paste it into BrickMania in another browser.</p><label for="b-out">Your code</label><textarea id="b-out" readonly rows="3">${code}</textarea><button class="btn small" data-act="copy" data-arg="b-out">Copy code</button>
      <form data-form="restore"><label for="b-in">Paste a code to restore</label><textarea id="b-in" name="code" rows="3" spellcheck="false" aria-describedby="b-note"></textarea><p id="b-note" class="error" role="alert"></p><p class="note">Restoring replaces the progress in this browser.</p><div class="pair"><button type="button" class="btn" data-act="close">Close</button><button class="btn go">Restore</button></div></form>`;
  },
  duel(d, { duel, title }) {
    return `<h2>${title}</h2><p><b>${duel.name}</b> scored</p><div class="big">${fmt(duel.score)}</div><p>You get the same wall. Beat the score to win.</p><div class="stack"><button class="btn go" ${spec(duel)}>Start the duel</button><button class="btn" data-act="close">Not now</button></div>`;
  },
  share(d, { image, code, canShare }) {
    return `<h2>Share</h2><img src="${image}" alt="Your result as a picture" width="600" height="315"><div class="pair"><button class="btn small" data-act="save">Save picture</button>${canShare ? '<button class="btn small" data-act="send">Share…</button>' : ''}</div>
      ${code ? `<label for="s-code">Duel code</label><input id="s-code" readonly value="${code}"><p class="note">Your friend enters it under Compete, Duels. It includes the wall, the score and your name.</p><button class="btn go" data-act="copy" data-arg="s-code">Copy duel code</button>` : '<p class="note">This run has no duel code: competition, hidden and First Potter runs cannot be shared as duels.</p>'}<button class="btn" data-act="close">Close</button>`;
  },
};
