// Brick catalogue. `code` is the character used in level layouts.
// Clay uses the digits 1-6, one per glaze colour.
export const GLAZES = ['#c9673a', '#e6b04a', '#dde2ea', '#2fa394', '#3f6fd0', '#9668cc'];

export const BRICKS = {
  clay: { hp: 1, pts: 50, name: 'Clay', about: 'One hit.' },
  stone: { code: 'a', hp: 2, pts: 100, name: 'Stoneware', about: 'Two hits.' },
  iron: { code: 'b', hp: 3, pts: 160, name: 'Iron-bound', about: 'Three hits.' },
  steel: { code: 'X', hp: 1, pts: 200, name: 'Steel', about: 'Only Mania breaks it. Not needed to clear.', optional: true },
  powder: { code: 'E', hp: 1, pts: 120, name: 'Powder', about: 'Explodes and sets off its neighbours.' },
  fuse: { code: 'L', hp: 1, pts: 140, name: 'Fuse', about: 'Burns along its whole row.' },
  ice: { code: 'I', hp: 2, pts: 120, name: 'Frosted', about: 'Chills the ball. Explosions shatter it at once.' },
  slider: { code: 'M', hp: 1, pts: 110, name: 'Slider', about: 'Slides through any gap in its row.' },
  magnet: { code: 'P', hp: 2, pts: 180, name: 'Lodestone', about: 'Bends the ball towards it.' },
  repel: { code: 'R', hp: 2, pts: 180, name: 'Repeller', about: 'Bends the ball away.' },
  phase: { code: 'G', hp: 1, pts: 130, name: 'Phantom', about: 'Fades in and out. Solid only when lit.' },
  heart: { code: 'H', hp: 2, pts: 260, name: 'Kiln heart', about: 'Re-fires broken neighbours. Break it first.' },
  urn: { code: 'U', hp: 1, pts: 80, name: 'Urn', about: 'Always holds a power-up.' },
  energy: { code: 'Z', hp: 1, pts: 150, name: 'Charged', about: 'Arcs to the three nearest bricks.' },
  prism: { code: 'C', hp: 1, pts: 140, name: 'Prism', about: 'Shatters into five splinters that fly on.' },
  gilder: { code: 'D', hp: 1, pts: 120, name: 'Gilder', about: 'Turns the bricks around it gold. Gold pays triple.' },
  switch: { code: 'S', hp: 1, pts: 150, name: 'Switch', about: 'Turns every steel brick into clay.' },
  chest: { code: 'T', hp: 3, pts: 220, name: 'Strongbox', about: 'Drops a relic to catch. Found on the Treasure Hunt.' },
  hidden: { code: '?', hp: 1, pts: 300, name: 'Secret', about: 'Invisible until struck. Full of shards.', optional: true },
  porcelain: { code: 'O', hp: 1, pts: 0, name: 'Porcelain', about: 'Fragile. Leave it alone.', optional: true },
};

const BY_CODE = {};
for (const [type, def] of Object.entries(BRICKS)) if (def.code) BY_CODE[def.code] = type;

export function parseCode(ch) {
  if (ch === '.' || ch === ' ') return null;
  if (ch >= '1' && ch <= '6') return { type: 'clay', color: +ch - 1 };
  const type = BY_CODE[ch];
  if (!type) throw new Error(`Unknown brick code "${ch}"`);
  return { type, color: 0 };
}

// Six-character rows are mirrored to twelve.
export const expandRow = row => (row.length === 6 ? row + [...row].reverse().join('') : row);
