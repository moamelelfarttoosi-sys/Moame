// Pooled particles: flying shards, sparks, rings, smoke and floating text.
import { W } from '../core/config.js';
import { rgba } from './theme.js';

const MAX = 520;
const rnd = (a, b) => a + Math.random() * (b - a);

const SHAPE = {
  cog(g, p) {
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = p.a + (i / 16) * 6.283; const r = p.s * (i % 4 < 2 ? 1 : 0.72); g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
    g.closePath();
    g.moveTo(p.x + p.s * 0.3, p.y);
    g.arc(p.x, p.y, p.s * 0.3, 0, 6.283, true);
    g.fill('evenodd');
  },
  stroke(g, p) {
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(p.x - Math.cos(p.a) * p.s, p.y - Math.sin(p.a) * p.s);
    g.lineTo(p.x + Math.cos(p.a) * p.s, p.y + Math.sin(p.a) * p.s);
    g.stroke();
  },
  pixel(g, p, f) { // snaps to a grid, as a screen would
    if (f > 0.5 && Math.floor(p.t * 24) % 2) return;
    g.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.s, p.s);
  },
  pane(g, p) {
    g.beginPath();
    for (let i = 0; i < 3; i++) g.lineTo(p.x + Math.cos(p.a + i * 2.1) * p.s, p.y + Math.sin(p.a + i * 2.1) * p.s * (i ? 1 : 0.6));
    g.closePath();
    g.globalAlpha *= 0.55 + 0.45 * Math.abs(Math.cos(p.a)); // catches the light as it turns
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = '#ffffff';
    g.stroke();
  },
  star(g, p, f) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = p.s * (1 - f * 0.5) * (i % 2 ? 0.32 : 1); const a = p.a + (i / 8) * 6.283; g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); }
    g.fill();
  },
};

export class Particles {
  constructor() {
    this.list = [];
    this.pool = [];
    this.budget = 1; // lowered by the "calm effects" setting
  }

  clear() {
    this.pool.push(...this.list.splice(0));
    this.pool.length = Math.min(this.pool.length, MAX);
  }

  add(props) {
    if (this.list.length >= MAX) return;
    const p = this.pool.pop() ?? {};
    Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, a: 0, va: 0, s: 4, t: 0, life: 1, color: '#fff', text: '', pts: 0 }, props);
    this.list.push(p);
  }

  count(n) {
    return Math.max(1, Math.round(n * this.budget * (this.list.length > MAX * 0.6 ? 0.4 : 1)));
  }

  shatter(x, y, w, h, colors, power = 1, n = 9) {
    for (let i = this.count(n); i--;) {
      const px = rnd(-0.5, 0.5);
      const py = rnd(-0.5, 0.5);
      this.add({
        kind: 'shard', x: x + px * w, y: y + py * h, vx: px * 420 * power + rnd(-60, 60), vy: py * 320 * power - rnd(20, 190) * power,
        g: 980, a: rnd(0, 6), va: rnd(-11, 11), s: rnd(4, 10), n: 3 + (i % 3), life: rnd(0.5, 1), color: colors[i % colors.length],
      });
    }
    for (let i = this.count(2); i--;) this.add({ kind: 'smoke', x: x + rnd(-12, 12), y, vx: rnd(-20, 20), vy: rnd(-30, 0), s: rnd(10, 18), life: rnd(0.3, 0.55), color: '#e8c9a8' });
  }

  // Shatter styles are cosmetics; 'shards' is the plain one above.
  burst(style, b, colors, power) {
    const { x, y, w, h } = b;
    if (style === 'shards' || !style) return this.shatter(x, y, w, h, colors, power);
    this.shatter(x, y, w, h, colors, power * 0.6, 3);
    const each = (n, make) => { for (let i = this.count(n); i--;) this.add({ x: x + rnd(-0.5, 0.5) * w, y: y + rnd(-0.5, 0.5) * h, ...make(i) }); };
    if (style === 'dust') each(5, i => ({ kind: 'smoke', vx: rnd(-70, 70), vy: rnd(-60, 10), drag: 2, s: rnd(12, 24), life: rnd(0.5, 0.9), color: colors[i % colors.length] }));
    if (style === 'petals') each(7, i => ({ kind: 'petal', vx: rnd(-130, 130), vy: rnd(-150, -10), drag: 1.8, g: 190, a: rnd(0, 6), va: rnd(-4, 4), s: rnd(6, 10), life: rnd(0.8, 1.4), color: ['#ffd0e4', '#ff9fb0', '#fff1d9'][i % 3] }));
    if (style === 'sparks') this.sparks(x, y, '#ffd36b', 12, 460);
    if (style === 'coins') each(5, () => ({ kind: 'coin', vx: rnd(-160, 160), vy: rnd(-340, -120), g: 900, a: rnd(0, 6), va: rnd(8, 14), s: rnd(5, 7), life: rnd(0.6, 0.9), color: '#f2c14e' }));
    if (style === 'confetti') each(9, i => ({ kind: 'paper', vx: rnd(-220, 220), vy: rnd(-300, -60), drag: 2.2, g: 360, a: rnd(0, 6), va: rnd(-12, 12), s: rnd(4, 7), life: rnd(0.8, 1.3), color: ['#c9673a', '#e6b04a', '#2fa394', '#3f6fd0', '#9668cc', '#fff1d9'][i % 6] }));
    // The materials of the universes.
    const two = [colors[0], colors[1] ?? colors[0]];
    if (style === 'rubble') { each(3, i => ({ kind: 'shard', vx: rnd(-150, 150), vy: rnd(-160, 0), g: 1300, a: rnd(0, 6), va: rnd(-5, 5), s: rnd(8, 13), n: 5, life: rnd(0.6, 1), color: colors[i % colors.length] })); each(3, () => ({ kind: 'smoke', vx: rnd(-50, 50), vy: rnd(-40, 0), s: rnd(14, 22), life: 0.6, color: '#d8c0b0' })); }
    if (style === 'cogs') { each(4, i => ({ kind: 'cog', vx: rnd(-240, 240), vy: rnd(-320, -60), g: 1000, a: rnd(0, 6), va: rnd(-14, 14), s: rnd(5, 10), life: rnd(0.6, 1), color: i % 3 ? '#e0b45c' : two[0] })); this.sparks(x, y, '#ffe6a8', 5, 380); }
    if (style === 'scraps') each(8, i => ({ kind: 'paper', vx: rnd(-200, 200), vy: rnd(-260, -40), drag: 2.4, g: 300, a: rnd(0, 6), va: rnd(-10, 10), s: rnd(6, 11), life: rnd(0.8, 1.4), color: i % 3 ? two[i % 2] : '#fff6e2' }));
    if (style === 'embers') { each(4, () => ({ kind: 'shard', vx: rnd(-190, 190), vy: rnd(-200, 0), g: 1000, a: rnd(0, 6), va: rnd(-9, 9), s: rnd(6, 11), n: 3, life: rnd(0.5, 0.8), color: '#2a1a28' })); each(8, () => ({ kind: 'spark', vx: rnd(-70, 70), vy: rnd(-330, -90), drag: 1.6, s: rnd(2, 4), life: rnd(0.5, 1), color: two[0] })); }
    if (style === 'strokes') each(9, i => ({ kind: 'stroke', vx: rnd(-260, 260), vy: rnd(-240, 60), drag: 2.6, a: rnd(0, 6), va: rnd(-6, 6), s: rnd(8, 16), life: rnd(0.4, 0.8), color: i % 3 ? '#ffffff' : two[0] }));
    if (style === 'pixels') each(12, i => ({ kind: 'pixel', vx: rnd(-240, 240), vy: rnd(-240, 160), drag: 2.4, s: 4 + (i % 3) * 3, life: rnd(0.3, 0.75), color: i % 4 ? two[0] : '#eafff4' }));
    if (style === 'panes') each(8, i => ({ kind: 'pane', vx: rnd(-220, 220), vy: rnd(-240, 10), g: 900, a: rnd(0, 6), va: rnd(-8, 8), s: rnd(6, 12), life: rnd(0.5, 1), color: i % 4 ? two[0] : '#fff0c8' }));
    if (style === 'stars') each(7, i => ({ kind: 'star', vx: rnd(-150, 150), vy: rnd(-190, 20), drag: 2.2, a: rnd(0, 6), va: rnd(-4, 4), s: rnd(5, 10), life: rnd(0.6, 1.1), color: i % 2 ? '#ffe2a0' : two[0] }));
    if (style === 'arc') {
      this.sparks(x, y, '#3df0d8', 5, 300);
      for (let i = this.count(2); i--;) this.bolt(x, y, x + rnd(-80, 80), y + rnd(-60, 60), i ? '#9a57e7' : '#3df0d8');
    }
  }

  // Special bricks break like what they are made of.
  matter(kind, b, colors, power) {
    const { x, y, w, h } = b;
    if (kind === 'glass') {
      this.shatter(x, y, w, h, ['#ffffff', '#bff0ff', colors[0]], power * 1.25, 6);
      this.sparks(x, y, '#eaffff', 8, 460);
    } else if (kind === 'heavy') {
      for (let i = this.count(5); i--;) {
        this.add({ kind: 'shard', x: x + rnd(-0.4, 0.4) * w, y, vx: rnd(-120, 120) * power, vy: rnd(-150, 10) * power, g: 1350, a: rnd(0, 6), va: rnd(-5, 5), s: rnd(9, 15), n: 4 + (i % 2), life: rnd(0.7, 1.1), color: colors[i % 3] });
      }
      for (let i = this.count(3); i--;) this.add({ kind: 'smoke', x: x + rnd(-20, 20), y, vx: rnd(-40, 40), vy: rnd(-20, 10), s: rnd(16, 26), life: rnd(0.5, 0.8), color: '#d8c0aa' });
    } else if (kind === 'energy') { // dissolves upwards instead of falling
      for (let i = this.count(12); i--;) this.add({ kind: 'spark', x: x + rnd(-0.5, 0.5) * w, y: y + rnd(-0.5, 0.5) * h, vx: rnd(-50, 50), vy: rnd(-260, -60), drag: 1.5, s: rnd(2, 4), life: rnd(0.4, 0.9), color: colors[i % 3] });
      this.ring(x, y, 40, colors[2], 0.35, 5);
    }
  }

  // A jagged line between two points.
  bolt(x, y, x2, y2, color, life = 0.22) {
    this.add({ kind: 'bolt', x, y, x2, y2, s: rnd(0.4, 1), life, color });
  }

  sparks(x, y, color, n, speed = 260) {
    for (let i = this.count(n); i--;) {
      const a = rnd(0, Math.PI * 2);
      const v = rnd(0.3, 1) * speed;
      this.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.4, g: 160, s: rnd(1.4, 3), life: rnd(0.2, 0.55), color });
    }
  }

  ring(x, y, r, color, life = 0.4, width = 6) {
    this.add({ kind: 'ring', x, y, s: r, w: width, life, color });
  }

  text(x, y, text, color = '#fff1d9', size = 20, life = 0.8) {
    const half = text.length * size * 0.29 + 10; // near enough to keep it inside the field
    this.add({ kind: 'text', x: Math.max(half, Math.min(W - half, x)), y: Math.max(size, y), vy: -52, drag: 1.4, text, color, s: size, life });
  }

  // Points earned close together, in place and time, add up in one figure.
  points(x, y, pts) {
    const style = n => ({ text: n.toLocaleString('en'), color: n >= 1000 ? '#ffd36b' : '#fff1d9', s: Math.min(36, 15 + Math.log2(n / 50) * 2.6) });
    const p = this.list.find(o => o.pts && o.t < 0.35 && o.kind === 'text' && Math.hypot(o.x - x, o.y - y) < 190);
    if (p) {
      p.pts += pts;
      Object.assign(p, style(p.pts));
      p.t = Math.max(0.08, p.t - 0.1);
    } else if (pts >= 200) {
      this.text(x, y, '', '', 20);
      const last = this.list.at(-1);
      if (last?.kind === 'text' && last.text === '') Object.assign(last, style(pts), { pts });
    }
  }

  update(dt) {
    let n = 0;
    for (const p of this.list) {
      p.t += dt;
      if (p.t >= p.life) {
        if (this.pool.length < MAX) this.pool.push(p);
        continue;
      }
      const k = p.drag ? Math.exp(-p.drag * dt) : 1;
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      this.list[n++] = p;
    }
    this.list.length = n;
  }

  draw(g, texts) {
    for (const p of this.list) {
      const f = p.t / p.life;
      if ((p.kind === 'text') !== texts) continue;
      if (p.kind === 'shard') {
        g.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
        g.fillStyle = p.color;
        g.beginPath();
        for (let i = 0; i < p.n; i++) {
          const a = p.a + (i / p.n) * 6.283;
          const r = p.s * (i % 2 ? 0.75 : 1);
          g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.8);
        }
        g.fill();
      } else if (p.kind === 'spark') {
        g.globalAlpha = 1 - f;
        g.strokeStyle = p.color;
        g.lineWidth = p.s * (1 - f * 0.6);
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        g.stroke();
      } else if (p.kind === 'petal' || p.kind === 'coin') {
        g.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
        g.fillStyle = p.color;
        g.beginPath();
        if (p.kind === 'coin') g.ellipse(p.x, p.y, Math.abs(Math.cos(p.a)) * p.s + 0.8, p.s, 0, 0, 6.283);
        else g.ellipse(p.x + Math.sin(p.t * 5 + p.s) * 8, p.y, p.s, p.s * 0.5, p.a, 0, 6.283);
        g.fill();
      } else if (SHAPE[p.kind]) {
        g.globalAlpha = f > 0.6 ? (1 - f) / 0.4 : 1;
        g.fillStyle = g.strokeStyle = p.color;
        SHAPE[p.kind](g, p, f);
      } else if (p.kind === 'paper') {
        g.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
        g.fillStyle = p.color;
        const c = Math.cos(p.a) * p.s;
        const s = Math.sin(p.a * 0.6) * p.s * 0.5;
        g.beginPath();
        g.moveTo(p.x - c, p.y - s);
        g.lineTo(p.x + s, p.y - p.s * 0.6);
        g.lineTo(p.x + c, p.y + s);
        g.lineTo(p.x - s, p.y + p.s * 0.6);
        g.fill();
      } else if (p.kind === 'bolt') {
        g.globalAlpha = 1 - f;
        g.strokeStyle = p.color;
        g.lineWidth = 3.5 * (1 - f) + 1;
        g.lineJoin = 'round';
        const nx = -(p.y2 - p.y) * 0.16;
        const ny = (p.x2 - p.x) * 0.16;
        g.beginPath();
        g.moveTo(p.x, p.y);
        for (let i = 1; i < 5; i++) { const k = (i % 2 ? 1 : -1) * p.s; g.lineTo(p.x + ((p.x2 - p.x) * i) / 5 + nx * k, p.y + ((p.y2 - p.y) * i) / 5 + ny * k); }
        g.lineTo(p.x2, p.y2);
        g.stroke();
      } else if (p.kind === 'ring') {
        g.globalAlpha = 1 - f;
        g.strokeStyle = p.color;
        g.lineWidth = p.w * (1 - f) + 0.5;
        g.beginPath();
        g.arc(p.x, p.y, p.s * (1 - (1 - f) ** 3), 0, 6.283);
        g.stroke();
      } else if (p.kind === 'smoke') {
        g.fillStyle = rgba(p.color, 0.22 * (1 - f));
        g.globalAlpha = 1;
        g.beginPath();
        g.arc(p.x, p.y, p.s * (0.6 + f), 0, 6.283);
        g.fill();
      } else if (p.kind === 'text') {
        const pop = f < 0.15 ? 0.6 + f * 3.4 : 1.1 - Math.min(0.1, (f - 0.15) * 0.6);
        g.globalAlpha = f > 0.65 ? (1 - f) / 0.35 : 1;
        g.font = `800 ${p.s * pop}px "Instrument Sans", sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = p.s * 0.22;
        g.strokeStyle = 'rgba(7,10,17,.75)';
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
    }
    g.globalAlpha = 1;
  }
}
