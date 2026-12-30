// Weekly competitions. Everyone, bots included, plays the same seeded wall
// under the same rules. `value` reads a finished run; low: true ranks low first.
export const CONTESTS = [
  { id: 'score', name: 'High fire', about: 'Highest score on one wall', rules: ['Same wall for every attempt', 'Three lives', 'Best single run counts'], unit: 'points', value: r => r.score },
  { id: 'bricks', name: 'Wrecking yard', about: 'Most bricks broken in 90 seconds', rules: ['90 seconds, no extra time', 'A lost ball costs 5 seconds', 'Walls appear in the same order for everyone'], unit: 'bricks', value: r => r.stats.bricks },
  { id: 'combo', name: 'Long burn', about: 'Longest combo in two minutes', rules: ['Two minutes on the clock', 'A lost ball costs 5 seconds', 'Best single run counts'], unit: 'combo', value: r => r.stats.maxCombo },
  { id: 'survive', name: 'Last one standing', about: 'Longest survival on one life', rules: ['One life', 'The wall sinks faster and faster', 'Rows arrive in the same order for everyone'], unit: 'seconds', value: r => Math.floor(r.time) },
  { id: 'fast', name: 'Quick kiln', about: 'Fastest clear of one wall', rules: ['Same wall for every attempt', 'Three lives', 'Only cleared walls count'], unit: 'seconds', low: true, value: r => (r.won ? Math.round(r.time * 10) / 10 : null) },
];
export const BOTS = [
  { name: 'Pebble', skill: 330, wobble: 74, strike: 0 }, { name: 'Grog', skill: 430, wobble: 62, strike: 0.1 }, { name: 'Slip', skill: 560, wobble: 48, strike: 0.2 },
  { name: 'Slab', skill: 800, wobble: 30, strike: 0.35 }, { name: 'Vitra', skill: 1500, wobble: 6, strike: 0.5 },
];
export const TIERS = [
  { id: 'enter', name: 'Take part', beat: 0, shards: 30, xp: 100 },
  { id: 'half', name: 'Outrank 3 bots', beat: 3, shards: 60, xp: 200 },
  { id: 'all', name: 'Outrank all 5 bots', beat: 5, shards: 120, xp: 400 },
];
