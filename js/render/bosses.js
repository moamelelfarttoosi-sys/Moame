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
    g.fillStyle = '#1c060c';
    g.fill();
    g.beginPath();
    g.arc(s * x + b.look * r * 0.35, y + r * 0.2, r * 0.58, 0, TAU);
    g.fillStyle = iris;
    g.fill();
    g.save();
    g.translate(s * x, y - r * 0.95);
    g.rotate(-s * angry); // inner ends down: a scowl
    g.fillStyle = '#1c060c';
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
    block(g, -60, -66, 120, 26, '#f2a71b', 12); // hard hat
    block(g, -76, -48, 152, 11, '#f2a71b', 5);
    eyes(g, b, 34, -16, 14, '#ffd36b');
    g.fillStyle = '#3a1216';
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
    const c = b.field === 0 ? '#c9a2b8' : pull ? '#ff6a4a' : '#4aa3ff';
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
    g.strokeStyle = '#a02c50';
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
    g.strokeStyle = '#1c060c';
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
    g.fillStyle = '#f2a71b';
    g.fill();
    g.beginPath();
    g.arc(x, 8, 14, 0, TAU);
    g.fillStyle = '#14040a';
    g.fill();
    b.lid = (b.lid ?? 0) + ((b.open ? 0 : 1) - (b.lid ?? 0)) * 0.2;
    g.fillStyle = '#34487f';
    g.fillRect(-60, -60, 120, 26 + b.lid * 48);
    g.fillRect(-60, 60 - 12 - b.lid * 44, 120, 60);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-60, -38 + b.lid * 48, 120, 5);
    g.restore();
  },
  potter(g, b) {
    const spin = b.t * 1.4;
    g.fillStyle = '#5a1a16'; // the wheel it sits on
    g.beginPath();
    g.ellipse(0, 66, 88, 20, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#8a3427';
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
    g.fillStyle = 'rgba(40,8,10,.3)';
    g.fillRect(28, -80, 80, 160);
    for (let i = -1; i < 7; i++) { // the band turns with the wheel
      const x = -90 + i * 32 + ((spin * 18) % 32);
      g.fillStyle = '#1c0a10';
      g.beginPath();
      g.moveTo(x, 44);
      g.lineTo(x + 16, 24);
      g.lineTo(x + 32, 44);
      g.fill();
    }
    g.restore();
    block(g, -44, -90, 88, 20, '#8a3427', 8);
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
    const c = '#7a1c18';
    for (const s of [-1, 1]) { // chimneys
      block(g, s * 74 - 18, -104, 36, 60, '#5a1414', 4);
      block(g, s * 74 - 23, -110, 46, 14, '#8f2a20', 4);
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
    g.fillStyle = 'rgba(20,4,8,.3)';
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
    g.fillStyle = '#2e060a';
    for (let i = 0; i < 5; i++) g.fillRect(-44 + i * 20, 14, 6, 42);
    eyes(g, b, 46, -26, 16, '#ffdf6b', 0.45);
    block(g, -34, -78, 20, 18, '#f2a71b', 3); // crown
    block(g, -10, -86, 20, 26, '#f2a71b', 3);
    block(g, 14, -78, 20, 18, '#f2a71b', 3);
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
