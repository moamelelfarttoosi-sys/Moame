// The Daily Mystery: a wall with one unstated rule. `says` is shown once it is
// found; `hints` go from a nudge to nearly telling. The rules are in Sim.
import { daysBetween, mod } from '../meta/dates.js';
import { makeRng, hashString } from '../core/rng.js';
import { makeBoard } from './procgen.js';

export const MYSTERIES = [
  { id: 'mirror', name: 'The looking glass', says: 'What the ball breaks on one side also breaks on the other.', hints: ['Watch the side you are not aiming at.', 'The wall has two halves.', 'Break a brick off centre and look straight across.'] },
  { id: 'colour', name: 'The odd one', says: 'Break four of the right colour in one trip and the rest of it goes too.', hints: ['Not every glaze is equal today.', 'Stay with one colour for a whole trip.', 'Four of the most common colour, before the ball comes back.'] },
  { id: 'chime', name: 'Three knocks', says: 'Three Strikes in a row turn the whole wall gold.', hints: ['The wall is listening to your paddle.', 'Rhythm matters more than aim.', 'Strike three returns running, without missing one.'] },
  { id: 'lap', name: 'The grand tour', says: 'Touch both side walls and the ceiling in one trip and supplies fall.', hints: ['The way there is worth more than the wall.', 'The frame is part of the puzzle.', 'Left, right and top, before the ball comes back.'] },
  { id: 'keystone', name: 'The keystone', says: 'One brick was holding everything up.', hints: ['Something in the wall is not like the rest.', 'Look for a glint.', 'The brick that glints holds all the others.'] },
  { id: 'still', name: 'The quiet hand', says: 'Hold the paddle still and time slows down.', hints: ['You may be trying too hard.', 'Do less.', 'Keep the paddle still for two seconds while the ball is away.'] },
  { id: 'edge', name: 'The tightrope', says: 'Two edge saves shake the bottom row loose.', hints: ['Safe catches change nothing.', 'Live dangerously.', 'Return the ball off the very tip of the paddle, twice.'] },
];
const EPOCH = '2026-01-01';

export function mysteryFor(key) {
  const rng = makeRng(hashString(`brickmania:mystery:${key}`));
  const n = daysBetween(EPOCH, key);
  // Never the same rule two days running, and never tied to a weekday.
  const m = MYSTERIES[mod(n * 3 + Math.floor(n / 7), MYSTERIES.length)];
  return { ...m, key, rows: makeBoard(rng, 0.3, true), world: rng.int(5), seed: rng.int(1e9) };
}
