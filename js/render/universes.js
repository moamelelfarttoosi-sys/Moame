// Living backdrops. Each universe has a `still` part, painted once per size
// into a cached canvas, and a `live` part drawn over it every frame. Both know
// only the size, the clock and a handful of numbers about the run (`s`), so
// the same code fills the whole window in play and a small card in the menu.
//   s.t seconds   s.heat 0..1   s.combo   s.wave list of energy waves
//   s.left 0..1 of the clock    s.depth rows    s.done 0..1 of the wall
//   s.boss { x, hp, hurt }      s.ball { x, y } 0..1    s.seed   s.world
import { vista } from './vista.js';
import { THEMES, mix, rgba, lighten, darken } from './theme.js';
import { GLAZES } from '../data/bricks.js';
import { makeRng } from '../core/rng.js';
import { makeCanvas, roundRect } from './sprites.js';
import { paintScene } from './scene.js';
import { UNIVERSES } from '../data/universes.js';

const TAU = Math.PI * 2;
const { sin, cos, min, max, floor } = Math;
const frac = v => v - floor(v);
const hash = i => frac(sin(i * 127.1 + 11.7) * 43758.5453);
const grad = (g, x0, y0, x1, y1, ...stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c));
  return f;
};
const dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
const poly = (g, pts, c) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fillStyle = c; g.fill(); };
const starPath = (g, x, y, r, n = 5, k = 0.45, a = -Math.PI / 2) => {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * k : r; const b = a + (i / (n * 2)) * TAU; g.lineTo(x + cos(b) * q, y + sin(b) * q); }
  g.closePath();
};

// Drifting specks: snow, embers, dust, fireflies. Positions follow from the
// index and the clock, so nothing is stored or allocated.
function motes(g, w, h, t, n, { color, size = 2, vx = 0, vy = -20, sway = 14, glow = 0, seed = 0, twinkle = 0, from = 0, to = 1 }) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = hash(i + seed);
    const b = hash(i * 1.7 + 50 + seed);
    const d = 0.5 + b; // nearer specks are larger and faster
    const x = (((a * w + vx * d * t + sin(t * 0.8 + i) * sway) % (w + 20)) + w + 20) % (w + 20) - 10;
    const y = h * from + (((b * h * 3.7 + vy * d * t) % (h * (to - from))) + h * (to - from)) % (h * (to - from));
    const k = twinkle ? 0.35 + 0.65 * max(0, sin(t * twinkle * (0.6 + a) + i * 2.1)) : 1;
    const r = size * d;
    g.globalAlpha = k;
    if (glow) { g.globalAlpha = k * 0.22; g.beginPath(); g.arc(x, y, r * glow, 0, TAU); g.fill(); g.globalAlpha = k; }
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}

function cloud(g, x, y, s, c) {
  g.fillStyle = c;
  g.beginPath();
  for (const [dx, dy, r] of [[-0.9, 0.1, 0.42], [-0.35, -0.18, 0.55], [0.3, -0.05, 0.5], [0.85, 0.14, 0.36]]) { g.moveTo(x + (dx + r) * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
  g.rect(x - s * 0.95, y + s * 0.05, s * 1.85, s * 0.44);
  g.fill();
}

const aurora = (g, w, h, t, a, c1 = '#5affc0', c2 = '#b07aff') => {
  if (a <= 0.01) return;
  for (let k = 0; k < 2; k++) {
    const n = 14;
    g.beginPath();
    const y = i => h * (0.2 + k * 0.1) + sin(t * 0.35 + i * 0.6 + k * 2) * h * 0.06 + sin(t * 0.21 + i * 0.27) * h * 0.05;
    for (let i = 0; i <= n; i++) g.lineTo((i / n) * w, y(i));
    for (let i = n; i >= 0; i--) g.lineTo((i / n) * w, y(i) + h * (0.2 + 0.05 * sin(t * 0.5 + i)));
    g.fillStyle = grad(g, 0, h * 0.12, 0, h * 0.55, rgba(k ? c2 : c1, 0), rgba(k ? c2 : c1, 0.34 * a), rgba(k ? c2 : c1, 0));
    g.fill();
  }
};

// ---- The town: each district has its own weather --------------------------
const WEATHER = [
  (g, w, h, s) => { smoke(g, w, h, s, '#ffd0a0'); motes(g, w, h, s.t, 34, { color: '#ffb347', size: 1.8, vy: -34 - s.heat * 60, glow: 3.5, twinkle: 2 }); },
  (g, w, h, s) => { aurora(g, w, h, s.t, 0.45 + s.heat * 0.5, '#c8fff2', '#8fd0ff'); motes(g, w, h, s.t, 60, { color: '#ffffff', size: 1.9, vy: 32, vx: -18, sway: 24 }); },
  (g, w, h, s) => { smoke(g, w, h, s, '#ff9fb0'); field(g, w, h, s); },
  (g, w, h, s) => { motes(g, w, h, s.t, 26, { color: '#ffe59a', size: 1.9, vy: -6, sway: 40, glow: 5, twinkle: 1.4, from: 0.4 }); shooting(g, w, h, s.t); },
  (g, w, h, s) => { lava(g, w, h, s); motes(g, w, h, s.t, 46, { color: '#ff7a2a', size: 1.7, vy: -60 - s.heat * 80, glow: 3, twinkle: 3 }); },
  (g, w, h, s) => { aurora(g, w, h, s.t, 0.8); motes(g, w, h, s.t, 70, { color: '#ffffff', size: 2.1, vy: 40, vx: -26, sway: 24 }); },
  (g, w, h, s) => { rain(g, w, h, s); },
  (g, w, h, s) => { rays(g, w * 0.24, h * 0.42, max(w, h), s.t * 0.04, 'rgba(255,240,190,.07)', 9); motes(g, w, h, s.t, 40, { color: '#ffe9b0', size: 1.5, vy: -5, vx: 8, sway: 20, twinkle: 1 }); },
  (g, w, h, s) => { motes(g, w, h, 0, 60, { color: '#ffffff', size: 1.1, twinkle: 0, sway: 0, to: 0.7 }); shooting(g, w, h, s.t); shooting(g, w, h, s.t + 3.7); },
  (g, w, h, s) => { beams(g, w, h, s, '#fff1d9'); motes(g, w, h, s.t, 40, { color: '#ffd36b', size: 2, vy: 46, sway: 30, twinkle: 2 }); },
];
function smoke(g, w, h, s, c) {
  for (let i = 0; i < 9; i++) {
    const f = frac(s.t * 0.045 + i / 9);
    g.fillStyle = rgba(c, 0.13 * (1 - f) * min(1, f * 6));
    g.beginPath();
    g.arc(w * (0.12 + ((i * 37) % 80) / 100) + sin(f * 5 + i) * 26 * f + f * 40, h * (0.62 - f * 0.5), h * (0.012 + f * 0.05), 0, TAU);
    g.fill();
  }
}
function field(g, w, h, s) { // iron filings show the pull
  g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = hash(i) * w;
    const y = hash(i + 9) * h * 0.7;
    const a = sin(s.t * 0.4 + x * 0.006) * 1.4 + y * 0.004 + s.heat * 2;
    g.strokeStyle = rgba('#ffb7c4', 0.16 + 0.16 * sin(s.t + i));
    g.beginPath();
    g.moveTo(x - cos(a) * 9, y - sin(a) * 9);
    g.lineTo(x + cos(a) * 9, y + sin(a) * 9);
    g.stroke();
  }
}
function shooting(g, w, h, t) {
  const f = frac(t / 7.3);
  if (f > 0.09) return;
  const k = f / 0.09;
  const n = floor(t / 7.3);
  const x = w * (0.2 + hash(n) * 0.7) - k * w * 0.25;
  const y = h * (0.06 + hash(n + 4) * 0.2) + k * h * 0.14;
  g.strokeStyle = `rgba(255,255,255,${0.8 * sin(k * Math.PI)})`;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.07, y - h * 0.04);
  g.stroke();
}
function lava(g, w, h, s) {
  const p = 0.24 + 0.1 * sin(s.t * 1.3) + s.heat * 0.25;
  g.fillStyle = grad(g, 0, h, 0, h * 0.55, `rgba(255,96,20,${p})`, 'rgba(255,96,20,0)');
  g.fillRect(0, h * 0.55, w, h * 0.45);
}
function rain(g, w, h, s) {
  g.lineWidth = 1.5;
  for (let i = 0; i < 44; i++) {
    const v = 0.6 + hash(i) * 0.7;
    const x = hash(i * 3) * w * 1.1;
    const y = frac(hash(i + 20) + s.t * v) * h * 1.1;
    g.strokeStyle = i % 3 ? 'rgba(61,240,216,.3)' : 'rgba(255,63,142,.4)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y + 20 * v);
    g.stroke();
  }
}
function rays(g, x, y, r, a, c, n) {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const b = a + (i / n) * TAU;
    g.moveTo(x, y);
    g.lineTo(x + cos(b) * r, y + sin(b) * r);
    g.lineTo(x + cos(b + TAU / n / 2) * r, y + sin(b + TAU / n / 2) * r);
  }
  g.fill();
}
function beams(g, w, h, s, c) {
  for (const [x, p] of [[0.1, 0], [0.9, 2]]) {
    const a = -Math.PI / 2 + (x < 0.5 ? 0.35 : -0.35) + sin(s.t * 0.6 + p) * 0.35;
    const L = h * 1.2;
    poly(g, [[w * x, h], [w * x + cos(a - 0.07) * L, h + sin(a - 0.07) * L], [w * x + cos(a + 0.07) * L, h + sin(a + 0.07) * L]], rgba(c, 0.09));
  }
}

const STILL = {
  town: (g, w, h, s) => paintScene(g, w, h, s.world),
  ascent() {}, // all of it moves

  clockwork(g, w, h) {
    g.fillStyle = grad(g, 0, 0, w * 0.4, h, '#2c4648', '#16282b', '#0a1416');
    g.fillRect(0, 0, w, h);
    const u = max(60, min(w, h) * 0.16);
    g.strokeStyle = 'rgba(199,154,69,.16)'; // riveted plates
    g.lineWidth = 2;
    for (let y = 0; y < h; y += u) for (let x = (floor(y / u) % 2) * -u * 0.7; x < w; x += u * 1.4) {
      g.strokeRect(x, y, u * 1.4, u);
      for (const [a, b] of [[8, 8], [u * 1.4 - 8, 8], [8, u - 8], [u * 1.4 - 8, u - 8]]) dot(g, x + a, y + b, 2.4, 'rgba(225,180,90,.3)');
    }
  },

  // A collage: two districts of the town cut out of each other's paper.
  carnival(g, w, h, s) {
    const rng = makeRng(floor(s.seed) + 5);
    const pick = () => THEMES[rng.int(THEMES.length)];
    const [A, B] = [pick(), pick()];
    g.fillStyle = A.sky[1];
    g.fillRect(0, 0, w, h);
    const u = min(w, h);
    rays(g, w * rng.range(0.25, 0.75), h * 0.46, w + h, rng.range(0, 3), rgba(B.sun, 0.35), 14);
    g.fillStyle = rgba(A.sky[0], 0.35); // printer's dots
    const step = max(9, u * 0.022);
    for (let y = 0; y < h * 0.7; y += step) for (let x = (floor(y / step) % 2) * step * 0.5; x < w; x += step) { const r = step * 0.46 * (1 - y / (h * 0.7)); if (r > 0.6) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }
    const sheet = (y, amp, c, n) => { // torn sheets, white at the tear
      for (const [o, k] of [[0, '#fff6e2'], [u * 0.013, c]]) {
        g.beginPath();
        g.moveTo(0, h);
        for (let i = 0; i <= n; i++) g.lineTo((i / n) * w, y + o + sin(i * 0.9 + amp) * u * 0.06 + (hash(i * 3 + amp) - 0.5) * u * 0.024);
        g.lineTo(w, h);
        g.fillStyle = k;
        g.fill();
      }
    };
    sheet(h * 0.58, rng.range(0, 6), B.layers[0], 40);
    for (let i = 0; i < 5; i++) { // cut-out houses, kilns and trees from anywhere
      const x = w * (0.08 + i * 0.21 + rng.range(-0.04, 0.04));
      const s2 = u * rng.range(0.14, 0.24);
      const c = rng.pick([A.layers[1], B.layers[1], GLAZES[rng.int(6)]]);
      const y = h * 0.74;
      const shape = rng.int(4);
      for (const [o, k] of [[u * 0.008, '#fff6e2'], [0, c]]) {
        g.beginPath();
        if (shape === 0) { g.moveTo(x - s2 * 0.4 - o, y); g.lineTo(x - s2 * 0.4 - o, y - s2); g.lineTo(x, y - s2 * 1.5 - o); g.lineTo(x + s2 * 0.4 + o, y - s2); g.lineTo(x + s2 * 0.4 + o, y); }
        if (shape === 1) { g.moveTo(x - s2 * 0.45 - o, y); g.quadraticCurveTo(x - s2 * 0.5 - o, y - s2, x - s2 * 0.14 - o, y - s2 * 1.5 - o); g.lineTo(x + s2 * 0.14 + o, y - s2 * 1.5 - o); g.quadraticCurveTo(x + s2 * 0.5 + o, y - s2, x + s2 * 0.45 + o, y); }
        if (shape === 2) { g.moveTo(x - s2 * 0.4 - o, y); g.lineTo(x, y - s2 * 1.7 - o); g.lineTo(x + s2 * 0.4 + o, y); }
        if (shape === 3) { g.arc(x, y - s2 * 0.7, s2 * 0.5 + o, 0, TAU); g.rect(x - s2 * 0.06, y - s2 * 0.4, s2 * 0.12, s2 * 0.4); }
        g.fillStyle = k;
        g.fill();
      }
    }
    sheet(h * 0.72, rng.range(0, 6), A.layers[1], 50);
    sheet(h * 0.86, rng.range(0, 6), B.layers[2], 60);
  },

  theatre(g, w, h, s) {
    const tint = THEMES[s.world].light;
    g.fillStyle = grad(g, 0, 0, 0, h, '#0b0e13', '#141821', '#08090d');
    g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w / 2, h * 0.34, 0, w / 2, h * 0.34, max(w, h) * 0.55);
    glow.addColorStop(0, rgba(tint, 0.3));
    glow.addColorStop(1, rgba(tint, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    const fold = max(16, w * 0.03);
    const side = max(w * 0.13, 34);
    for (const m of [0, 1]) { // curtains gathered to the sides
      g.save();
      if (m) { g.translate(w, 0); g.scale(-1, 1); }
      for (let x = 0; x < side; x += fold) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + fold, 0);
        g.quadraticCurveTo(x + fold * (1 - x / side) * 1.2, h * 0.5, x * 0.45 + fold, h * 0.92);
        g.lineTo(x * 0.45, h * 0.92);
        g.quadraticCurveTo(x * 0.7, h * 0.5, x, 0);
        g.fillStyle = grad(g, x, 0, x + fold, 0, '#0b0f22', '#2d3870', '#0b0f22');
        g.fill();
      }
      g.fillStyle = '#d9a441';
      g.fillRect(0, h * 0.55, side * 0.62, max(5, h * 0.008));
      g.restore();
    }
    const n = max(5, floor(w / 120)); // the valance
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.moveTo((i / n) * w, 0);
      g.quadraticCurveTo(((i + 0.5) / n) * w, h * 0.14, ((i + 1) / n) * w, 0);
      g.fillStyle = i % 2 ? '#1f2752' : '#2d3870';
      g.fill();
      g.strokeStyle = '#d9a441';
      g.lineWidth = 3;
      g.stroke();
    }
  },

  office(g, w, h, s) {
    g.fillStyle = grad(g, 0, 0, w, h, '#1c5299', '#123c78', '#0c2c5c');
    g.fillRect(0, 0, w, h);
    const u = 22;
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = k ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.07)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0.5; x < w; x += u * (k ? 5 : 1)) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = 0.5; y < h; y += u * (k ? 5 : 1)) { g.moveTo(0, y); g.lineTo(w, y); }
      g.stroke();
    }
    const rng = makeRng(floor(s.seed) + 3);
    g.strokeStyle = 'rgba(255,255,255,.5)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) { // working drawings of the town's kilns
      const x = w * ((i % 2 ? 0.84 : 0.14) + rng.range(-0.05, 0.05));
      const y = h * (0.3 + floor(i / 2) * 0.3);
      const k = min(w, h) * rng.range(0.09, 0.13);
      g.beginPath();
      g.moveTo(x - k * 0.5, y);
      g.bezierCurveTo(x - k * 0.7, y - k * 0.8, x - k * 0.2, y - k, x - k * 0.18, y - k * 1.7);
      g.lineTo(x + k * 0.18, y - k * 1.7);
      g.bezierCurveTo(x + k * 0.2, y - k, x + k * 0.7, y - k * 0.8, x + k * 0.5, y);
      g.closePath();
      g.stroke();
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(x, y + 8);
      g.lineTo(x, y - k * 1.85);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(x - k * 0.5, y + 12);
      g.lineTo(x + k * 0.5, y + 12);
      for (const d of [-1, 1]) { g.moveTo(x + d * k * 0.5, y + 7); g.lineTo(x + d * k * 0.5, y + 17); }
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.font = `600 ${max(9, k * 0.14)}px "Instrument Sans", sans-serif`;
      g.textAlign = 'center';
      g.fillText(`${rng.range(2, 9).toFixed(2)} m`, x, y + 28);
    }
  },

  phosphor(g, w, h) {
    g.fillStyle = grad(g, 0, 0, 0, h, '#03110d', '#062a1f', '#020a08');
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(125,255,191,.025)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
  },

  glasshouse(g, w, h, s) {
    g.fillStyle = grad(g, 0, 0, 0, h, '#2b2742', '#1b1830', '#0e0c1c');
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,180,225,.1)'; // stone courses
    g.lineWidth = 2;
    const u = max(26, h * 0.05);
    for (let y = 0, r = 0; y < h; y += u, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); for (let x = (r % 2) * u; x < w; x += u * 2) { g.moveTo(x, y); g.lineTo(x, y + u); } g.stroke(); }
    const rng = makeRng(floor(s.seed) + 9);
    const n = w > h ? 4 : 2; // lancet windows, coloured by the day
    for (let i = 0; i < n; i++) {
      const x = w * (n === 4 ? [0.07, 0.19, 0.81, 0.93][i] : [0.08, 0.92][i]);
      const ww = max(36, min(w, h) * 0.085);
      const y0 = h * 0.2;
      const y1 = h * 0.8;
      g.save();
      g.beginPath();
      g.moveTo(x - ww / 2, y1);
      g.lineTo(x - ww / 2, y0 + ww);
      g.quadraticCurveTo(x - ww / 2, y0, x, y0 - ww * 0.4);
      g.quadraticCurveTo(x + ww / 2, y0, x + ww / 2, y0 + ww);
      g.lineTo(x + ww / 2, y1);
      g.closePath();
      g.lineWidth = 9;
      g.strokeStyle = '#4d4768';
      g.stroke();
      g.clip();
      const c = ww / 2.2;
      for (let y = y0 - ww; y < y1; y += c) for (let q = -2; q < 3; q++) {
        poly(g, [[x + q * c, y], [x + (q + 0.5) * c, y + c / 2], [x + q * c, y + c], [x + (q - 0.5) * c, y + c / 2]], mix(GLAZES[rng.int(6)], '#ffffff', 0.12));
        poly(g, [[x + (q + 0.5) * c, y + c / 2], [x + (q + 1) * c, y + c], [x + (q + 0.5) * c, y + c * 1.5], [x + q * c, y + c]], GLAZES[rng.int(6)]);
      }
      g.lineWidth = 2;
      g.strokeStyle = '#141020';
      g.beginPath();
      for (let k = -20; k < 60; k++) { g.moveTo(x - ww, y0 + k * c); g.lineTo(x + ww, y0 + k * c + ww * 2); g.moveTo(x + ww, y0 + k * c); g.lineTo(x - ww, y0 + k * c + ww * 2); }
      g.stroke();
      g.fillStyle = 'rgba(14,10,28,.28)';
      g.fillRect(x - ww, 0, ww * 2, h);
      g.restore();
    }
  },

  tent(g, w, h) {
    g.fillStyle = grad(g, 0, 0, 0, h, '#120d3c', '#261c6b', '#0d0930');
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { // striped canvas gathered at the top
      const a = (i / 18) * 2.4 - 1.2;
      const b = ((i + 1) / 18) * 2.4 - 1.2;
      const L = h * 1.5;
      poly(g, [[w / 2, -h * 0.25], [w / 2 + Math.tan(a) * L, L], [w / 2 + Math.tan(b) * L, L]], i % 2 ? 'rgba(110,80,200,.2)' : 'rgba(10,6,40,.35)');
    }
  },
};

const LIVE = {
  town: (g, w, h, s) => WEATHER[s.world]?.(g, w, h, s),

  // The camera climbs with the rows: roofs, clouds, blue, aurora, stars, beyond.
  ascent(g, w, h, s) {
    const d = s.depth;
    const SKY = [[0, '#40244e', '#f08a5a'], [12, '#6a4a86', '#ffc49a'], [28, '#1d4f9a', '#8fd0ee'], [46, '#123063', '#4f8fd0'], [66, '#071736', '#1f4a74'], [90, '#060614', '#2a1a54'], [120, '#1c0a30', '#d08a3a'], [999, '#1c0a30', '#d08a3a']];
    const i = max(0, SKY.findLastIndex(k => d >= k[0]));
    const j = min(SKY.length - 1, i + 1);
    const f = min(1, (d - SKY[i][0]) / (SKY[j][0] - SKY[i][0]));
    g.fillStyle = grad(g, 0, 0, 0, h, mix(SKY[i][1], SKY[j][1], f), mix(SKY[i][2], SKY[j][2], f));
    g.fillRect(0, 0, w, h);
    const u = min(w, h);
    const up = d * u * 0.035; // how far the ground has dropped away
    const night = min(1, max(0, (d - 40) / 26));
    if (night) motes(g, w, h, s.t, 90, { color: `rgba(255,255,255,${night})`, size: 1.1, vy: 5 + s.heat * 40, sway: 0, twinkle: 1.2 });
    aurora(g, w, h, s.t, min(1, max(0, (d - 58) / 10)) * max(0, 1 - (d - 92) / 14));
    if (d > 84) { // planets come over the horizon
      const k = min(1, (d - 84) / 18);
      const px = w * 0.8;
      const py = h * (1.25 - k * 0.75);
      dot(g, px, py, u * 0.13, '#c98f7a');
      g.fillStyle = 'rgba(40,10,40,.35)';
      g.beginPath();
      g.arc(px + u * 0.03, py + u * 0.02, u * 0.13, -0.8, 2.3);
      g.fill();
      g.strokeStyle = 'rgba(255,230,184,.7)';
      g.lineWidth = u * 0.016;
      g.beginPath();
      g.ellipse(px, py, u * 0.23, u * 0.05, -0.3, 0.35, Math.PI - 0.35);
      g.stroke();
    }
    if (d > 112) { // the lit gate at the top of the map
      const k = min(1, (d - 112) / 14);
      rays(g, w / 2, h * 0.3, w + h, s.t * 0.05, `rgba(255,214,120,${0.13 * k})`, 16);
      dot(g, w / 2, h * 0.3, u * 0.12 * k, '#fff0c0');
    }
    const roof = h * 0.74 + up;
    if (roof < h * 1.5) for (let k = 0; k < 3; k++) for (let q = -1; q < 8; q++) {
      const x = w * (q / 6 + hash(q + k * 9) * 0.08);
      const s2 = u * (0.13 + k * 0.04);
      const y = roof + k * h * 0.07 + hash(q * 3 + k) * h * 0.05;
      poly(g, [[x - s2, h * 2], [x - s2, y], [x, y - s2 * (0.35 + hash(q + k) * 0.3)], [x + s2, y], [x + s2, h * 2]], ['#594273', '#323845', '#331630'][k]);
      g.fillStyle = 'rgba(255,205,120,.8)';
      for (const wx of [-0.45, 0.2]) if (hash(q * 5 + k + wx) > 0.45) g.fillRect(x + s2 * wx, y + s2 * 0.18, s2 * 0.2, s2 * 0.28);
      g.fillStyle = ['#594273', '#323845', '#331630'][k];
      if (q % 2) g.fillRect(x + s2 * 0.45, y - s2 * 0.5, s2 * 0.2, s2 * 0.5); // chimneys
    }
    const thick = max(0, 1 - Math.abs(d - 18) / 26);
    for (let k = 0; k < 11; k++) { // clouds slide down past you
      const z = 0.5 + hash(k) * 0.9;
      const y = frac(hash(k + 3) + d * 0.04 * z + s.t * 0.012 * z) * h * 1.5 - h * 0.25;
      if (thick > hash(k + 7) * 0.7) cloud(g, frac(hash(k + 5) + s.t * 0.006 * z) * w * 1.3 - w * 0.15, y, u * 0.13 * z, `rgba(255,${230 - k * 3},${220 - k * 4},${0.4 * thick})`);
    }
    if (d < 48) for (let k = 0; k < 4; k++) { // birds
      const x = frac(hash(k + 30) + s.t * 0.03) * w * 1.2 - w * 0.1;
      const y = h * (0.14 + hash(k + 31) * 0.4) + sin(s.t + k) * 10;
      const f2 = sin(s.t * 7 + k * 2) * 5;
      g.strokeStyle = 'rgba(40,16,40,.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - 9, y - f2);
      g.quadraticCurveTo(x - 4, y - 4, x, y);
      g.quadraticCurveTo(x + 4, y - 4, x + 9, y - f2);
      g.stroke();
    }
  },

  // Inside the clock. Everything turns with the time that is left.
  clockwork(g, w, h, s) {
    const late = s.left === null ? 0 : max(0, 1 - s.left / 0.2);
    const t = s.t;
    const u = min(w, h);
    const turn = t * (0.18 + late * 0.9);
    for (const [x, y, r, n, d, c] of [[0.02, 0.24, 0.3, 18, 1, '#8a6a2e'], [0.98, 0.7, 0.36, 22, -0.8, '#7a5c28'], [0.13, 0.72, 0.18, 12, -1.6, '#a88238'], [0.9, 0.2, 0.2, 14, 1.4, '#94732f'], [0.24, 0.98, 0.15, 10, 2, '#b8924a']]) {
      gear(g, w * x, h * y, u * r, n, turn * d, late ? mix(c, '#b56b36', late * 0.5) : c);
    }
    dial(g, w / 2, h * 0.47, u * 0.4, s, late);
    const a = sin(t * (2 + late * 3)) * 0.35; // pendulum
    const px = w * 0.5;
    g.strokeStyle = '#b8924a';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(px, h * 0.47);
    g.lineTo(px + sin(a) * h * 0.4, h * 0.47 + cos(a) * h * 0.4);
    g.stroke();
    dot(g, px + sin(a) * h * 0.4, h * 0.47 + cos(a) * h * 0.4, u * 0.045, '#d9ab55');
    if (s.frozen) motes(g, w, h, 0, 50, { color: '#d8f8ff', size: 2.2, vy: 0, sway: 0 });
    else motes(g, w, h, t, 24, { color: '#ffd98a', size: 1.5, vy: 26 + late * 90, sway: 8, twinkle: 2 });
    if (late) {
      const p = late * (0.5 + 0.5 * sin(t * 6.28));
      const f = g.createRadialGradient(w / 2, h / 2, u * 0.3, w / 2, h / 2, max(w, h) * 0.7);
      f.addColorStop(0, 'rgba(229,72,45,0)');
      f.addColorStop(1, `rgba(229,72,45,${0.4 * p})`);
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);
    }
  },

  carnival(g, w, h, s) {
    const u = min(w, h);
    const rng = makeRng(floor(s.seed) + 40);
    for (let i = 0; i < 9; i++) { // charms on strings
      const x = w * ((i + 0.5) / 9) + rng.range(-10, 10);
      const L = h * rng.range(0.08, 0.36);
      const a = sin(s.t * rng.range(0.7, 1.3) + i) * 0.12 + s.jolt * sin(s.t * 9 + i) * 0.2;
      const r = u * rng.range(0.024, 0.042);
      const kind = rng.int(4);
      const c = GLAZES[rng.int(6)];
      g.save();
      g.translate(x, -4);
      g.rotate(a);
      g.strokeStyle = 'rgba(255,246,226,.75)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, L);
      g.stroke();
      g.translate(0, L + r);
      g.scale(cos(s.t * 0.9 + i * 1.3), 1); // turning on its string
      for (const [k, q] of [[1.22, '#fff6e2'], [1, c]]) {
        g.fillStyle = q;
        if (kind === 0) { starPath(g, 0, 0, r * k); g.fill(); }
        if (kind === 1) { g.beginPath(); g.arc(0, 0, r * k, 0.5, TAU - 0.5); g.quadraticCurveTo(-r * 0.1 * k, 0, r * 0.88 * k, r * 0.48 * k); g.fill(); }
        if (kind === 2) { g.beginPath(); g.ellipse(0, 0, r * k, r * 0.55 * k, 0, 0, TAU); g.moveTo(-r * 0.8 * k, 0); g.lineTo(-r * 1.5 * k, -r * 0.5 * k); g.lineTo(-r * 1.5 * k, r * 0.5 * k); g.fill(); }
        if (kind === 3) { roundRect(g, -r * 0.7 * k, -r * k, r * 1.4 * k, r * 2 * k, r * 0.2); g.fill(); }
      }
      g.restore();
    }
    for (let i = 0; i < 22; i++) { // paper scraps
      const z = 0.5 + hash(i) * 0.8;
      const x = frac(hash(i + 8) + sin(s.t * 0.3 + i) * 0.03) * w;
      const y = frac(hash(i + 2) + s.t * 0.035 * z) * h * 1.1 - 20;
      const a = s.t * z * 1.6 + i;
      const r = 6 * z;
      poly(g, [[x + cos(a) * r, y + sin(a) * r * 0.5], [x - sin(a) * r, y + cos(a) * r * 0.6], [x - cos(a) * r, y - sin(a) * r * 0.5], [x + sin(a) * r, y - cos(a) * r * 0.6]], i % 4 ? GLAZES[i % 6] : '#fff6e2');
    }
  },

  // Footlights, two spots and a house full of heads.
  theatre(g, w, h, s) {
    const u = min(w, h);
    const f = s.field;
    const bx = s.boss ? f.x + (s.boss.x / 720) * f.w : w / 2 + sin(s.t * 0.5) * w * 0.12;
    const by = s.boss ? f.y + f.h * 0.22 : h * 0.3;
    const hurt = s.boss?.hurt ?? 0;
    for (const x of [w * 0.12, w * 0.88]) {
      const dx = bx - x;
      const n = Math.hypot(dx, by) || 1;
      const k = u * 0.16;
      const c = rgba(hurt > 0 ? '#ffffff' : THEMES[s.world].light, 0.13 + hurt * 0.2);
      poly(g, [[x, -10], [bx - (by / n) * k, by + (dx / n) * k], [bx + (dx / n) * k * 1.4, by + (by / n) * k * 1.4], [bx + (by / n) * k, by - (dx / n) * k]], c);
    }
    motes(g, w, h, s.t, 24, { color: 'rgba(255,220,160,.7)', size: 1.3, vy: -7, sway: 24, twinkle: 1 });
    const cheer = min(1, s.combo / 24 + s.jolt + (s.boss && s.boss.hp <= 0 ? 1 : 0));
    const r = max(13, u * 0.03);
    for (let row = 0; row < 2; row++) for (let i = -1, n = w / (r * 2.3); i < n + 1; i++) {
      const x = (i + row * 0.5) * r * 2.3;
      const b = max(0, sin(s.t * (3 + hash(i) * 3) + i)) * cheer * r * 0.9;
      const y = h - r * (1.7 - row) - b;
      g.fillStyle = row ? '#040507' : '#0d1015';
      g.beginPath();
      g.arc(x, y, r * 0.72, 0, TAU);
      g.rect(x - r, y + r * 0.6, r * 2, r * 3);
      g.fill();
      if (cheer > 0.3 && (i * 7 + row) % 5 === 0) { g.fillRect(x - r * 1.1, y - r * 1.3, r * 0.34, r * 2); g.fillRect(x + r * 0.7, y - r * 1.3, r * 0.34, r * 2); }
    }
    const n = max(6, floor(w / 90));
    for (let i = 0; i < n; i++) dot(g, ((i + 0.5) / n) * w, h - r * 3.4, 4, rgba('#ffe0a0', 0.6 + 0.4 * sin(s.t * 5 + i * 2)));
  },

  office(g, w, h, s) {
    const u = min(w, h);
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 2;
    for (const [x, y, r, o] of [[0.1, 0.62, 0.13, 0], [0.92, 0.36, 0.16, 4]]) { // compasses at work
      const f = frac((s.t + o) / 9);
      const a = min(1, f / 0.7) * TAU;
      const cx = w * x;
      const cy = h * y;
      const R = u * r;
      g.globalAlpha = f > 0.85 ? (1 - f) / 0.15 : 1;
      g.beginPath();
      g.arc(cx, cy, R, 0, a);
      g.stroke();
      const ex = cx + cos(a) * R;
      const ey = cy + sin(a) * R;
      const tx = (cx + ex) / 2;
      const ty = (cy + ey) / 2 - R * 1.2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(tx, ty);
      g.lineTo(ex, ey);
      g.stroke();
      dot(g, tx, ty, 4, '#fff');
      g.globalAlpha = 1;
    }
    const f = frac(s.t / 6); // a dimension line being drawn
    const y = h * 0.93;
    const x0 = w * 0.08;
    const x1 = x0 + w * 0.84 * min(1, f * 1.6);
    g.beginPath();
    g.moveTo(x0, y - 7);
    g.lineTo(x0, y + 7);
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.moveTo(x1, y - 7);
    g.lineTo(x1, y + 7);
    g.stroke();
    if (s.done > 0) { // progress as a hatched section
      g.lineWidth = 1.5;
      g.beginPath();
      for (let x = x0; x < x0 + w * 0.84 * s.done; x += 9) { g.moveTo(x, y + 14); g.lineTo(x + 8, y + 4); }
      g.stroke();
    }
  },

  phosphor(g, w, h, s) {
    const c = '#7dffbf';
    const hz = h * 0.62;
    g.strokeStyle = rgba(c, 0.32);
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = -9; i <= 9; i++) { g.moveTo(w / 2 + i * w * 0.05, hz); g.lineTo(w / 2 + i * w * 0.24, h); }
    for (let i = 0; i < 9; i++) { const f = frac(i / 9 + s.t * (0.09 + s.heat * 0.25)); const y = hz + (h - hz) * f * f; g.moveTo(0, y); g.lineTo(w, y); }
    g.stroke();
    g.lineWidth = 2.5; // the trace follows your combo
    for (const [a, o] of [[0.25, 5], [0.9, 0]]) {
      g.strokeStyle = rgba(c, a);
      g.beginPath();
      const amp = h * (0.02 + min(0.09, s.combo * 0.003) + s.jolt * 0.06);
      for (let x = 0; x <= w; x += 7) { const k = x / w; g.lineTo(x, h * 0.3 + o + sin(k * 26 + s.t * 5) * amp * sin(k * Math.PI) * (0.6 + 0.4 * sin(s.t * 1.3 + k * 60))); }
      g.stroke();
    }
    for (const [x, y, r, v] of [[0.1, 0.2, 0.09, 0.7], [0.9, 0.52, 0.11, -0.5]]) solid(g, w * x, h * y, min(w, h) * r, s.t * v, c);
    const y = frac(s.t / 5) * h * 1.2 - h * 0.1; // refresh band
    g.fillStyle = rgba(c, 0.05);
    g.fillRect(0, y, w, h * 0.07);
  },

  // A rose window that lights up pane by pane as the wall comes down.
  glasshouse(g, w, h, s) {
    const u = min(w, h);
    const cx = w / 2;
    const cy = h * 0.42;
    const R = u * 0.43;
    const rng = makeRng(floor(s.seed) + 21);
    const lit = s.done * 36;
    let n = 0;
    for (const [r0, r1, k] of [[0.14, 0.42, 8], [0.46, 0.74, 12], [0.78, 1, 16]]) for (let i = 0; i < k; i++, n++) {
      const spin = s.t * 0.02 * (k === 12 ? -1 : 1);
      const a = (i / k) * TAU + spin;
      const b = ((i + 0.86) / k) * TAU + spin;
      const on = n < lit ? 1 : 0;
      g.beginPath();
      g.arc(cx, cy, R * r1, a, b);
      g.arc(cx, cy, R * r0, b, a, true);
      g.closePath();
      g.fillStyle = rgba(GLAZES[rng.int(6)], on ? 0.8 + 0.2 * sin(s.t * 2 + n) : 0.24);
      g.fill();
    }
    dot(g, cx, cy, R * 0.11, rgba('#fff0c8', 0.4 + s.done * 0.6));
    g.globalCompositeOperation = 'lighter'; // coloured light falls across the floor
    for (let i = 0; i < 5; i++) {
      const x = w * (0.1 + i * 0.2) + sin(s.t * 0.12 + i) * w * 0.05;
      poly(g, [[x, -10], [x + w * 0.05, -10], [x + w * 0.26, h], [x + w * 0.1, h]], rgba(GLAZES[(i + floor(s.seed)) % 6], 0.09 + s.heat * 0.07));
    }
    g.globalCompositeOperation = 'source-over';
    motes(g, w, h, s.t, 34, { color: 'rgba(255,240,200,.75)', size: 1.4, vy: -5, vx: 5, sway: 26, twinkle: 0.9 });
  },

  // An eye that watches the ball, and opens wide once its secret is out.
  tent(g, w, h, s) {
    const u = min(w, h);
    const cx = w / 2;
    const cy = h * 0.4;
    motes(g, w, h, s.t, 60, { color: '#d9ccff', size: 1.2, vy: 0, sway: 2, twinkle: 1.3 });
    g.strokeStyle = 'rgba(217,204,255,.3)'; // constellations
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 12; i++) { const x = w * hash(i + 60); const y = h * hash(i + 80); g[i % 4 ? 'lineTo' : 'moveTo'](x, y); }
    g.stroke();
    const blink = frac(s.t / 5.2) > 0.96 ? 0.1 : 1;
    const open = (s.solved ? 1 : 0.42 + 0.06 * sin(s.t)) * blink;
    if (s.solved) rays(g, cx, cy, w + h, s.t * 0.1, 'rgba(255,226,140,.12)', 18);
    const R = u * 0.36;
    const lid = () => { g.beginPath(); g.moveTo(cx - R, cy); g.quadraticCurveTo(cx, cy - R * 1.25 * open, cx + R, cy); g.quadraticCurveTo(cx, cy + R * 1.25 * open, cx - R, cy); g.closePath(); };
    g.save();
    lid();
    g.fillStyle = '#efe8ff';
    g.fill();
    g.clip();
    const ix = cx + ((s.ball?.x ?? 0.5) - 0.5) * R * 0.8;
    const iy = cy + ((s.ball?.y ?? 0.5) - 0.4) * R * 0.45;
    dot(g, ix, iy, R * 0.42, s.solved ? '#e6b04a' : '#6a4fd0');
    dot(g, ix, iy, R * 0.32, s.solved ? '#ffd36b' : '#8f7ae8');
    dot(g, ix, iy, R * 0.17, '#120d3c');
    dot(g, ix - R * 0.1, iy - R * 0.12, R * 0.06, '#ffffff');
    g.restore();
    lid();
    g.lineWidth = u * 0.012;
    g.strokeStyle = '#d9b45a';
    g.stroke();
    for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.28; g.beginPath(); g.moveTo(cx + cos(a) * R * 0.78, cy + sin(a) * R * (0.3 + open * 0.55)); g.lineTo(cx + cos(a) * R * 1.0, cy + sin(a) * R * (0.5 + open * 0.55)); g.stroke(); }
    for (let i = 0; i < 6; i++) { // floating candles
      const x = w * [0.07, 0.2, 0.33, 0.67, 0.8, 0.93][i];
      const y = h * (0.78 + 0.06 * sin(i * 2)) + sin(s.t * 0.9 + i * 1.4) * 9;
      const q = u * 0.022;
      g.fillStyle = '#e9dcc0';
      g.fillRect(x - q * 0.5, y, q, q * 3);
      dot(g, x, y - q, q * 2.6, 'rgba(255,190,90,.16)');
      g.beginPath();
      g.ellipse(x, y - q * 0.9, q * 0.4, q * (0.9 + 0.15 * sin(s.t * 11 + i)), 0, 0, TAU);
      g.fillStyle = '#ffd36b';
      g.fill();
    }
  },
};

function gear(g, x, y, r, n, a, c) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const p = (i / n) * TAU;
    const q = TAU / n;
    g.lineTo(cos(p) * r, sin(p) * r);
    g.lineTo(cos(p + q * 0.22) * r * 1.13, sin(p + q * 0.22) * r * 1.13);
    g.lineTo(cos(p + q * 0.5) * r * 1.13, sin(p + q * 0.5) * r * 1.13);
    g.lineTo(cos(p + q * 0.7) * r, sin(p + q * 0.7) * r);
  }
  g.closePath();
  for (let i = 0; i < 5; i++) { const p = (i / 5) * TAU; g.moveTo(cos(p) * r * 0.55 + r * 0.24, sin(p) * r * 0.55); g.arc(cos(p) * r * 0.55, sin(p) * r * 0.55, r * 0.2, 0, TAU, true); }
  g.fillStyle = c;
  g.fill('evenodd');
  g.lineWidth = r * 0.035;
  g.strokeStyle = 'rgba(255,225,150,.28)';
  g.beginPath();
  g.arc(0, 0, r * 0.88, 0, TAU);
  g.stroke();
  dot(g, 0, 0, r * 0.16, darken(c, 0.5));
  dot(g, 0, 0, r * 0.08, lighten(c, 0.3));
  g.restore();
}

function dial(g, x, y, r, s, late) {
  const left = s.left ?? 1;
  g.save();
  g.translate(x, y);
  dot(g, 0, 0, r * 1.06, '#b8924a');
  dot(g, 0, 0, r, '#efe0bd');
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, r * 0.94, -Math.PI / 2, -Math.PI / 2 + TAU * min(1, left));
  g.fillStyle = s.frozen ? '#a9dfe8' : late ? mix('#d9b366', '#c9673a', late) : '#d9b366';
  g.fill();
  g.fillStyle = '#2a2016';
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * TAU); g.fillRect(-r * (i % 5 ? 0.004 : 0.014), -r * 0.96, r * (i % 5 ? 0.008 : 0.028), r * (i % 5 ? 0.05 : 0.12)); g.restore(); }
  for (const [a, L, k] of [[TAU * min(1, left), 0.86, 0.024], [(s.t * (s.frozen ? 0 : 1) * TAU) / 60, 0.62, 0.04]]) {
    g.save();
    g.rotate(a);
    poly(g, [[-r * k, r * 0.1], [-r * k * 0.6, -r * L], [0, -r * (L + 0.06)], [r * k * 0.6, -r * L], [r * k, r * 0.1]], '#2a2016');
    g.restore();
  }
  dot(g, 0, 0, r * 0.06, '#7a5c28');
  g.restore();
}

function solid(g, x, y, r, a, c) { // a turning wireframe octahedron
  const pts = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([X, Y, Z]) => { const q = X * cos(a) - Z * sin(a); const z = X * sin(a) + Z * cos(a); return [x + q * r, y + (Y * 0.94 + z * 0.3) * r]; });
  g.strokeStyle = rgba(c, 0.55);
  g.lineWidth = 1.6;
  g.beginPath();
  for (const [i, j] of [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]]) { g.moveTo(...pts[i]); g.lineTo(...pts[j]); }
  g.stroke();
}

export const restful = () => ({ t: 0, heat: 0, combo: 0, jolt: 0, left: null, depth: 0, done: 0, boss: null, ball: null, solved: false, frozen: false, seed: 1, world: 0, waves: [], field: { x: 0, y: 0, w: 1, h: 1 } });

// One backdrop on one canvas.
export class Living {
  constructor(canvas) {
    this.canvas = canvas;
    this.vista = vista();
    this.g = canvas.getContext('2d');
    this.s = restful();
    this.id = 'town';
    this.calm = false;
    this.wait = 0;
    this.slow = 0;
    this.beat = 1 / 60; // the screen's own rhythm
    this.since = 0;
    this.w = this.h = 0;
  }

  set(id, world = 0, seed = 1) {
    if (this.id === id && this.s.world === world && this.s.seed === seed && this.still) return;
    this.id = id;
    const { t, field } = this.s;
    this.top = 0;
    this.s = { ...restful(), t, field, world, seed };
    this.still = null;
  }

  resize(w, h, dpr) {
    const k = min(1.5, dpr);
    if (this.w === w && this.h === h && this.k === k) return;
    Object.assign(this, { w, h, k, still: null });
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
  }

  // Follow a run. Everything the scenery reacts to is read here.
  watch(sim, field) {
    const { s } = this;
    const near = (k, to, f = 0.08) => { s[k] += (to - s[k]) * f; };
    s.field = field;
    near('heat', sim.mania > 0 ? 1 : (sim.heat / 100) * 0.6);
    near('combo', sim.combo);
    near('depth', sim.stats.depth, 0.03); // a new row glides up rather than jumping
    near('done', sim.progress());
    this.top = Math.max(this.top ?? 0, sim.timeLeft ?? 0, 60);
    s.left = sim.timeLeft === null ? null : sim.timeLeft / this.top;
    s.frozen = sim.frozen > 0;
    s.solved = !!sim.stats.mystery;
    s.boss = sim.boss ? { x: sim.boss.x, hp: sim.boss.hp, hurt: Math.max(0, 1 - sim.boss.hitT * 4) } : null;
    const b = sim.balls[0];
    if (b) s.ball = { x: b.x / 720, y: b.y / 960 };
  }

  // What happened, as light in the scenery. Only the bigger things reach it.
  react(e, field) {
    const at = (color, power) => this.wave(field.x + ((e.x ?? 360) / 720) * field.w, field.y + ((e.y ?? 400) / 960) * field.h, color, power);
    if (e.t === 'combo') at(undefined, 0.25 + e.mult * 0.09);
    else if (e.t === 'struck' && e.perfect) at('#ffe08a', 0.5);
    else if (e.t === 'chain' && e.n >= 6) at('#ffb36b', 0.8);
    else if (e.t === 'mania') at('#ff7a2a', 1);
    else if (e.t === 'milestone' || e.t === 'board' || e.t === 'surprise' || e.t === 'solved' || e.t === 'corners' || e.t === 'cannon') at(undefined, 0.8);
    else if (e.t === 'bossPhase' || e.t === 'surge' || e.t === 'beam') at('#f19858', 0.8);
    else if (e.t === 'bossDown' || e.t === 'won') at(undefined, 1);
    else if (e.t === 'lose') at('#33405a', 0.7);
    else if (e.t === 'explode' || e.t === 'bossHit') this.s.jolt = min(1, this.s.jolt + (this.calm ? 0 : 0.25));
  }

  // Energy spreading outwards from a point in the window.
  wave(x, y, color = UNIVERSES[this.id].accent, power = 1) {
    if (this.calm) return;
    if (this.s.waves.length > 4) this.s.waves.shift();
    this.s.waves.push({ x, y, color, power, t: 0 });
    this.s.jolt = min(1, this.s.jolt + 0.35 * power);
  }

  // Thirty pictures a second are plenty for scenery; fewer on a slow machine.
  frame(dt, force = false) {
    const { s, vista } = this;
    this.beat = max(1 / 125, min(dt || 1, this.beat * 1.0005));
    this.slow += ((dt > this.beat * 1.6 ? 1 : 0) - this.slow) * 0.02;
    // Play comes first: the picture gives up sharpness until frames are on time.
    if ((this.since += dt) > 2.5 && this.slow > 0.2 && vista.on) {
      if (!vista.ease() && this.slow > 0.5) vista.on = false; // already as light as it gets
      this.since = this.slow = 0;
    }
    s.t += dt * (this.calm ? 0.35 : 1);
    s.jolt = max(0, s.jolt - dt * 1.6);
    for (const v of s.waves) v.t += dt;
    if (s.waves[0]?.t > 1.1) s.waves.shift();
    if ((this.wait -= dt) > 0 && !force) return;
    this.wait = this.calm ? 0.12 : this.slow > 0.5 ? 0.066 : 0.031;
    this.draw();
  }

  draw() {
    const { g, w, h, k, s } = this;
    if (!w) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const deep = this.vista.paint(g, this.id, this.canvas.width, this.canvas.height, s);
    if (!deep && !this.still) {
      this.still = makeCanvas(w * k, h * k);
      const c = this.still.getContext('2d');
      c.scale(k, k);
      STILL[this.id](c, w, h, s);
    }
    if (!deep && this.id !== 'ascent') g.drawImage(this.still, 0, 0);
    g.setTransform(k, 0, 0, k, 0, 0);
    if (!deep) LIVE[this.id](g, w, h, s);
    for (const v of s.waves) {
      const f = v.t / 1.1;
      g.beginPath();
      g.arc(v.x, v.y, (1 - (1 - f) ** 2) * max(w, h) * 0.8, 0, TAU);
      g.strokeStyle = rgba(v.color, 0.5 * (1 - f) * min(1, v.power));
      g.lineWidth = 10 + 34 * v.power * (1 - f);
      g.stroke();
    }
  }
}

