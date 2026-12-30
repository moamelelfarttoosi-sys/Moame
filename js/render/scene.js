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
  g.fillStyle = rgba('#05070d', 0.24); // shaded side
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

function snowFir(g, x, base, w, h, color) {
  g.fillStyle = mix(color, '#05070d', 0.35);
  g.fillRect(x - w * 0.05, base - h * 0.2, w * 0.1, h * 0.2);
  for (let i = 0; i < 3; i++) {
    const y = base - h * (0.12 + i * 0.26);
    const s = w * (0.44 - i * 0.1);
    const tier = k => {
      g.beginPath();
      g.moveTo(x - s * k, y - h * 0.4 * (1 - k));
      g.quadraticCurveTo(x - s * 0.3 * k, y - h * 0.14, x, y - h * 0.4);
      g.quadraticCurveTo(x + s * 0.3 * k, y - h * 0.14, x + s * k, y - h * 0.4 * (1 - k));
      g.fill();
    };
    g.fillStyle = color;
    tier(1);
    g.fillStyle = 'rgba(255,255,255,.5)';
    tier(0.4);
  }
}

function signTower(g, x, base, w, h, color, light) {
  g.fillStyle = color;
  g.fillRect(x - w * 0.36, base - h, w * 0.72, h);
  g.fillRect(x - w * 0.02, base - h * 1.18, w * 0.04, h * 0.2);
  g.fillStyle = light;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) if ((r * 5 + c * 3 + Math.round(x)) % 4 === 0) g.fillRect(x - w * 0.28 + c * w * 0.15, base - h * 0.92 + r * h * 0.14, w * 0.08, h * 0.05);
  g.strokeStyle = Math.round(x) % 2 ? '#9a57e7' : light;
  g.lineWidth = w * 0.035;
  g.beginPath();
  g.roundRect(x + w * 0.24, base - h * 0.8, w * 0.2, h * 0.42, w * 0.05);
  g.stroke();
}

function stepTemple(g, x, base, w, h, color, light, lit) {
  for (let i = 0; i < 5; i++) {
    g.fillStyle = mix(color, '#05070d', i % 2 ? 0.12 : 0);
    const s = w * (0.62 - i * 0.11);
    g.fillRect(x - s, base - (h * (i + 1)) / 7, s * 2, h / 7 + 1);
  }
  g.fillStyle = color;
  g.fillRect(x - w * 0.14, base - h * 0.88, w * 0.28, h * 0.2);
  if (!lit) return;
  g.fillStyle = light;
  g.fillRect(x - w * 0.045, base - h * 0.84, w * 0.09, h * 0.13);
}

function observatory(g, x, base, w, h, color, light) {
  g.fillStyle = color;
  g.fillRect(x - w * 0.34, base - h * 0.46, w * 0.68, h * 0.46);
  g.beginPath();
  g.arc(x, base - h * 0.46, w * 0.38, Math.PI, 0);
  g.fill();
  g.save();
  g.translate(x, base - h * 0.52);
  g.rotate(-0.7);
  g.fillRect(0, -w * 0.07, w * 0.62, w * 0.14);
  g.fillStyle = light;
  g.fillRect(w * 0.58, -w * 0.08, w * 0.05, w * 0.16);
  g.restore();
  g.fillStyle = light;
  for (const i of [-0.2, 0, 0.2]) g.fillRect(x + i * w - w * 0.03, base - h * 0.3, w * 0.06, h * 0.12);
}

function grandstand(g, x, base, w, h, color, light) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - w * 0.6, base);
  g.lineTo(x - w * 0.6, base - h * 0.3);
  g.lineTo(x + w * 0.5, base - h * 0.62);
  g.lineTo(x + w * 0.6, base);
  g.fill();
  g.fillStyle = light;
  for (let i = 0; i < 9; i++) g.fillRect(x - w * 0.5 + i * w * 0.115, base - h * (0.24 + i * 0.03), w * 0.035, h * 0.035);
  for (const [i, c] of [[-0.3, '#f2c14e'], [0.2, light]]) {
    const y = base - h * (0.95 + i * 0.2);
    g.fillStyle = color;
    g.fillRect(x + i * w, y, w * 0.025, h * 0.62);
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x + i * w, y);
    g.lineTo(x + i * w + w * 0.24, y + h * 0.07);
    g.lineTo(x + i * w, y + h * 0.14);
    g.fill();
  }
}

const MOTIF = [bottleKiln, iceberg, magnet, lampHouse, furnace, snowFir, signTower, stepTemple, observatory, grandstand];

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
  if (world === 3 || t.stars) {
    for (let i = 0; i < 90; i++) {
      g.fillStyle = rgba('#ffffff', rng.range(0.2, 0.8));
      g.fillRect(rng.range(0, w), rng.range(0, h * 0.6), 2, 2);
    }
    if (world === 3) for (const [x, y, r] of [[-0.3, -0.2, 0.2], [0.3, 0.3, 0.14], [0.2, -0.4, 0.1]]) {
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

// Glazed frame around the playfield, on the same canvas as the scene. An arena
// cosmetic recolours it; the silhouettes always belong to the world.
// `place` is a universe with its own field and frame. The ground of the field
// lets a little of the living backdrop through when `open` is below 1. Over a
// `deep` picture it is smoked glass: dark enough for the ball, and no more.
export function paintFrame(g, r, world, arena = {}, place = {}, open = 1, deep = false) {
  const t = { ...THEMES[world], ...(place.frame ? { frame: place.frame } : {}), ...(arena.frame ? { frame: arena.frame } : {}) };
  let ground = arena.f ?? place.field ?? [mix(t.field, t.layers[1], 0.5), t.field];
  if (deep) ground = ground.map(c => mix(c, '#04060c', arena.f ? 0.3 : 0.6));
  const b = Math.max(6, r.w * 0.016);
  g.fillStyle = 'rgba(12,2,6,.35)';
  g.beginPath();
  g.roundRect(r.x - b + 4, r.y - b + 8, r.w + b * 2, r.h + b * 2, b * 1.5);
  g.fill();
  g.fillStyle = mix(t.frame, '#05070d', 0.45);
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
  f.addColorStop(0, ground[0]);
  f.addColorStop(1, ground[1]);
  g.clearRect(r.x, r.y, r.w, r.h);
  g.globalAlpha = open;
  g.fillStyle = f;
  g.fillRect(r.x, r.y, r.w, r.h);
  g.globalAlpha = 1;
  if (place.field || deep) return;
  // Faint silhouettes inside the field keep it part of the world.
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  for (const [x, s] of [[0.18, 0.5], [0.55, 0.75], [0.9, 0.45]]) {
    MOTIF[world](g, r.x + r.w * x, r.y + r.h + 4, r.w * s * 0.7, r.w * s, mix(ground[1], arena.f ? ground[0] : t.layers[1], arena.f ? 0.7 : 0.32), rgba(t.light, 0.1), true);
  }
  g.restore();
}
