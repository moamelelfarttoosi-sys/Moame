// The in-game HUD. Writes to the DOM only when a value has changed.
import { POWERUPS } from '../data/powerups.js';
import { LAYERS, layerAt } from '../data/universes.js';
import { PERKS } from '../data/perks.js';
import { fmt } from './kit.js';
import { paintArt } from './art.js';

const $ = id => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = Object.fromEntries(['h-label', 'h-title', 'h-score', 'h-mult', 'h-progress', 'h-lives', 'h-extra', 'h-heat', 'h-fx', 'h-perks', 'heat'].map(k => [k, $(k)]));
    this.bar = this.el['h-progress'].firstElementChild;
    this.fill = this.el.heat.firstElementChild;
    this.memo = {};
  }

  reset(session) {
    this.memo = {};
    this.session = session;
    this.shown = session.sim.score;
    this.el['h-perks'].innerHTML = '';
  }

  set(key, value, apply) {
    if (this.memo[key] === value) return;
    this.memo[key] = value;
    apply(value);
  }

  // A quick pulse on something that has just gone up.
  bump(e) {
    if (!this.calm) e.animate?.([{ transform: 'scale(1.55) rotate(-6deg)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.5,1)' });
  }

  update(sim, dt) {
    const { el, session } = this;
    const text = (id, v) => this.set(id, v, x => { el[id].textContent = x; });
    this.shown += (sim.score - this.shown) * Math.min(1, dt * 14);
    if (Math.abs(sim.score - this.shown) < 1) this.shown = sim.score;
    text('h-score', fmt(this.shown));
    const m = sim.mult() * (sim.mania > 0 ? 2 : 1);
    this.set('h-mult', m > 1 ? `×${m}` : '', v => { el['h-mult'].textContent = v; if (v) this.bump(el['h-mult']); });
    const mode = session.spec.mode;
    text('h-label', {
      classic: `Stage ${session.label}`, challenge: `Mission ${session.label}`, lab: `Experiment ${session.label}`, daily: 'Daily wall', chaos: `Stage ${sim.boardIndex + 1} of 12`, mystery: 'Daily mystery', weekly: 'Competition', event: `Event stage ${session.label}`, secret: 'Hidden stage', duel: `Beat ${fmt(session.spec.score ?? 0)}`,
      endless: `Row ${sim.stats.depth}`, time: `Wall ${sim.boardIndex + 1}`, boss: session.spec.id === 'gauntlet' ? `Boss ${sim.boardIndex + 1} of 5` : session.label === '?' ? 'Hidden boss' : `Boss ${session.label}`,
    }[mode]);
    text('h-title', sim.boss ? sim.boss.def.name : sim.room?.name ?? sim.board.twist?.name ?? (mode === 'endless' ? LAYERS[layerAt(sim.stats.depth)][1] : session.title));
    if (mode === 'chaos') this.set('perks', JSON.stringify(sim.perks), () => { // the abilities you are holding
      el['h-perks'].innerHTML = Object.entries(sim.perks).map(([k, n]) => `<li class="k-${PERKS[k].kind}">${PERKS[k].name}${n > 1 ? ` ×${n}` : ''}</li>`).join('');
    });
    this.set('prog', Math.round(sim.progress() * 100), v => {
      this.bar.style.transform = `scaleX(${v / 100})`;
      el['h-progress'].setAttribute('aria-valuenow', v);
    });
    this.set('boss', !!sim.boss, v => el['h-progress'].classList.toggle('boss', v));
    this.set('lives', sim.lives, n => {
      el['h-lives'].innerHTML = !Number.isFinite(n) ? '' : n > 4 ? `<i></i>× ${n}` : '<i></i>'.repeat(Math.max(0, n));
      el['h-lives'].setAttribute('aria-label', Number.isFinite(n) ? `${n} lives` : '');
    });

    const o = sim.objective;
    let extra = '';
    let warn = false;
    if (sim.room) {
      extra = `Room 0:${String(Math.max(0, Math.ceil(sim.room.t))).padStart(2, '0')}`;
      warn = sim.room.t <= 5;
    }
    if (sim.timeLeft !== null) {
      const t = Math.ceil(sim.timeLeft);
      extra = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      warn = t <= 10;
    } else if (sim.touchesLeft !== null) {
      extra = `${Math.max(0, sim.touchesLeft)} touches`;
      warn = sim.touchesLeft <= 5;
    } else if (sim.protectLeft !== null) extra = `${sim.protectLeft + 1} porcelain`;
    else if (o.type === 'survive') extra = `${Math.max(0, Math.ceil(o.n - sim.time))}s left`;
    if (o.type === 'score') extra += `  to ${fmt(o.n)}`;
    if (o.type === 'combo') extra = `Combo ${sim.combo} of ${o.n}`;
    if (o.type === 'mania') extra = `Mania ${sim.stats.manias} of ${o.n}`;
    if (o.type === 'shards') extra += `  ${sim.stats.shards} of ${o.n}`;
    text('h-extra', extra);
    this.set('warn', warn, v => el['h-extra'].classList.toggle('warn', v));

    this.set('heat', Math.round(sim.heat), v => { this.fill.style.transform = `scaleX(${v / 100})`; });
    const full = sim.heat >= 100 && sim.mania <= 0;
    this.set('full', full, v => el.heat.classList.toggle('full', v));
    text('h-heat', sim.mania > 0 ? 'Mania!' : full ? 'Go Mania' : 'Heat');

    const fx = Object.keys(sim.fx);
    this.set('fx', fx.join() + sim.shield, () => {
      el['h-fx'].innerHTML = [...fx, ...(sim.shield ? ['shield'] : [])].map(k => `<div class="chip ${POWERUPS[k].bad ? 'bad' : ''}" title="${POWERUPS[k].name}"><canvas data-art="icon" data-id="${k}" width="30" height="30" style="width:30px;height:30px"></canvas><span>${POWERUPS[k].name}</span><em data-k="${k}" style="font-style:normal"></em></div>`).join('');
      paintArt(el['h-fx']);
      for (const k of Object.keys(this.memo)) if (k.startsWith('t-')) delete this.memo[k];
    });
    for (const k of fx) this.set(`t-${k}`, Math.ceil(sim.fx[k]), v => { const e = el['h-fx'].querySelector(`[data-k=${k}]`); if (e) e.textContent = v; });
    if (sim.shield) this.set('t-shield', sim.shield, v => { const e = el['h-fx'].querySelector('[data-k=shield]'); if (e) e.textContent = v > 1 ? '×2' : ''; });
  }
}
