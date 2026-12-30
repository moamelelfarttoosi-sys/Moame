// The picture made for sharing a result. Drawn on the device; nothing is uploaded.
import { ITEM } from '../data/items.js';
import { paintScene } from '../render/scene.js';
import { Sprites } from '../render/sprites.js';
import { drawPaddle, drawBall } from '../render/renderer.js';
import { drawPortrait } from './art.js';
import { fmt } from './kit.js';

export function shareCard({ result, title, world, data }) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 630;
  const g = c.getContext('2d');
  paintScene(g, 1200, 630, world);
  g.fillStyle = 'rgba(7,10,17,.8)';
  g.fillRect(0, 0, 720, 630);
  const sheet = new Sprites();
  sheet.setScale(2);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 4 - (r > 2); k++) g.drawImage(sheet.brick('clay', (r + k) % 6, 1, 1, 104, 50), 750 + k * 110 + (r % 2) * 30, 70 + r * 56, 104, 50);
  drawBall(g, sheet, 900, 430, 24, false, ITEM[data.look.trail]);
  drawPaddle(g, 940, 540, 240, 34, ITEM[data.look.paddle]);
  const text = (s, x, y, size, color = '#f3f1ec', font = '"Big Shoulders", sans-serif', w = 620) => {
    g.font = `${size}px ${font}`;
    g.fillStyle = color;
    g.fillText(s, x, y, w);
  };
  const body = '"Instrument Sans", sans-serif';
  text('BRICKMANIA', 60, 100, 46, '#f0d8a6');
  text(title, 60, 220, 44, '#f3f1ec', body);
  text(fmt(result.score), 56, 350, 116);
  if (result.goals.length > 1) for (let i = 0; i < 3; i++) {
    g.save();
    g.translate(92 + i * 76, 420);
    g.beginPath();
    for (let k = 0; k < 10; k++) g.lineTo(Math.sin((k / 10) * Math.PI * 2) * (k % 2 ? 14 : 32), -Math.cos((k / 10) * Math.PI * 2) * (k % 2 ? 14 : 32));
    g.fillStyle = i < result.stars ? '#f0d8a6' : 'rgba(255,241,217,.2)';
    g.fill();
    g.restore();
  }
  drawPortrait(g, ITEM[data.look.avatar], ITEM[data.look.frame], 100, 530, 88);
  text(data.name || 'Player', 164, 528, 32, '#f3f1ec', body, 500);
  text(ITEM[data.look.title].name, 164, 562, 24, '#c5cddb', body, 500);
  return c.toDataURL('image/png');
}
