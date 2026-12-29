// One palette per world: used by the scene painter, the playfield and the UI.
export const THEMES = [
  { sky: ['#5a1430', '#e2683a'], sun: '#ffc56b', layers: ['#b8452f', '#7c2430', '#451022'], light: '#ffb347', field: '#2a0914', frame: '#c4543a' },
  { sky: ['#0c3f56', '#8fd0c8'], sun: '#f4fff6', layers: ['#4fa3a6', '#216a7c', '#0b3a4c'], light: '#e6fffb', field: '#06222e', frame: '#5fb9b4' },
  { sky: ['#35153f', '#d2607a'], sun: '#ffd0b0', layers: ['#984068', '#5e2454', '#2c0f33'], light: '#ff9fb0', field: '#1c0922', frame: '#b04a78' },
  { sky: ['#0d1b3a', '#4a5f9c'], sun: '#fdf3d0', layers: ['#34487f', '#1e2d5a', '#0c1534'], light: '#ffd98a', field: '#070d22', frame: '#4c62a8' },
  { sky: ['#2b0508', '#f0561f'], sun: '#ffe08a', layers: ['#b52a17', '#6d1012', '#2e060a'], light: '#ff7a2a', field: '#1d0506', frame: '#d8431f' },
];

const parse = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = parse(a);
  const B = parse(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const rgba = (h, a) => `rgba(${parse(h).join(',')},${a})`;
export const lighten = (h, t) => mix(h, '#ffffff', t);
export const darken = (h, t) => mix(h, '#14040a', t);
