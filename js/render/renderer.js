// Draws a Sim and turns its events into particles, shake and floating text.
import { W, H, PADDLE_Y, PADDLE_H, BREACH_Y, PERFECT, SWING } from '../core/config.js';
import { POWERUPS } from '../data/powerups.js';
import { ITEM } from '../data/items.js';
import { GLAZES } from '../data/bricks.js';
import { THEMES, rgba, mix } from './theme.js';
import { Sprites, shardTint, roundRect, makeCanvas, drawIcon } from './sprites.js';
import { Particles } from './particles.js';
import { UNIVERSES } from '../data/universes.js';
import { SURPRISES } from '../game/surprises.js';
import { PERKS } from '../data/perks.js';
import { QUIPS } from '../data/quips.js';
import { drawGuests, drawTreat, drawSpot, drawCompass, drawBanner, drawHurtBoss, updateBoom, HOLD } from './spectacle.js';

const TAU = Math.PI * 2;
const GAP = 3;
const MATTER = { ice: 'glass', prism: 'glass', stone: 'heavy', iron: 'heavy', steel: 'heavy', chest: 'heavy', phase: 'energy', energy: 'energy', magnet: 'energy', repel: 'energy', switch: 'energy' };
// Named multiplier steps and how grand each one is.
const TIERS = { 2: ['Double', 0], 3: ['Triple', 0], 4: ['Amazing combo', 1], 6: ['Unstoppable', 2], 8: ['Legendary', 3] };

const ECHO = { a: '#d8f8ff', b: '#5cc8ee' };
export function drawBall(g, sprites, x, y, r, hot, trail) {
  const a = trail.b === 'prism' ? '#ffd0e4' : trail.a;
  const b = trail.b === 'prism' ? '#9668cc' : trail.b;
  g.globalCompositeOperation = 'lighter';
  const R = r * (hot ? 5.4 : 3.2);
  g.drawImage(sprites.glow(hot ? '#ff7a2a' : b), x - R, y - R, R * 2, R * 2);
  g.globalCompositeOperation = 'source-over';
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = hot ? '#fff0b8' : a;
  g.fill();
  g.beginPath();
  g.arc(x - r * 0.25, y - r * 0.28, r * 0.5, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
}

export function drawPaddle(g, x, y, w, h, skin, { cracks = 0, flip = false, tilt = 0 } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  if (flip) g.scale(1, -1);
  roundRect(g, -w / 2, -h / 2, w, h, h / 2);
  g.fillStyle = mix(skin.b, '#05070d', 0.45);
  g.fill();
  const grad = g.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, skin.a);
  grad.addColorStop(1, skin.b);
  roundRect(g, -w / 2, -h / 2, w, h - 3, h / 2);
  g.fillStyle = grad;
  g.fill();
  roundRect(g, -w / 2 + h * 0.5, -h / 2 + 2.5, w - h, 3.5, 2);
  g.fillStyle = 'rgba(255,255,255,.65)';
  g.fill();
  g.fillStyle = mix(skin.b, '#05070d', 0.25);
  for (const s of [-1, 1]) g.fillRect(s * (w / 2 - h * 0.95) - 2, -h / 2, 4, h - 3);
  if (cracks) {
    g.strokeStyle = '#11151f';
    g.lineWidth = 2;
    for (let i = 0; i < cracks; i++) {
      const c = i ? w * 0.22 : -w * 0.16;
      g.beginPath();
      g.moveTo(c, -h / 2);
      g.lineTo(c + 6, -2);
      g.lineTo(c - 3, 2);
      g.lineTo(c + 5, h / 2);
      g.moveTo(c + 6, -2);
      g.lineTo(c + 15, 3);
      g.stroke();
    }
  }
  g.restore();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.sprites = new Sprites();
    this.fx = new Particles();
    this.scale = 1;
    this.shakeOn = true;
    this.calm = false;
    this.reset(0, 'town');
  }

  reset(world, universe = 'town') {
    this.world = world;
    this.uni = UNIVERSES[universe];
    this.slow = 0; // seconds of slow motion left, for the rarest moments
    this.streak = 0; // perfect strikes in a row
    this.bossT = 0;
    this.boom = null;
    this.party = 0;
    this.icons = [];
    this.fx.clear();
    this.trails = new Map();
    this.shake = 0;
    this.lights = [];
    this.flash = 0;
    this.banner = null;
    this.maniaGlow = 0;
    this.stop = 0; // seconds of hit-stop left; the app holds the simulation meanwhile
    this.swingT = 9;
    this.lean = this.lift = this.posed = 0; // how the paddle is held
    this.t = 0;
  }

  setCosmetics(look) {
    this.skin = ITEM[look.paddle];
    this.trail = ITEM[look.trail];
    this.shards = ITEM[look.effect].style;
  }

  setOptions({ shake, calm }) {
    this.shakeOn = shake;
    this.calm = calm;
    this.fx.budget = calm ? 0.35 : 1;
  }

  resize(cssW, cssH, dpr) {
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.scale = this.canvas.width / W;
    this.sprites.setScale(this.scale);
  }

  kick(n) {
    if (this.shakeOn) this.shake = Math.min(18, Math.max(this.shake, n));
  }

  // Big words. A grander one is never cut short by a lesser one.
  say(text, color = '#fff1d9', size = 72, tier = 0, about = '') {
    const b = this.banner;
    if (b && b.tier > tier && b.t < HOLD[b.tier] - 0.35) return;
    this.banner = { text, color, size, tier, about, t: 0 };
    if (tier === 3 && !this.calm) this.slow = 0.55;
  }

  // Everything this universe breaks into, thrown from one place.
  burstAll(x, y, n = 3) {
    for (let i = 0; i < n; i++) this.fx.burst(this.uni.burst, { x: x + (Math.random() - 0.5) * 80, y: y + (Math.random() - 0.5) * 50, w: 60, h: 40 }, [GLAZES[i % 6], this.uni.accent, '#fff1d9'], 1.6);
  }

  light(x, y, r, life = 0.5) {
    this.lights.push({ x, y, r, life, t: 0 });
  }

  // ---- Events -> effects ----
  handle(e, sim) {
    const { fx } = this;
    switch (e.t) {
      case 'break': {
        const b = e.brick;
        if (MATTER[b.type]) fx.matter(MATTER[b.type], b, shardTint(b), e.src === 'blast' ? 1.5 : 1);
        else fx.burst(this.shards === 'shards' ? this.uni.burst : this.shards, b, shardTint(b), e.src === 'blast' ? 1.5 : 1);
        if (b.gilt) fx.sparks(b.x, b.y, '#ffe08a', 8, 320);
        if (sim.mania > 0) fx.sparks(b.x, b.y, '#ffd36b', 5, 380);
        this.light(b.x, b.y, 90, 0.4);
        this.kick(1.6);
        break;
      }
      case 'hit': fx.sparks(e.x, e.y, '#fff1d9', 5, 200); break;
      case 'clink': fx.sparks(e.x, e.y, '#dfe9ee', 4, 180); break;
      case 'wall': fx.sparks(e.x, e.y, this.trail.a, 3, 130); break;
      case 'paddle':
        fx.sparks(e.x, e.y - 8, this.trail.a, 6, 200);
        if (Math.abs(e.spin) > 0.35) fx.ring(e.x, e.y - 8, 34, this.trail.a, 0.3, 4);
        break;
      case 'score': fx.points(e.x, e.y, e.pts); break;
      case 'combo': {
        const color = ['#fff1d9', '#fff1d9', '#ffe08a', '#ffc23d', '#ff9a3a', '#ff9a3a', '#b17dec', '#b17dec', '#ffd36b'][e.mult];
        const [word, tier] = TIERS[e.mult] ?? ['', 0];
        this.say(`${word} ×${e.mult}`.trim(), color, 50 + e.mult * 6, tier);
        if (TIERS[e.mult]) fx.ring(e.x, e.y, 60 + e.mult * 26, color, 0.5, 4 + e.mult);
        if (e.mult >= 6) fx.sparks(e.x, e.y, color, 10 + e.mult * 2, 480);
        break;
      }
      case 'swing': this.swingT = 0; break;
      case 'struck': {
        const color = e.perfect ? '#ffe08a' : '#fff1d9';
        this.streak = e.perfect ? this.streak + 1 : 0;
        if (this.streak === 3) this.say('Perfect hits ×3', '#ffe08a', 58, 2);
        fx.text(e.x, e.y - 30, e.perfect ? 'Perfect hit' : 'Strike', color, e.perfect ? 32 : 24, 0.75);
        fx.ring(e.x, e.y, e.perfect ? 92 : 58, color, 0.35, e.perfect ? 9 : 6);
        fx.sparks(e.x, e.y, color, e.perfect ? 18 : 9, 420);
        this.kick(e.perfect ? 5 : 3);
        break;
      }
      case 'echo': fx.ring(e.x, e.y, 60, '#8fe8ff', 0.4, 6); break;
      case 'echoEnd': fx.sparks(e.x, e.y, '#8fe8ff', 8, 160); break;
      case 'run':
        this.kick(2 + e.n * 0.5);
        if (e.n >= 5 && !this.calm) this.stop = 0.045;
        fx.ring(e.x, e.y, 40 + e.n * 12, GLAZES[e.color], 0.45, 7);
        break;
      case 'edge': fx.text(e.x, e.y - 34, 'Edge save', '#8fe8ff', 22, 0.8); break;
      case 'collapse':
        for (let i = fx.count(Math.min(12, e.n * 2)); i--;) fx.add({ kind: 'smoke', x: e.x + (Math.random() - 0.5) * 60 * Math.sqrt(e.n), y: e.y + (Math.random() - 0.5) * 40, vy: 30, s: 20, life: 0.6, color: '#e8c9a8' });
        if (e.n >= 3) fx.text(e.x, e.y, `Undercut ×${e.n}`, '#ffd36b', 24 + Math.min(14, e.n), 1);
        this.kick(2 + Math.min(8, e.n));
        break;
      case 'catch': fx.sparks(e.x, e.y, '#ffd36b', 8, 300); fx.ring(e.x, e.y, 34, '#ffd36b', 0.3, 5); break;
      case 'prism': fx.ring(e.x, e.y, 70, '#d9c4f7', 0.35, 6); this.light(e.x, e.y, 200); break;
      case 'gild': for (const [x, y] of e.to) fx.sparks(x, y, '#ffe08a', 4, 150); fx.ring(e.x, e.y, 125, '#ffd36b', 0.5, 7); break;
      case 'switch': this.say('Steel released', '#8ff0e0', 56); fx.ring(e.x, e.y, 420, '#8ff0e0', 0.7, 10); this.kick(6); break;
      case 'flight': fx.text(e.x, e.y - 74, `${e.n} in one trip  +${e.pts}`, e.n >= 15 ? '#ffd36b' : '#fff1d9', Math.min(34, 20 + e.n * 0.5), 1.3); break;
      case 'chain':
        if (e.n >= 20) this.say('Chain reaction', '#ffb36b', 78, 3, `${e.n} bricks`);
        else if (e.n >= 12) this.say('Chain reaction', '#ffb36b', 66, 2, `${e.n} bricks`);
        fx.text(e.x, Math.max(70, e.y - 40), `Chain ×${e.n}  +${e.pts}`, '#ffb36b', Math.min(38, 22 + e.n * 0.6), 1.2); break;
      case 'explode':
        fx.ring(e.x, e.y, e.r * 1.25, '#ffd36b', 0.42, 12);
        fx.sparks(e.x, e.y, '#ff9a3a', 16, 480);
        for (let i = fx.count(5); i--;) fx.add({ kind: 'smoke', x: e.x + (Math.random() - 0.5) * 50, y: e.y + (Math.random() - 0.5) * 40, vy: -40, s: 26, life: 0.6, color: '#c98b6a' });
        this.light(e.x, e.y, e.r * 3.2, 0.7);
        this.kick(7);
        break;
      case 'pure': fx.ring(e.x, e.y - 6, 26, '#ffffff', 0.25, 4); break;
      case 'crit':
        fx.text(e.x, e.y - 16, 'Critical', '#ffffff', 22, 0.7);
        fx.sparks(e.x, e.y, '#ffffff', 10, 420);
        this.kick(3);
        break;
      case 'arc': for (const [x, y] of e.to) { fx.bolt(e.x, e.y, x, y, '#3df0d8', 0.32); fx.bolt(e.x, e.y, x, y, '#ffe14a', 0.2); } this.light(e.x, e.y, 220, 0.4); break;
      case 'relic': fx.sparks(e.x, e.y, '#ffd36b', 20, 360); fx.text(e.x, e.y - 34, 'Relic', '#ffd36b', 28, 1.2); break;
      case 'milestone': this.say(`Row ${e.depth}`, '#fff1d9', 64); break;
      case 'snap': fx.sparks(e.x, e.y, '#d8fbff', 9, 200); fx.ring(e.x, e.y, 34, '#d8fbff', 0.4, 5); break;
      case 'fuse': fx.sparks(e.x, e.y, '#ffc23d', 12, 420); break;
      case 'power': {
        const p = POWERUPS[e.kind];
        fx.ring(e.x, e.y, 60, p.bad ? '#f19858' : '#fff1d9', 0.4, 6);
        this.icons.push({ kind: e.kind, x: e.x, y: e.y - 20, bad: p.bad, t: 0 });
        fx.text(e.x, e.y - 34, p.name, p.bad ? '#f4aa75' : '#fff1d9', 26, 1.1);
        break;
      }
      case 'shard': fx.sparks(e.x, e.y, '#ffd36b', 4, 160); break;
      case 'life': fx.text(e.x, e.y, 'Extra life', '#ffd36b', 34, 1.4); break;
      case 'mania':
        this.say('MANIA', '#ffd36b', 128);
        this.flash = this.calm ? 0 : 0.5;
        fx.ring(e.x, e.y, 520, '#ffb347', 0.7, 22);
        this.kick(12);
        break;
      case 'shield': fx.ring(e.x, e.y, 120, '#7fe6d6', 0.5, 9); this.light(e.x, e.y, 200); break;
      case 'bumper': fx.ring(e.x, e.y, 54, '#fff1d9', 0.3, 7); this.kick(2.5); break;
      case 'portal':
        fx.ring(e.x, e.y, 56, '#b9a8ff', 0.4, 8);
        fx.ring(e.x2, e.y2, 56, '#b9a8ff', 0.4, 8);
        break;
      case 'hoopGet': fx.sparks(e.x, e.y, '#ffd36b', 26, 420); fx.text(e.x, e.y - 40, 'Gold hoop', '#ffd36b', 28, 1.2); break;
      case 'secret': fx.sparks(e.x, e.y, '#ffd36b', 22, 380); this.say('Secret discovered', '#ffd36b', 54, 1); break;
      case 'regrow': fx.ring(e.x, e.y, 40, '#ff6a3a', 0.5, 5); fx.sparks((e.x + e.fx) / 2, (e.y + e.fy) / 2, '#ff8a4a', 6, 140); break;
      case 'strike':
        this.bolt = { x: e.x, y: e.y, t: 0 };
        fx.sparks(e.x, e.y, '#ffffff', 14, 420);
        this.light(e.x, e.y, 320);
        this.kick(5);
        break;
      case 'bossHit': fx.sparks(e.x, e.y, '#ffd36b', 12, 360); this.kick(4); break;
      case 'bossPhase': this.quip(sim, 1); this.kick(12); fx.ring(e.x, e.y, 300, '#fff1d9', 0.6, 14); break;
      case 'bossDown':
        this.kick(18);
        this.boom = { x: e.x, y: e.y, t: 0, next: 0 };
        this.quip(sim, 2);
        this.light(e.x, e.y, 700, 1.6);
        break;
      case 'shotDown': fx.shatter(e.x, e.y, 20, 20, e.kind === 'rock' ? ['#a88b78', '#6d4a3c'] : ['#d8fbff', '#ff9fb0'], 0.8); break;
      case 'crack': fx.shatter(e.x, e.y, 40, 14, [this.skin.a, this.skin.b], 0.9); this.kick(9); break;
      case 'shatter': fx.shatter(e.x, e.y, e.w, 18, [this.skin.a, this.skin.b], 1.6); fx.shatter(e.x, e.y, e.w, 18, [this.skin.a, this.skin.b], 1.2); break;
      case 'beam': this.kick(8); this.light(e.x, H / 2, 420, 0.5); break;
      case 'lose': this.kick(11); this.streak = 0; break;
      case 'surprise': this.say(SURPRISES[e.id].name, this.uni.accent, 54, 1, SURPRISES[e.id].about); fx.ring(e.x, e.y, 130, this.uni.accent, 0.6, 8); break;
      case 'treat':
        this.burstAll(e.x, e.y, 2);
        fx.sparks(e.x, e.y, '#ffd23f', 26, 460);
        this.say(e.kind === 'clock' ? '+5 seconds' : 'Golden!', '#ffd23f', 62, e.kind === 'clock' ? 1 : 2);
        break;
      case 'borrow': this.burstAll(e.x, e.y, 2); this.say(PERKS[e.id].name, '#ff9adb', 60, 2, PERKS[e.id].about); break;
      case 'met':
        if (e.k === 'cat') { for (let i = 0; i < 5; i++) fx.add({ kind: 'star', x: e.x, y: e.y - 20, vx: (i - 2) * 46, vy: -150, drag: 2, va: 2, s: 9, life: 1, color: '#ff9fb0' }); fx.text(e.x, e.y - 50, 'Prrt?', '#ffd0a0', 26, 1.4); }
        else { fx.burst('petals', { x: e.x, y: e.y, w: 60, h: 60 }, ['#c9673a', '#fff1d9'], 1); fx.ring(e.x, e.y, 80, '#fff1d9', 0.4, 8); }
        break;
      case 'lit': fx.ring(e.x, e.y, 60, '#fff0be', 0.35, 6); break;
      case 'corners': this.say('Four corners', '#ffd23f', 70, 3, 'The whole wall turns to gold'); fx.ring(e.x, e.y, 460, '#ffd23f', 0.9, 14); break;
      case 'cannon': this.say('Cannonball', '#ffb36b', 76, 3); fx.ring(e.x, e.y, 420, '#ffb36b', 0.7, 20); this.kick(16); break;
      case 'won': {
        this.party = 1.1;
        const pure = !sim.stats.livesLost && !sim.cfg.timeIsWin;
        if (sim.boss) this.say(pure ? 'Untouched' : 'Boss down', this.uni.accent, 80, 3);
        else if (pure) this.say('Perfect run', '#ffd36b', 78, 3, 'Not a ball lost');
        else this.say(sim.cfg.timeIsWin ? 'Time!' : 'Wall down', this.uni.accent, 74, 2);
        break;
      }
      case 'breach': this.kick(16); this.say('Breached', '#f4aa75', 72); break;
      case 'board': this.bossT = 0; this.say(sim.boss ? sim.boss.def.name : sim.board.twist?.name ?? `Wall ${e.n}`, '#fff1d9', 60); break;
      case 'door': fx.ring(e.x, e.y, 90, '#ffd36b', 0.8, 8); fx.text(e.x, e.y - 40, 'A way in', '#ffd36b', 28, 1.8); this.light(e.x, e.y, 260, 1); break;
      case 'room': fx.clear(); this.trails.clear(); this.flash = 0.5; this.say(e.name, '#ffd36b', 58); break;
      case 'roomEnd': fx.clear(); this.trails.clear(); this.say(e.cleared ? 'Room cleared' : 'Back outside', e.cleared ? '#ffd36b' : '#fff1d9', 58, e.cleared ? 2 : 0); break;
      case 'solved': fx.ring(e.x, e.y, 420, '#8ff0e0', 0.9, 12); fx.sparks(e.x, e.y, '#8ff0e0', 40, 520); this.say('That’s it!', '#8ff0e0', 64, 2); break;
      case 'mirror': fx.bolt(e.x, e.y, e.x2, e.y2, '#d8fbff', 0.22); break;
      case 'guardDown': this.say('Open!', '#8ff0e0', 56); fx.ring(e.x, e.y, 220, '#8ff0e0', 0.6, 10); break;
      case 'guardUp': fx.ring(e.x, e.y, 130, '#f4aa75', 0.5, 8); break;
      case 'surge': fx.ring(e.x, e.y, 520, '#ffe14a', 0.7, 6); this.kick(4); break;
      case 'shift': fx.ring(e.x, e.y, 300, '#b9a8ff', 0.6, 10); this.kick(8); break;
      default:
    }
  }

  quip(sim, i) {
    const line = QUIPS[sim.boss?.id]?.[i];
    if (line) this.speech = { line, t: 0 };
  }

  update(dt) {
    this.t += dt;
    const was = this.bossT;
    this.bossT += dt;
    if (was < 0.5 && this.bossT >= 0.5) this.landed = false;
    if (this.speech && (this.speech.t += dt) > 2.8) this.speech = null;
    updateBoom(this, dt);
    if (this.party > 0) { // the universe celebrates in its own material
      const n = Math.floor(this.party / 0.12);
      this.party -= dt;
      if (Math.floor(this.party / 0.12) !== n) this.burstAll(80 + Math.random() * (W - 160), 160 + Math.random() * 480, this.calm ? 1 : 2);
    }
    for (const i of this.icons) i.t += dt;
    if (this.icons[0]?.t > 0.7) this.icons.shift();
    this.swingT += dt;
    this.fx.update(dt);
    this.shake *= Math.exp(-9 * dt);
    if (this.shake < 0.2) this.shake = 0;
    this.flash = Math.max(0, this.flash - dt * 1.4);
    if (this.banner && (this.banner.t += dt) > HOLD[this.banner.tier]) this.banner = null;
    if (this.bolt && (this.bolt.t += dt) > 0.3) this.bolt = null;
    this.lights = this.lights.filter(l => (l.t += dt) < l.life);
  }

  // `lead` is simulated time not yet stepped; balls are drawn that far ahead.
  draw(sim, lead) {
    const { g, fx } = this;
    const s = this.scale;
    this.maniaGlow += ((sim.mania > 0 ? 1 : 0) - this.maniaGlow) * 0.1;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const ox = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const oy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    g.setTransform(s, 0, 0, s, ox * s, oy * s);

    if (this.maniaGlow > 0.01) {
      const grad = g.createLinearGradient(0, H, 0, 0);
      grad.addColorStop(0, rgba('#ff6a1f', 0.42 * this.maniaGlow));
      grad.addColorStop(1, rgba('#6b33ac', 0.16 * this.maniaGlow));
      g.fillStyle = grad;
      g.fillRect(-20, -20, W + 40, H + 40);
    }
    this.drawZones(sim);
    this.drawBricks(sim);
    this.drawEnts(sim);
    if (sim.boss) {
      drawHurtBoss(this, sim);
      if (this.landed === false && this.bossT < 1.2) { // it lands
        this.landed = true;
        this.kick(12);
        fx.ring(sim.boss.x, sim.boss.y + 50, 260, '#fff1d9', 0.5, 12);
        this.quip(sim, 0);
      }
    }
    if (sim.descend || sim.cfg.endless) this.drawLine();
    this.drawTrails(sim, lead);
    if (sim.mods.dark || sim.boss?.def.dark) this.drawDark(sim, sim.boss ? 0.62 : 0.93);
    if (this.banner) drawBanner(this); // under the ball and drops, which must stay visible
    drawGuests(this, sim);
    if (sim.compass > 0) drawCompass(this, sim);
    this.drawPickups(sim);
    this.drawHazards(sim);
    this.drawDecks(sim);
    this.drawGlass(sim);
    for (const b of sim.balls) {
      const k = b.stuck ? 0 : lead;
      const x = b.x + b.vx * k;
      const y = b.y + b.vy * k;
      if (b.echo) g.globalAlpha = 0.6;
      drawBall(g, this.sprites, x, y, b.r, !b.echo && (sim.mania > 0 || !!sim.fx.blast), b.echo ? ECHO : this.trail);
      g.globalAlpha = 1;
      if (b.charge && !b.echo) {
        const R = b.r + 6 + Math.sin(this.t * 22) * 1.5;
        g.strokeStyle = b.charge > 1 ? '#ffe08a' : '#fff1d9';
        g.lineWidth = b.charge > 1 ? 4 : 2.5;
        for (let i = 0; i < 3; i++) {
          const a = this.t * 14 + (i / 3) * TAU;
          g.beginPath();
          g.arc(x, y, R, a, a + 1.3);
          g.stroke();
        }
      }
      if (b.chill > 0) {
        g.beginPath();
        g.arc(x, y, b.r + 4, 0, TAU);
        g.strokeStyle = rgba('#bff6ff', Math.min(1, b.chill));
        g.lineWidth = 2.5;
        g.stroke();
      }
      if (sim.mods.wrap && (x < 20 || x > W - 20)) drawBall(g, this.sprites, x < 20 ? x + W : x - W, y, b.r, sim.mania > 0, this.trail);
    }
    this.drawAim(sim);
    this.fx.draw(g, false);
    this.fx.draw(g, true);
    for (const i of this.icons) { // what you caught, held up for a moment
      const f = i.t / 0.7;
      g.save();
      g.globalAlpha = 1 - f ** 3;
      g.translate(i.x, i.y - 60 - f * 46);
      const k = 1 + Math.sin(Math.min(1, f * 2.4) * Math.PI) * 0.5;
      g.scale(k, k);
      g.beginPath();
      g.arc(0, 0, 21, 0, TAU);
      g.fillStyle = i.bad ? '#875028' : POWERUPS[i.kind].color;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#fff1d9';
      g.stroke();
      drawIcon(g, i.kind, 12, '#ffffff');
      g.restore();
    }
    if (this.speech && sim.boss) this.drawSpeech(sim.boss);
    if (this.bolt) this.drawBolt();
    if (sim.frozen > 0) { // time has stopped, and looks it
      g.strokeStyle = `rgba(170,235,255,${Math.min(0.7, sim.frozen)})`;
      g.lineWidth = 14;
      g.strokeRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      g.fillStyle = `rgba(255,236,190,${this.flash * 0.6})`;
      g.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  drawBricks(sim) {
    const { g, sprites } = this;
    for (const b of sim.bricks) {
      if (!b.alive || b.type === 'hidden') continue;
      const w = b.w - GAP;
      const h = b.h - GAP;
      const born = Math.min(1, b.bornT * 5);
      const img = sprites.brick(b.type, b.color, Math.ceil(b.hp), b.max, w, h, this.uni.brick);
      const k = (0.6 + 0.4 * born) * (b.hitT < 0.1 ? 1 - (0.1 - b.hitT) * 1.1 : 1);
      g.globalAlpha = b.ghost ? 0.16 : born;
      if (b.type === 'phase' && !b.ghost) g.globalAlpha = 0.72 + 0.28 * Math.sin(b.t * 5);
      if (b.type === 'heart') {
        const p = 26 + 9 * Math.sin(this.t * 5) + Math.min(16, b.t * 3);
        g.globalCompositeOperation = 'lighter';
        g.drawImage(sprites.glow('#ef853a'), b.x - p * 1.6, b.y - p, p * 3.2, p * 2);
        g.globalCompositeOperation = 'source-over';
      }
      const f = b.falling;
      if (f) { // shakes loose, then tumbles
        g.save();
        g.translate(b.x + (f.wait > 0 ? Math.sin(this.t * 70 + b.id) * 2.5 : 0), b.y);
        g.rotate(f.a);
        g.drawImage(img, -w / 2, -h / 2, w, h);
        g.restore();
        g.globalAlpha = 1;
        continue;
      }
      g.drawImage(img, b.x - (w * k) / 2, b.y - (h * k) / 2, w * k, h * k);
      if (b.keystone && sim.clock % 2.6 < 0.5) { // a glint, for those who look
        const f = Math.sin(((sim.clock % 2.6) / 0.5) * Math.PI);
        g.fillStyle = `rgba(255,255,255,${0.9 * f})`;
        g.beginPath();
        for (let i = 0; i < 8; i++) g.lineTo(b.x + 14 + Math.cos((i * Math.PI) / 4) * (i % 2 ? 2 : 11 * f), b.y - 5 + Math.sin((i * Math.PI) / 4) * (i % 2 ? 2 : 11 * f));
        g.fill();
      }
      if (b.gilt) {
        roundRect(g, b.x - w / 2 + 1, b.y - h / 2 + 1, w - 2, h - 5, 5);
        g.fillStyle = `rgba(255,205,70,${0.38 + 0.12 * Math.sin(this.t * 5 + b.x * 0.05)})`;
        g.fill();
        g.strokeStyle = '#fff0a8';
        g.lineWidth = 2.5;
        g.stroke();
      }
      if (b.treat) drawTreat(this, b, w, h);
      if (b.hitT < 0.09) {
        g.globalAlpha = 0.6 * (1 - b.hitT / 0.09);
        roundRect(g, b.x - (w * k) / 2, b.y - (h * k) / 2, w * k, h * k, 6);
        g.fillStyle = '#fff';
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  drawSpeech(b) {
    const { g, speech: s } = this;
    const a = Math.min(1, s.t * 6, (2.8 - s.t) * 4);
    g.save();
    g.globalAlpha = a;
    g.font = '700 23px "Instrument Sans", sans-serif';
    const w = g.measureText(s.line).width + 36;
    const x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, b.x));
    const y = b.y + (b.r || b.h / 2) + 62;
    roundRect(g, x - w / 2, y - 24, w, 44, 12);
    g.fillStyle = '#fff1d9';
    g.fill();
    g.beginPath();
    g.moveTo(b.x - 11, y - 23);
    g.lineTo(b.x + 11, y - 23);
    g.lineTo(b.x, y - 40);
    g.fill();
    g.fillStyle = '#10151f';
    g.textAlign = 'center';
    g.fillText(s.line, x, y + 6);
    g.restore();
  }

  drawGlass(sim) {
    const { g } = this;
    for (const s of sim.glass) {
      const a = Math.atan2(s.vy, s.vx);
      g.save();
      g.translate(s.x, s.y);
      g.rotate(a);
      g.beginPath();
      g.moveTo(13, 0);
      g.lineTo(-6, 5);
      g.lineTo(-20, 0);
      g.lineTo(-6, -5);
      g.fillStyle = '#f4ecff';
      g.fill();
      g.strokeStyle = '#a98be0';
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
    }
  }

  drawZones(sim) {
    const { g } = this;
    const streaks = (y0, y1, ax) => {
      g.strokeStyle = 'rgba(230,255,251,.3)';
      g.lineWidth = 2.5;
      g.lineCap = 'round';
      const dir = Math.sign(ax);
      for (let i = 0; i < 16; i++) {
        const y = y0 + ((i * 61) % 100) / 100 * (y1 - y0);
        const x = ((i * 137 + this.t * (190 + (i % 5) * 50)) % (W + 160)) - 80;
        const px = dir > 0 ? x : W - x;
        g.beginPath();
        g.moveTo(px, y);
        g.quadraticCurveTo(px + dir * 30, y - 6, px + dir * (44 + (i % 4) * 14), y);
        g.stroke();
      }
    };
    for (const e of sim.ents) {
      if (e.k === 'wind') streaks(e.y0, e.y1, e.ax);
      else if (e.k === 'spot') drawSpot(this, e);
      else if (e.moon) this.drawMoon(e);
      else if (e.k === 'well') {
        const c = THEMES[this.world].light;
        for (let i = 0; i < 4; i++) {
          const f = 1 - ((this.t * 0.35 + i / 4) % 1);
          g.beginPath();
          g.ellipse(e.x, e.y, e.R * f, e.R * f, 0, 0, TAU);
          g.strokeStyle = rgba(c, 0.3 * Math.sin(f * Math.PI));
          g.lineWidth = 3;
          g.stroke();
        }
        g.drawImage(this.sprites.glow(c), e.x - 60, e.y - 60, 120, 120);
        g.beginPath();
        g.arc(e.x, e.y, 17, 0, TAU);
        g.fillStyle = '#07090d';
        g.fill();
      }
    }
    if (sim.mods.tide && sim.started) streaks(80, 860, sim.tide);
    if (sim.boss?.gust) streaks(330, 860, sim.boss.gust);
  }

  drawMoon(e) {
    const { g } = this;
    const k = Math.min(1, e.t * 2, (e.ends - e.t) * 2);
    g.save();
    g.globalAlpha = 0.5 * k;
    g.drawImage(this.sprites.glow('#fff0c0'), e.x - 150, e.y - 150, 300, 300);
    g.globalAlpha = 0.85 * k;
    g.beginPath();
    g.arc(e.x, e.y, 46 * k, 0, TAU);
    g.fillStyle = '#fff6d8';
    g.fill();
    g.fillStyle = 'rgba(210,190,140,.55)';
    for (const [x, y, r] of [[-14, -10, 9], [16, 8, 12], [-6, 20, 6]]) { g.beginPath(); g.arc(e.x + x * k, e.y + y * k, r * k, 0, TAU); g.fill(); }
    g.restore();
  }

  drawEnts(sim) {
    const { g } = this;
    for (const e of sim.ents) {
      if (e.k === 'rotor') {
        g.save();
        g.translate(e.x, e.y);
        g.rotate(e.a);
        roundRect(g, -e.len / 2, -7, e.len, 14, 7);
        g.fillStyle = '#56666f';
        g.fill();
        roundRect(g, -e.len / 2, -7, e.len, 10, 6);
        g.fillStyle = e.hitT < 0.1 ? '#ffffff' : '#b9c7ce';
        g.fill();
        for (const s of [-1, 1]) {
          g.beginPath();
          g.arc(s * (e.len / 2 - 9), -1, 4, 0, TAU);
          g.fillStyle = '#c9673a';
          g.fill();
        }
        g.restore();
        g.beginPath();
        g.arc(e.x, e.y, 13, 0, TAU);
        g.fillStyle = '#39464e';
        g.fill();
        g.beginPath();
        g.arc(e.x, e.y, 6, 0, TAU);
        g.fillStyle = '#e6b04a';
        g.fill();
      } else if (e.k === 'bumper') {
        const r = e.r * (e.hitT < 0.15 ? 1.18 : 1);
        g.beginPath();
        g.arc(e.x, e.y + 4, r, 0, TAU);
        g.fillStyle = '#262f42';
        g.fill();
        g.beginPath();
        g.arc(e.x, e.y, r, 0, TAU);
        g.fillStyle = '#c9673a';
        g.fill();
        g.beginPath();
        g.arc(e.x, e.y, r * 0.68, 0, TAU);
        g.fillStyle = '#fff1d9';
        g.fill();
        g.beginPath();
        g.arc(e.x, e.y, r * 0.38, 0, TAU);
        g.fillStyle = e.hitT < 0.15 ? '#ffd36b' : '#c9673a';
        g.fill();
      } else if (e.k === 'door') {
        const s = Math.min(1, e.t * 2.5);
        g.drawImage(this.sprites.glow('#ffb347'), e.x - 70 * s, e.y - 70 * s, 140 * s, 140 * s);
        g.save();
        g.translate(e.x, e.y + 14);
        g.scale(s, s);
        for (const [d, c] of [[7, '#7c3a1c'], [0, '#ffd98a']]) { // an oven mouth with a brick arch
          g.beginPath();
          g.moveTo(-20 - d, 14);
          g.lineTo(-20 - d, -14);
          g.arc(0, -14, 20 + d, Math.PI, 0);
          g.lineTo(20 + d, 14);
          g.fillStyle = c;
          g.fill();
        }
        g.fillStyle = `rgba(255,120,40,${0.35 + 0.2 * Math.sin(this.t * 6)})`;
        g.beginPath();
        g.arc(0, 4, 13, 0, TAU);
        g.fill();
        g.restore();
      } else if (e.k === 'portal') {
        for (const [x, y, dir] of [[e.x, e.y, 1], [e.x2, e.y2, -1]]) {
          g.drawImage(this.sprites.glow('#8d7be0'), x - 52, y - 52, 104, 104);
          g.beginPath();
          g.arc(x, y, e.r - 3, 0, TAU);
          g.fillStyle = '#1a1140';
          g.fill();
          g.lineWidth = 5;
          g.strokeStyle = '#b9a8ff';
          for (let i = 0; i < 3; i++) {
            const a = this.t * 3 * dir + (i / 3) * TAU;
            g.beginPath();
            g.arc(x, y, e.r - 3, a, a + 1.4);
            g.stroke();
          }
        }
      }
    }
    const h = sim.hoop;
    if (h) {
      const fade = Math.min(1, h.t);
      g.globalAlpha = fade * (h.t < 2.5 ? 0.55 + 0.45 * Math.sin(h.t * 14) : 1);
      g.drawImage(this.sprites.glow('#e6b04a'), h.x - 64, h.y - 64, 128, 128);
      g.lineWidth = 8;
      g.strokeStyle = '#d38a0e';
      g.beginPath();
      g.ellipse(h.x, h.y, h.r * (0.72 + 0.28 * Math.abs(Math.cos(this.t * 1.6))), h.r, 0, 0, TAU);
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = '#fff0a8';
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  drawLine() {
    const { g } = this;
    g.strokeStyle = `rgba(255,120,80,${0.4 + 0.2 * Math.sin(this.t * 3)})`;
    g.lineWidth = 3;
    g.setLineDash([14, 12]);
    g.beginPath();
    g.moveTo(0, BREACH_Y);
    g.lineTo(W, BREACH_Y);
    g.stroke();
    g.setLineDash([]);
  }

  drawTrails(sim, lead) {
    const { g } = this;
    const seen = new Set();
    const n = sim.balls.length > 8 ? 7 : 15;
    const hot = sim.mania > 0;
    for (const b of sim.balls) {
      seen.add(b.id);
      let t = this.trails.get(b.id);
      const tone = b.echo ? ECHO : this.trail;
      if (!t) this.trails.set(b.id, (t = []));
      const x = b.x + (b.stuck ? 0 : b.vx * lead);
      const y = b.y + (b.stuck ? 0 : b.vy * lead);
      const last = t[t.length - 1];
      if (b.stuck || (last && Math.hypot(last.x - x, last.y - y) > 120)) t.length = 0;
      t.push({ x, y });
      while (t.length > n) t.shift();
      for (let i = 1; i < t.length; i++) {
        const f = i / t.length;
        const color = tone.b === 'prism' ? GLAZES[(i + Math.floor(this.t * 12)) % 6] : mix(tone.b, tone.a, f);
        g.strokeStyle = rgba(hot && !b.echo ? mix('#df752a', '#ffe08a', f) : b.charge > 1 ? '#ffe08a' : color, f * (b.echo ? 0.4 : 0.65));
        g.lineWidth = b.r * 1.7 * f;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(t[i - 1].x, t[i - 1].y);
        g.lineTo(t[i].x, t[i].y);
        g.stroke();
      }
    }
    for (const id of this.trails.keys()) if (!seen.has(id)) this.trails.delete(id);
  }

  // Darkness is a low-resolution mask with holes punched where light falls.
  drawDark(sim, depth) {
    const k = 0.25;
    this.mask ??= makeCanvas(W * k, H * k);
    const m = this.mask.getContext('2d');
    m.setTransform(k, 0, 0, k, 0, 0);
    m.globalCompositeOperation = 'copy';
    m.fillStyle = `rgba(5,8,22,${depth})`;
    m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'destination-out';
    const glow = this.sprites.glow('#ffffff');
    const hole = (x, y, r) => {
      m.drawImage(glow, x - r, y - r, r * 2, r * 2);
      m.drawImage(glow, x - r, y - r, r * 2, r * 2);
    };
    for (const b of sim.balls) hole(b.x, b.y, sim.mania > 0 ? 340 : 230);
    hole(sim.paddle.x, PADDLE_Y, 200);
    for (const l of this.lights) hole(l.x, l.y, l.r * (1 - l.t / l.life));
    for (const l of sim.lasers) hole(l.x, l.y, 80);
    for (const b of sim.bricks) if (b.alive && (b.type === 'powder' || b.type === 'heart' || (b.type === 'phase' && !b.ghost))) hole(b.x, b.y, 52);
    if (sim.boss) hole(sim.boss.x, sim.boss.y, sim.boss.open ? 330 : 180);
    this.g.drawImage(this.mask, -10, -10, W + 20, H + 20);
  }

  drawPickups(sim) {
    const { g, sprites } = this;
    for (const p of sim.pickups) {
      if (p.relic) {
        g.save();
        g.translate(p.x, p.y);
        g.drawImage(sprites.glow('#ffd36b'), -34, -34, 68, 68);
        g.rotate(Math.sin(p.t * 3) * 0.25);
        drawIcon(g, 'relic', 13, '#f2c14e');
        g.restore();
      } else if (p.shard) {
        const c = Math.cos(p.t * 6);
        g.drawImage(sprites.glow('#e6b04a'), p.x - 16, p.y - 16, 32, 32);
        g.beginPath();
        g.moveTo(p.x, p.y - 9);
        g.lineTo(p.x + 6 * c, p.y);
        g.lineTo(p.x, p.y + 9);
        g.lineTo(p.x - 6 * c, p.y);
        g.fillStyle = c > 0 ? '#ffe08a' : '#e09a1f';
        g.fill();
      } else {
        const def = POWERUPS[p.kind];
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.sin(p.t * 3) * 0.12);
        g.drawImage(sprites.capsule(p.kind, def), -26, -15, 52, 30);
        g.restore();
      }
    }
  }

  drawHazards(sim) {
    const { g, sprites } = this;
    for (const s of sim.shots) {
      g.save();
      g.translate(s.x, s.y);
      if (s.kind === 'rock') {
        g.rotate(s.a);
        g.beginPath();
        for (let i = 0; i < 7; i++) g.lineTo(Math.cos((i / 7) * TAU) * s.r * (i % 2 ? 1.15 : 0.9), Math.sin((i / 7) * TAU) * s.r * (i % 3 ? 1.1 : 0.85));
        g.closePath();
        g.fillStyle = '#c4683f';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#ffd0a8';
        g.stroke();
      } else if (s.kind === 'ice') {
        g.rotate(Math.atan2(s.vy, s.vx));
        g.beginPath();
        g.moveTo(18, 0);
        g.lineTo(-10, 7);
        g.lineTo(-14, 0);
        g.lineTo(-10, -7);
        g.closePath();
        g.fillStyle = '#eaffff';
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = '#3aa9c0';
        g.stroke();
      } else {
        g.drawImage(sprites.glow('#a86fea'), -26, -26, 52, 52);
        g.beginPath();
        g.arc(0, 0, 8, 0, TAU);
        g.fillStyle = '#ffe3ea';
        g.fill();
      }
      g.restore();
    }
    for (const m of sim.beams) {
      const x = m.x - m.w / 2;
      if (!m.fired) {
        const f = m.t / m.warn;
        g.fillStyle = `rgba(255,217,138,${0.1 + 0.16 * f})`;
        g.fillRect(x, 0, m.w, H);
        g.fillStyle = 'rgba(255,217,138,.8)';
        g.fillRect(m.x - (m.w / 2) * (1 - f) - 1.5, 0, 3, H);
        g.fillRect(m.x + (m.w / 2) * (1 - f) - 1.5, 0, 3, H);
      } else {
        const f = 1 - (m.t - m.warn) / m.hold;
        g.fillStyle = `rgba(255,217,138,${0.75 * f})`;
        g.fillRect(x, 0, m.w, H);
        g.fillStyle = `rgba(255,255,255,${f})`;
        g.fillRect(m.x - m.w * 0.25 * f, 0, m.w * 0.5 * f, H);
      }
    }
    g.fillStyle = '#ffb08a';
    for (const l of sim.lasers) {
      g.drawImage(sprites.glow('#ef853a'), l.x - 14, l.y - 20, 28, 44);
      g.fillRect(l.x - 2, l.y - 12, 4, 22);
    }
  }

  drawDecks(sim) {
    const { g } = this;
    const p = sim.paddle;
    if (sim.shield) {
      for (let i = 0; i < sim.shield; i++) {
        g.fillStyle = `rgba(127,230,214,${0.65 + 0.2 * Math.sin(this.t * 4 + i)})`;
        roundRect(g, 6, H - 20 + i * 9, W - 12, 5, 2.5);
        g.fill();
      }
    }
    if (p.hurtT > 0 && Math.floor(p.hurtT * 14) % 2 && sim.state === 'play') return;
    if (sim.state === 'lost' && sim.stats.livesLost && sim.lives <= 0) return;
    const dt = Math.min(0.05, Math.max(0, this.t - this.posed));
    this.posed = this.t;
    this.lean += (Math.max(-1, Math.min(1, p.vx / 2600)) - this.lean) * Math.min(1, dt * 16);
    this.lift += ((p.swingT > 0 ? 1 : 0) - this.lift) * (1 - Math.exp(-dt * (p.swingT > 0 ? 60 : 18)));
    // It strikes out at the ball and springs back, and gives a little under a hit.
    const push = this.lift * 15 - 6 * Math.exp(-p.hitT * 13) * Math.cos(p.hitT * 36);
    for (const deck of sim.decks) {
      const d = { y: deck.y + deck.dir * push, dir: deck.dir };
      // Moving fast leaves a streak of its own colour.
      if (Math.abs(this.lean) > 0.25 && !this.calm) {
        const far = this.lean * 90;
        const streak = g.createLinearGradient(p.x - Math.sign(far) * p.w * 0.3 - far, 0, p.x, 0);
        streak.addColorStop(0, rgba(this.skin.a, 0));
        streak.addColorStop(1, rgba(this.skin.a, 0.5 * Math.abs(this.lean)));
        g.fillStyle = streak;
        const from = Math.min(p.x, p.x - far) - p.w * 0.45;
        roundRect(g, from, d.y - PADDLE_H * 0.32, p.w * 0.9 + Math.abs(far), PADDLE_H * 0.64, PADDLE_H * 0.32);
        g.fill();
      }
      const ready = sim.heat >= 100 || sim.mania > 0;
      if (ready) {
        const w = p.w * 1.5;
        g.globalAlpha = 0.6 + 0.3 * Math.sin(this.t * 7);
        g.drawImage(this.sprites.glow('#ff7a2a'), p.x - w / 2, d.y - 42, w, 84);
        g.globalAlpha = 1;
      }
      const skin = p.chillT > 0 ? { a: '#eaffff', b: '#5fb9d0' } : this.skin;
      drawPaddle(g, p.x, d.y, p.w, PADDLE_H, skin, { cracks: p.cracks, flip: d.dir > 0, tilt: this.lean * 0.055 });
      if (sim.state === 'play') this.drawTiming(sim, d);
      if (sim.fx.laser) {
        g.fillStyle = '#c9673a';
        for (const s of [-1, 1]) {
          roundRect(g, p.x + s * (p.w / 2 - 10) - 5, d.y - 19, 10, 16, 3);
          g.fill();
        }
      }
      if (sim.fx.grip) {
        g.strokeStyle = 'rgba(127,230,214,.9)';
        g.lineWidth = 3;
        g.setLineDash([5, 6]);
        g.beginPath();
        g.moveTo(p.x - p.w / 2 + 12, d.y + d.dir * 13);
        g.lineTo(p.x + p.w / 2 - 12, d.y + d.dir * 13);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }

  // The rim lights while a press would become a Strike. New players also get the word.
  drawTiming(sim, d) {
    const { g } = this;
    const p = sim.paddle;
    let t = Infinity;
    for (const b of sim.balls) {
      if (b.stuck || b.echo || b.vy * d.dir >= 0) continue;
      const eta = (d.y - b.y) / b.vy;
      if (eta > 0 && Math.abs(b.x + b.vx * eta - p.x) < p.w / 2 + 16) t = Math.min(t, eta);
    }
    if (p.whiffT > 0) return;
    const near = t < 0.5 ? 1 - t / 0.5 : 0;
    const live = t < SWING;
    const y = d.y + d.dir * (PADDLE_H / 2 + 5);
    if (near) {
      const w = p.w * (live ? 1 : 0.25 + near * 0.6);
      g.strokeStyle = live ? '#fff6c8' : `rgba(255,241,217,${near * 0.45})`;
      g.lineWidth = live ? 5 : 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(p.x - w / 2 + 4, y);
      g.lineTo(p.x + w / 2 - 4, y);
      g.stroke();
    }
    // The sweet spot, where a Strike becomes a Perfect.
    g.fillStyle = live ? '#ffc23d' : 'rgba(255,255,255,.5)';
    roundRect(g, p.x - (p.w / 2) * PERFECT, d.y - 4, p.w * PERFECT, 5, 2.5);
    g.fill();
    if (this.teach && live) {
      g.font = '700 30px "Instrument Sans", sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(7,10,17,.8)';
      const x = Math.max(80, Math.min(W - 80, p.x));
      g.strokeText('Press now', x, d.y + 48);
      g.fillStyle = '#ffe08a';
      g.fillText('Press now', x, d.y + 48);
    }
  }

  // Dotted guide while a single ball is held.
  drawAim(sim) {
    const held = sim.balls.filter(b => b.stuck);
    if (!held.length || held.length > 3 || sim.state !== 'play') return;
    const { g } = this;
    for (const b of held) {
      const a = Math.max(-1.1, Math.min(1.1, (b.offset / (sim.paddle.w / 2)) * 1.05));
      const dir = sim.decks[b.deck].dir;
      for (let i = 1; i < 8; i++) {
        const d = i * 22 + ((this.t * 40) % 22);
        g.beginPath();
        g.arc(b.x + Math.sin(a) * d, b.y + Math.cos(a) * d * dir, 3.4 - i * 0.3, 0, TAU);
        g.fillStyle = `rgba(255,241,217,${0.8 - i * 0.09})`;
        g.fill();
      }
    }
  }

  drawBolt() {
    const { g, bolt } = this;
    g.strokeStyle = `rgba(255,255,255,${1 - bolt.t / 0.3})`;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(bolt.x + 30, 0);
    for (let i = 1; i < 6; i++) g.lineTo(bolt.x + (i % 2 ? -16 : 16) * (1 - i / 6), (bolt.y * i) / 6);
    g.lineTo(bolt.x, bolt.y);
    g.stroke();
  }

}
