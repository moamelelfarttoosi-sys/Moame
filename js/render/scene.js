// The painted backdrop: a kiln town seen from each of the five worlds. Drawn
// once per resize into its own canvas beneath the playfield.
import { THEMES, mix, rgba, lighten } from './theme.js';
import { makeRng } from '../core/rng.js';

function bottleKiln(g, x, base, w, h, color, light, lit) {
  const neck = w * 0.17;
  const body = () => {
    g.beginPath();
    g.moveTo(x - w * 0.46, base);
    g.bezierCurveTo(x - w * 0.62, base - h * 0.42, x - w * 0.2, base - h * 0.5, x - neck, base - h * 0.78);
    g.lineTo(x - neck * 1.1, base - h);
    g.lineTo(x + neck * 1.1, base - h);
    g.lineTo(x + neck, base - h * 0.78);
    g.bezierCurveTo(x + w * 0.2, base - h * 0.5, x + w * 0.62, base - h * 0.42, x + w * 0.46, base);
    g.closePath();
  };
  body();
  g.fillStyle = color;
  g.fill();
  g.save();
  body();
  g.clip();
  g.fillStyle = rgba('#14040a', 0.24); // shaded side
  g.fillRect(x + w * 0.08, base - h, w, h);
  g.strokeStyle = rgba(lighten(color, 0.25), 0.35); // brick courses
  g.lineWidth = Math.max(1, h * 0.006);
  for (let i = 1; i < 12; i++) {
    g.beginPath();
    g.moveTo(x - w, base - (h * i) / 12);
    g.quadraticCurveTo(x, base - (h * i) / 12 + h * 0.03, x + w, base - (h * i) / 12);
    g.stroke();
  }
  g.restore();
  if (lit) {
    g.beginPath();
    g.moveTo(x - w * 0.14, base);
    g.lineTo(x - w * 0.14, base - h * 0.14);
    g.arc(x, base - h * 0.14, w * 0.14, Math.PI, 0);
    g.lineTo(x + w * 0.14, base);
    g.fillStyle = light;
    g.fill();
  }
}

function iceberg(g, x, base, w, h, color) {
  g.beginPath();
  g.moveTo(x - w * 0.6, base);
  g.lineTo(x - w * 0.34, base - h * 0.55);
  g.lineTo(x - w * 0.12, base - h * 0.62);
  g.lineTo(x + w * 0.04, base - h);
  g.lineTo(x + w * 0.3, base - h * 0.44);
  g.lineTo(x + w * 0.62, base);
  g.fillStyle = color;
  g.fill();
  g.beginPath();
  g.moveTo(x + w * 0.04, base - h);
  g.lineTo(x + w * 0.3, base - h * 0.44);
  g.lineTo(x + w * 0.62, base);
  g.lineTo(x + w * 0.1, base);
  g.fillStyle = rgba('#062230', 0.22);
  g.fill();
}

function magnet(g, x, base, w, h, color) {
  const r = w * 0.36;
  const y = base - h + r + w * 0.14;
  g.lineWidth = w * 0.26;
  g.strokeStyle = color;
  g.beginPath();
  g.moveTo(x - r, base + 5);
  g.lineTo(x - r, y);
  g.arc(x, y, r, Math.PI, 0);
  g.lineTo(x + r, base + 5);
  g.stroke();
  g.lineWidth = w * 0.05;
  g.strokeStyle = rgba('#ffffff', 0.16);
  g.beginPath();
  g.arc(x, y, r + w * 0.07, Math.PI * 1.05, Math.PI * 1.6);
  g.stroke();
}

function lampHouse(g, x, base, w, h, color, light) {
  g.fillStyle = color;
  g.fillRect(x - w * 0.42, base - h * 0.7, w * 0.84, h * 0.7);
  g.beginPath();
  g.moveTo(x - w * 0.54, base - h * 0.68);
  g.lineTo(x - w * 0.08, base - h);
  g.lineTo(x + w * 0.54, base - h * 0.68);
  g.fill();
  g.fillRect(x + w * 0.16, base - h, w * 0.13, h * 0.3);
  g.fillStyle = light;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if ((r * 7 + c * 5 + Math.round(x)) % 3) g.fillRect(x - w * 0.29 + c * w * 0.23, base - h * 0.6 + r * h * 0.19, w * 0.11, h * 0.09);
}

function furnace(g, x, base, w, h, color, light) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - w * 0.5, base);
  g.lineTo(x - w * 0.4, base - h * 0.72);
  g.lineTo(x - w * 0.2, base - h * 0.72);
  g.lineTo(x - w * 0.17, base - h);
  g.lineTo(x + w * 0.17, base - h);
  g.lineTo(x + w * 0.2, base - h * 0.72);
  g.lineTo(x + w * 0.4, base - h * 0.72);
  g.lineTo(x + w * 0.5, base);
  g.fill();
  g.fillStyle = light;
  for (const i of [-0.24, 0, 0.24]) {
    g.beginPath();
    g.moveTo(x + (i - 0.07) * w, base - h * 0.16);
    g.lineTo(x + (i - 0.07) * w, base - h * 0.42);
    g.arc(x + i * w, base - h * 0.42, w * 0.07, Math.PI, 0);
    g.lineTo(x + (i + 0.07) * w, base - h * 0.16);
    g.fill();
  }
}

const MOTIF = [bottleKiln, iceberg, magnet, lampHouse, furnace];

export function paintScene(g, w, h, world) {
  const t = THEMES[world];
  const rng = makeRng(world * 97 + 11);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, t.sky[0]);
  sky.addColorStop(0.85, t.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // Sun or moon with flat halos.
  const sx = w * (world === 3 ? 0.78 : 0.24);
  const sy = h * (world === 3 ? 0.2 : 0.42);
  const sr = Math.min(w, h) * 0.12;
  for (const [k, a] of [[2.9, 0.07], [2, 0.1], [1.4, 0.14]]) {
    g.beginPath();
    g.arc(sx, sy, sr * k, 0, 6.283);
    g.fillStyle = rgba(t.sun, a);
    g.fill();
  }
  g.beginPath();
  g.arc(sx, sy, sr, 0, 6.283);
  g.fillStyle = t.sun;
  g.fill();
  if (world === 3) {
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rgba('#ffffff', rng.range(0.2, 0.8));
      g.fillRect(rng.range(0, w), rng.range(0, h * 0.6), 2, 2);
    }
    for (const [x, y, r] of [[-0.3, -0.2, 0.2], [0.3, 0.3, 0.14], [0.2, -0.4, 0.1]]) {
      g.beginPath();
      g.arc(sx + x * sr, sy + y * sr, r * sr, 0, 6.283);
      g.fillStyle = rgba('#c9b98a', 0.5);
      g.fill();
    }
  }

  // Smoke or cloud banks.
  for (let i = 0; i < 6; i++) {
    const y = h * rng.range(0.1, 0.55);
    const x = rng.range(-0.1, 1) * w;
    const cw = rng.range(0.16, 0.34) * Math.max(w, 600);
    g.fillStyle = rgba(mix(t.sky[1], '#ffffff', 0.25), 0.13);
    g.beginPath();
    g.roundRect(x, y, cw, h * 0.03, h * 0.015);
    g.roundRect(x + cw * 0.2, y - h * 0.022, cw * 0.5, h * 0.04, h * 0.02);
    g.fill();
  }

  const unit = Math.min(Math.max(w, 500), h * 1.3);
  t.layers.forEach((color, i) => {
    const base = h * (0.8 + i * 0.1);
    const size = unit * (0.17 + i * 0.09);
    const ground = h * 0.02;
    for (let x = -size * 0.2 + rng.range(0, size * 0.5); x < w + size; x += size * rng.range(0.95, 1.6)) {
      MOTIF[world](g, x, base + ground, size * rng.range(0.75, 1), size * rng.range(1, 1.7), color, rgba(t.light, 0.35 + i * 0.3), i > 0);
    }
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, base);
    g.quadraticCurveTo(w * 0.3, base - ground, w * 0.55, base + ground * 0.6);
    g.quadraticCurveTo(w * 0.8, base + ground * 1.6, w, base);
    g.lineTo(w, h);
    g.fillStyle = color;
    g.fill();
  });
}

// Glazed frame around the playfield, on the same canvas as the scene.
export function paintFrame(g, r, world) {
  const t = THEMES[world];
  const b = Math.max(6, r.w * 0.016);
  g.fillStyle = 'rgba(12,2,6,.35)';
  g.beginPath();
  g.roundRect(r.x - b + 4, r.y - b + 8, r.w + b * 2, r.h + b * 2, b * 1.5);
  g.fill();
  g.fillStyle = mix(t.frame, '#14040a', 0.45);
  g.beginPath();
  g.roundRect(r.x - b, r.y - b, r.w + b * 2, r.h + b * 2, b * 1.5);
  g.fill();
  g.fillStyle = t.frame;
  g.beginPath();
  g.roundRect(r.x - b, r.y - b, r.w + b * 2, r.h + b * 1.4, b * 1.5);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = Math.max(1, b * 0.18);
  g.beginPath();
  g.roundRect(r.x - b * 0.7, r.y - b * 0.7, r.w + b * 1.4, r.h + b * 1.2, b);
  g.stroke();
  const f = g.createLinearGradient(0, r.y, 0, r.y + r.h);
  f.addColorStop(0, mix(t.field, t.layers[1], 0.5));
  f.addColorStop(1, t.field);
  g.fillStyle = f;
  g.fillRect(r.x, r.y, r.w, r.h);
  // Faint silhouettes inside the field keep it part of the world.
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  for (const [x, s] of [[0.18, 0.5], [0.55, 0.75], [0.9, 0.45]]) {
    MOTIF[world](g, r.x + r.w * x, r.y + r.h + 4, r.w * s * 0.7, r.w * s, mix(t.field, t.layers[1], 0.32), rgba(t.light, 0.1), true);
  }
  g.restore();
}
