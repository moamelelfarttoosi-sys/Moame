// Reads a finished run and says one useful thing about it: what went well, what
// to try next, and which personal marks were beaten.
export const MARKS = [
  ['maxCombo', 'Longest combo'], ['bestFlight', 'Most bricks in one trip'], ['bestChain', 'Longest chain'], ['bestRun', 'Longest glaze run'],
];

// How often a Strike press met the ball, or null when there were too few to say.
export const timing = s => (s.swings >= 4 ? Math.round((100 * s.strikes) / s.swings) : null);

// `before` is the lifetime stats from before this run was added.
export function marksOf(stats, before) {
  return MARKS.filter(([k]) => before.runs > 0 && stats[k] > (before[k] ?? 0) && stats[k] >= 6).map(([k, name]) => ({ key: k, name, n: stats[k], was: before[k] ?? 0 }));
}

export function adviceFor({ stats: s, won, spec }, life) {
  if (spec.mode === 'classic' && spec.level === 0) return won ? 'Next, learn the Strike: press just as the ball lands.' : 'Stay under the ball first. Aim with the edges once that feels easy.';
  if (spec.mode === 'mystery' && !s.mystery) return won ? 'The wall is down, but its secret got away. It is still there if you play again.' : 'Forget the wall for a minute and try odd things. There are hints on the Daily page.';
  if (spec.mode === 'chaos' && !won && s.boards === 2) return 'The Fortress mends one brick at a time. Open one side and keep the ball going in there.';
  if (spec.mode === 'chaos' && !won && s.boards === 5) return 'The Core only opens once its orbiting conduits are broken. Save Mania for that moment.';
  if (!won && s.livesLost && s.touches < 12) return 'Watch where the ball will land, not where it is. The Slow and Shield drops buy time.';
  if (!life.strikes) return 'Press just as the ball lands to Strike. One hit can clear a whole patch of colour.';
  const hit = timing(s);
  if (hit !== null && hit < 45) return `${hit}% of your presses met the ball. Press when the paddle’s rim lights up.`;
  if (s.strikes < s.touches * 0.25) return 'You let most returns go without a Strike. Each one also keeps your combo alive.';
  if (s.strikes >= 4 && s.perfects < s.strikes * 0.25) return 'Strike from the middle of the paddle for a Perfect. It sends a second ball from the other side.';
  if (!s.falls) return 'Nothing fell this time. Cut a patch off from the top row and it comes down on its own.';
  if (s.falls > 8 && s.catches < s.falls * 0.2) return 'Falling bricks pay extra when you catch them on the paddle.';
  if (s.maxCombo < 24) return 'Combos cool after three seconds. Strikes and falling bricks keep them warm.';
  return hit !== null && hit >= 75 ? `Clean timing: ${hit}% of your presses met the ball.` : 'Good run. Look for the hit that brings down the most at once.';
}
