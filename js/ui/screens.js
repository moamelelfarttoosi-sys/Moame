// Menu screens as pure functions of the save data. Anything drawn rather than
// written is a <canvas data-art="..."> that paintArt fills in afterwards.
import { LEVELS, WORLDS } from '../data/levels.js';
import { MISSIONS, EXPERIMENTS } from '../data/modes.js';
import { BRICKS, parseCode, expandRow } from '../data/bricks.js';
import { POWERUPS } from '../data/powerups.js';
import { ACHIEVEMENTS, PADDLES, TRAILS } from '../data/rewards.js';
import { BOSSES, BOSS_ORDER } from '../game/boss.js';
import { dailyFor, nextSpec } from '../game/session.js';
import { CELL_W, CELL_H } from '../core/config.js';
import { Sprites, drawIcon, roundRect } from '../render/sprites.js';
import { drawBoss } from '../render/bosses.js';
import { drawBall, drawPaddle } from '../render/renderer.js';

export const fmt = n => Math.round(n).toLocaleString('en');
const star = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>`;
const stars = n => `<span class="stars" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => star(n >= i)).join('')}</span>`;
const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/></svg>';
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const gems = n => `<span class="purse"><i class="gem"></i>${fmt(n)}<span hidden> shards</span></span>`;
const art = (kind, id, w, h) => `<canvas data-art="${kind}" data-id="${id}" width="${w}" height="${h}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;
const top = (title, d, to = 'home') => `<div class="top"><button class="icon" data-go="${to}" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5l-7 7 7 7"/></svg></button><h2>${title}</h2>${gems(d.shards)}</div>`;
const spec = s => `data-play='${JSON.stringify(s)}'`;
const best = n => (n ? `Best ${fmt(n)}` : 'Not played yet');

export const SCREENS = {
  home(d, { today }) {
    const i = d.unlocked - 1;
    const daily = d.done[`d-${today}`];
    return `<div class="page home"><h1 style="position:absolute;opacity:0">BrickMania</h1>${gems(d.shards)}<canvas id="title" aria-hidden="true"></canvas>
      <nav class="menu">
        <button class="btn go play" ${spec({ mode: 'classic', level: i })}><b>Play</b><small>Stage ${i + 1}<br>${LEVELS[i].name}</small></button>
        <button class="btn wide" data-go="modes">Game modes</button>
        <button class="btn wide" data-go="stages">Stages</button>
        <button class="btn teal" data-go="daily">${daily ? 'Daily: done' : 'Daily challenge'}</button>
        <button class="btn" data-go="achievements">Achievements</button>
        <button class="btn" data-go="workshop">Workshop</button>
        <button class="btn" data-go="stats">Statistics</button>
        <button class="btn wide" data-go="guide">Field guide</button>
        <button class="btn wide" data-go="settings">Settings</button>
      </nav></div>`;
  },

  modes(d) {
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const missions = MISSIONS.filter(m => d.done[`m-${m.id}`]).length;
    const labs = EXPERIMENTS.filter(m => d.done[`x-${m.id}`]).length;
    const bosses = BOSS_ORDER.filter(b => d.bosses[b]).length;
    return `<div class="page">${top('Game modes', d)}<div class="cards">
      <button class="card c0" data-go="stages">${art('mode', 'classic', 250, 120)}<h3>Classic</h3><p>Forty stages across five worlds, each guarded by a boss.</p><span class="foot">${sum(d.stars)} of 120 stars</span></button>
      <button class="card c2" ${spec({ mode: 'endless' })}>${art('mode', 'endless', 250, 120)}<h3>Endless</h3><p>The wall keeps sinking. Hold it above the line for as long as you can.</p><span class="foot">${d.best.endless ? `Best ${fmt(d.best.endless)}, row ${d.stats.bestDepth}` : 'Not played yet'}</span></button>
      <button class="card c3" data-go="missions">${art('mode', 'challenge', 250, 120)}<h3>Challenge</h3><p>Twelve missions, each with its own rule to beat.</p><span class="foot">${missions} of 12 complete</span></button>
      <button class="card c1" ${spec({ mode: 'time' })}>${art('mode', 'time', 250, 120)}<h3>Time attack</h3><p>Two minutes. Every wall you clear buys fifteen seconds more.</p><span class="foot">${best(d.best.time)}</span></button>
      <button class="card c4" data-go="bosses">${art('mode', 'boss', 250, 120)}<h3>Boss</h3><p>Face the five bosses one at a time, or all of them in the gauntlet.</p><span class="foot">${bosses} of 5 defeated</span></button>
      <button class="card c5" data-go="lab">${art('mode', 'lab', 250, 120)}<h3>Experimental</h3><p>Six walls where the physics have been tampered with.</p><span class="foot">${labs} of 6 cleared</span></button>
    </div></div>`;
  },

  stages(d) {
    return `<div class="page">${top('Stages', d)}${WORLDS.map((w, i) => {
      const got = LEVELS.slice(i * 8, i * 8 + 8).reduce((n, _, k) => n + (d.stars[i * 8 + k] ?? 0), 0);
      return `<section class="world c${[0, 2, 4, 3, 1][i]}" style="background:var(--c)"><header><h3>${w.name}</h3><p>${w.about}</p><b>${got} of 24 stars</b></header><div class="lv">${LEVELS.slice(i * 8, i * 8 + 8).map((L, k) => {
        const n = i * 8 + k;
        const open = n < d.unlocked;
        return `<button ${open ? spec({ mode: 'classic', level: n }) : 'disabled'} class="${n === d.unlocked - 1 ? 'now' : ''}" aria-label="Stage ${n + 1}, ${L.name}${open ? '' : ', locked'}" title="${L.name}">${open ? `${L.boss ? 'Boss' : n + 1}${stars(d.stars[n] ?? 0)}` : lock}</button>`;
      }).join('')}</div></section>`;
    }).join('')}</div>`;
  },

  missions(d, { save }) {
    return `<div class="page">${top('Challenge', d, 'modes')}<div class="cards">${MISSIONS.map((m, i) => {
      const open = save.missionOpen(i);
      const done = d.done[`m-${m.id}`];
      return `<button class="card ${done ? 'c2' : 'c3'}" ${open ? spec({ mode: 'challenge', id: m.id }) : 'disabled'}><h3>${m.name}</h3><p>${m.goal}.</p><span class="foot">${open ? (done ? `${tick}${best(d.best[`m-${m.id}`])}` : 'Not completed yet') : `${lock}Complete ${Math.floor(i / 4) * 3} missions to open`}</span></button>`;
    }).join('')}</div></div>`;
  },

  bosses(d, { save }) {
    const cards = BOSS_ORDER.map((id, i) => {
      const open = save.bossOpen(id);
      return `<button class="card c${[0, 2, 4, 3, 1][i]}" ${open ? spec({ mode: 'boss', id }) : 'disabled'}>${art(open ? 'boss' : 'shadow', id, 250, 170)}<h3>${open ? BOSSES[id].name : 'Unknown'}</h3><span class="foot">${open ? (d.done[`b-${id}`] ? best(d.best[`b-${id}`]) : 'Not beaten here yet') : `${lock}Defeat the boss before it`}</span></button>`;
    }).join('');
    const open = save.bossOpen('gauntlet');
    return `<div class="page">${top('Boss', d, 'modes')}<div class="cards">${cards}<button class="card c5" ${open ? spec({ mode: 'boss', id: 'gauntlet' }) : 'disabled'}>${art('gauntlet', 'all', 250, 170)}<h3>The gauntlet</h3><span class="foot">${open ? (d.done['b-gauntlet'] ? best(d.best['b-gauntlet']) : 'Five bosses, five lives') : `${lock}Defeat all five to open`}</span></button></div></div>`;
  },

  lab(d) {
    return `<div class="page">${top('Experimental', d, 'modes')}<div class="cards">${EXPERIMENTS.map((e, i) => `<button class="card c${(i + 5) % 6}" ${spec({ mode: 'lab', id: e.id })}><h3>${e.name}</h3><p>${e.about}</p><span class="foot">${d.done[`x-${e.id}`] ? `${tick}${best(d.best[`x-${e.id}`])}` : 'Not cleared yet'}</span></button>`).join('')}</div></div>`;
  },

  daily(d, { today }) {
    const day = dailyFor(today);
    const key = `d-${today}`;
    const date = new Date(`${today}T12:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
    return `<div class="page">${top('Daily challenge', d)}<div class="sheet" style="display:grid;gap:14px;justify-items:center;text-align:center">
      <h3 style="font-size:24px">${date}</h3>${art('board', today, 336, 190)}
      <p><b>${day.twists.map(t => t.name).join(' and ')}</b><br>Everyone gets this wall today. A new one arrives at midnight.</p>
      <button class="btn go" ${spec({ mode: 'daily', key: today })}>${d.done[key] ? 'Play again' : 'Start'}</button>
      <p class="bit">${d.done[key] ? `Completed. ${best(d.best[key])}` : `Reward: ${20 + Math.min(7, d.streak.n + 1) * 5} shards at a streak of ${d.streak.n + 1}`}</p>
    </div></div>`;
  },

  achievements(d, { save }) {
    const s = save.summary();
    const n = ACHIEVEMENTS.filter(a => d.got[a.id]).length;
    return `<div class="page">${top('Achievements', d)}<p style="margin-bottom:14px">${n} of ${ACHIEVEMENTS.length} earned</p><div class="list">${ACHIEVEMENTS.map(a => {
      const got = d.got[a.id];
      const v = Math.min(a.n, a.of(s));
      return `<div class="item ${got ? 'got' : ''}"><span class="badge">${got ? tick : lock}</span><div><b>${a.name}</b><p>${a.about}</p></div>${gems(a.pay)}${got ? '' : `<div class="bar" role="progressbar" aria-label="${fmt(v)} of ${fmt(a.n)}" aria-valuenow="${v}" aria-valuemax="${a.n}"><i style="width:${(v / a.n) * 100}%"></i></div>`}</div>`;
    }).join('')}</div></div>`;
  },

  workshop(d) {
    const shelf = (kind, list) => `<div class="list shelf">${list.map(p => {
      const own = d.owned[p.id];
      const on = d[kind] === p.id;
      const label = on ? 'In use' : own ? 'Use' : gems(p.cost);
      return `<div class="item ${on ? 'got' : ''}">${art(kind, p.id, 104, 46)}<b>${p.name}</b><button class="btn ${own ? 'teal' : ''}" data-buy="${kind}:${p.id}" ${on ? 'disabled' : ''} aria-label="${on ? 'In use' : own ? 'Use' : `Buy for ${p.cost} shards`}: ${p.name}">${label}</button></div>`;
    }).join('')}</div>`;
    return `<div class="page">${top('Workshop', d)}<p>Spend shards on new glazes. They change how things look, never how they play.</p><h3 class="sub">Paddle</h3>${shelf('paddle', PADDLES)}<h3 class="sub">Ball</h3>${shelf('trail', TRAILS)}</div>`;
  },

  stats(d) {
    const s = d.stats;
    const h = Math.floor(s.time / 3600);
    const cells = [
      ['Bricks broken', s.bricks], ['Best score', s.bestScore], ['Longest combo', s.maxCombo], ['Time played', `${h ? `${h}h ` : ''}${Math.floor((s.time % 3600) / 60)}m`], ['Runs', s.runs], ['Stages cleared', `${Object.keys(d.stars).length} of 40`],
      ['Paddle touches', s.touches], ['Mania triggered', s.manias], ['Power-ups caught', s.powerups], ['Shards caught', s.shards], ['Explosions', s.explosions], ['Gold hoops', s.hoops],
      ['Secrets found', s.secrets], ['Lives lost', s.livesLost], ['Deepest endless row', s.bestDepth], ['Most walls, time attack', s.bestBoards], ['Daily challenges', s.dailies], ['Daily streak', d.streak.n],
    ];
    const key = [['endless', 'Endless'], ['time', 'Time attack']].filter(([k]) => d.best[k]).map(([k, n]) => [n, d.best[k]]);
    const classic = LEVELS.map((L, i) => [`${i + 1}. ${L.name}`, d.best[`c${i}`]]).filter(x => x[1]);
    const rows = [...key, ...classic];
    return `<div class="page">${top('Statistics', d)}<div class="nums">${cells.map(([k, v]) => `<div><b>${typeof v === 'number' ? fmt(v) : v}</b><span>${k}</span></div>`).join('')}</div><h3 class="sub">High scores</h3>${rows.length ? `<div class="list">${rows.map(([k, v]) => `<div class="item" style="grid-template-columns:minmax(0,1fr) auto"><b>${k}</b><span class="bit">${fmt(v)}</span></div>`).join('')}</div>` : '<p>Clear a stage and your best score will be listed here.</p>'}</div>`;
  },

  settings(d, { from }) {
    const s = d.settings;
    const range = (id, label, note, min, max, step) => `<div class="set"><label for="${id}">${label}<small>${note}</small></label><input type="range" id="${id}" data-set="${id}" min="${min}" max="${max}" step="${step}" value="${s[id]}" style="--v:${((s[id] - min) / (max - min)) * 100}%"></div>`;
    const flip = (id, label, note) => `<div class="set"><span id="l-${id}">${label}<small>${note}</small></span><button class="switch" role="switch" id="${id}" data-flip="${id}" aria-checked="${s[id]}" aria-labelledby="l-${id}"></button></div>`;
    return `<div class="page">${top('Settings', d, from === 'pause' ? 'pause' : 'home')}<div class="sheet">
      ${range('music', 'Music', 'Volume', 0, 1, 0.05)}${range('sfx', 'Sound effects', 'Volume', 0, 1, 0.05)}
      ${range('sens', 'Touch sensitivity', 'How far the paddle moves as you drag', 0.8, 2.4, 0.1)}
      ${flip('shake', 'Screen shake', 'On impacts and explosions')}${flip('calm', 'Calm effects', 'Fewer particles, no flashes')}
      <div class="set"><span>Full screen<small>Where the browser allows it</small></span><button class="btn" data-act="fullscreen">Toggle</button></div>
      ${from === 'pause' ? '' : `<div class="set"><span>Reset progress<small id="reset-note">Erases stars, scores, shards and glazes</small></span><button class="btn" data-act="reset">Reset</button></div>`}
    </div></div>`;
  },

  guide(d) {
    const row = (a, name, about) => `<div class="item">${a}<div><b>${name}</b><p>${about}</p></div></div>`;
    return `<div class="page">${top('Field guide', d)}
      <h3 class="sub" style="margin-top:0">Controls</h3><div class="list">
      ${[['Move', 'Mouse, drag a finger anywhere, or the arrow keys'], ['Launch', 'Click, tap or press Space'], ['Mania', 'The same button, once the heat gauge is full. The ball burns through everything, even steel, for double points'], ['Spin', 'Move the paddle as the ball lands and the shot will curve'], ['Pause', 'The pause button, P or Escape']].map(([a, b]) => `<div class="item" style="grid-template-columns:1fr"><div><b>${a}</b><p>${b}.</p></div></div>`).join('')}</div>
      <h3 class="sub">Bricks</h3><div class="list">${Object.entries(BRICKS).filter(([k]) => k !== 'hidden').map(([k, b]) => row(art('brick', k, 74, 38), b.name, b.about)).join('')}</div>
      <h3 class="sub">Power-ups</h3><div class="list">${Object.entries(POWERUPS).map(([k, p]) => row(art('power', k, 74, 44), p.name, `${p.about}.`)).join('')}</div></div>`;
  },

  pause(d, { title }) {
    return `<div class="modal"><div class="sheet"><h2>Paused</h2><p>${title}</p><div class="stack"><button class="btn go" data-act="resume">Resume</button><button class="btn" data-act="restart">Restart</button><button class="btn" data-go="settings">Settings</button><button class="btn" data-act="quit">Main menu</button></div></div></div>`;
  },

  result(d, { result: r, info, title }) {
    const next = r.won ? nextSpec(r.spec) : null;
    const s = r.stats;
    const finite = r.spec.mode === 'endless' || r.spec.mode === 'time';
    const t = Math.round(r.time);
    const head = r.spec.mode === 'time' ? 'Time' : r.won ? (r.spec.mode === 'boss' ? 'Defeated' : 'Cleared') : 'Game over';
    const scoreLine = info.isBest ? (info.prevBest ? `New best, up from ${fmt(info.prevBest)}` : 'First score on the board') : info.prevBest ? `Best ${fmt(info.prevBest)}` : '';
    const facts = [['Bricks', fmt(s.bricks)], ['Combo', fmt(s.maxCombo)], r.spec.mode === 'endless' ? ['Row', s.depth] : r.spec.mode === 'time' ? ['Walls', s.boards] : ['Lives lost', s.livesLost], ['Time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`]];
    return `<div class="modal"><div class="sheet"><h2>${head}</h2><p>${title}${r.won || finite ? '' : `. ${r.reason}`}</p>
      ${r.won || finite ? `<div class="medals" role="img" aria-label="${r.stars} of 3 stars">${[1, 2, 3].map(i => star(r.stars >= i).replace('<svg', `<svg style="animation-delay:${0.25 + i * 0.22}s"`)).join('')}</div>` : ''}
      <div class="big" id="r-score" data-to="${r.score}">${fmt(r.score)}</div><p class="best">${scoreLine}</p>
      <ul class="goals">${r.goals.map(([g, on]) => `<li class="${on ? 'on' : ''}">${star(on)}${g}</li>`).join('')}</ul>
      <div class="facts">${facts.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('')}</div>
      ${info.rewards.length ? `<ul class="pays">${info.rewards.map(p => `<li>${p.why}${gems(p.n)}</li>`).join('')}</ul>` : ''}
      <div class="stack">${next ? `<button class="btn go" ${spec(next)}>${r.spec.mode === 'classic' ? 'Next stage' : 'Next'}</button>` : ''}
        <div class="pair"><button class="btn ${next ? '' : 'go'}" data-act="restart">${r.won ? 'Play again' : 'Retry'}</button><button class="btn" data-act="quit">Main menu</button></div></div>
    </div></div>`;
  },
};

// ---- Canvas illustrations ----
const sheet = new Sprites();
const ART = {
  // Little dioramas for the mode cards.
  mode(g, id, w, h) {
    const wall = (x, y, cols, rows, size = 30) => {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r * 5 + c * 3) % 7 !== 6 || rows < 3) g.drawImage(sheet.brick('clay', (r + 1) % 6, 1, 1, 53, 25), x + c * (size + 2), y + r * (size * 0.5 + 2), size, size * 0.48);
    };
    const arc = (pts, t) => {
      g.setLineDash([2, 9]);
      g.lineCap = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(255,241,217,.75)';
      g.beginPath();
      pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.stroke();
      g.setLineDash([]);
      drawBall(g, sheet, ...pts[pts.length - 1], 8, false, TRAILS[t]);
    };
    ({
      classic() { wall(30, 6, 6, 3); arc([[125, 100], [206, 74], [150, 62]], 0); drawPaddle(g, 125, 110, 76, 13, PADDLES[0]); },
      endless() {
        wall(14, 0, 7, 4);
        g.fillStyle = '#fff1d9';
        for (const x of [70, 125, 180]) { g.beginPath(); g.moveTo(x - 9, 76); g.lineTo(x + 9, 76); g.lineTo(x, 90); g.fill(); }
        g.setLineDash([12, 8]);
        g.lineWidth = 4;
        g.strokeStyle = '#ffb08a';
        g.beginPath();
        g.moveTo(10, 106);
        g.lineTo(w - 10, 106);
        g.stroke();
        g.setLineDash([]);
      },
      challenge() {
        [[46, '#fff1d9'], [34, '#e5482d'], [22, '#fff1d9'], [10, '#e5482d']].forEach(([r, c]) => { g.beginPath(); g.arc(150, 58, r, 0, 7); g.fillStyle = c; g.fill(); });
        arc([[24, 104], [70, 30], [148, 58]], 0);
      },
      time() {
        g.fillStyle = '#451022';
        g.fillRect(113, 2, 24, 14);
        [[52, '#451022'], [44, '#fff1d9']].forEach(([r, c]) => { g.beginPath(); g.arc(125, 64, r, 0, 7); g.fillStyle = c; g.fill(); });
        g.beginPath();
        g.moveTo(125, 64);
        g.arc(125, 64, 38, -Math.PI / 2, 2.2);
        g.fillStyle = '#e5482d';
        g.fill();
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.strokeStyle = '#451022';
        g.beginPath();
        g.moveTo(125, 34);
        g.lineTo(125, 64);
        g.lineTo(125 + Math.cos(2.2) * 26, 64 + Math.sin(2.2) * 26);
        g.stroke();
      },
      boss() { g.translate(0, -16); ART.boss(g, 'kiln', w, h + 14); },
      lab() {
        for (let i = 4; i > 0; i--) { g.beginPath(); g.ellipse(125, 60, i * 26, i * 13, -0.3, 0, 7); g.lineWidth = 3; g.strokeStyle = `rgba(255,241,217,${0.75 - i * 0.14})`; g.stroke(); }
        g.beginPath();
        g.arc(125, 60, 15, 0, 7);
        g.fillStyle = '#1c050d';
        g.fill();
        [[34, 20, -0.5], [196, 14, 0.4], [206, 86, 0.9], [26, 82, 0.3]].forEach(([x, y, a], i) => { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(sheet.brick('clay', [1, 3, 0, 4][i], 1, 1, 53, 25), -17, -8, 34, 16); g.restore(); });
        drawBall(g, sheet, 178, 40, 8, false, TRAILS[1]);
      },
    })[id]();
  },
  icon(g, id, w, h) {
    roundRect(g, 0, 0, w, h, 7);
    g.fillStyle = POWERUPS[id].color;
    g.fill();
    g.translate(w / 2, h / 2);
    drawIcon(g, id, w * 0.3, id === 'stoke' || id === 'blast' ? '#3a1216' : '#fff6e6');
  },
  brick(g, id, w, h) {
    g.drawImage(sheet.brick(id, 0, BRICKS[id].hp, BRICKS[id].hp, 53, 25), 0, 0, w, h - 3);
  },
  power(g, id, w, h) {
    g.drawImage(sheet.capsule(id, POWERUPS[id]), 0, 0, w, h);
  },
  boss(g, id, w, h, look = 0) {
    g.translate(w / 2, h / 2 + 18);
    g.scale(0.78, 0.78);
    drawBoss(g, { id, x: 0, y: 0, hp: 1, hitT: 9, blinkT: 0, t: 1.2, look, field: 0, open: true, lid: 0 });
  },
  shadow(g, id, w, h) {
    ART.boss(g, id, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#1c050d';
    g.fillRect(0, 0, 4000, 4000);
  },
  gauntlet(g, _, w, h) {
    BOSS_ORDER.forEach((id, i) => {
      g.save();
      g.translate(w * [0.2, 0.5, 0.8, 0.33, 0.67][i], h * [0.36, 0.3, 0.36, 0.76, 0.76][i]);
      g.scale(0.34, 0.34);
      drawBoss(g, { id, x: 0, y: 0, hp: 1, hitT: 9, blinkT: 0, t: i, look: 0, field: 0, open: true, lid: 0 });
      g.restore();
    });
  },
  paddle(g, id, w, h) {
    drawPaddle(g, w / 2, h / 2, w - 10, 20, PADDLES.find(p => p.id === id));
  },
  trail(g, id, w, h) {
    const t = TRAILS.find(p => p.id === id);
    const prism = ['#e5482d', '#f2a71b', '#f3dcb8', '#25b7a6', '#3c70d6', '#cc5288'];
    for (let i = 0; i < 24; i++) {
      g.globalAlpha = (i / 24) * 0.8;
      g.fillStyle = t.b === 'prism' ? prism[Math.floor(i / 4)] : t.b;
      g.beginPath();
      g.arc(10 + i * 3, h / 2 + Math.sin(i / 5) * 7, 2 + (i / 24) * 7, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    drawBall(g, sheet, w - 20, h / 2 + Math.sin(24 / 5) * 7, 10, false, t);
  },
  board(g, key, w, h) {
    const { rows } = dailyFor(key);
    const s = Math.min(w / (12 * CELL_W), h / (rows.length * CELL_H));
    g.translate((w - 12 * CELL_W * s) / 2, (h - rows.length * CELL_H * s) / 2);
    g.scale(s, s);
    rows.forEach((row, r) => [...expandRow(row)].forEach((ch, c) => {
      const p = parseCode(ch);
      if (p && p.type !== 'hidden') g.drawImage(sheet.brick(p.type, p.color, BRICKS[p.type].hp, BRICKS[p.type].hp, 53, 25), c * CELL_W, r * CELL_H, 53, 25);
    }));
  },
};

export function paintArt(root) {
  const k = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  sheet.setScale(k * 1.5);
  for (const c of root.querySelectorAll('canvas[data-art]')) {
    const w = +c.getAttribute('width');
    const h = +c.getAttribute('height');
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const { art: kind, id } = c.dataset;
    c.removeAttribute('data-art');
    ART[kind](g, id, w, h);
  }
}
