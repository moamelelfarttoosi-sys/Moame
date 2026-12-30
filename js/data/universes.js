// Every mode is a place. A universe names its materials, colours, voice and
// music here; js/render/universes.js paints it and css/universes.css dresses
// its HUD. The campaign and the events keep the districts of the town, whose
// palettes are in js/render/theme.js.
//   field   top and bottom of the playfield    frame   its border
//   accent  waves, highlights, big words        brick   material, see sprites.js
//   burst   how plain bricks break              voice   what they sound like
export const UNIVERSES = {
  town: { name: 'The town', brick: 'glaze', burst: 'shards', voice: 'glaze', accent: '#ffd36b', wipe: 'bricks' },
  ascent: { name: 'The Ascent', field: ['#3a2340', '#1a1430'], frame: '#c98f7a', accent: '#ffe6b8', brick: 'strata', burst: 'rubble', voice: 'stone', wipe: 'rise' },
  clockwork: { name: 'The Clockwork', field: ['#1d2f31', '#0c1719'], frame: '#c79a45', accent: '#ffd98a', brick: 'brass', burst: 'cogs', voice: 'brass', wipe: 'dial' },
  carnival: { name: 'The Paper Carnival', field: ['#2b1b4a', '#170e2b'], frame: '#f3e6cf', accent: '#ffe14a', brick: 'paper', burst: 'scraps', voice: 'paper', wipe: 'tear' },
  theatre: { name: 'The Theatre', field: ['#14162e', '#070813'], frame: '#a8772a', accent: '#ffcf6b', brick: 'onyx', burst: 'embers', voice: 'onyx', wipe: 'curtain' },
  office: { name: 'The Drawing Office', field: ['#143f7a', '#0d2c5a'], frame: '#dfeaf7', accent: '#ffffff', brick: 'blueprint', burst: 'strokes', voice: 'pencil', wipe: 'grid' },
  phosphor: { name: 'The Phosphor Lab', field: ['#06201a', '#020c0a'], frame: '#2f8f6a', accent: '#7dffbf', brick: 'phosphor', burst: 'pixels', voice: 'blip', wipe: 'tube' },
  glasshouse: { name: 'The Glass Chapel', field: ['#1d1a33', '#0d0b1a'], frame: '#77708f', accent: '#fff0c8', brick: 'stained', burst: 'panes', voice: 'glass', wipe: 'iris' },
  tent: { name: 'The Fortune Teller’s Tent', field: ['#1b1650', '#0a0828'], frame: '#8f7ad8', accent: '#d9ccff', brick: 'tarot', burst: 'stars', voice: 'harp', wipe: 'eye' },
};
const HOME = { endless: 'ascent', time: 'clockwork', chaos: 'carnival', boss: 'theatre', challenge: 'office', lab: 'phosphor', daily: 'glasshouse', mystery: 'tent' };
export const universeOf = mode => HOME[mode] ?? 'town';

// The Ascent, by row. The place name shows in the HUD.
export const LAYERS = [[0, 'Above the roofs'], [12, 'The cloud line'], [28, 'High blue'], [46, 'The cold air'], [66, 'Northern lights'], [90, 'Among the stars'], [120, 'Beyond the map']];
export const layerAt = depth => LAYERS.findLastIndex(([d]) => depth >= d);
