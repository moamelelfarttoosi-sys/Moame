// One palette per world: five campaign worlds, then one per seasonal event.
export const THEMES = [
  { sky: ['#5a1430', '#e2683a'], sun: '#ffc56b', layers: ['#b8452f', '#7c2430', '#451022'], light: '#ffb347', field: '#2a0914', frame: '#c4543a' },
  { sky: ['#0c3f56', '#8fd0c8'], sun: '#f4fff6', layers: ['#4fa3a6', '#216a7c', '#0b3a4c'], light: '#e6fffb', field: '#06222e', frame: '#5fb9b4' },
  { sky: ['#35153f', '#d2607a'], sun: '#ffd0b0', layers: ['#984068', '#5e2454', '#2c0f33'], light: '#ff9fb0', field: '#1c0922', frame: '#b04a78' },
  { sky: ['#0d1b3a', '#4a5f9c'], sun: '#fdf3d0', layers: ['#34487f', '#1e2d5a', '#0c1534'], light: '#ffd98a', field: '#070d22', frame: '#4c62a8' },
  { sky: ['#2b0508', '#f0561f'], sun: '#ffe08a', layers: ['#b52a17', '#6d1012', '#2e060a'], light: '#ff7a2a', field: '#1d0506', frame: '#d8431f' },
  { sky: ['#10324a', '#bfe3ea'], sun: '#ffffff', layers: ['#7fb9c9', '#3a7690', '#0f3b50'], light: '#ffe2a0', field: '#07202c', frame: '#8fd3dc', stars: true },
  { sky: ['#1c0633', '#c22b7a'], sun: '#ffd23f', layers: ['#5b1c7a', '#34104f', '#170526'], light: '#3df0d8', field: '#120320', frame: '#ff3f8e', stars: true },
  { sky: ['#7a3a12', '#f6c667'], sun: '#fff0c0', layers: ['#c88a35', '#87531d', '#43260c'], light: '#ffe08a', field: '#241204', frame: '#d99a2b' },
  { sky: ['#07061c', '#3c2f86'], sun: '#ffb98a', layers: ['#3f3585', '#241d5c', '#0e0a2e'], light: '#cfc4ff', field: '#090719', frame: '#7a6bff', stars: true },
  { sky: ['#7a1420', '#ffb35c'], sun: '#fff1d9', layers: ['#c8402c', '#8a1f24', '#430b14'], light: '#fff1d9', field: '#260609', frame: '#f2c14e' },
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
