// Pooled particles: flying shards, sparks, rings, smoke and floating text.
import { rgba } from './theme.js';

const MAX = 520;
const rnd = (a, b) => a + Math.random() * (b - a);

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
    Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, a: 0, va: 0, s: 4, t: 0, life: 1, color: '#fff', text: '' }, props);
    this.list.push(p);
  }

  count(n) {
    return Math.max(1, Math.round(n * this.budget * (this.list.length > MAX * 0.6 ? 0.4 : 1)));
  }

  shatter(x, y, w, h, colors, power = 1) {
    for (let i = this.count(9); i--;) {
      const px = rnd(-0.5, 0.5);
      const py = rnd(-0.5, 0.5);
      this.add({
        kind: 'shard', x: x + px * w, y: y + py * h, vx: px * 420 * power + rnd(-60, 60), vy: py * 320 * power - rnd(20, 190) * power,
        g: 980, a: rnd(0, 6), va: rnd(-11, 11), s: rnd(4, 10), n: 3 + (i % 3), life: rnd(0.5, 1), color: colors[i % colors.length],
      });
    }
    for (let i = this.count(2); i--;) this.add({ kind: 'smoke', x: x + rnd(-12, 12), y, vx: rnd(-20, 20), vy: rnd(-30, 0), s: rnd(10, 18), life: rnd(0.3, 0.55), color: '#e8c9a8' });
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
    this.add({ kind: 'text', x, y, vy: -52, drag: 1.4, text, color, s: size, life });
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
        g.font = `800 ${p.s * pop}px Outfit, sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = p.s * 0.22;
        g.strokeStyle = 'rgba(28,6,12,.75)';
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
    }
    g.globalAlpha = 1;
  }
}
