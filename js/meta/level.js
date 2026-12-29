// Player level from total experience. Level n costs 150 + 50(n - 1).
export const costOf = level => 150 + 50 * (level - 1);
export function levelOf(xp) {
  let level = 1;
  let into = xp;
  while (into >= costOf(level)) into -= costOf(level++);
  return { level, into, need: costOf(level) };
}
export const levelPay = level => (level % 5 ? 25 : 75);
