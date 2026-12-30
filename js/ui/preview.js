// A tiny live playfield that shows one cosmetic in use before it is unlocked,
// with everything else as the player has it equipped.
import { ITEM } from '../data/items.js';
import { Sprites, shardTint } from '../render/sprites.js';
import { Particles } from '../render/particles.js';
import { drawBall, drawPaddle } from '../render/renderer.js';
import { paintFrame } from '../render/scene.js';
import { circleBox, bounce, clamp } from '../core/physics.js';

const W = 340;
const H = 200;

export class Preview {
  constructor(canvas, look, id) {
    const item = ITEM[id];
    const wear = { ...look, [item.kind]: id };
    this.look = { paddle: ITEM[wear.paddle], trail: ITEM[wear.trail], style: ITEM[wear.effect].style, arena: ITEM[wear.arena] };
    this.canvas = canvas;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * this.dpr;
    canvas.height = H * this.dpr;
    this.g = canvas.getContext('2d');
    this.sprites = new Sprites();
    this.sprites.setScale(this.dpr);
    this.fx = new Particles();
    this.bricks = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) this.bricks.push({ type: 'clay', color: (r * 3 + c) % 6, x: 45 + c * 50, y: 34 + r * 26, w: 48, h: 24, dead: 0 });
    this.ball = { x: 120, y: 120, vx: 120, vy: -150 };
    this.pad = 120;
    this.trail = [];
  }

  frame(dt) {
    const { g, ball: b, look, fx } = this;
    for (let i = 0; i < 4; i++) {
      b.x += (b.vx * dt) / 4;
      b.y += (b.vy * dt) / 4;
      if (b.x < 20 || b.x > W - 20) { b.x = clamp(b.x, 20, W - 20); b.vx *= -1; }
      if (b.y < 18) { b.y = 18; b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && b.y > H - 38) { const a = Math.sin(performance.now()) * 0.8; b.vx = Math.sin(a) * 210; b.vy = -Math.cos(a) * 210; }
      for (const k of this.bricks) {
        const hit = !k.dead && circleBox(b.x, b.y, 7, k.x, k.y, k.w / 2, k.h / 2);
        if (hit && bounce(b, hit)) { k.dead = 2.4; fx.burst(look.style, k, shardTint(k), 0.8); break; }
      }
    }
    for (const k of this.bricks) if (k.dead) k.dead = Math.max(0, k.dead - dt);
    this.pad += (clamp(b.x, 60, W - 60) - this.pad) * Math.min(1, dt * 12);
    fx.update(dt);
    this.trail.push([b.x, b.y]);
    if (this.trail.length > 14) this.trail.shift();

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    paintFrame(g, { x: 9, y: 9, w: W - 18, h: H - 18 }, 0, look.arena);
    for (const k of this.bricks) if (!k.dead) g.drawImage(this.sprites.brick('clay', k.color, 1, 1, k.w, k.h), k.x - k.w / 2, k.y - k.h / 2, k.w, k.h);
    g.lineCap = 'round';
    this.trail.forEach(([x, y], i) => {
      if (!i) return;
      g.globalAlpha = (i / 14) * 0.6;
      g.strokeStyle = look.trail.b === 'prism' ? ['#c9673a', '#e6b04a', '#2fa394', '#3f6fd0', '#9668cc'][i % 5] : look.trail.b;
      g.lineWidth = i * 0.8;
      g.beginPath();
      g.moveTo(...this.trail[i - 1]);
      g.lineTo(x, y);
      g.stroke();
    });
    g.globalAlpha = 1;
    drawPaddle(g, this.pad, H - 26, 84, 15, look.paddle);
    drawBall(g, this.sprites, b.x, b.y, 7, false, look.trail);
    fx.draw(g, false);
  }
}
