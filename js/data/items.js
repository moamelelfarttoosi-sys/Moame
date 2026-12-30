// Everything cosmetic. None of it affects play.
// Paint fields: paddle/trail a+b; effect style; arena f (top, bottom) + frame;
// frame c (colours) + style; avatar bg + art; title has only its name.
// Source: cost in shards, or `from` one of level, event, calendar, secret, start.
export const KINDS = { paddle: 'Paddles', trail: 'Balls', effect: 'Shatters', arena: 'Arenas', avatar: 'Portraits', frame: 'Frames', title: 'Titles' };
export const RARITY = { common: 'Common', rare: 'Rare', epic: 'Epic', legend: 'Legendary' };

const it = (kind, id, name, rarity, source, paint = {}) => ({ kind, id, name, rarity, ...(typeof source === 'number' ? { cost: source } : { cost: 0, from: source }), ...paint });
const start = { start: 1 };
const lv = level => ({ level });
const ev = event => ({ event });

export const ITEMS = [
  it('paddle', 'cream', 'Cream slip', 'common', start, { a: '#fff1d9', b: '#e0b98a' }),
  it('paddle', 'celadon', 'Celadon', 'common', 60, { a: '#bff0dc', b: '#3f9f8c' }),
  it('paddle', 'cobalt', 'Cobalt', 'common', 120, { a: '#9dbdff', b: '#2a50b4' }),
  it('paddle', 'oxblood', 'Oxblood', 'rare', 200, { a: '#ff9b86', b: '#a3182a' }),
  it('paddle', 'tenmoku', 'Tenmoku', 'rare', 320, { a: '#d79a5e', b: '#3b1c14' }),
  it('paddle', 'p-raku', 'Raku', 'epic', lv(12), { a: '#c8f0ff', b: '#6b3f8c' }),
  it('paddle', 'gold', 'Gold lustre', 'legend', 600, { a: '#fff0a8', b: '#d38a0e' }),

  it('trail', 'ember', 'Ember', 'common', start, { a: '#ffcf7a', b: '#ef5a2a' }),
  it('trail', 'mint', 'Copper flame', 'common', 60, { a: '#c9ffe9', b: '#1fb59d' }),
  it('trail', 'violet', 'Manganese', 'common', 120, { a: '#ffc8ec', b: '#b0408c' }),
  it('trail', 'blue', 'Gas jet', 'rare', 200, { a: '#cfe4ff', b: '#3a6df0' }),
  it('trail', 'chalk', 'Chalk line', 'rare', 320, { a: '#ffffff', b: '#d9c4ac' }),
  it('trail', 't-aurora', 'Aurora', 'epic', ev('frost'), { a: '#eafff6', b: '#4fd6b0' }),
  it('trail', 't-filament', 'Filament', 'epic', ev('neon'), { a: '#fff7c2', b: '#ff3f8e' }),
  it('trail', 't-doubloon', 'Doubloon', 'epic', ev('hunt'), { a: '#fff0a8', b: '#c98a12' }),
  it('trail', 't-comet', 'Comet', 'epic', ev('cosmic'), { a: '#ffffff', b: '#7a6bff' }),
  it('trail', 't-ribbon', 'Victory ribbon', 'epic', ev('cup'), { a: '#ffffff', b: '#e5482d' }),
  it('trail', 'prism', 'Majolica', 'legend', 600, { a: '#ffffff', b: 'prism' }),
  it('trail', 't-gold', 'Gold leaf', 'legend', { secret: 'corners' }, { a: '#fff6d0', b: '#f2b01e' }),
  it('trail', 't-ghost', 'Ghost light', 'legend', { secret: 'code' }, { a: '#ffffff', b: '#9fb8ff' }),

  it('effect', 'e-shards', 'Broken clay', 'common', start, { style: 'shards' }),
  it('effect', 'e-dust', 'Kiln dust', 'common', 80, { style: 'dust' }),
  it('effect', 'e-petals', 'Petals', 'rare', 180, { style: 'petals' }),
  it('effect', 'e-sparks', 'Forge sparks', 'rare', lv(8), { style: 'sparks' }),
  it('effect', 'e-arc', 'Short circuit', 'epic', ev('neon'), { style: 'arc' }),
  it('effect', 'e-coins', 'Coin burst', 'epic', ev('hunt'), { style: 'coins' }),
  it('effect', 'e-confetti', 'Confetti', 'legend', 450, { style: 'confetti' }),

  it('arena', 'a-local', 'Local colour', 'common', start, {}),
  it('arena', 'a-slate', 'Slate', 'common', 90, { f: ['#26323c', '#12181e'], frame: '#7d8f9c' }),
  it('arena', 'a-moss', 'Mossy brick', 'rare', 180, { f: ['#1f3a2b', '#0d1c14'], frame: '#6a9a5b' }),
  it('arena', 'a-plum', 'Plum cellar', 'rare', lv(6), { f: ['#3d1838', '#1b0819'], frame: '#a65591' }),
  it('arena', 'a-icehouse', 'Icehouse', 'epic', ev('frost'), { f: ['#1b5468', '#082836'], frame: '#bdeef2' }),
  it('arena', 'a-arcade', 'Arcade back room', 'epic', ev('neon'), { f: ['#3b0f45', '#140519'], frame: '#ff3f8e' }),
  it('arena', 'a-vault', 'Vault', 'epic', ev('hunt'), { f: ['#443010', '#1b1205'], frame: '#e0a92e' }),
  it('arena', 'a-orbit', 'Observation deck', 'epic', ev('cosmic'), { f: ['#231c55', '#0b0822'], frame: '#8d7be0' }),
  it('arena', 'a-stadium', 'Centre court', 'epic', ev('cup'), { f: ['#5a1a16', '#240807'], frame: '#fff1d9' }),

  it('avatar', 'v-ember', 'Ember', 'common', start, { bg: '#b8341f', art: 'stoke' }),
  it('avatar', 'v-urn', 'Urn', 'common', start, { bg: '#0f7567', art: 'urn' }),
  it('avatar', 'v-ghost', 'Phantom', 'common', 40, { bg: '#5a3a96', art: 'phase' }),
  it('avatar', 'v-lode', 'Lodestone', 'common', 40, { bg: '#9a2f62', art: 'magnet' }),
  it('avatar', 'v-mason', 'The Mason', 'rare', { boss: 'mason' }, { bg: '#5a1430', art: 'boss:mason' }),
  it('avatar', 'v-rime', 'Rimefang', 'rare', { boss: 'rime' }, { bg: '#0c3f56', art: 'boss:rime' }),
  it('avatar', 'v-star', 'Lodestar', 'rare', { boss: 'lodestar' }, { bg: '#2c0f33', art: 'boss:lodestar' }),
  it('avatar', 'v-watch', 'The Nightwatch', 'epic', { boss: 'watch' }, { bg: '#16264f', art: 'boss:watch' }),
  it('avatar', 'v-kiln', 'The Kilnmaster', 'epic', { boss: 'kiln' }, { bg: '#8a5406', art: 'boss:kiln' }),
  it('avatar', 'v-fort', 'The Fortress', 'rare', { boss: 'fortress' }, { bg: '#3d2a24', art: 'boss:fortress' }),
  it('avatar', 'v-core', 'The Core', 'rare', { boss: 'core' }, { bg: '#0d3a45', art: 'boss:core' }),
  it('avatar', 'v-frac', 'The Fracture', 'epic', { boss: 'fracture' }, { bg: '#241a4d', art: 'boss:fracture' }),
  it('avatar', 'v-over', 'The Overlord', 'legend', { boss: 'overlord' }, { bg: '#2e060a', art: 'boss:overlord' }),
  it('avatar', 'v-cat', 'The kiln cat', 'epic', { secret: 'cat' }, { bg: '#7a3a12', art: 'cat:0' }),
  it('avatar', 'v-potter', 'The First Potter', 'legend', { boss: 'potter' }, { bg: '#1c050d', art: 'boss:potter' }),

  it('frame', 'f-plain', 'Bisque', 'common', start, { c: ['#c98b6a', '#8a4a32'] }),
  it('frame', 'f-teal', 'Glazed rim', 'common', 80, { c: ['#5fe0cf', '#12806f'] }),
  it('frame', 'f-rope', 'Coiled rope', 'rare', lv(4), { c: ['#ffd9a0', '#a0622a'], style: 'dash' }),
  it('frame', 'f-week', 'Seven suns', 'epic', { calendar: 1 }, { c: ['#ffe08a', '#e5482d'], style: 'beads' }),
  it('frame', 'f-icicle', 'Icicle', 'epic', ev('frost'), { c: ['#eaffff', '#4fa9b8'], style: 'spike' }),
  it('frame', 'f-orbit', 'Orbit', 'epic', ev('cosmic'), { c: ['#cfc4ff', '#5a3a96'], style: 'beads' }),
  it('frame', 'f-laurel', 'Laurel', 'epic', ev('cup'), { c: ['#ffe08a', '#a87410'], style: 'spike' }),
  it('frame', 'f-master', "Master's rim", 'legend', lv(25), { c: ['#ffffff', '#f2a71b'], style: 'spike' }),
  it('frame', 'f-lucky', 'Lucky sevens', 'legend', { secret: 'lucky' }, { c: ['#b5ffcf', '#1f8a4c'], style: 'dash' }),

  it('title', 'n-apprentice', 'Apprentice', 'common', start),
  it('title', 'n-thrower', 'Thrower', 'common', lv(3)),
  it('title', 'n-glazier', 'Glazier', 'common', lv(7)),
  it('title', 'n-hand', 'Kiln hand', 'rare', lv(10)),
  it('title', 'n-fire', 'Firemaster', 'epic', lv(18)),
  it('title', 'n-potter', 'Master potter', 'legend', lv(30)),
  it('title', 'n-frost', 'Winter warden', 'epic', ev('frost')),
  it('title', 'n-neon', 'Live wire', 'epic', ev('neon')),
  it('title', 'n-hunt', 'Relic hunter', 'epic', ev('hunt')),
  it('title', 'n-cosmic', 'Stargazer', 'epic', ev('cosmic')),
  it('title', 'n-cup', 'Champion', 'epic', ev('cup')),
  it('title', 'n-chaos', 'Overthrower', 'legend', { boss: 'overlord' }),
  it('title', 'n-door', 'Opener of doors', 'epic', { secret: 'rooms' }),
  it('title', 'n-keeper', 'Keeper of the old kiln', 'legend', { secret: 'kiln' }),
];
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const DEFAULT_LOOK = { paddle: 'cream', trail: 'ember', effect: 'e-shards', arena: 'a-local', avatar: 'v-ember', frame: 'f-plain', title: 'n-apprentice' };

// Hidden things. `hint` is all the game says until one is found.
export const SECRETS = [
  { id: 'kiln', name: 'The old kiln', hint: 'The name on the front door is a game too. Keep it going.', about: 'You kept the title ball in the air ten times. A hidden stage is open in Stages.', item: 'n-keeper' },
  { id: 'potter', name: 'The First Potter', hint: 'Some bricks cannot be seen. Find eight.', about: 'You found eight secret bricks. Someone is waiting under Boss.' },
  { id: 'rooms', name: 'Behind the bricks', hint: 'Some secret bricks hide a door. There are five.', about: 'You cleared all five secret rooms.', item: 'n-door' },
  { id: 'cat', name: 'The kiln cat', hint: 'Someone crosses the field now and then. Say hello.', about: 'You met the kiln cat. It has decided to follow you.', item: 'v-cat' },
  { id: 'corners', name: 'Four corners', hint: 'Every wall has four. Take them early.', about: 'You broke all four corners while half the wall stood, and the rest turned to gold.', item: 't-gold' },
  { id: 'cannon', name: 'Cannonball', hint: 'Two power-ups, one very bad idea.', about: 'A giant ball and a powder ball are the same ball.' },
  { id: 'lucky', name: 'Lucky sevens', hint: 'A certain score, to the last three digits.', about: 'You finished a run on a score ending in 770 or 777.', item: 'f-lucky' },
  { id: 'code', name: 'Ghost light', hint: 'An old arcade ritual, done at the front door.', about: 'Up, up, down, down, left, right, left, right.', item: 't-ghost' },
];
