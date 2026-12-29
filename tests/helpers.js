import { Sim } from '../js/game/sim.js';

// An in-memory stand-in for localStorage.
export const store = (init = null) => {
  const m = new Map(init === null ? [] : [['brickmania.save', init]]);
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } };
};

const ZERO = new Sim({ board: { rows: ['1.....'] }, speed: 450, seed: 1 }).stats;
export const result = ({ stats, ...over } = {}) => ({
  spec: { mode: 'classic', level: 0 }, seed: 1, duel: null, won: true, score: 1000, bonus: 0, goals: [], stars: 2, time: 60, reason: null, ...over,
  stats: { ...structuredClone(ZERO), bricks: 40, touches: 9, maxCombo: 5, shards: 3, powerups: 1, boards: 1, ...stats },
});
