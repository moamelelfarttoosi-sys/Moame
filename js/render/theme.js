// One palette per world: five campaign worlds, then one per seasonal event.
export const THEMES = [
  { sky: ['#0c1428', '#a97a54'], sun: '#ffe3b0', layers: ['#4a4a5e', '#272d42', '#101624'], light: '#ffd08a', field: '#0a0f1c', frame: '#b8935a' },
  { sky: ['#0c3f56', '#8fd0c8'], sun: '#f4fff6', layers: ['#4fa3a6', '#216a7c', '#0b3a4c'], light: '#e6fffb', field: '#06222e', frame: '#5fb9b4' },
  { sky: ['#16122c', '#8a6f9e'], sun: '#f3dcff', layers: ['#574a78', '#332c52', '#14112a'], light: '#d9b8ff', field: '#0e0c1c', frame: '#8b78b8' },
  { sky: ['#0d1b3a', '#4a5f9c'], sun: '#fdf3d0', layers: ['#34487f', '#1e2d5a', '#0c1534'], light: '#ffd98a', field: '#070d22', frame: '#4c62a8' },
  { sky: ['#120d0c', '#c9762c'], sun: '#ffe2a0', layers: ['#7c4a24', '#40291a', '#17110e'], light: '#ffb45a', field: '#120d0b', frame: '#c98742' },
  { sky: ['#10324a', '#bfe3ea'], sun: '#ffffff', layers: ['#7fb9c9', '#3a7690', '#0f3b50'], light: '#ffe2a0', field: '#07202c', frame: '#8fd3dc', stars: true },
  { sky: ['#120a2e', '#6a3bb0'], sun: '#ffd86b', layers: ['#4a2a86', '#281a56', '#0f0a26'], light: '#3df0d8', field: '#0c0820', frame: '#a06bff', stars: true },
  { sky: ['#7a3a12', '#f6c667'], sun: '#fff0c0', layers: ['#c88a35', '#87531d', '#43260c'], light: '#ffe08a', field: '#241204', frame: '#d99a2b' },
  { sky: ['#07061c', '#3c2f86'], sun: '#ffb98a', layers: ['#3f3585', '#241d5c', '#0e0a2e'], light: '#cfc4ff', field: '#090719', frame: '#7a6bff', stars: true },
  { sky: ['#161c2a', '#cdb98f'], sun: '#fff6e0', layers: ['#7a7668', '#434650', '#191d28'], light: '#fff1d0', field: '#0f131d', frame: '#e0c48c' },
];

const parse = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = parse(a);
  const B = parse(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const rgba = (h, a) => `rgba(${parse(h).join(',')},${a})`;
export const lighten = (h, t) => mix(h, '#ffffff', t);
export const darken = (h, t) => mix(h, '#05070d', t);
