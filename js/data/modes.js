// Content for the modes other than the campaign.
const rotor = (x, y, len, speed) => ({ k: 'rotor', x, y, len, speed });

export const MISSIONS = [
  { id: 'sweep', name: 'Clean sweep', goal: 'Clear the wall with one life and no power-ups', world: 0, lives: 1, mods: { noDrops: true },
    rows: ['222222', '1E11E1', '333333', '444444'] },
  { id: 'hands', name: 'Fine china', goal: 'Clear the clay with one of six porcelain bricks intact', world: 1, protect: 5,
    rows: ['O44444', '444444', '555555', '5.5E55', '......', '.O..O.'] },
  { id: 'thrift', name: 'Light touch', goal: 'Clear the wall in 26 paddle touches', world: 0, touches: 26,
    rows: ['222222', 'E1111E', '1L1111', '33UU33'] },
  { id: 'streak', name: 'Hot streak', goal: 'Reach a combo of 30', world: 4, objective: { type: 'combo', n: 30 },
    rows: ['111111', '222222', '111111', '222222', '1E11E1', '222222'] },
  { id: 'glint', name: 'Glint rush', goal: 'Catch 20 shards in 90 seconds', world: 2, time: 90, objective: { type: 'shards', n: 20 }, mods: { rich: true },
    rows: ['222222', 'U2222U', '666666', '2E22E2', '666666'] },
  { id: 'narrow', name: 'Narrow margins', goal: 'Clear the wall with half a paddle', world: 3, mods: { paddle: 0.5 },
    rows: ['555555', '5E55U5', 'a.aa.a', '444444'] },
  { id: 'mirror', name: 'Mirror hand', goal: 'Clear the wall with reversed controls', world: 1, mods: { mirror: true },
    rows: ['444444', '4EE444', '333333', '..UU..'] },
  { id: 'blackout', name: 'Blackout', goal: 'Clear the phantoms in the dark', world: 3, mods: { dark: true },
    rows: ['GGGGGG', '6E66E6', 'GGGGGG', '666666'] },
  { id: 'rush', name: 'Overdrive', goal: 'Clear the wall in 75 seconds with a fast ball', world: 4, time: 75, mods: { speed: 1.35 },
    rows: ['111111', '1E1L11', '222222', '2E22E2'] },
  { id: 'chain', name: 'Chain reaction', goal: 'Clear the wall in 18 paddle touches', world: 0, touches: 18,
    rows: ['aE.a1a', 'a1.aEa', '......', 'aLaaaa', '......', '1a.E1a', '1..U..'] },
  { id: 'sky', name: 'Falling sky', goal: 'Survive the rubble for 60 seconds', world: 0, objective: { type: 'survive', n: 60 }, mods: { rain: 1.3 },
    rows: ['aaaaaa', '333333', '1E11E1', '333333'] },
  { id: 'mania', name: 'Heat treatment', goal: 'Trigger Mania three times', world: 4, objective: { type: 'mania', n: 3 },
    rows: ['bXbXbX', '111111', '2E22E2', '111111', '222222', '1E11E1'] },
];
export const missionUnlocked = (index, done) => done >= Math.floor(index / 4) * 3;

export const EXPERIMENTS = [
  { id: 'moon', name: 'Moonfall', about: 'The ball has weight. Every touch throws it back up.', world: 3, mods: { gravity: 900 }, top: 196,
    rows: ['..5555', '.55EE5', '.5U555', '..5555', '...444'] },
  { id: 'hole', name: 'Singularity', about: 'A black hole wanders the field and bends every shot.', world: 4,
    ents: [{ k: 'well', x: 360, y: 500, R: 320, power: 2100, move: { ax: 210, ay: 130, period: 11, phase: 0 } }],
    rows: ['666666', '6E66E6', '222222', 'a2LL2a'] },
  { id: 'decks', name: 'Twin decks', about: 'No ceiling. One hand moves a paddle at each end.', world: 1, mods: { twin: true }, top: 336,
    rows: ['.44444', '44E444', 'aaUUaa', '55E555', '.55555'] },
  { id: 'swarm', name: 'Swarm', about: 'Fourteen tiny balls. Keep one of them alive.', world: 0, mods: { swarm: 14 },
    rows: ['bbbbbb', 'aaaaaa', 'a1EE1a', 'aaaaaa', '222222', '333333'] },
  { id: 'wheel', name: 'Ferris wheel', about: 'The whole wall turns.', world: 2, mods: { wheel: true }, rows: [] },
  { id: 'loop', name: 'No walls', about: 'Leave on the left, return on the right.', world: 1, mods: { wrap: true },
    ents: [rotor(360, 540, 180, 1.6)], rows: ['5.55.5', '4E44.4', '5.55.5', 'a.aaEa', '3.33.3'] },
];

// Opened by one of the secrets in items.js.
export const HIDDEN_STAGE = { id: 'kiln', name: 'The old kiln', about: 'Bricked up before the town had a name.', world: 0, tip: 'Nobody has fired this one in a century.',
  rows: ['..HbbH', '.b1111', 'b1E1T1', 'b1111L', 'b1E1T1', '.b1111', '..bbbb', '.?..U.'],
  ents: [{ k: 'portal', x: 90, y: 640, x2: 360, y2: 330, r: 26 }] };

export const DAILY_TWISTS = [
  { id: 'dark', name: 'Lights out', mods: { dark: true } },
  { id: 'slip', name: 'Slick floor', mods: { slippery: true } },
  { id: 'fast', name: 'Fast ball', mods: { speed: 1.18 } },
  { id: 'rich', name: 'Shard rain', mods: { rich: true } },
  { id: 'sink', name: 'Sinking wall', mods: { descend: 3 } },
  { id: 'narrow', name: 'Narrow paddle', mods: { paddle: 0.75 } },
  { id: 'rain', name: 'Falling rubble', mods: { rain: 3.2 } },
  { id: 'wrap', name: 'No walls', mods: { wrap: true } },
];
