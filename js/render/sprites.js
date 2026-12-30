// Glazed-tile artwork, drawn once per type, colour, wear and scale, then cached.
import { GLAZES } from '../data/bricks.js';
import { mix, lighten, darken, rgba } from './theme.js';

const BASE = {
  stone: '#a88b78', iron: '#8a5a45', steel: '#9fb0ba', powder: '#4a1a22', fuse: '#8a3427', ice: '#a9e4ea',
  slider: '#3c70d6', magnet: '#8c2f6b', repel: '#1c8f86', phase: '#8d7be0', heart: '#3a1216', urn: '#c76a3a', porcelain: '#fbf7f0', energy: '#2b1c6e', chest: '#8a5a22', prism: '#d9c4f7', gilder: '#c98a12', switch: '#f3e6d0', hidden: '#f2a71b',
};
export const brickColor = b => (b.type === 'clay' ? GLAZES[b.color] : BASE[b.type]);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function tile(g, w, h, color) {
  const lip = h * 0.17;
  roundRect(g, 0, 0, w, h, h * 0.2); // clay body
  g.fillStyle = darken(color, 0.5);
  g.fill();
  roundRect(g, 0, 0, w, h - lip, h * 0.2); // glaze
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, lighten(color, 0.16));
  grad.addColorStop(1, darken(color, 0.12));
  g.fillStyle = grad;
  g.fill();
  g.save();
  g.clip();
  roundRect(g, h * 0.12, h * 0.1, w - h * 0.24, h * 0.17, h * 0.1); // light catching the top edge
  g.fillStyle = 'rgba(255,255,255,.38)';
  g.fill();
  g.beginPath(); // pooled glaze
  g.ellipse(w * 0.8, h * 0.8, w * 0.3, h * 0.28, 0, 0, Math.PI * 2);
  g.fillStyle = rgba(darken(color, 0.3), 0.35);
  g.fill();
  g.restore();
}

function cracks(g, w, h, n) {
  g.strokeStyle = 'rgba(20,4,8,.75)';
  g.lineWidth = Math.max(1, h * 0.06);
  g.lineJoin = 'round';
  const paths = [
    [[0.3, 0], [0.38, 0.3], [0.32, 0.5], [0.44, 0.84]],
    [[0.38, 0.3], [0.55, 0.42], [0.62, 0.3], [0.78, 0.48], [1, 0.4]],
    [[0, 0.62], [0.14, 0.52], [0.32, 0.5]],
    [[0.62, 0.3], [0.68, 0]],
    [[0.55, 0.42], [0.6, 0.84]],
  ];
  for (const p of paths.slice(0, n)) {
    g.beginPath();
    p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h));
    g.stroke();
  }
}

function dot(g, x, y, r, c) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
}

const GLYPH = {
  stone(g, w, h) {
    g.strokeStyle = 'rgba(40,16,14,.4)';
    g.lineWidth = h * 0.07;
    roundRect(g, w * 0.1, h * 0.2, w * 0.8, h * 0.44, h * 0.1);
    g.stroke();
    for (let i = 0; i < 9; i++) dot(g, w * (0.08 + ((i * 37) % 86) / 100), h * (0.12 + ((i * 53) % 62) / 100), h * 0.035, 'rgba(50,20,16,.45)');
  },
  iron(g, w, h) {
    for (const x of [0.12, 0.72]) {
      g.fillStyle = '#33262c';
      g.fillRect(w * x, 0, w * 0.16, h * 0.84);
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.fillRect(w * x, 0, w * 0.03, h * 0.84);
      dot(g, w * (x + 0.08), h * 0.22, h * 0.08, '#c7b3a8');
      dot(g, w * (x + 0.08), h * 0.62, h * 0.08, '#c7b3a8');
    }
  },
  steel(g, w, h) {
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = h * 0.08;
    for (const x of [0.32, 0.42, 0.62]) {
      g.beginPath();
      g.moveTo(w * x, h * 0.8);
      g.lineTo(w * (x + 0.16), 0);
      g.stroke();
    }
    for (const [x, y] of [[0.09, 0.2], [0.91, 0.2], [0.09, 0.64], [0.91, 0.64]]) dot(g, w * x, h * y, h * 0.08, '#42525e');
  },
  powder(g, w, h) {
    const cx = w / 2;
    dot(g, cx, h * 0.42, h * 0.36, '#ef5a2a');
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = h * (i % 2 ? 0.14 : 0.33);
      const a = (i / 16) * Math.PI * 2;
      g.lineTo(cx + Math.cos(a) * r, h * 0.42 + Math.sin(a) * r);
    }
    g.fillStyle = '#ffe2a0';
    g.fill();
    g.fillStyle = '#f2a71b';
    for (const s of [0.08, 0.8]) g.fillRect(w * s, h * 0.16, w * 0.12, h * 0.52);
  },
  fuse(g, w, h) {
    g.strokeStyle = '#ffe2a0';
    g.lineWidth = h * 0.14;
    g.setLineDash([h * 0.24, h * 0.1]);
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.42);
    g.lineTo(w * 0.8, h * 0.42);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffc23d';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w / 2 + s * w * 0.45, h * 0.42);
      g.lineTo(w / 2 + s * w * 0.29, h * 0.14);
      g.lineTo(w / 2 + s * w * 0.29, h * 0.7);
      g.fill();
    }
  },
  slider(g, w, h) {
    g.strokeStyle = '#fff1d9';
    g.lineWidth = h * 0.13;
    g.lineCap = 'round';
    for (const [x, s] of [[0.24, -1], [0.38, -1], [0.62, 1], [0.76, 1]]) {
      g.beginPath();
      g.moveTo(w * x, h * 0.2);
      g.lineTo(w * x + s * h * 0.2, h * 0.42);
      g.lineTo(w * x, h * 0.64);
      g.stroke();
    }
  },
  magnet(g, w, h) {
    g.lineWidth = h * 0.2;
    g.strokeStyle = '#ff8f6b';
    g.beginPath();
    g.arc(w / 2, h * 0.38, h * 0.24, Math.PI, 0, true);
    g.stroke();
    g.fillStyle = '#fff1d9';
    for (const s of [-1, 1]) g.fillRect(w / 2 + s * h * 0.24 - h * 0.1, h * 0.14, h * 0.2, h * 0.2);
  },
  repel(g, w, h) {
    dot(g, w / 2, h * 0.42, h * 0.12, '#fff1d9');
    g.strokeStyle = '#fff1d9';
    g.lineWidth = h * 0.1;
    for (const r of [0.3, 0.5]) {
      for (const s of [0, Math.PI]) {
        g.beginPath();
        g.arc(w / 2, h * 0.42, h * r * 1.3, s - 0.6, s + 0.6);
        g.stroke();
      }
    }
  },
  phase(g, w, h) {
    dot(g, w * 0.4, h * 0.4, h * 0.11, '#fff');
    dot(g, w * 0.6, h * 0.4, h * 0.11, '#fff');
  },
  heart(g, w, h) {
    const x = w / 2;
    const y = h * 0.44;
    const s = h * 0.34;
    g.beginPath();
    g.moveTo(x, y + s);
    g.bezierCurveTo(x - s * 1.8, y - s * 0.2, x - s * 0.8, y - s * 1.5, x, y - s * 0.4);
    g.bezierCurveTo(x + s * 0.8, y - s * 1.5, x + s * 1.8, y - s * 0.2, x, y + s);
    g.fillStyle = '#ff6a3a';
    g.fill();
    g.strokeStyle = '#ffc06a';
    g.lineWidth = h * 0.06;
    g.stroke();
  },
  urn(g, w, h) {
    const x = w / 2;
    g.fillStyle = '#fff1d9';
    g.fillRect(x - h * 0.16, h * 0.08, h * 0.32, h * 0.09);
    g.beginPath();
    g.moveTo(x - h * 0.09, h * 0.17);
    g.bezierCurveTo(x - h * 0.46, h * 0.3, x - h * 0.2, h * 0.62, x - h * 0.13, h * 0.74);
    g.lineTo(x + h * 0.13, h * 0.74);
    g.bezierCurveTo(x + h * 0.2, h * 0.62, x + h * 0.46, h * 0.3, x + h * 0.09, h * 0.17);
    g.fill();
    g.fillStyle = '#c0392b';
    g.fillRect(x - h * 0.25, h * 0.36, h * 0.5, h * 0.08);
  },
  porcelain(g, w, h) {
    for (const x of [0.2, 0.5, 0.8]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        dot(g, w * x + Math.cos(a) * h * 0.15, h * 0.44 + Math.sin(a) * h * 0.15, h * 0.075, '#2a50b4');
      }
      dot(g, w * x, h * 0.44, h * 0.06, '#f2a71b');
    }
  },
  energy(g, w, h) {
    g.strokeStyle = 'rgba(61,240,216,.55)';
    g.lineWidth = h * 0.07;
    roundRect(g, w * 0.07, h * 0.13, w * 0.86, h * 0.58, h * 0.12);
    g.stroke();
    g.beginPath();
    for (const [x, y] of [[0.56, 0.06], [0.36, 0.48], [0.49, 0.48], [0.43, 0.8], [0.64, 0.34], [0.51, 0.34]]) g.lineTo(w * x, h * y);
    g.closePath();
    g.fillStyle = '#ffe14a';
    g.fill();
  },
  chest(g, w, h) {
    g.fillStyle = '#5a3510';
    g.fillRect(0, h * 0.34, w, h * 0.07);
    g.fillStyle = '#e8b93c';
    for (const x of [0.1, 0.8]) g.fillRect(w * x, 0, w * 0.1, h * 0.84);
    roundRect(g, w * 0.42, h * 0.22, w * 0.16, h * 0.34, h * 0.06);
    g.fill();
    dot(g, w * 0.5, h * 0.36, h * 0.06, '#3a1f06');
  },
  prism(g, w, h) {
    const x = w / 2;
    const faces = [['#ffffff', -0.62, 0], ['#8fd8ff', -0.2, 0], ['#ff9fd0', 0.2, 0], ['#ffe08a', 0.62, 0]];
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(x + faces[i][1] * h, h * 0.42);
      g.lineTo(x, h * 0.08);
      g.lineTo(x + faces[i + 1][1] * h, h * 0.42);
      g.lineTo(x, h * 0.76);
      g.fillStyle = faces[i + (i ? 1 : 0)][0];
      g.globalAlpha = 0.85;
      g.fill();
    }
    g.globalAlpha = 1;
    g.strokeStyle = '#6a4aa8';
    g.lineWidth = h * 0.06;
    g.beginPath();
    for (const [a, b] of [[-0.62, 0.42], [0, 0.08], [0.62, 0.42], [0, 0.76], [-0.62, 0.42]]) g.lineTo(x + a * h, b * h);
    g.stroke();
  },
  gilder(g, w, h) {
    const x = w / 2;
    g.strokeStyle = '#fff0a8';
    g.lineWidth = h * 0.09;
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * h * 0.24, h * 0.42 + Math.sin(a) * h * 0.24);
      g.lineTo(x + Math.cos(a) * h * 0.36, h * 0.42 + Math.sin(a) * h * 0.36);
      g.stroke();
    }
    dot(g, x, h * 0.42, h * 0.16, '#fff0a8');
    for (const s of [0.14, 0.86]) dot(g, w * s, h * 0.42, h * 0.08, '#fff0a8');
  },
  switch(g, w, h) {
    roundRect(g, w * 0.24, h * 0.2, w * 0.52, h * 0.44, h * 0.22);
    g.fillStyle = '#3a1216';
    g.fill();
    dot(g, w * 0.64, h * 0.42, h * 0.17, '#25b7a6');
    dot(g, w * 0.34, h * 0.42, h * 0.06, '#b98a7a');
  },
  ice(g, w, h) {
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = h * 0.06;
    for (const p of [[0.12, 0.84, 0.34, 0], [0.34, 0, 0.5, 0.84], [0.5, 0.84, 0.72, 0], [0.72, 0, 0.92, 0.84]]) {
      g.beginPath();
      g.moveTo(w * p[0], h * p[1]);
      g.lineTo(w * p[2], h * p[3]);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath();
    g.moveTo(w * 0.34, 0);
    g.lineTo(w * 0.72, 0);
    g.lineTo(w * 0.5, h * 0.84);
    g.fill();
  },
};

export class Sprites {
  constructor() {
    this.cache = new Map();
    this.scale = 1;
  }

  setScale(s) {
    if (s === this.scale) return;
    this.scale = s;
    this.cache.clear();
  }

  // Paint once at `scale` pixels per unit, then reuse.
  get(key, w, h, paint) {
    let c = this.cache.get(key);
    if (!c) {
      c = makeCanvas(w * this.scale, h * this.scale);
      const g = c.getContext('2d');
      g.scale(this.scale, this.scale);
      paint(g, w, h);
      this.cache.set(key, c);
    }
    return c;
  }

  brick(type, color, hp, max, w, h) {
    return this.get(`${type}${color}${hp}${w}x${h}`, w, h, g => {
      const base = type === 'clay' ? GLAZES[color] : type === 'ice' && hp < max ? '#4fa9b8' : BASE[type];
      tile(g, w, h, base);
      if (!(type === 'ice' && hp < max)) GLYPH[type]?.(g, w, h);
      if (hp < max) cracks(g, w, h, Math.ceil(((max - hp) / max) * 6));
    });
  }

  glow(color) {
    return this.get(`glow${color}`, 64, 64, g => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, rgba(color, 0.85));
      r.addColorStop(0.35, rgba(color, 0.32));
      r.addColorStop(1, rgba(color, 0));
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    });
  }

  capsule(kind, def) {
    return this.get(`cap${kind}`, 52, 30, g => {
      tile(g, 52, 30, def.color);
      if (def.bad) {
        g.strokeStyle = '#ff6a4a';
        g.lineWidth = 2;
        roundRect(g, 1, 1, 50, 28, 6);
        g.stroke();
      }
      g.translate(26, 13);
      drawIcon(g, kind, 9, def.color === '#f2a71b' ? '#3a1216' : '#fff6e6');
    });
  }
}

// Power-up symbols, shared by falling capsules, the HUD and the field guide.
export function drawIcon(g, kind, s, color) {
  g.save();
  g.scale(s / 10, s / 10);
  g.strokeStyle = g.fillStyle = color;
  g.lineWidth = 2.6;
  g.lineCap = g.lineJoin = 'round';
  const line = (...p) => {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
    g.stroke();
  };
  const ring = (x, y, r, a = 0, b = Math.PI * 2) => {
    g.beginPath();
    g.arc(x, y, r, a, b);
    g.stroke();
  };
  const ball = (x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  ({
    split() { ball(0, 6, 3); ball(-8, -5, 3); ball(0, -7, 3); ball(8, -5, 3); },
    wide() { line(-11, 0, 11, 0); line(-7, -4, -11, 0, -7, 4); line(7, -4, 11, 0, 7, 4); },
    shrink() { line(-12, 0, -3, 0); line(-7, -4, -3, 0, -7, 4); line(12, 0, 3, 0); line(7, -4, 3, 0, 7, 4); },
    laser() { line(-7, 8, -7, -8); line(7, 8, 7, -8); line(-10, -4, -7, -8, -4, -4); line(4, -4, 7, -8, 10, -4); },
    grip() { ring(0, -2, 5); line(-10, 1, -10, 8, 10, 8, 10, 1); },
    blast() { ball(0, 0, 4); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; line(Math.cos(a) * 6.5, Math.sin(a) * 6.5, Math.cos(a) * 9.5, Math.sin(a) * 9.5); } },
    giant() { ball(0, 0, 9); },
    clock() { ring(0, 0, 9); line(0, -4, 0, 4); line(-4, 0, 4, 0); },
    slow() { ring(0, 0, 9); line(0, -5, 0, 0, 4, 2); },
    rush() { line(-9, -7, -2, 0, -9, 7); line(1, -7, 8, 0, 1, 7); },
    shield() { line(-12, 6, 12, 6); ring(0, 4, 8, Math.PI, 0); },
    magnet() { ring(0, 0, 7, 0, Math.PI); line(-7, 0, -7, -7); line(7, 0, 7, -7); },
    stoke() { g.beginPath(); g.moveTo(0, -10); g.bezierCurveTo(9, -1, 8, 9, 0, 9); g.bezierCurveTo(-8, 9, -8, 1, -3, -3); g.bezierCurveTo(-2, 0, 1, -4, 0, -10); g.fill(); },
    relic() { g.beginPath(); g.moveTo(-6, -9); g.lineTo(6, -9); g.lineTo(5, -6); g.bezierCurveTo(13, 0, 6, 8, 3, 9); g.lineTo(-3, 9); g.bezierCurveTo(-6, 8, -13, 0, -5, -6); g.closePath(); g.fill(); g.strokeStyle = 'rgba(60,20,6,.75)'; g.lineWidth = 1.6; line(-7, -1, -3, 2, 0, -1, 3, 2, 7, -1); ring(-9.5, -2, 3, 1.8, 4.4); ring(9.5, -2, 3, -1.3, 1.3); },
    urn() { g.beginPath(); g.moveTo(-5, -10); g.lineTo(5, -10); g.lineTo(4, -7); g.bezierCurveTo(12, -1, 6, 8, 4, 10); g.lineTo(-4, 10); g.bezierCurveTo(-6, 8, -12, -1, -4, -7); g.closePath(); g.fill(); },
    phase() { g.beginPath(); g.moveTo(-8, 9); g.lineTo(-8, -2); g.arc(0, -2, 8, Math.PI, 0); g.lineTo(8, 9); g.lineTo(4, 5); g.lineTo(0, 9); g.lineTo(-4, 5); g.closePath(); g.fill(); g.fillStyle = 'rgba(20,4,10,.8)'; ball(-3, -2, 1.8); ball(3, -2, 1.8); },
    life() { g.beginPath(); g.moveTo(0, 9); g.bezierCurveTo(-18, -3, -8, -14, 0, -5); g.bezierCurveTo(8, -14, 18, -3, 0, 9); g.fill(); },
  })[kind]?.();
  g.restore();
}

export const shardTint = b => [brickColor(b), mix(brickColor(b), '#c4683f', 0.7), lighten(brickColor(b), 0.3)];
