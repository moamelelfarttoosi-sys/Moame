// Cosmetic glazes, bought with shards, and the achievement list.
export const PADDLES = [
  { id: 'cream', name: 'Cream slip', cost: 0, a: '#fff1d9', b: '#e0b98a' },
  { id: 'celadon', name: 'Celadon', cost: 60, a: '#bff0dc', b: '#3f9f8c' },
  { id: 'cobalt', name: 'Cobalt', cost: 120, a: '#9dbdff', b: '#2a50b4' },
  { id: 'oxblood', name: 'Oxblood', cost: 200, a: '#ff9b86', b: '#a3182a' },
  { id: 'tenmoku', name: 'Tenmoku', cost: 320, a: '#d79a5e', b: '#3b1c14' },
  { id: 'gold', name: 'Gold lustre', cost: 600, a: '#fff0a8', b: '#d38a0e' },
];
export const TRAILS = [
  { id: 'ember', name: 'Ember', cost: 0, a: '#ffcf7a', b: '#ef5a2a' },
  { id: 'mint', name: 'Copper flame', cost: 60, a: '#c9ffe9', b: '#1fb59d' },
  { id: 'violet', name: 'Manganese', cost: 120, a: '#ffc8ec', b: '#b0408c' },
  { id: 'blue', name: 'Gas jet', cost: 200, a: '#cfe4ff', b: '#3a6df0' },
  { id: 'chalk', name: 'Chalk line', cost: 320, a: '#ffffff', b: '#d9c4ac' },
  { id: 'prism', name: 'Majolica', cost: 600, a: '#ffffff', b: 'prism' },
];

// `of` returns current progress towards `n`.
export const ACHIEVEMENTS = [
  { id: 'first', name: 'First firing', about: 'Clear a campaign stage', n: 1, of: s => s.cleared, pay: 10 },
  { id: 'b500', name: 'Hod carrier', about: 'Break 500 bricks', n: 500, of: s => s.stats.bricks, pay: 20 },
  { id: 'b5000', name: 'Demolition crew', about: 'Break 5,000 bricks', n: 5000, of: s => s.stats.bricks, pay: 80 },
  { id: 'b20000', name: 'Rubble baron', about: 'Break 20,000 bricks', n: 20000, of: s => s.stats.bricks, pay: 200 },
  { id: 'c25', name: 'Warming up', about: 'Reach a combo of 25', n: 25, of: s => s.stats.maxCombo, pay: 20 },
  { id: 'c60', name: 'White hot', about: 'Reach a combo of 60', n: 60, of: s => s.stats.maxCombo, pay: 60 },
  { id: 'm1', name: 'Mania', about: 'Trigger Mania', n: 1, of: s => s.stats.manias, pay: 10 },
  { id: 'm50', name: 'Maniac', about: 'Trigger Mania 50 times', n: 50, of: s => s.stats.manias, pay: 80 },
  { id: 'ex', name: 'Powder monkey', about: 'Set off 100 explosions', n: 100, of: s => s.stats.explosions, pay: 40 },
  { id: 'hoop', name: 'Through the hoop', about: 'Send a ball through 10 gold hoops', n: 10, of: s => s.stats.hoops, pay: 40 },
  { id: 'secret', name: 'Archaeologist', about: 'Find 5 secret bricks', n: 5, of: s => s.stats.secrets, pay: 40 },
  { id: 'w1', name: 'Out-built', about: 'Defeat the Mason', n: 1, of: s => +!!s.bosses.mason, pay: 30 },
  { id: 'w2', name: 'Defrosted', about: 'Defeat Rimefang', n: 1, of: s => +!!s.bosses.rime, pay: 30 },
  { id: 'w3', name: 'Demagnetised', about: 'Defeat Lodestar', n: 1, of: s => +!!s.bosses.lodestar, pay: 40 },
  { id: 'w4', name: 'Eyes shut', about: 'Defeat the Nightwatch', n: 1, of: s => +!!s.bosses.watch, pay: 40 },
  { id: 'w5', name: 'New Kilnmaster', about: 'Defeat the Kilnmaster', n: 1, of: s => +!!s.bosses.kiln, pay: 100 },
  { id: 'rush', name: 'Changing of the guard', about: 'Finish the boss gauntlet', n: 1, of: s => +!!s.bosses.gauntlet, pay: 150 },
  { id: 's30', name: 'Collector', about: 'Earn 30 campaign stars', n: 30, of: s => s.stars, pay: 50 },
  { id: 's120', name: 'Perfect glaze', about: 'Earn all 120 campaign stars', n: 120, of: s => s.stars, pay: 400 },
  { id: 'end', name: 'Deep shaft', about: 'Reach row 60 in Endless', n: 60, of: s => s.stats.bestDepth, pay: 60 },
  { id: 'ta', name: 'Against the clock', about: 'Clear 5 walls in one Time attack', n: 5, of: s => s.stats.bestBoards, pay: 60 },
  { id: 'miss', name: 'Journeyman', about: 'Complete all 12 missions', n: 12, of: s => s.missions, pay: 120 },
  { id: 'lab', name: 'Mad scientist', about: 'Clear all 6 experiments', n: 6, of: s => s.labs, pay: 80 },
  { id: 'day', name: 'Regular', about: 'Complete 7 daily challenges', n: 7, of: s => s.stats.dailies, pay: 80 },
];
