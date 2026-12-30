// Boss portraits. Each painter draws around the boss's centre, in field units.
import { lighten, darken, rgba } from './theme.js';
import { roundRect } from './sprites.js';

const TAU = Math.PI * 2;

function block(g, x, y, w, h, color, r = 6) {
  roundRect(g, x, y, w, h, r);
  g.fillStyle = darken(color, 0.4);
  g.fill();
  roundRect(g, x, y, w, h - 5, r);
  g.fillStyle = color;
  g.fill();
  roundRect(g, x + 5, y + 3, w - 10, 4, 2);
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.fill();
}

function eyes(g, b, x, y, r, iris, angry = 0.35) {
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * x, y, r, 0, TAU);
    g.fillStyle = '#080b13';
    g.fill();
    g.beginPath();
    g.arc(s * x + b.look * r * 0.35, y + r * 0.2, r * 0.58, 0, TAU);
    g.fillStyle = iris;
    g.fill();
    g.save();
    g.translate(s * x, y - r * 0.95);
    g.rotate(-s * angry); // inner ends down: a scowl
    g.fillStyle = '#080b13';
    g.fillRect(-r * 1.2, -r * 0.35, r * 2.4, r * 0.7);
    g.restore();
  }
}

const PAINT = {
  mason(g, b) {
    const c = '#c4683f';
    const swing = Math.sin(b.t * 3) * 0.25;
    for (const s of [-1, 1]) { // arms with trowels
      g.save();
      g.translate(s * 88, 12);
      g.rotate(s * (0.5 + swing));
      block(g, -12, 0, 24, 46, '#8a4a32');
      g.beginPath();
      g.moveTo(-20, 44);
      g.lineTo(20, 44);
      g.lineTo(0, 86);
      g.fillStyle = '#c9d3d8';
      g.fill();
      g.beginPath();
      g.moveTo(0, 44);
      g.lineTo(20, 44);
      g.lineTo(0, 86);
      g.fillStyle = '#8b9aa3';
      g.fill();
      g.restore();
    }
    block(g, -95, -14, 190, 60, c, 10);
    block(g, -78, -46, 156, 44, lighten(c, 0.1), 10);
    g.strokeStyle = 'rgba(60,14,14,.45)';
    g.lineWidth = 3;
    g.beginPath();
    for (const [x, y, x2, y2] of [[-95, 16, -48, 16], [48, 16, 95, 16], [-70, 16, -70, 40], [70, 16, 70, 40]]) {
      g.moveTo(x, y);
      g.lineTo(x2, y2);
    }
    g.stroke();
    block(g, -60, -66, 120, 26, '#e6b04a', 12); // hard hat
    block(g, -76, -48, 152, 11, '#e6b04a', 5);
    eyes(g, b, 34, -16, 14, '#ffd36b');
    g.fillStyle = '#10151f';
    roundRect(g, -34, 16, 68, 16, 4);
    g.fill();
    g.fillStyle = '#f3dcb8';
    for (let i = 0; i < 4; i++) g.fillRect(-30 + i * 16, 16, 11, 8);
  },
  rime(g, b) {
    const c = '#6fc6d2';
    g.beginPath(); // crown of icicles
    for (let i = 0; i < 9; i++) g.lineTo(-76 + i * 19, i % 2 ? -92 + Math.abs(4 - i) * 7 : -44);
    g.fillStyle = '#d8fbff';
    g.fill();
    g.beginPath();
    for (const [x, y] of [[-75, -48], [75, -48], [84, 0], [54, 50], [-54, 50], [-84, 0]]) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.beginPath();
    for (const [x, y] of [[20, -48], [75, -48], [84, 0], [54, 50], [6, 50]]) g.lineTo(x, y);
    g.fillStyle = 'rgba(8,60,80,.3)';
    g.fill();
    g.beginPath();
    for (const [x, y] of [[-75, -48], [-20, -48], [-40, -8], [-84, 0]]) g.lineTo(x, y);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fill();
    eyes(g, b, 36, -10, 15, '#eaffff', 0.4);
    g.fillStyle = '#0b3a4c';
    roundRect(g, -46, 24, 92, 14, 6);
    g.fill();
    g.fillStyle = '#ffffff';
    const drop = Math.sin(b.t * 2) * 3;
    for (const [x, w, h] of [[-30, 11, 46], [30, 11, 46], [-8, 6, 16], [8, 6, 16]]) {
      g.beginPath();
      g.moveTo(x - w, 28);
      g.lineTo(x + w, 28);
      g.lineTo(x, 28 + h + drop);
      g.fill();
    }
  },
  lodestar(g, b) {
    const pull = b.field > 0;
    const c = b.field === 0 ? '#c9a2b8' : pull ? '#f19858' : '#4aa3ff';
    for (let i = 0; i < 3; i++) {
      const f = (b.t * 0.7 + i / 3) % 1;
      const r = pull ? 210 - f * 130 : 80 + f * 130;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.strokeStyle = rgba(c, b.field ? 0.4 * Math.sin(f * Math.PI) : 0.08);
      g.lineWidth = 5;
      g.stroke();
    }
    g.lineWidth = 26; // horns
    g.strokeStyle = '#633a92';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 30, -20);
      g.quadraticCurveTo(s * 58, -44, s * 56, -84);
      g.stroke();
      block(g, s * 56 - 13, -112, 26, 36, '#f3e8df', 3);
    }
    g.beginPath();
    g.arc(0, 0, 62, 0, TAU);
    g.fillStyle = '#5e2454';
    g.fill();
    g.beginPath();
    g.arc(-6, -6, 54, 0, TAU);
    g.fillStyle = '#8c3a78';
    g.fill();
    g.beginPath();
    g.ellipse(-24, -30, 18, 10, -0.6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fill();
    eyes(g, b, 23, -4, 14, c, 0.3);
    g.strokeStyle = '#080b13';
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i < 7; i++) g.lineTo(-27 + i * 9, 30 + (i % 2 ? 7 : 0));
    g.stroke();
  },
  watch(g, b) {
    g.fillStyle = '#2b3a6b'; // lantern housing
    roundRect(g, -30, -104, 60, 34, 8);
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#2b3a6b';
    g.beginPath();
    g.arc(0, -108, 16, Math.PI, 0);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + b.t * 0.3;
      g.beginPath();
      g.arc(Math.cos(a) * 68, Math.sin(a) * 68, 7, 0, TAU);
      g.fillStyle = '#4c62a8';
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 66, 0, TAU);
    g.fillStyle = '#1e2d5a';
    g.fill();
    g.save();
    g.beginPath();
    g.arc(0, 0, 54, 0, TAU);
    g.clip();
    g.fillStyle = '#fdf3d0';
    g.fillRect(-60, -60, 120, 120);
    const x = b.look * 20;
    g.beginPath();
    g.arc(x, 8, 28, 0, TAU);
    g.fillStyle = '#e6b04a';
    g.fill();
    g.beginPath();
    g.arc(x, 8, 14, 0, TAU);
    g.fillStyle = '#05070d';
    g.fill();
    b.lid = (b.lid ?? 0) + ((b.open ? 0 : 1) - (b.lid ?? 0)) * 0.2;
    g.fillStyle = '#34487f';
    g.fillRect(-60, -60, 120, 26 + b.lid * 48);
    g.fillRect(-60, 60 - 12 - b.lid * 44, 120, 60);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-60, -38 + b.lid * 48, 120, 5);
    g.restore();
  },
  fortress(g, b) {
    const c = '#8d7466';
    for (const s of [-1, 1]) { // towers
      block(g, s * 80 - 24, -62, 48, 98, darken(c, 0.15), 4);
      for (const i of [-1, 0, 1]) block(g, s * 80 - 7 + i * 17, -76, 14, 20, c, 2);
    }
    block(g, -70, -36, 140, 72, c, 4);
    for (let i = 0; i < 6; i++) block(g, -66 + i * 23, -50, 16, 20, lighten(c, 0.08), 2);
    g.strokeStyle = 'rgba(40,16,14,.4)';
    g.lineWidth = 2.5;
    g.beginPath();
    for (const [x, y, x2, y2] of [[-70, -4, -44, -4], [44, -4, 70, -4], [-70, 16, 70, 16], [-56, -4, -56, 16], [56, -4, 56, 16]]) { g.moveTo(x, y); g.lineTo(x2, y2); }
    g.stroke();
    g.fillStyle = '#080b13'; // gate
    g.beginPath();
    g.moveTo(-24, 34);
    g.lineTo(-24, 20);
    g.arc(0, 20, 24, Math.PI, 0);
    g.lineTo(24, 34);
    g.fill();
    g.fillStyle = '#c9d3d8';
    for (let i = 0; i < 4; i++) g.fillRect(-18 + i * 11, 4, 4, 30);
    eyes(g, b, 28, -16, 11, '#ff9a5a', 0.3);
    for (const s of [-1, 1]) { // flags
      g.fillStyle = '#c9673a';
      const w = Math.sin(b.t * 4 + s) * 4;
      g.beginPath();
      g.moveTo(s * 80, -108);
      g.lineTo(s * 80 + 28, -100 + w);
      g.lineTo(s * 80, -90);
      g.fill();
      g.fillStyle = '#10151f';
      g.fillRect(s * 80 - 2, -110, 4, 36);
    }
  },
  core(g, b) {
    const open = b.open;
    b.lid = (b.lid ?? 1) + ((open ? 0 : 1) - (b.lid ?? 1)) * 0.15;
    const lit = open ? '#8ff0e0' : '#3b7f86';
    g.beginPath();
    g.arc(0, 0, 58, 0, TAU);
    g.fillStyle = '#0d2f3a';
    g.fill();
    for (let i = 0; i < 3; i++) { // rings of light
      const a = b.t * (1.4 + i * 0.5) * (i % 2 ? -1 : 1);
      g.beginPath();
      g.arc(0, 0, 46 - i * 9, a, a + 4.2);
      g.lineWidth = 5;
      g.strokeStyle = rgba(lit, 0.9 - i * 0.2);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, 21 + Math.sin(b.t * 6) * 2, 0, TAU);
    g.fillStyle = open ? '#f2fffb' : '#245a63';
    g.fill();
    for (let i = 0; i < 6; i++) { // shell plates swing out when it opens
      g.save();
      g.rotate((i / 6) * TAU + b.t * 0.2);
      g.translate(0, -(44 + (1 - b.lid) * 24));
      g.beginPath();
      g.moveTo(-27, 14);
      g.quadraticCurveTo(0, 24, 27, 14);
      g.lineTo(21, -13);
      g.quadraticCurveTo(0, -22, -21, -13);
      g.closePath();
      g.fillStyle = i % 2 ? '#56707a' : '#6c8893';
      g.fill();
      g.fillStyle = rgba(lit, 0.9);
      g.fillRect(-9, -8, 18, 4);
      g.restore();
    }
    eyes(g, b, 13, -3, 8, lit, 0.35);
  },
  fracture(g, b) {
    const warn = b.shiftT > 0 ? Math.sin(b.t * 40) * 6 : 0;
    const parts = [[-30, -34, 0], [26, -38, 1], [48, 4, 2], [22, 40, 0], [-24, 42, 1], [-50, 2, 2]];
    g.beginPath();
    g.arc(0, 0, 40, 0, TAU);
    g.fillStyle = '#120a33';
    g.fill();
    parts.forEach(([x, y, k], i) => {
      const f = 1.02 + Math.sin(b.t * 1.8 + i) * 0.07 + warn * 0.02;
      g.save();
      g.translate(x * f, y * f);
      g.rotate(Math.atan2(y, x) + Math.sin(b.t + i) * 0.12);
      g.beginPath();
      for (const [px, py] of [[-26, -20], [14, -26], [30, 2], [8, 25], [-24, 17]]) g.lineTo(px, py);
      g.closePath();
      g.fillStyle = ['#7a6bff', '#5b4bd0', '#9d92ff'][k];
      g.fill();
      g.beginPath();
      for (const [px, py] of [[-26, -20], [14, -26], [2, -4]]) g.lineTo(px, py);
      g.closePath();
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fill();
      g.restore();
    });
    eyes(g, b, 19, -3, 13, warn ? '#ffffff' : '#ffb98a', 0.3);
  },
  overlord(g, b) {
    const c = '#1b202c';
    g.fillStyle = '#c9673a'; // cape
    g.beginPath();
    g.moveTo(-86, -40);
    g.lineTo(-124, 74 + Math.sin(b.t * 2) * 6);
    g.lineTo(124, 74 + Math.sin(b.t * 2 + 1) * 6);
    g.lineTo(86, -40);
    g.fill();
    block(g, -92, -34, 184, 92, c, 14);
    for (const s of [-1, 1]) {
      block(g, s * 94 - 24, -46, 48, 44, '#323b52', 10); // shoulders
      g.fillStyle = '#e6b04a';
      g.beginPath();
      g.moveTo(s * 94 - 9, -46);
      g.lineTo(s * 94, -78);
      g.lineTo(s * 94 + 9, -46);
      g.fill();
    }
    block(g, -58, -70, 116, 74, '#262d3f', 14); // head
    g.fillStyle = '#e6b04a'; // crown of five
    g.beginPath();
    g.moveTo(-58, -66);
    for (let i = 0; i < 5; i++) {
      g.lineTo(-58 + i * 29, -104 + (i % 2 ? 12 : 0));
      if (i < 4) g.lineTo(-43 + i * 29, -80);
    }
    g.lineTo(58, -66);
    g.fill();
    ['#ff9a5a', '#8ff0e0', '#b9a8ff'].forEach((k, i) => { // a jewel from each boss before it
      g.beginPath();
      g.arc(-29 + i * 29, -74, 5, 0, TAU);
      g.fillStyle = k;
      g.fill();
    });
    eyes(g, b, 27, -34, 15, b.open ? '#ffdf6b' : '#8a6a5a', 0.45);
    g.beginPath(); // the core in its chest
    g.arc(0, 32, 18, 0, TAU);
    g.fillStyle = '#080b13';
    g.fill();
    g.beginPath();
    g.arc(0, 32, 11 + Math.sin(b.t * 5) * 2, 0, TAU);
    g.fillStyle = b.open ? '#8ff0e0' : '#3b7f86';
    g.fill();
  },
  potter(g, b) {
    const spin = b.t * 1.4;
    g.fillStyle = '#283043'; // the wheel it sits on
    g.beginPath();
    g.ellipse(0, 66, 88, 20, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#83512e';
    g.beginPath();
    g.ellipse(0, 60, 88, 20, 0, 0, TAU);
    g.fill();
    for (const s of [-1, 1]) { // handles, like folded arms
      g.lineWidth = 15;
      g.strokeStyle = '#a5502f';
      g.beginPath();
      g.arc(s * 62, 2, 27, s > 0 ? -1.4 : 1.8, s > 0 ? 1.4 : 4.5);
      g.stroke();
    }
    g.beginPath(); // urn body
    g.moveTo(-34, -74);
    g.bezierCurveTo(-92, -30, -72, 40, -40, 62);
    g.lineTo(40, 62);
    g.bezierCurveTo(72, 40, 92, -30, 34, -74);
    g.closePath();
    g.fillStyle = '#c4683f';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(7,10,17,.3)';
    g.fillRect(28, -80, 80, 160);
    for (let i = -1; i < 7; i++) { // the band turns with the wheel
      const x = -90 + i * 32 + ((spin * 18) % 32);
      g.fillStyle = '#0e1116';
      g.beginPath();
      g.moveTo(x, 44);
      g.lineTo(x + 16, 24);
      g.lineTo(x + 32, 44);
      g.fill();
    }
    g.restore();
    block(g, -44, -90, 88, 20, '#83512e', 8);
    g.strokeStyle = '#ffd36b'; // mended with gold
    g.lineWidth = 4;
    g.beginPath();
    for (const [x, y] of [[-20, -70], [-6, -48], [-18, -30], [2, 10], [-8, 24]]) g.lineTo(x, y);
    g.moveTo(2, 10);
    g.lineTo(30, 20);
    g.stroke();
    eyes(g, b, 27, -18, 14, '#ffe08a', 0.2);
  },
  kiln(g, b) {
    const c = '#323e59';
    for (const s of [-1, 1]) { // chimneys
      block(g, s * 74 - 18, -104, 36, 60, '#262f42', 4);
      block(g, s * 74 - 23, -110, 46, 14, '#875028', 4);
    }
    g.beginPath();
    g.moveTo(-105, 60);
    g.lineTo(-105, -20);
    g.quadraticCurveTo(-100, -62, -50, -62);
    g.lineTo(50, -62);
    g.quadraticCurveTo(100, -62, 105, -20);
    g.lineTo(105, 60);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.fillStyle = 'rgba(7,10,17,.3)';
    g.fillRect(40, -40, 65, 100);
    g.strokeStyle = 'rgba(255,170,110,.18)';
    g.lineWidth = 2.5;
    for (let y = -38; y < 60; y += 20) {
      g.beginPath();
      g.moveTo(-103, y);
      g.lineTo(103, y);
      g.stroke();
    }
    g.beginPath(); // furnace mouth
    g.moveTo(-58, 56);
    g.lineTo(-58, 30);
    g.quadraticCurveTo(0, -8, 58, 30);
    g.lineTo(58, 56);
    g.fillStyle = '#ff7a1f';
    g.fill();
    for (let i = 0; i < 6; i++) { // flames
      const x = -45 + i * 18;
      const f = 20 + Math.sin(b.t * 9 + i * 1.7) * 7;
      g.beginPath();
      g.moveTo(x - 10, 56);
      g.quadraticCurveTo(x - 7, 56 - f * 0.6, x, 56 - f);
      g.quadraticCurveTo(x + 7, 56 - f * 0.6, x + 10, 56);
      g.fillStyle = '#ffe08a';
      g.fill();
    }
    g.fillStyle = '#111621';
    for (let i = 0; i < 5; i++) g.fillRect(-44 + i * 20, 14, 6, 42);
    eyes(g, b, 46, -26, 16, '#ffdf6b', 0.45);
    block(g, -34, -78, 20, 18, '#e6b04a', 3); // crown
    block(g, -10, -86, 20, 26, '#e6b04a', 3);
    block(g, 14, -78, 20, 18, '#e6b04a', 3);
  },
};

export function drawBoss(g, b) {
  if (b.gone) return;
  const dying = b.hp <= 0;
  g.save();
  const shake = dying ? 7 : b.hitT < 0.15 ? 5 : 0;
  g.translate(b.x + (Math.random() - 0.5) * shake, b.y + (Math.random() - 0.5) * shake);
  if (dying) {
    g.globalAlpha = Math.max(0, 1 - b.dyingT / 1.5);
    g.rotate(b.dyingT * 0.12);
  }
  if (b.blinkT > 0) g.globalAlpha = 1 - b.blinkT * 1.6;
  const squash = b.hitT < 0.15 ? 1 - (0.15 - b.hitT) * 0.5 : 1;
  g.scale(2 - squash, squash);
  PAINT[b.id](g, b);
  g.restore();
}
