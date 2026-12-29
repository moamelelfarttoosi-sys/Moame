// weight: how often it appears. time: seconds active (0 = instant).
export const POWERUPS = {
  split: { name: 'Split', about: 'Every ball becomes three', weight: 12, time: 0, color: '#3c70d6' },
  wide: { name: 'Wide', about: 'A longer paddle', weight: 12, time: 16, color: '#25b7a6' },
  laser: { name: 'Laser', about: 'The paddle fires twin bolts', weight: 9, time: 9, color: '#e5482d' },
  grip: { name: 'Grip', about: 'Catch the ball, then aim it', weight: 8, time: 14, color: '#25b7a6' },
  blast: { name: 'Blast', about: 'The ball explodes on impact', weight: 7, time: 8, color: '#f2a71b' },
  giant: { name: 'Giant', about: 'A huge ball that hits twice as hard', weight: 8, time: 11, color: '#cc5288' },
  slow: { name: 'Slow', about: 'The ball takes its time', weight: 9, time: 10, color: '#3c70d6' },
  shield: { name: 'Shield', about: 'A floor that saves one ball', weight: 9, time: 0, color: '#25b7a6' },
  magnet: { name: 'Magnet', about: 'Pulls drops and falling balls to you', weight: 7, time: 14, color: '#cc5288' },
  stoke: { name: 'Stoke', about: 'Adds 35 heat', weight: 6, time: 0, color: '#f2a71b' },
  life: { name: 'Extra life', about: 'One more life', weight: 2, time: 0, color: '#e5482d' },
  clock: { name: 'Clock', about: 'Eight more seconds, in timed runs', weight: 14, time: 0, color: '#3c70d6' },
  shrink: { name: 'Shrink', about: 'A shorter paddle. Dodge it', weight: 5, time: 9, bad: true, color: '#3a2a30' },
  rush: { name: 'Rush', about: 'A faster ball. Dodge it', weight: 5, time: 8, bad: true, color: '#3a2a30' },
};
export const OPPOSITE = { wide: 'shrink', shrink: 'wide', slow: 'rush', rush: 'slow' };

export function rollPowerup(rng, exclude = []) {
  const pool = Object.entries(POWERUPS).filter(([k]) => !exclude.includes(k));
  let n = rng.next() * pool.reduce((s, [, p]) => s + p.weight, 0);
  for (const [k, p] of pool) if ((n -= p.weight) < 0) return k;
  return pool[0][0];
}
