// Seasonal events. One runs at a time, for two weeks, in this order; progress
// is kept, so an event picks up where you left it when it returns.
const portal = (x, y, x2, y2) => ({ k: 'portal', x, y, x2, y2, r: 26 });
const bumper = (x, y, r = 24, move) => ({ k: 'bumper', x, y, r, move });
const rotor = (x, y, len, speed) => ({ k: 'rotor', x, y, len, speed });
const well = (x, y, R, power, move) => ({ k: 'well', x, y, R, power, move });

const track = (a, b, c, d) => [
  { at: 100, shards: 30 }, { at: 250, item: a }, { at: 450, shards: 50 }, { at: 650, item: b },
  { at: 850, shards: 70 }, { at: 1050, item: c }, { at: 1250, shards: 100 }, { at: 1500, item: d },
];

export const EVENTS = [
  {
    id: 'frost', name: 'Frostfall', world: 5, line: 'The kilns have gone cold', about: 'Cold snaps freeze clay bricks back into frost, and the floor is sheet ice.',
    mods: { slippery: true, snap: 9 }, track: track('t-aurora', 'a-icehouse', 'f-icicle', 'n-frost'),
    missions: [
      { id: 'ice', name: 'Icebreaker', about: 'Shatter 80 frosted bricks', metric: 'ices', how: 'sum', n: 80 },
      { id: 'win', name: 'Winter round', about: 'Clear 4 Frostfall stages', metric: 'wins', how: 'sum', n: 4 },
      { id: 'combo', name: 'Avalanche', about: 'Reach a combo of 25', metric: 'combo', how: 'max', n: 25 },
      { id: 'safe', name: 'Sure-footed', about: 'Clear a stage without losing a life', metric: 'flawless', how: 'sum', n: 1 },
    ],
    stages: [
      { name: 'First snow', rows: ['333333', '4I44I4', '333333', '..U...'] },
      { name: 'Snowdrift', rows: ['....I3', '..II33', 'II3333', 'I3E33E', '333333'] },
      { name: 'Frozen pond', rows: ['IIIIII', 'I4444I', 'I4EE4I', 'I4444I', 'IIIIII'], ents: [bumper(360, 540, 26)] },
      { name: 'Skaters', rows: ['444444', 'M.....', 'I3I3I3', '..M...', 'I4I4I4'], ents: [rotor(360, 560, 170, 1.5)] },
      { name: 'Midwinter', rows: ['bIIIIb', 'I5E55I', 'I555LI', 'I5P55I', 'bIIIIb', '..U.?.'], ents: [bumper(120, 580), bumper(600, 580)] },
    ],
  },
  {
    id: 'neon', name: 'Neon Overdrive', world: 6, line: 'The town has discovered electricity', about: 'Charged bricks arc to their three nearest neighbours. Set off one and count the rest.',
    mods: { speed: 1.08 }, track: track('t-filament', 'e-arc', 'a-arcade', 'n-neon'),
    missions: [
      { id: 'arc', name: 'Live wire', about: 'Jump 120 arcs between bricks', metric: 'arcs', how: 'sum', n: 120 },
      { id: 'win', name: 'Night circuit', about: 'Clear 4 Neon Overdrive stages', metric: 'wins', how: 'sum', n: 4 },
      { id: 'mania', name: 'Overload', about: 'Trigger Mania 4 times', metric: 'manias', how: 'sum', n: 4 },
      { id: 'quick', name: 'Fast current', about: 'Clear a stage in under 90 seconds', metric: 'quick', how: 'sum', n: 1 },
    ],
    stages: [
      { name: 'Switch on', rows: ['666666', '4Z44Z4', '666666', '4444Z4'] },
      { name: 'Circuit', rows: ['aaaaaa', 'aZ...Z', 'a.6666', 'a.6Z6Z', 'a.6666', 'aZZaaa'] },
      { name: 'Signage', rows: ['Z4Z4Z4', '......', '666666', 'Z.ZZ.Z', '444444'], ents: [bumper(200, 540), bumper(520, 540)] },
      { name: 'Grid lock', rows: ['b.Z.b.', '666666', 'b.Z.b.', '444444', 'b.Z.b.', '222222'], ents: [rotor(360, 590, 180, 2)] },
      { name: 'Blackout risk', rows: ['bZbbZb', '6666H6', 'Z4Z4Z4', '66E666', 'bZbbZb', '..U.?.'], ents: [bumper(360, 560, 28)] },
    ],
  },
  {
    id: 'hunt', name: 'Treasure Hunt', world: 7, line: 'Something is buried under the claypit', about: 'Strongboxes hide relics. Break them open, catch what falls, and find enough to unseal the vault.',
    mods: {}, track: track('t-doubloon', 'a-vault', 'e-coins', 'n-hunt'),
    missions: [
      { id: 'relic', name: 'Digger', about: 'Catch 20 relics', metric: 'relics', how: 'sum', n: 20 },
      { id: 'secret', name: 'X marks it', about: 'Uncover 4 secret bricks', metric: 'secrets', how: 'sum', n: 4 },
      { id: 'win', name: 'Expedition', about: 'Clear 4 Treasure Hunt stages', metric: 'wins', how: 'sum', n: 4 },
      { id: 'shard', name: 'Loose change', about: 'Catch 50 shards on the hunt', metric: 'shards', how: 'sum', n: 50 },
    ],
    stages: [
      { name: 'Topsoil', rows: ['222222', '33T333', '222222', '.?..U.'] },
      { name: 'Claypit', rows: ['111111', '1T11E1', 'aaaaaa', '..3T33', '..3333'] },
      { name: 'Old tunnel', rows: ['aaaaaa', 'aT..?.', 'aaaaE.', '..aT..', '.?aaaa'], ents: [portal(90, 600, 360, 112)] },
      { name: 'Guarded', rows: ['bbTTbb', '222222', '2E22E2', 'XX..XX', '..TT..'], ents: [rotor(200, 560, 140, 1.7), rotor(520, 560, 140, -1.7)] },
      { name: 'The vault', relics: 10, rows: ['TbTbTb', 'b2222b', 'T2?E2T', 'b2222b', 'TbLbTb'], mods: { rich: true } },
    ],
  },
  {
    id: 'cosmic', name: 'Cosmic Frontier', world: 8, line: 'A kiln was fired too high', about: 'The tide pulls left, then right, every six seconds. Portals and gravity wells do the rest.',
    mods: { tide: 300 }, track: track('t-comet', 'a-orbit', 'f-orbit', 'n-cosmic'),
    missions: [
      { id: 'portal', name: 'Shortcut', about: 'Pass through 25 portals', metric: 'portals', how: 'sum', n: 25 },
      { id: 'win', name: 'Flight plan', about: 'Clear 4 Cosmic Frontier stages', metric: 'wins', how: 'sum', n: 4 },
      { id: 'hoop', name: 'Docking', about: 'Send a ball through 3 gold hoops', metric: 'hoops', how: 'sum', n: 3 },
      { id: 'score', name: 'Escape velocity', about: 'Score 15,000 in one stage', metric: 'score', how: 'max', n: 15000 },
    ],
    stages: [
      { name: 'Lift-off', rows: ['555555', '6E66E6', '555555', '..U...'], ents: [portal(90, 560, 630, 560)] },
      { name: 'Satellites', rows: ['5.5.5.', '.6.6.6', '5.E.5.', '.6.6.6'], ents: [well(360, 540, 220, 1300)] },
      { name: 'Airlock', rows: ['bbbbbb', 'b55..5', 'b5E..5', 'bbXXbb'], ents: [portal(100, 620, 304, 126), portal(620, 620, 416, 154)] },
      { name: 'Asteroid belt', rows: ['a.6.a.', 'M.....', '.6.a.6', '...M..', 'a.E.a.'], ents: [well(200, 560, 190, 1300), well(520, 560, 190, 1300)] },
      { name: 'Deep field', rows: ['b5555b', '5P55P5', '5G5G5G', '5E55E5', 'b5555b'], ents: [portal(90, 580, 630, 700), well(360, 560, 200, 1400)] },
    ],
  },
  {
    id: 'cup', name: 'Championship Season', world: 9, line: 'Five rounds, one cup', about: 'Every round is a score to reach before the clock runs out. The walls refill until you make it.',
    mods: {}, track: track('t-ribbon', 'a-stadium', 'f-laurel', 'n-cup'),
    missions: [
      { id: 'win', name: 'Contender', about: 'Win 5 rounds', metric: 'wins', how: 'sum', n: 5 },
      { id: 'crit', name: 'Marksman', about: 'Land 15 critical hits', metric: 'crits', how: 'sum', n: 15 },
      { id: 'combo', name: 'Crowd pleaser', about: 'Reach a combo of 30', metric: 'combo', how: 'max', n: 30 },
      { id: 'safe', name: 'Clean sheet', about: 'Win a round without losing a life', metric: 'flawless', how: 'sum', n: 1 },
    ],
    stages: [
      { name: 'Qualifier', target: 5000, time: 90, rows: ['222222', '1E11E1', '222222', '..U...'] },
      { name: 'Round of 16', target: 8000, time: 90, rows: ['111111', '2L2222', 'a.a.a.', '1E11E1'] },
      { name: 'Quarter-final', target: 11000, time: 95, rows: ['444444', '4E44E4', '333333', '3E33E3'], ents: [bumper(360, 540, 28)] },
      { name: 'Semi-final', target: 14000, time: 100, rows: ['aaaaaa', '5E5E5E', '666666', '6L6666'], ents: [rotor(360, 560, 180, 1.8)] },
      { name: 'Final', target: 20000, time: 110, rows: ['bEbbEb', '111111', '1E1L1E', '222222', '2E22E2'], ents: [bumper(180, 560), bumper(540, 560)] },
    ],
  },
];
export const EVENT_WEEKS = 2;
export const EVENT_XP = { clear: 100, repeat: 50, star: 25, mission: 150 };
