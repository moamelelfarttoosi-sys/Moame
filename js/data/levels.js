// The campaign: five worlds of eight stages, the eighth being a boss.
// Rows are twelve columns; six-character rows are mirrored. See bricks.js for codes.
export const WORLDS = [
  { id: 'terracotta', name: 'Terracotta Row', about: 'Clay, powder and loose bricks' },
  { id: 'frost', name: 'Frostglaze', about: 'Ice, crosswinds and slick floors' },
  { id: 'lodestone', name: 'Lodestone Works', about: 'Magnets, bumpers and rotors' },
  { id: 'night', name: 'Night Shift', about: 'Darkness, phantoms and portals' },
  { id: 'crucible', name: 'The Crucible', about: 'Kiln hearts, gravity and sinking walls' },
];

const rotor = (x, y, len, speed, move) => ({ k: 'rotor', x, y, len, speed, move });
const bumper = (x, y, r = 24, move) => ({ k: 'bumper', x, y, r, move });
const portal = (x, y, x2, y2) => ({ k: 'portal', x, y, x2, y2, r: 26 });
const well = (x, y, R, power, move) => ({ k: 'well', x, y, R, power, move });
const wind = (y0, y1, ax) => ({ k: 'wind', y0, y1, ax });
const pan = (ax, period, phase = 0) => ({ ax, ay: 0, period, phase });

export const LEVELS = [
  // Terracotta Row
  { name: 'First firing', tip: 'Where the ball meets the paddle sets its angle. Edges send it wide.',
    rows: ['222222', '111111', '33U333', '444444'] },
  { name: 'Bottle kiln', tip: 'Powder bricks explode. Chain them.',
    rows: ['....55', '....55', '...111', '..1111', '.11EE1', '.11111', '222222'] },
  { name: 'Powder keg', tip: 'Keep breaking to raise your multiplier. It cools after three seconds.',
    rows: ['111111', '1E11E1', '333333', '4E44E4', '222222', '..U...'] },
  { name: 'Loose bricks', tip: 'Breaking bricks builds heat. At full heat, tap or press Space for Mania.',
    rows: ['555555', 'M.....', '333333', '..M...', 'aaaaaa', '.M....'] },
  { name: 'Archway', tip: 'Swipe the paddle as the ball lands to put spin on it.',
    rows: ['aaaaaa', 'a11111', 'a1222U', 'a12...', 'a12.E.', 'a12...', 'a12...'] },
  { name: 'Fuse box', tip: 'A fuse burns through its whole row.',
    rows: ['1L1111', '222222', 'a.a.a.', '333L33', '444444', '.E..E.'] },
  { name: 'Courtyard', tip: 'Steel only gives way to Mania. You can leave it standing.',
    rows: ['666666', '6XX..6', '6X.UU6', '6X.EE6', '6X...6', '666666', '......', '..??..'] },
  { name: 'The Mason', boss: 'mason', tip: 'Three cracks shatter your paddle. Dodge the rubble, or smash it with the ball.' },

  // Frostglaze
  { name: 'First frost', tip: 'Frosted bricks chill the ball for a moment.',
    rows: ['IIIIII', '555555', 'I3I3I3', '555555', '..U...'] },
  { name: 'Black ice', tip: 'The floor is slick. Your paddle keeps sliding, so brake early.', mods: { slippery: true },
    rows: ['..IIII', '.I4444', 'I44E44', 'I44444', '.I4444', '..IIII'] },
  { name: 'Crosswind', tip: 'The wind blows to the right. Aim against it.', ents: [wind(440, 760, 330)],
    rows: ['333333', '.55555', '..IIII', '..E555', '....UU', '.....?'] },
  { name: 'Icicles', tip: 'Explosions shatter frost in one go.',
    rows: ['IIIIII', 'I5I5I5', 'I5I.I5', 'IEI.IE', '..I.I.', '..I...'] },
  { name: 'Drift', tip: 'Two winds, two directions.', ents: [wind(430, 580, 300), wind(610, 780, -300)],
    rows: ['444444', 'M.....', 'IIIIII', '...M..', '333333', 'I.I.I.'] },
  { name: 'Thaw', tip: 'Light one fuse and watch.', mods: { slippery: true },
    rows: ['aIIIIa', 'IELLEI', 'I5555I', 'I5EE5I', 'I5555I', 'aIIIIa'] },
  { name: 'Glacier wall', tip: 'Open a hole, then let the ball work from above.', ents: [wind(480, 760, -260)],
    rows: ['444444', '333333', 'E.55.E', 'IIIIII', 'bbabba', 'X.bb.X'] },
  { name: 'Rimefang', boss: 'rime', tip: 'Shards of ice slow your paddle. Break the orbiting frost to reach the core.' },

  // Lodestone Works
  { name: 'Attraction', tip: 'Lodestones bend the ball towards them.',
    rows: ['666666', '6P66P6', '222222', '......', '..aa..', '..UP..'] },
  { name: 'Pinball alley', tip: 'Bumpers kick the ball straight back.',
    ents: [bumper(180, 460), bumper(360, 540, 28), bumper(540, 460)],
    rows: ['111111', '222222', 'aEaaEa', '333333', '666666'] },
  { name: 'Turnstile', tip: 'Time your shot through the rotors.',
    ents: [rotor(200, 500, 150, 1.5), rotor(520, 500, 150, -1.5)],
    rows: ['555555', '5R55R5', '444444', '4E44E4', 'aaaaaa'] },
  { name: 'Polarity', tip: 'Repellers push the ball away. Come at them from the side.',
    rows: ['PP..RR', '66..22', '66EE22', '66..22', 'aaMMaa', '..U...'] },
  { name: 'Gearbox', tip: 'The rotors travel. So should you.',
    ents: [rotor(360, 520, 190, 1.9, pan(170, 7)), bumper(90, 600, 22), bumper(630, 600, 22)],
    rows: ['bb11bb', 'b1L111', '111111', 'a.PP.a', '222222', '.M....'] },
  { name: 'Iron filings', tip: 'Feed the magnet a fast ball and it will do the aiming.',
    rows: ['a.a.a.', '.6.6.6', 'a.P.a.', '.6.E.6', 'a.a.P.', '.6.6.6', 'b.b.b.'], ents: [bumper(360, 560, 26, pan(200, 6))] },
  { name: 'The foundry', tip: 'Break the frame or slip the ball inside. Both work.',
    ents: [rotor(150, 570, 130, 2.2), rotor(570, 570, 130, -2.2), bumper(360, 600, 26)],
    rows: ['bXXbbb', 'X22222', 'X2PEE2', 'b22L22', 'X2PEE2', 'X22222', 'bXX.bb'] },
  { name: 'Lodestar', boss: 'lodestar', tip: 'It pulls, then it pushes. Watch the colour of the rings.' },

  // Night Shift
  { name: 'Lights out', tip: 'The ball is your lantern.', mods: { dark: true },
    rows: ['222222', '333333', '2E22E2', '333333', '..UU..'] },
  { name: 'Phantoms', tip: 'Phantoms are solid only while they are lit.',
    rows: ['GGGGGG', '555555', 'G5G5G5', '555555', 'GGGGGG'] },
  { name: 'Back door', tip: 'Portals keep your speed and direction.', ents: [portal(90, 640, 360, 112)],
    rows: ['aaaa..', 'a55a..', 'a5Ea..', 'a55aaa', 'bXXXXb', '......', '..G.G.'] },
  { name: 'Night market', tip: 'Something is hidden in the gaps.', mods: { dark: true },
    rows: ['6.4.2.', '.?.U.E', '4.2.6.', '.G.G.G', '2.6.4.', '.M....', 'aaa.aa'] },
  { name: 'Séance', tip: 'Alternate rows take turns.', ents: [portal(110, 560, 610, 560), rotor(360, 560, 150, 1.4)],
    rows: ['bGbGbG', 'GEGGEG', '333333', 'GGGGGG', '555555', 'G.G.G.'] },
  { name: 'Revolving door', tip: 'In at the bottom, out at the top.', ents: [portal(80, 620, 192, 142), portal(640, 620, 528, 142), bumper(360, 600, 30)],
    rows: ['55XX55', '5L..E5', '5a..a5', '5aPPa5', '555555', 'M.....'] },
  { name: 'Graveyard shift', tip: 'Light the powder and you will see everything.', mods: { dark: true }, ents: [rotor(360, 600, 180, -1.7, pan(140, 8))],
    rows: ['bbabba', 'GEGGEG', '666666', 'aLaaaa', 'G.GG.G', '444444', '..U.?.'] },
  { name: 'The Nightwatch', boss: 'watch', tip: 'It can only be hurt while its eye is open.' },

  // The Crucible
  { name: 'Kiln hearts', tip: 'Hearts re-fire broken neighbours. Break them first.',
    rows: ['111111', '1H11H1', '222222', '......', '333333', '3H33E3'] },
  { name: 'Sinking wall', tip: 'The wall is coming down. Do not let it cross the line.', mods: { descend: 4.5 },
    rows: ['bbbbbb', 'aaaaaa', '1E11E1', '222222', '3L3333', '444444', '..U...'] },
  { name: 'Event horizon', tip: 'The gravity well bends every shot. Use it.', ents: [well(360, 560, 250, 1500)],
    rows: ['555555', '5E55E5', 'aa..aa', '66..66', '6H..66', '666666'] },
  { name: 'Pressure', tip: 'Hearts and a sinking wall. Work fast.', mods: { descend: 3.6 },
    rows: ['bb11bb', '1H11E1', '111111', 'aa22aa', '2E22H2', '222222'] },
  { name: 'Binary stars', tip: 'Two wells, one ball. Trust the curve.',
    ents: [well(190, 560, 210, 1500, pan(70, 9)), well(530, 560, 210, 1500, pan(70, 9, 0.5))],
    rows: ['3P33P3', 'a4444a', 'G4EE4G', 'a4444a', '333333', 'G.M...'] },
  { name: 'Clockwork', tip: 'Everything moves. Find the rhythm.', mods: { slippery: true },
    ents: [rotor(180, 580, 150, 2.4), rotor(540, 580, 150, -2.4), portal(360, 640, 360, 112)],
    rows: ['bLbb..', 'M.....', 'aHaa..', '.M....', '2E22..', '..M...', '666666'] },
  { name: 'Last bricks', tip: 'Everything you have learned.', mods: { descend: 2.6 }, ents: [bumper(110, 640, 24), bumper(610, 640, 24)],
    rows: ['bbbbbb', 'bHLEPb', 'a5555a', 'aGIIGa', 'a5E5Ha', 'bbabba', '..U.?.'] },
  { name: 'The Kilnmaster', boss: 'kiln', tip: 'Every trick you have met, in one furnace.' },
];

export const worldOf = index => Math.floor(index / 8);
