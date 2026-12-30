// Everything the menus draw rather than write. A screen puts down
// <canvas data-art="kind" data-id="..."> and paintArt fills it in.
import { drawCat } from '../render/spectacle.js';
import { BRICKS, GLAZES, parseCode, expandRow } from '../data/bricks.js';
import { POWERUPS } from '../data/powerups.js';
import { ITEM } from '../data/items.js';
import { EVENTS } from '../data/events.js';
import { BOSS_ORDER } from '../game/boss.js';
import { mysteryFor } from '../data/mysteries.js';
import { dailyFor } from '../game/session.js';
import { CELL_W, CELL_H } from '../core/config.js';
import { Sprites, drawIcon, roundRect } from '../render/sprites.js';
import { Particles } from '../render/particles.js';
import { drawBoss } from '../render/bosses.js';
import { drawBall, drawPaddle } from '../render/renderer.js';
import { paintScene, paintFrame } from '../render/scene.js';
import { mix } from '../render/theme.js';

const TAU = Math.PI * 2;
const still = { x: 0, y: 0, hp: 1, hitT: 9, blinkT: 0, t: 1.2, look: 0, field: 0, open: true, lid: 0 };

// A round portrait inside its frame. Without an avatar only the frame shows.
export function drawPortrait(g, avatar, frame, x, y, size) {
  const R = size / 2;
  const r = R * 0.8;
  g.save();
  g.translate(x, y);
  const [a, b] = frame.c;
  if (frame.style === 'spike') {
    g.fillStyle = b;
    g.beginPath();
    for (let i = 0; i < 32; i++) g.lineTo(Math.cos((i / 32) * TAU) * (i % 2 ? R * 0.84 : R), Math.sin((i / 32) * TAU) * (i % 2 ? R * 0.84 : R));
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, R * 0.92, 0, TAU);
  g.fillStyle = b;
  g.fill();
  g.beginPath();
  g.arc(0, -R * 0.02, R * 0.88, 0, TAU);
  g.fillStyle = frame.style === 'beads' || frame.style === 'dash' ? mix(b, '#05070d', 0.35) : a;
  g.fill();
  if (frame.style === 'beads' || frame.style === 'dash') {
    const n = frame.style === 'beads' ? 14 : 22;
    g.fillStyle = a;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      g.beginPath();
      if (frame.style === 'beads') g.arc(R * 0.87, 0, R * 0.085, 0, TAU);
      else g.ellipse(R * 0.87, 0, R * 0.05, R * 0.13, 0.6, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = avatar?.bg ?? '#141b29';
  g.fill();
  if (avatar) {
    g.clip();
    g.beginPath();
    g.arc(-r * 0.3, -r * 0.5, r * 1.1, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.08)';
    g.fill();
    const [kind, id] = avatar.art.split(':');
    if (kind === 'boss') {
      g.translate(0, r * 0.2);
      g.scale(r / 118, r / 118);
      drawBoss(g, { ...still, id });
    } else if (kind === 'cat') drawCat(g, -r * 0.18, r * 0.12, r * 0.72, 1, 0);
    else drawIcon(g, kind, r * 0.56, '#fff1d9');
  }
  g.restore();
}

// Where a district's stages stand on the map, in percent.
export const SNAKE_AT = [[11, 76], [37, 84], [63, 76], [89, 84], [89, 40], [63, 48], [37, 40], [12, 50]];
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
      drawBall(g, sheet, ...pts[pts.length - 1], 8, false, ITEM[t]);
    };
    ({
      classic() { wall(30, 6, 6, 3); arc([[125, 100], [206, 74], [150, 62]], 'ember'); drawPaddle(g, 125, 110, 76, 13, ITEM.cream); },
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
        [[46, '#fff1d9'], [34, '#c9673a'], [22, '#fff1d9'], [10, '#c9673a']].forEach(([r, c]) => { g.beginPath(); g.arc(150, 58, r, 0, 7); g.fillStyle = c; g.fill(); });
        arc([[24, 104], [70, 30], [148, 58]], 'ember');
      },
      time() {
        g.fillStyle = '#111722';
        g.fillRect(113, 2, 24, 14);
        [[52, '#111722'], [44, '#fff1d9']].forEach(([r, c]) => { g.beginPath(); g.arc(125, 64, r, 0, 7); g.fillStyle = c; g.fill(); });
        g.beginPath();
        g.moveTo(125, 64);
        g.arc(125, 64, 38, -Math.PI / 2, 2.2);
        g.fillStyle = '#c9673a';
        g.fill();
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.strokeStyle = '#111722';
        g.beginPath();
        g.moveTo(125, 34);
        g.lineTo(125, 64);
        g.lineTo(125 + Math.cos(2.2) * 26, 64 + Math.sin(2.2) * 26);
        g.stroke();
      },
      chaos() { // one wall, three ways it could go
        wall(14, 2, 7, 2);
        [['#c97437', 'M'], ['#0f7567', 'S'], ['#5a3a96', 'B']].forEach(([c], i) => {
          g.save();
          g.translate(60 + i * 65, 84);
          g.rotate((i - 1) * 0.12);
          roundRect(g, -26, -32, 52, 66, 8);
          g.fillStyle = '#fff1d9';
          g.fill();
          roundRect(g, -21, -27, 42, 56, 5);
          g.fillStyle = c;
          g.fill();
          drawIcon(g, ['blast', 'shield', 'split'][i], 14, '#fff1d9');
          g.restore();
        });
      },
      daily() {
        wall(30, 8, 6, 4);
        g.fillStyle = '#111722';
        g.beginPath();
        g.arc(125, 66, 30, 0, 7);
        g.fill();
        g.fillStyle = '#ffd36b';
        g.font = '400 51px "Big Shoulders", Impact, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('?', 125, 68);
      },
      boss() { g.translate(0, -16); ART.boss(g, 'kiln', w, h + 14); },
      lab() {
        for (let i = 4; i > 0; i--) { g.beginPath(); g.ellipse(125, 60, i * 26, i * 13, -0.3, 0, 7); g.lineWidth = 3; g.strokeStyle = `rgba(255,241,217,${0.75 - i * 0.14})`; g.stroke(); }
        g.beginPath();
        g.arc(125, 60, 15, 0, 7);
        g.fillStyle = '#070a11';
        g.fill();
        [[34, 20, -0.5], [196, 14, 0.4], [206, 86, 0.9], [26, 82, 0.3]].forEach(([x, y, a], i) => { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(sheet.brick('clay', [1, 3, 0, 4][i], 1, 1, 53, 25), -17, -8, 34, 16); g.restore(); });
        drawBall(g, sheet, 178, 40, 8, false, ITEM.mint);
      },
    })[id]();
  },
  icon(g, id, w, h) {
    roundRect(g, 0, 0, w, h, 7);
    g.fillStyle = POWERUPS[id].color;
    g.fill();
    g.translate(w / 2, h / 2);
    drawIcon(g, id, w * 0.3, id === 'stoke' || id === 'blast' ? '#10151f' : '#fff6e6');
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
    g.fillStyle = '#2a3549';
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
  // One cosmetic, at any size.
  item(g, id, w, h) {
    const it = ITEM[id];
    ({
      paddle() { drawPaddle(g, w / 2, h / 2, Math.min(w - 16, 104), 20, it); },
      trail() {
        const n = 24;
        const x0 = w / 2 - 46;
        for (let i = 0; i < n; i++) {
          g.globalAlpha = (i / n) * 0.8;
          g.fillStyle = it.b === 'prism' ? GLAZES[Math.floor(i / 4)] : it.b;
          g.beginPath();
          g.arc(x0 + i * 3, h / 2 + Math.sin(i / 5) * 7, 2 + (i / n) * 7, 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
        drawBall(g, sheet, x0 + 74, h / 2 + Math.sin(n / 5) * 7, 10, false, it);
      },
      effect() {
        const fx = new Particles();
        fx.burst(it.style, { x: w / 2, y: h / 2 + 4, w: 46, h: 20 }, ['#c9673a', '#c4683f', '#ff8f6b'], 0.7);
        for (let i = 0; i < 8; i++) fx.update(0.016);
        fx.draw(g, false);
      },
      arena() {
        const s = Math.min(1, (h - 12) / 60);
        paintFrame(g, { x: w / 2 - 42 * s, y: 6, w: 84 * s, h: h - 14 }, 0, it);
      },
      avatar() { drawPortrait(g, it, ITEM['f-plain'], w / 2, h / 2, Math.min(w, h) - 4); },
      frame() { drawPortrait(g, null, it, w / 2, h / 2, Math.min(w, h) - 4); },
      title() {
        const y = h / 2;
        g.fillStyle = '#33405a';
        g.beginPath();
        for (const [x, yy] of [[4, y - 15], [w - 4, y - 15], [w - 12, y], [w - 4, y + 15], [4, y + 15], [12, y]]) g.lineTo(x, yy);
        g.fill();
        g.fillStyle = '#fff1d9';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '700 14px "Instrument Sans", sans-serif';
        const fit = Math.min(1, (w - 30) / g.measureText(it.name).width);
        g.translate(w / 2, y + 1);
        g.scale(fit, fit);
        g.fillText(it.name, 0, 0);
      },
    })[it.kind]();
  },
  // id is "avatar/frame"
  portrait(g, id, w, h) {
    const [a, f] = id.split('/');
    drawPortrait(g, ITEM[a], ITEM[f], w / 2, h / 2, Math.min(w, h));
  },
  // A pot on the reward shelf: "glaze/state"
  pot(g, id, w, h) {
    const [i, state] = id.split('/');
    const c = [...GLAZES, '#f2c14e'][+i];
    const x = w / 2;
    const s = h / 60;
    const body = () => {
      g.beginPath();
      g.moveTo(x - 9 * s, 6 * s);
      g.bezierCurveTo(x - (20 + (i % 3) * 4) * s, 20 * s, x - (24 - (i % 2) * 6) * s, 44 * s, x - 11 * s, 58 * s);
      g.lineTo(x + 11 * s, 58 * s);
      g.bezierCurveTo(x + (24 - (i % 2) * 6) * s, 44 * s, x + (20 + (i % 3) * 4) * s, 20 * s, x + 9 * s, 6 * s);
      g.closePath();
    };
    if (state === 'done') {
      body();
      g.setLineDash([4, 4]);
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255,241,217,.5)';
      g.stroke();
      return;
    }
    body();
    g.fillStyle = c;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(7,10,17,.28)';
    g.fillRect(x + 6 * s, 0, 30 * s, 60 * s);
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(x - 13 * s, 16 * s, 4 * s, 26 * s);
    g.fillStyle = 'rgba(255,241,217,.55)';
    g.fillRect(0, (24 + (i % 3) * 5) * s, w, 3 * s);
    g.restore();
    roundRect(g, x - 12 * s, 2 * s, 24 * s, 6 * s, 3 * s);
    g.fillStyle = mix(c, '#05070d', 0.3);
    g.fill();
  },
  // A strip of one world's scenery with an event's own bricks in front.
  // A district of the town: dim and shut at first, lit window by window as its
  // stages are cleared, with its boss looming until the last one falls.
  region(g, id, w, h) {
    const [world, done, locked] = id.split('/').map(Number);
    paintScene(g, w, h, world);
    g.fillStyle = `rgba(14,3,10,${locked ? 0.72 : 0.52 - done * 0.05})`;
    g.fillRect(0, 0, w, h);
    const boss = BOSS_ORDER[world];
    if (done < 8) {
      g.save();
      g.translate(w * 0.13, h * 0.24);
      const s = Math.min(0.62, h / 420);
      g.scale(s, s);
      if (locked) g.globalAlpha = 0.45;
      drawBoss(g, { ...still, id: boss });
      g.restore();
    } else { // bunting over the street
      g.lineWidth = 2;
      g.strokeStyle = '#fff1d9';
      for (const [y, sag] of [[0.06, 26], [0.13, 20]]) {
        g.beginPath();
        g.moveTo(0, h * y);
        g.quadraticCurveTo(w / 2, h * y + sag * 2, w, h * y);
        g.stroke();
        const n = Math.round(w / 34);
        for (let i = 1; i < n; i++) {
          const t = i / n;
          const by = h * y + 4 * sag * t * (1 - t);
          g.fillStyle = GLAZES[(i + Math.round(y * 50)) % 6];
          g.beginPath();
          g.moveTo(t * w - 8, by);
          g.lineTo(t * w + 8, by);
          g.lineTo(t * w, by + 15);
          g.fill();
        }
      }
    }
    // The road, paved as far as you have come.
    const at = SNAKE_AT.map(([x, y]) => [(x / 100) * w, (y / 100) * h]);
    const road = (n, color, width, dash) => {
      g.beginPath();
      at.slice(0, n).forEach(([x, y], i) => {
        if (!i) g.moveTo(x, y);
        else if (i === 4) g.bezierCurveTo(at[3][0] + w * 0.07, at[3][1], x + w * 0.07, y, x, y);
        else g.lineTo(x, y);
      });
      g.lineWidth = width;
      g.lineCap = g.lineJoin = 'round';
      g.setLineDash(dash);
      g.strokeStyle = color;
      g.stroke();
      g.setLineDash([]);
    };
    road(8, 'rgba(7,10,17,.7)', 15, []);
    road(8, 'rgba(255,241,217,.28)', 3, [2, 11]);
    if (done) road(Math.min(8, done + 1), '#ffd36b', 7, []);
    // A lamp by the road for every stage cleared.
    at.forEach(([x, y], i) => {
      const lx = x + (i < 4 ? 1 : -1) * w * 0.115;
      const ly = y + 6;
      if (lx < 10 || lx > w - 10) return;
      g.fillStyle = '#070a11';
      g.fillRect(lx - 1.5, ly - 30, 3, 30);
      roundRect(g, lx - 6, ly - 42, 12, 14, 3);
      g.fill();
      if (i >= done) return;
      const glow = g.createRadialGradient(lx, ly - 35, 0, lx, ly - 35, 30);
      glow.addColorStop(0, 'rgba(255,214,120,.85)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = glow;
      g.fillRect(lx - 30, ly - 65, 60, 60);
      g.fillStyle = '#fff0b8';
      g.fillRect(lx - 3, ly - 39, 6, 8);
    });
  },
  banner(g, id, w, h) {
    const e = EVENTS.find(x => x.id === id);
    paintScene(g, w, h, e.world);
    const row = { frost: ['ice', 'clay4', 'ice', 'clay3', 'ice'], neon: ['energy', 'clay5', 'energy', 'clay2', 'energy'], hunt: ['chest', 'clay1', 'stone', 'chest', 'clay0'], cosmic: ['phase', 'clay4', 'phase', 'clay5', 'phase'], cup: ['clay0', 'clay1', 'clay2', 'clay1', 'clay0'] }[id];
    const s = Math.max(0.8, Math.min(1.5, h / 170));
    g.translate(w - 66 * s * 2.6, h * 0.46);
    g.rotate(-0.1);
    [[0, 0], [1, 0], [0.5, 1], [1.5, 1], [1, 2]].forEach(([c, r], i) => {
      const [, type, color] = row[i].match(/^([a-z]+)(\d?)$/);
      g.drawImage(sheet.brick(type, +color || 0, BRICKS[type].hp, BRICKS[type].hp, 60, 29), c * 63 * s, r * 32 * s - 32 * s, 60 * s, 29 * s);
    });
    drawBall(g, sheet, -34 * s, 34 * s, 10 * s, false, ITEM[e.track[1].item]);
  },
  board(g, key, w, h) {
    const { rows } = key.startsWith('mystery:') ? mysteryFor(key.slice(8)) : dailyFor(key);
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
    const box = c.dataset.fit === undefined ? null : c.getBoundingClientRect();
    const w = box ? Math.round(box.width) : +c.getAttribute('width');
    const h = box ? Math.round(box.height) : +c.getAttribute('height');
    if (!w || !h) continue;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const { art: kind, id } = c.dataset;
    c.removeAttribute('data-art');
    ART[kind](g, id, w, h);
  }
}
