// The main-menu picture: the game's name built from bricks, being knocked down
// by a live ball and rebuilt. Moving the pointer over it moves the paddle.
import { circleBox, bounce, clamp } from '../core/physics.js';
import { Sprites, shardTint } from './sprites.js';
import { Particles } from './particles.js';
import { drawBall, drawPaddle } from './renderer.js';

const FONT = {
  B: ['###.', '#..#', '###.', '#..#', '###.'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  C: ['.###', '#...', '#...', '#...', '.###'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  A: ['.##.', '#..#', '####', '#..#', '#..#'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
};
const COLS = 27;
const RATIO = 0.84; // brick height to width

export class TitleWall {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.sprites = new Sprites();
    this.fx = new Particles();
    this.pointer = null;
    this.trail = [];
    this.rally = 0; // hits in a row under the player's hand
  }

  resize(w, h, dpr) {
    if (!w || !h) return;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.sprites.setScale(dpr);
    this.w = w;
    this.h = h;
    const cw = Math.min(w / COLS, (h * 0.64) / (11 * RATIO));
    const ch = cw * RATIO;
    this.cw = cw;
    this.bricks = [];
    const top = 12 + Math.max(0, h * 0.64 - 11 * ch - 56) * 0.35;
    const line = (word, row, color) => {
      const cols = [...word].reduce((n, l) => n + FONT[l][0].length + 1, -1);
      let x = w / 2 - (cols * cw) / 2;
      for (const l of word) {
        FONT[l].forEach((bits, r) => [...bits].forEach((bit, c) => {
          if (bit === '#') this.bricks.push({ type: 'clay', color, x: x + (c + 0.5) * cw, y: top + (row + r + 0.5) * ch, w: cw, h: ch, dead: 0, born: 1 });
        }));
        x += (FONT[l][0].length + 1) * cw;
      }
    };
    line('BRICK', 0, 2);
    line('MANIA', 6, 3);
    this.r = clamp(cw * 0.32, 4, 9);
    this.pad = { x: w / 2, y: h - 16, w: Math.min(120, w * 0.26), h: 14 };
    this.ball = { x: w * 0.3, y: h * 0.82, vx: 0.5, vy: -1 };
    this.trail = [];
  }

  update(dt) {
    if (!this.w) return;
    const { ball: b, pad: p, r } = this;
    const speed = clamp(this.h * 0.95, 220, 400);
    const v = Math.hypot(b.vx, b.vy);
    b.vx *= speed / v;
    b.vy *= speed / v;
    const goal = this.pointer ?? b.x + Math.sin(performance.now() / 700) * p.w * 0.3;
    p.x += (clamp(goal, p.w / 2, this.w - p.w / 2) - p.x) * Math.min(1, dt * 14);
    const n = Math.ceil((speed * dt) / 3);
    for (let i = 0; i < n; i++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); }
      if (b.x > this.w - r) { b.x = this.w - r; b.vx = -Math.abs(b.vx); }
      if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && circleBox(b.x, b.y, r, p.x, p.y, p.w / 2, p.h / 2)) {
        const a = clamp((b.x - p.x) / (p.w / 2), -1, 1) * 0.9 + (Math.random() - 0.5) * 0.3;
        b.vx = Math.sin(a) * speed;
        b.vy = -Math.cos(a) * speed;
        if (this.pointer !== null) this.onRally?.(++this.rally);
        else this.rally = 0;
      }
      if (b.y > this.h + 30) this.rally = 0;
      if (b.y > this.h + 30) Object.assign(b, { x: p.x, y: p.y - 14, vx: speed * 0.3, vy: -speed });
      for (const k of this.bricks) {
        if (k.dead > 0) continue;
        const hit = circleBox(b.x, b.y, r, k.x, k.y, k.w / 2, k.h / 2);
        if (hit && bounce(b, hit)) {
          k.dead = 3.2;
          this.fx.shatter(k.x, k.y, k.w, k.h, shardTint(k), 0.7);
          break;
        }
      }
    }
    if (Math.abs(b.vy) < speed * 0.25) b.vy = Math.sign(b.vy || 1) * speed * 0.3;
    for (const k of this.bricks) {
      if (k.dead > 0) {
        k.dead -= dt;
        k.born = 0;
        if (k.dead <= 0 && circleBox(b.x, b.y, r + 6, k.x, k.y, k.w / 2, k.h / 2)) k.dead = 0.3;
      } else k.born = Math.min(1, k.born + dt * 4);
    }
    this.fx.update(dt);
    this.trail.push([b.x, b.y]);
    if (this.trail.length > 12) this.trail.shift();
  }

  draw(paddle, skin) {
    if (!this.w) return;
    const { g } = this;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    for (const k of this.bricks) {
      if (k.dead > 0) continue;
      const w = k.w - 1.5;
      const h = k.h - 1.5;
      g.globalAlpha = k.born;
      const y = k.y - (1 - k.born) * 14;
      g.drawImage(this.sprites.brick('clay', k.color, 1, 1, Math.round(w * 10) / 10, Math.round(h * 10) / 10), k.x - w / 2, y - h / 2, w, h);
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    this.trail.forEach(([x, y], i) => {
      if (!i) return;
      g.globalAlpha = (i / this.trail.length) * 0.6;
      g.strokeStyle = skin.b === 'prism' ? '#cc5288' : skin.b;
      g.lineWidth = (this.r * 1.7 * i) / this.trail.length;
      g.beginPath();
      g.moveTo(...this.trail[i - 1]);
      g.lineTo(x, y);
      g.stroke();
    });
    g.globalAlpha = 1;
    drawBall(g, this.sprites, this.ball.x, this.ball.y, this.r, false, skin);
    const p = this.pad;
    drawPaddle(g, p.x, p.y, p.w, p.h, paddle);
    this.fx.draw(g, false);
  }
}
