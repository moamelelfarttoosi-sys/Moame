// The rarer things the renderer draws: passers-by, treated bricks, big words
// in four grades, and what happens to a boss as it comes, suffers and goes.
import { W, H, PADDLE_Y } from '../core/config.js';
import { circleBox } from '../core/physics.js';
import { GLAZES } from '../data/bricks.js';
import { rgba, mix } from './theme.js';
import { makeCanvas, roundRect } from './sprites.js';
import { drawBoss } from './bosses.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, PI } = Math;

// A round cat the colour of soot, with embers for eyes.
export function drawCat(g, x, y, s, dir = 1, t = 0, happy = false) {
  g.save();
  g.translate(x, y - Math.abs(sin(t * (happy ? 13 : 7))) * s * 0.12);
  g.scale(dir * s, s);
  g.lineCap = 'round';
  g.strokeStyle = '#2c1a26';
  g.lineWidth = 0.17;
  g.beginPath(); // tail
  g.moveTo(-0.7, 0.05);
  g.quadraticCurveTo(-1.35, -0.1 + sin(t * 4) * 0.2, -1.15, -0.75 + sin(t * 4) * 0.12);
  g.stroke();
  for (let i = 0; i < 4; i++) { const a = sin(t * 11 + i * 1.7) * 0.2; g.beginPath(); g.moveTo(-0.5 + i * 0.32, 0.3); g.lineTo(-0.5 + i * 0.32 + a, 0.78); g.stroke(); }
  g.fillStyle = '#3b2432';
  g.beginPath();
  g.ellipse(-0.05, 0.05, 0.82, 0.46, 0, 0, TAU);
  g.fill();
  g.beginPath(); // head and ears
  g.moveTo(0.34, -0.5);
  g.lineTo(0.42, -1);
  g.lineTo(0.7, -0.7);
  g.lineTo(0.98, -0.72);
  g.lineTo(1.24, -1);
  g.lineTo(1.26, -0.46);
  g.arc(0.8, -0.32, 0.47, 0, PI);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffb347';
  for (const ex of [0.66, 1]) {
    g.beginPath();
    if (happy) { g.strokeStyle = '#ffb347'; g.lineWidth = 0.08; g.arc(ex, -0.32, 0.1, PI, 0); g.stroke(); } else { g.ellipse(ex, -0.36, 0.09, 0.13, 0, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#b390db';
  g.beginPath();
  g.arc(0.84, -0.2, 0.05, 0, TAU);
  g.fill();
  g.restore();
}

export function drawGuests(r, sim) {
  const { g } = r;
  for (const o of sim.guests) {
    if (o.wait > 0) continue;
    if (o.k === 'cat') {
      drawCat(g, o.x, o.y, 27, Math.sign(o.vx), r.t, o.met);
    } else if (o.k === 'meteor') {
      const f = g.createLinearGradient(o.x, o.y, o.x + 90, o.y - 145);
      f.addColorStop(0, 'rgba(255,214,120,.9)');
      f.addColorStop(1, 'rgba(255,120,60,0)');
      g.strokeStyle = f;
      g.lineWidth = 15;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(o.x, o.y);
      g.lineTo(o.x + 90, o.y - 145);
      g.stroke();
      g.fillStyle = '#fff3cf';
      g.beginPath();
      g.arc(o.x, o.y, 10, 0, TAU);
      g.fill();
    } else if (o.k === 'balloon') {
      const y = o.y + sin(o.t * 2) * 6;
      g.save();
      g.translate(o.x, y);
      g.rotate(sin(o.t * 1.4) * 0.08);
      for (let i = 0; i < 6; i++) { // striped envelope
        g.beginPath();
        g.moveTo(0, -36);
        g.quadraticCurveTo(-40 + i * 13.4, -14, -8 + i * 2.7, 24);
        g.lineTo(-8 + (i + 1) * 2.7, 24);
        g.quadraticCurveTo(-40 + (i + 1) * 13.4, -14, 0, -36);
        g.fillStyle = i % 2 ? '#fff1d9' : '#c9673a';
        g.fill();
      }
      g.fillStyle = '#8a5406';
      g.fillRect(-7, 31, 14, 10);
      g.restore();
    } else if (o.k === 'cuckoo') { // springs out of the top edge once a second
      const out = Math.abs(sin(o.t * PI * 1.25)) * min(1, (2.4 - o.t) * 3);
      g.save();
      g.translate(W / 2, -10 + out * 66);
      g.strokeStyle = '#d9ab55';
      g.lineWidth = 5;
      g.beginPath();
      for (let i = 0; i <= 10; i++) g.lineTo(i % 2 ? 9 : -9, -i * out * 7 - 10);
      g.stroke();
      g.fillStyle = '#3f6fd0';
      g.beginPath();
      g.ellipse(0, 0, 22, 17, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#e6b04a';
      g.beginPath();
      g.moveTo(-6, 12);
      g.lineTo(6, 12);
      g.lineTo(0, 30);
      g.fill();
      g.fillStyle = '#fff';
      for (const x of [-8, 8]) { g.beginPath(); g.arc(x, 2, 5, 0, TAU); g.fill(); }
      g.fillStyle = '#05070d';
      for (const x of [-8, 8]) { g.beginPath(); g.arc(x, 3, 2.4, 0, TAU); g.fill(); }
      g.restore();
    }
  }
}

// A treated brick wears its treat, with a rim that runs down like a fuse.
export function drawTreat(r, b, w, h) {
  const { g, t } = r;
  const c = { gold: '#ffd23f', clock: '#8fe8ff', wild: '#b98bee' }[b.treat];
  const left = max(0, b.treatT / b.treatFor);
  const p = 34 + 7 * sin(t * 6);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(r.sprites.glow(c), b.x - p * 1.5, b.y - p, p * 3, p * 2);
  g.globalCompositeOperation = 'source-over';
  roundRect(g, b.x - w / 2, b.y - h / 2, w, h - 3, 5);
  g.fillStyle = b.treat === 'wild' ? GLAZES[Math.floor(t * 9) % 6] : c;
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  const s = ((t * 0.8 + b.x * 0.002) % 1.6) * (w + 20) - w / 2 - 10; // a sweep of light
  if (s < w / 2 - 6) g.fillRect(b.x + max(s, -w / 2 + 3), b.y - h / 2 + 2, 7, h - 7);
  g.fillStyle = g.strokeStyle = '#10151f';
  g.lineWidth = 2.5;
  if (b.treat === 'clock') {
    g.beginPath();
    g.arc(b.x, b.y - 1, 8, 0, TAU);
    g.moveTo(b.x, b.y - 1);
    g.lineTo(b.x, b.y - 6);
    g.moveTo(b.x, b.y - 1);
    g.lineTo(b.x + 4, b.y - 1);
    g.stroke();
  } else {
    g.font = '400 23px "Big Shoulders", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(b.treat === 'wild' ? '?' : '★', b.x, b.y);
    g.textBaseline = 'alphabetic';
  }
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.setLineDash([(w + h) * 2 * left, 999]);
  roundRect(g, b.x - w / 2 - 3, b.y - h / 2 - 3, w + 6, h + 3, 7);
  g.stroke();
  g.setLineDash([]);
}

export function drawSpot(r, e) {
  const { g } = r;
  const a = min(1, e.t * 2, (e.ends - e.t) * 2);
  const x0 = e.x > W / 2 ? W + 40 : -40;
  const f = g.createLinearGradient(x0, 0, e.x, e.y);
  f.addColorStop(0, `rgba(255,240,190,${0.3 * a})`);
  f.addColorStop(1, `rgba(255,240,190,${0.12 * a})`);
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(x0, -20);
  g.lineTo(e.x - e.w / 2, e.y);
  g.lineTo(e.x + e.w / 2, e.y);
  g.fill();
  g.fillStyle = `rgba(255,240,190,${0.26 * a})`;
  g.beginPath();
  g.ellipse(e.x, e.y, e.w / 2, 26, 0, 0, TAU);
  g.fill();
}

// Where the first ball is going: three bounces ahead, stopping at the wall.
export function drawCompass(r, sim) {
  const { g } = r;
  const b = sim.balls.find(o => !o.stuck && !o.echo);
  if (!b) return;
  let { x, y } = b;
  const v = Math.hypot(b.vx, b.vy) || 1;
  let dx = (b.vx / v) * 9;
  let dy = (b.vy / v) * 9;
  const near = sim.bricks.filter(k => k.alive && !k.ghost);
  g.fillStyle = `rgba(255,255,255,${min(0.85, sim.compass)})`;
  for (let i = 1, turns = 0; i < 170 && turns < 3; i++) {
    x += dx;
    y += dy;
    if (x < b.r || x > W - b.r) { dx = -dx; turns++; }
    if (y < b.r) { dy = Math.abs(dy); turns++; }
    if (y > PADDLE_Y - 10) break;
    if (i % 3 === 0) { g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
    if (near.some(k => circleBox(x, y, b.r, k.x, k.y, k.w / 2, k.h / 2))) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, 13, 0, TAU);
      g.moveTo(x - 19, y);
      g.lineTo(x + 19, y);
      g.moveTo(x, y - 19);
      g.lineTo(x, y + 19);
      g.stroke();
      break;
    }
  }
}

// ---- Big words ----
// Grades, by how rarely they are earned: 0 plain, 1 rare, 2 epic, 3 legendary.
export const HOLD = [1, 1.15, 1.5, 2.1];

export function drawBanner(r) {
  const { g, banner: b } = r;
  const life = HOLD[b.tier];
  const inn = min(1, b.t / 0.14);
  const out = max(0, (b.t - life + 0.3) / 0.3);
  const y = 640;
  g.save();
  g.translate(W / 2, y);
  g.globalAlpha = min(inn, 1 - out);
  if (b.tier >= 2 && !r.calm) { // light behind it
    const n = b.tier === 3 ? 18 : 12;
    const R = (b.tier === 3 ? 520 : 330) * inn;
    g.fillStyle = rgba(b.color, b.tier === 3 ? 0.2 : 0.15);
    g.beginPath();
    for (let i = 0; i < n; i++) { const a = r.t * 0.5 + (i / n) * TAU; g.moveTo(0, 0); g.lineTo(cos(a) * R, sin(a) * R * 0.5); g.lineTo(cos(a + PI / n) * R, sin(a + PI / n) * R * 0.5); }
    g.fill();
  }
  if (b.tier === 3) { // a ribbon across the field
    const w = W * inn;
    g.fillStyle = 'rgba(7,10,17,.66)';
    g.fillRect(-w / 2, -b.size * 0.72, w, b.size * 1.44);
    g.fillStyle = b.color;
    for (const s of [-1, 1]) g.fillRect(-w / 2, s * b.size * 0.72 - 2.5, w, 5);
  }
  g.font = `400 ${b.size * 1.28}px "Big Shoulders", sans-serif`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const total = g.measureText(b.text).width;
  const pop = b.tier ? 1 : 1.5 - inn * 0.5;
  const fit = min(1, (W - 60) / total) * (pop + out * 0.15);
  g.scale(fit, fit);
  let x = -total / 2;
  const each = b.tier && !r.calm; // graded words arrive a letter at a time
  let fill = b.color;
  if (b.tier === 3) {
    fill = g.createLinearGradient(-total / 2, 0, total / 2, 0);
    const s = (r.t * 0.7) % 1;
    for (const [k, c] of [[0, '#ffb52e'], [max(0.001, s - 0.12), '#ffd36b'], [s, '#ffffff'], [min(0.999, s + 0.12), '#ffd36b'], [1, '#ffb52e']]) fill.addColorStop(k, c);
  }
  [...(each ? b.text : [b.text])].forEach((ch, i) => {
    const f = each ? min(1, max(0, (b.t - i * 0.022) / 0.2)) : 1;
    const wave = b.tier >= 2 && !r.calm ? sin(r.t * 7 - i * 0.6) * b.size * 0.035 : 0;
    const lift = (1 - f) ** 2 * -b.size * 1.1 + wave;
    if (f > 0) {
      g.fillStyle = 'rgba(7,10,17,.85)';
      g.fillText(ch, x, lift + b.size * 0.07);
      g.fillStyle = fill;
      g.fillText(ch, x, lift);
    }
    x += g.measureText(ch).width;
  });
  g.restore();
  if (b.about) {
    g.globalAlpha = min(inn, 1 - out);
    g.font = '700 23px "Instrument Sans", sans-serif';
    g.textAlign = 'center';
    const w = min(W - 40, g.measureText(b.about).width + 34);
    roundRect(g, W / 2 - w / 2, y + b.size * 0.66, w, 36, 10);
    g.fillStyle = 'rgba(7,10,17,.8)';
    g.fill();
    g.fillStyle = '#fff1d9';
    g.fillText(b.about, W / 2, y + b.size * 0.66 + 26, W - 60);
    g.globalAlpha = 1;
  }
}

// ---- Bosses ----
const easeDrop = f => (f < 0.55 ? (f / 0.55) ** 2 : 1 - sin(((f - 0.55) / 0.45) * PI) * 0.1);

export function bossDrop(r) { // how far above its place it still is
  return r.bossT < 0.9 && !r.calm ? (easeDrop(r.bossT / 0.9) - 1) * 420 : 0;
}

export function drawHurtBoss(r, sim) {
  const b = sim.boss;
  if (b.gone) return;
  const worn = 1 - b.hp / b.maxHp;
  const h = 620;
  r.bossCanvas ??= makeCanvas(8, 8);
  const c = r.bossCanvas;
  if (c.width !== r.canvas.width) { c.width = r.canvas.width; c.height = Math.round(h * r.scale); }
  const q = c.getContext('2d');
  q.setTransform(1, 0, 0, 1, 0, 0);
  q.clearRect(0, 0, c.width, c.height);
  q.setTransform(r.scale, 0, 0, r.scale, 0, 0);
  drawBoss(q, b);
  // Cracks are only ever painted onto what is already there.
  q.globalCompositeOperation = 'source-atop';
  const n = Math.floor(worn * 8);
  const R = b.r || b.w / 2;
  for (const [w, color] of worn > 0.6 ? [[7, 'rgba(255,110,30,.75)'], [2.6, '#fff0b8']] : [[4.5, 'rgba(7,10,17,.75)']]) {
    q.strokeStyle = color;
    q.lineWidth = w;
    q.lineJoin = 'round';
    q.beginPath();
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + 0.7;
      let x = b.x + cos(a) * R * 1.02;
      let y = b.y + sin(a) * R * 0.72;
      q.moveTo(x, y);
      for (let k = 1; k < 4; k++) { x -= cos(a + sin(i * 9 + k * 5) * 0.9) * R * 0.24; y -= sin(a + sin(i * 9 + k * 5) * 0.9) * R * 0.2; q.lineTo(x, y); }
    }
    q.stroke();
  }
  if (b.hitT < 0.09) { q.fillStyle = `rgba(255,255,255,${0.65 * (1 - b.hitT / 0.09)})`; q.fillRect(0, 0, W, h); }
  q.globalCompositeOperation = 'source-over';
  r.g.drawImage(c, 0, bossDrop(r), W, h);
  if (r.calm || b.hp <= 0) return;
  if (worn > 0.4 && Math.random() < worn * 0.16) r.fx.add({ kind: 'smoke', x: b.x + (Math.random() - 0.5) * R * 1.4, y: b.y - R * 0.4, vy: -70, s: 16 + worn * 14, life: 0.9, color: '#6b5a5a' });
  if (worn > 0.7 && Math.random() < 0.1) r.fx.sparks(b.x + (Math.random() - 0.5) * R * 1.6, b.y + (Math.random() - 0.5) * R, '#ff9a3a', 4, 240);
}

// The end of a boss: a run of blasts that speeds up, then everything at once.
export function updateBoom(r, dt) {
  const b = r.boom;
  if (!b) return;
  b.t += dt;
  if (b.t > 1.25) {
    r.boom = null;
    for (const [q, c] of [[520, '#ffffff'], [420, '#ffd36b'], [300, r.uni.accent]]) r.fx.ring(b.x, b.y, q, c, 0.8, 20);
    r.burstAll(b.x, b.y, 7);
    r.flash = r.calm ? 0 : 0.55;
    r.kick(18);
    return;
  }
  if ((b.next -= dt) > 0) return;
  b.next = 0.2 - b.t * 0.1;
  const x = b.x + (Math.random() - 0.5) * 190;
  const y = b.y + (Math.random() - 0.5) * 120;
  r.fx.ring(x, y, 70, '#ffd36b', 0.35, 10);
  r.fx.sparks(x, y, '#ff9a3a', 12, 420);
  r.fx.shatter(x, y, 40, 30, [mix(r.uni.accent, '#05070d', 0.4), '#c4683f', '#f3dcb8'], 1.4, 5);
  r.kick(7);
}
