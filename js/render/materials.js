// What bricks are made of in each universe. Every painter fills a w × h tile
// with the brick's own colour easy to read, because colour matters to play:
// plain bricks of one colour can be struck out together.
import { mix, rgba, lighten, darken } from './theme.js';
import { roundRect } from './sprites.js';

const TAU = Math.PI * 2;
const vertical = (g, h, a, b) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, a); f.addColorStop(1, b); return f; };
const plate = (g, x, y, w, h, r, c) => { roundRect(g, x, y, w, h, r); g.fillStyle = c; g.fill(); };

export const MATERIALS = {
  // Fired clay under a thick glaze.
  glaze(g, w, h, color) {
    const lip = h * 0.17;
    plate(g, 0, 0, w, h, h * 0.2, darken(color, 0.5));
    plate(g, 0, 0, w, h - lip, h * 0.2, vertical(g, h, lighten(color, 0.16), darken(color, 0.12)));
    g.save();
    g.clip();
    plate(g, h * 0.12, h * 0.1, w - h * 0.24, h * 0.17, h * 0.1, 'rgba(255,255,255,.38)');
    g.beginPath(); // pooled glaze
    g.ellipse(w * 0.8, h * 0.8, w * 0.3, h * 0.28, 0, 0, TAU);
    g.fillStyle = rgba(darken(color, 0.3), 0.35);
    g.fill();
    g.restore();
  },

  // Cut from the mountain: bands of rock with a chipped edge.
  strata(g, w, h, color) {
    const c = h * 0.2;
    const edge = o => { g.beginPath(); for (const [x, y] of [[c, 0], [w * 0.4, o], [w - c, 0], [w, c], [w - o, h * 0.6], [w, h - c], [w - c, h], [w * 0.55, h - o], [c, h], [0, h - c], [o, h * 0.45], [0, c]]) g.lineTo(x, y); g.closePath(); };
    edge(h * 0.05);
    g.fillStyle = darken(color, 0.45);
    g.fill();
    g.save();
    g.clip();
    [[0, lighten(color, 0.3)], [0.2, color], [0.48, darken(color, 0.16)], [0.62, lighten(color, 0.08)], [0.84, darken(color, 0.42)]].forEach(([y, k], i) => {
      g.beginPath();
      g.moveTo(0, h * y);
      for (let x = 0; x <= 6; x++) g.lineTo((x / 6) * w, h * (y + (i ? 0.045 * Math.sin(x * 2.1 + i * 2) : 0)));
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.fillStyle = k;
      g.fill();
    });
    g.restore();
  },

  // An enamel plate held in a brass frame by four rivets.
  brass(g, w, h, color) {
    plate(g, 0, 0, w, h, h * 0.14, '#5e4518');
    plate(g, 0, 0, w, h * 0.9, h * 0.14, vertical(g, h, '#f3d58c', '#a87c2c'));
    plate(g, h * 0.2, h * 0.17, w - h * 0.4, h * 0.56, h * 0.08, darken(color, 0.45));
    plate(g, h * 0.2, h * 0.22, w - h * 0.4, h * 0.51, h * 0.08, vertical(g, h, lighten(color, 0.12), color));
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fillRect(h * 0.28, h * 0.27, w - h * 0.56, h * 0.09);
    for (const [x, y] of [[0.1, 0.1], [-0.1, 0.1], [0.1, 0.8], [-0.1, 0.8]]) { g.beginPath(); g.arc(x > 0 ? h * x : w + h * x, h * y, h * 0.055, 0, TAU); g.fillStyle = '#6d4f1b'; g.fill(); }
  },

  // Card with a torn white edge and printer's dots.
  paper(g, w, h, color) {
    const tear = (o, c) => {
      g.beginPath();
      for (let i = 0; i <= 12; i++) g.lineTo(o + ((w - o * 2) * i) / 12, o + Math.sin(i * 2.7) * h * 0.035 + h * 0.035);
      for (let i = 0; i <= 4; i++) g.lineTo(w - o - Math.sin(i * 3.1) * h * 0.035 - h * 0.035, o + ((h - o * 2) * i) / 4);
      for (let i = 12; i >= 0; i--) g.lineTo(o + ((w - o * 2) * i) / 12, h - o - Math.sin(i * 1.9) * h * 0.035 - h * 0.035);
      for (let i = 4; i >= 0; i--) g.lineTo(o + Math.sin(i * 2.3) * h * 0.035 + h * 0.035, o + ((h - o * 2) * i) / 4);
      g.closePath();
      g.fillStyle = c;
      g.fill();
    };
    g.save();
    g.translate(0, h * 0.07);
    tear(0, 'rgba(10,4,24,.5)');
    g.restore();
    tear(0, '#fff6e2');
    tear(h * 0.1, color);
    g.save();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.24)';
    for (let x = 0, i = 0; x < w * 0.62; x += h * 0.16, i++) for (let y = (i % 2) * h * 0.08; y < h; y += h * 0.16) { g.beginPath(); g.arc(x, y, h * 0.05 * (1 - x / (w * 0.62)), 0, TAU); g.fill(); }
    g.restore();
  },

  // Black stone with light leaking out of the seam.
  onyx(g, w, h, color) {
    plate(g, 0, 0, w, h, h * 0.12, '#07030a');
    plate(g, 0, 0, w, h * 0.88, h * 0.12, vertical(g, h, '#43303f', '#1a0e18'));
    const gem = (m, c) => { g.beginPath(); for (const [x, y] of [[h * 0.3 + m, h * 0.44], [h * 0.55 + m, h * 0.2 + m], [w - h * 0.55 - m, h * 0.2 + m], [w - h * 0.3 - m, h * 0.44], [w - h * 0.55 - m, h * 0.68 - m], [h * 0.55 + m, h * 0.68 - m]]) g.lineTo(x, y); g.closePath(); g.fillStyle = c; g.fill(); };
    g.shadowColor = color;
    g.shadowBlur = h * 0.5;
    gem(0, color);
    g.shadowBlur = 0;
    gem(0, vertical(g, h, lighten(color, 0.3), color));
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(h * 0.62, h * 0.27, w - h * 1.24, h * 0.07);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(h * 0.1, h * 0.03, w - h * 0.2, h * 0.05);
  },

  // A drawing of a brick: washed in, outlined, hatched on the shaded side.
  blueprint(g, w, h, color) {
    const l = Math.max(1, h * 0.06);
    g.fillStyle = mix(color, '#1b4f96', 0.08);
    g.fillRect(l, l, w - l * 2, h - l * 2);
    g.save();
    g.beginPath();
    g.rect(w * 0.62, l, w, h - l * 2);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,.4)';
    g.lineWidth = l * 0.6;
    g.beginPath();
    for (let x = w * 0.4; x < w * 1.3; x += h * 0.2) { g.moveTo(x, h); g.lineTo(x + h, 0); }
    g.stroke();
    g.restore();
    g.strokeStyle = '#ffffff';
    g.lineWidth = l;
    g.strokeRect(l * 1.2, l * 1.2, w - l * 2.4, h - l * 2.4);
    g.beginPath(); // lines run past the corners, as a draughtsman's do
    for (const x of [l * 1.2, w - l * 1.2]) { g.moveTo(x, 0); g.lineTo(x, h); }
    for (const y of [l * 1.2, h - l * 1.2]) { g.moveTo(0, y); g.lineTo(w, y); }
    g.stroke();
  },

  // Lit glass on a dark screen.
  phosphor(g, w, h, color) {
    const c = lighten(color, 0.3);
    plate(g, 0, 0, w, h, h * 0.1, mix(color, '#020c0a', 0.5));
    g.save();
    g.clip();
    g.fillStyle = rgba(c, 0.62);
    for (let y = h * 0.14; y < h; y += h * 0.2) g.fillRect(h * 0.16, y, w - h * 0.32, h * 0.1);
    g.restore();
    roundRect(g, h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.1);
    g.strokeStyle = c;
    g.lineWidth = h * 0.1;
    g.shadowColor = c;
    g.shadowBlur = h * 0.35;
    g.stroke();
    g.shadowBlur = 0;
  },

  // Panes of one colour, leaded together.
  stained(g, w, h, color) {
    const l = h * 0.09;
    const xs = [0, w * 0.36, w * 0.68, w];
    plate(g, 0, 0, w, h, h * 0.1, '#15101f');
    g.save();
    roundRect(g, l, l, w - l * 2, h - l * 2, h * 0.06);
    g.clip();
    [0.12, 0, 0.24].forEach((k, i) => {
      g.beginPath();
      g.moveTo(xs[i] + (i ? h * 0.2 : 0), 0);
      g.lineTo(xs[i + 1] + (i < 2 ? h * 0.2 : 0), 0);
      g.lineTo(xs[i + 1] - (i < 2 ? h * 0.2 : 0), h);
      g.lineTo(xs[i] - (i ? h * 0.2 : 0), h);
      g.fillStyle = vertical(g, h, lighten(color, 0.34 - k), darken(color, k * 0.6));
      g.fill();
    });
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.beginPath();
    g.moveTo(w * 0.1, 0);
    g.lineTo(w * 0.24, 0);
    g.lineTo(w * 0.13, h);
    g.lineTo(-w * 0.01, h);
    g.fill();
    g.restore();
    g.strokeStyle = '#15101f';
    g.lineWidth = l;
    g.beginPath();
    for (const x of [xs[1], xs[2]]) { g.moveTo(x + h * 0.2, 0); g.lineTo(x - h * 0.2, h); }
    g.stroke();
  },

  // The back of a card: a gilt border and a moon.
  tarot(g, w, h, color) {
    plate(g, 0, 0, w, h, h * 0.16, darken(color, 0.55));
    plate(g, 0, 0, w, h * 0.92, h * 0.16, vertical(g, h, color, darken(color, 0.28)));
    roundRect(g, h * 0.12, h * 0.12, w - h * 0.24, h * 0.68, h * 0.1);
    g.strokeStyle = '#ffe2a0';
    g.lineWidth = h * 0.055;
    g.stroke();
    g.fillStyle = '#ffe2a0';
    const y = h * 0.46;
    g.beginPath();
    g.arc(w / 2, y, h * 0.22, 0.7, TAU - 0.7);
    g.arc(w / 2 + h * 0.13, y, h * 0.17, TAU - 1.05, 1.05, true);
    g.fill();
    for (const x of [w * 0.24, w * 0.76]) { g.beginPath(); for (let i = 0; i < 8; i++) { const r = h * (i % 2 ? 0.045 : 0.14); g.lineTo(x + Math.cos((i * Math.PI) / 4) * r, y + Math.sin((i * Math.PI) / 4) * r); } g.fill(); }
  },
};
