// Abilities offered between the stages of a Chaos Run. They last for one run.
//   kind  colours the card and keeps an offer varied
//   max   how often it can be taken; the text covers one copy
//   with  abilities it works especially well with, shown when you hold one
export const PERKS = {
  broad: { name: 'Broad paddle', about: 'Paddle 18% wider', kind: 'control', max: 3, with: ['edge', 'debris'] },
  steady: { name: 'Steady hand', about: 'Ball 8% slower', kind: 'control', max: 3, with: ['quick', 'edge'] },
  quick: { name: 'Quick wrists', about: 'Strike timing 40% more forgiving', kind: 'strike', max: 2, with: ['echo', 'splinter', 'midas'] },
  sweet: { name: 'Wide sweet spot', about: 'The Perfect zone is half as wide again', kind: 'strike', max: 2, with: ['echo', 'glaze'] },
  glaze: { name: 'Long glaze', about: 'Glaze runs reach 4 bricks further', kind: 'strike', max: 3, with: ['chain', 'sweet'] },
  echo: { name: 'Loud echo', about: 'A Perfect sends one more echo', kind: 'strike', max: 2, with: ['sweet', 'ember'] },
  splinter: { name: 'Splinters', about: 'Strikes also throw three glass splinters', kind: 'strike', max: 1, with: ['quick', 'edge'] },
  midas: { name: 'Gold leaf', about: 'Strikes turn the bricks around the hit gold, for triple points', kind: 'strike', max: 1, with: ['ember', 'quick'] },
  ember: { name: 'Powder ball', about: 'Every seventh hit explodes. A second copy makes it every fourth', kind: 'blast', max: 2, with: ['bang', 'echo', 'spare', 'chain'] },
  bang: { name: 'Bigger bangs', about: 'Explosions reach 35% further', kind: 'blast', max: 2, with: ['ember', 'debris'] },
  static: { name: 'Static', about: 'Every eighth brick arcs to three more. A second copy makes it every fifth', kind: 'blast', max: 2, with: ['chain', 'burn'] },
  debris: { name: 'Live debris', about: 'Falling bricks explode where they land', kind: 'blast', max: 1, with: ['bang', 'broad'] },
  chain: { name: 'Chain letter', about: 'Bricks broken by other bricks score double', kind: 'blast', max: 1, with: ['ember', 'static', 'glaze'] },
  burn: { name: 'Slow burn', about: 'Combos last 1.5 seconds longer', kind: 'heat', max: 2, with: ['static', 'spare'] },
  hot: { name: 'Hot start', about: 'Every stage begins with 35 more heat', kind: 'heat', max: 2, with: ['mania'] },
  mania: { name: 'Long Mania', about: 'Mania lasts 2.5 seconds longer', kind: 'heat', max: 2, with: ['hot'] },
  edge: { name: 'Edge walker', about: 'An edge save counts as a Strike', kind: 'control', max: 1, with: ['splinter', 'broad'] },
  spare: { name: 'Spare ball', about: 'Every stage begins with one more ball', kind: 'survival', max: 2, with: ['ember', 'burn'] },
  net: { name: 'Safety net', about: 'Every stage begins with a shield', kind: 'survival', max: 2, with: ['spare'] },
  supply: { name: 'Supply line', about: 'Power-ups fall twice as often', kind: 'survival', max: 1, with: ['net'] },
  life: { name: 'Second wind', about: 'One more life, now', kind: 'survival', max: 3, with: [] },
};
export const KIND_NAME = { control: 'Control', strike: 'Strike', blast: 'Blast', heat: 'Heat', survival: 'Survival' };
