// Procedural walls for Time attack, Endless and the Daily challenge.
const shapes = [
  () => true,
  (c, r) => (c + r) % 2 === 0 || r % 3 === 0,
  (c, r, n) => Math.abs(5 - c) / 6 + Math.abs((n - 1) / 2 - r) / (n / 2 + 1) < 0.95,
  c => c % 3 !== 1,
  (c, r) => r % 3 !== 2 || c === 0,
  (c, r, n) => r === 0 || r === n - 1 || c === 0 || (c > 2 && r > 1 && r < n - 2) || c === 3,
];

// Bricks made for chains. Only newer modes ask for them, so older shared walls stay as they were.
const RICH = [['C', 0.03], ['D', 0.025], ['Z', 0.03]];
// Ways to lay colour out in patches a glaze run can follow.
const patches = [(c, r) => r >> 1, c => c >> 1, (c, r) => (c >> 1) + (r >> 1), (c, r) => (c + r) >> 2, (c, r) => (c < 3 ? r >> 2 : 2 + (r >> 1))];

function special(rng, d, rich) {
  const table = [['a', 0.1 + d * 0.16], ['b', d * 0.12], ['E', 0.07], ['L', 0.02], ['U', 0.03], ['I', d * 0.08], ['G', d * 0.07], ['P', d * 0.025], ['H', d * 0.02], ...(rich ? RICH : [])];
  let n = rng.next();
  for (const [code, p] of table) if ((n -= p) < 0) return code;
  return null;
}

// difficulty 0..1
export function makeBoard(rng, difficulty, rich = false) {
  const n = 4 + Math.round(difficulty * 4) + rng.int(2);
  const shape = rng.pick(shapes);
  const base = rng.int(6);
  const patch = rich ? rng.pick(patches) : (c, r) => r;
  const rows = [];
  for (let r = 0; r < n; r++) {
    let half = '';
    for (let c = 0; c < 6; c++) half += shape(c, r, n) ? special(rng, difficulty, rich) ?? String(((base + patch(c, r)) % 6) + 1) : '.';
    rows.push(half);
  }
  if (rows.join('').replace(/[.]/g, '').length < 12) rows.push('123456');
  return rows;
}

export function makeRow(rng, depth) {
  const d = Math.min(1, depth / 90);
  const color = String((Math.floor(depth / 2) % 6) + 1);
  if (depth % 12 === 11) return 'M.....';
  let half = '';
  const gappy = rng.chance(0.35);
  for (let c = 0; c < 6; c++) half += gappy && rng.chance(0.35) ? '.' : special(rng, d) ?? color;
  return half === '......' ? color.repeat(6) : half;
}
